import AppKit
import AuthenticationServices
import WebKit

/// Google refuses OAuth inside an embedded web view (error 403 disallowed_useragent), so Google sign-in runs in
/// the system's own browser stack instead:
///
///  1. The page asks for it, either by calling `window.devtools.signInWithBrowser(url)` or just by navigating
///     the window to accounts.google.com (the app catches that and does the same thing).
///  2. We open that URL in an ASWebAuthenticationSession (Safari's cookies, so a Google session persists).
///  3. The flow ends on `devtools://oauth-callback?...` (the redirect URL given to Clerk). The session hands the
///     URL back; if the system browser did it instead, the app gets it through the URL scheme.
///  4. We pass it to the page as a `devtools-oauth` event. The page then finishes sign-in in its own Clerk
///     client (for Clerk: `signIn.reload({ rotatingTokenNonce })` then `setActive`). Cookies end up in the web
///     view's persistent store, so the login survives restarts.
///
/// Page-side contract: see apps/README.md ("Google sign-in").
@MainActor
final class OAuthBridge: NSObject, ASWebAuthenticationPresentationContextProviding {
    static let handlerName = "devtools"
    weak var web: WKWebView?
    weak var window: NSWindow?
    private var session: ASWebAuthenticationSession?

    /// Injected into every page: tells the site it runs inside the app and gives it the bridge.
    static let userScript = WKUserScript(source: """
    (function () {
      if (window.devtools) return;
      window.devtools = {
        isApp: true, platform: 'mac', version: '\(Config.version)', scheme: '\(Config.urlScheme)',
        signInWithBrowser: function (url) {
          window.webkit.messageHandlers.\(handlerName).postMessage({ type: 'oauth', url: String(url) });
        },
        openExternal: function (url) {
          window.webkit.messageHandlers.\(handlerName).postMessage({ type: 'external', url: String(url) });
        }
      };
    })();
    """, injectionTime: .atDocumentStart, forMainFrameOnly: true)

    /// Open an OAuth URL in the system browser stack.
    func start(_ url: URL) {
        guard ["http", "https"].contains(url.scheme ?? "") else { return }
        session?.cancel()
        let s = ASWebAuthenticationSession(url: url, callbackURLScheme: Config.urlScheme) { [weak self] callback, error in
            Task { @MainActor in
                guard let self else { return }
                if let callback { self.deliver(callback) }
                else if let e = error as? ASWebAuthenticationSessionError, e.code == .canceledLogin { self.deliverCancelled() }
            }
        }
        s.presentationContextProvider = self
        s.prefersEphemeralWebBrowserSession = false   // keep the Google session between sign-ins
        session = s
        if !s.start() { NSWorkspace.shared.open(url) }   // the system browser still returns through devtools://
    }

    /// A `devtools://…` URL came back (from the session, or from the system browser through the URL scheme).
    func deliver(_ url: URL) {
        session?.cancel()
        session = nil
        var params: [String: String] = [:]
        URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.forEach { params[$0.name] = $0.value ?? "" }
        send(["url": url.absoluteString, "params": params, "cancelled": false])
    }

    private func deliverCancelled() { send(["url": "", "params": [String: String](), "cancelled": true]) }

    private func send(_ detail: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: detail),
              let json = String(data: data, encoding: .utf8) else { return }
        web?.evaluateJavaScript("window.dispatchEvent(new CustomEvent('devtools-oauth', { detail: \(json) }));")
        NSApp.activate(ignoringOtherApps: true)
        window?.makeKeyAndOrderFront(nil)
    }

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        window ?? NSApp.keyWindow ?? ASPresentationAnchor()
    }
}

/// Receives messages from `window.devtools.*` (main frame only).
@MainActor
final class BridgeMessages: NSObject, WKScriptMessageHandler {
    weak var oauth: OAuthBridge?

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let body = message.body as? [String: Any],
              let type = body["type"] as? String, let raw = body["url"] as? String,
              let url = URL(string: raw) else { return }
        switch type {
        case "oauth": oauth?.start(url)
        case "external": if ["http", "https", "mailto"].contains(url.scheme ?? "") { NSWorkspace.shared.open(url) }
        default: break
        }
    }
}
