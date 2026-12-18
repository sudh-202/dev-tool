import SwiftUI
import WebKit
import Network

/// Owns the WKWebView and acts as its navigation / UI / script delegate.
@MainActor
final class WebViewModel: NSObject, ObservableObject {
    @Published var isLoading = false
    @Published var progress: Double = 0
    @Published var isOffline = false

    let webView: WKWebView
    private let refreshControl = UIRefreshControl()
    private var progressObservation: NSKeyValueObservation?
    private let monitor = NWPathMonitor()
    private var networkReachable = true
    private let googleAuth = GoogleAuthCoordinator()

    override init() {
        let config = WKWebViewConfiguration()
        // Persistent store: cookies / localStorage survive app restarts, so the Clerk session sticks.
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        config.defaultWebpagePreferences.allowsContentJavaScript = true

        let controller = WKUserContentController()
        config.userContentController = controller

        webView = WKWebView(frame: .zero, configuration: config)
        super.init()

        // Google blocks OAuth in embedded web views; this shim reroutes Clerk's Google flow to the native bridge.
        controller.addUserScript(WKUserScript(source: GoogleAuthScript.source,
                                              injectionTime: .atDocumentStart,
                                              forMainFrameOnly: true))
        controller.add(WeakScriptHandler(self), name: GoogleAuthScript.handlerName)

        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.backgroundColor = .clear
        webView.scrollView.keyboardDismissMode = .interactive
        #if DEBUG
        webView.isInspectable = true
        #endif

        refreshControl.addTarget(self, action: #selector(pullToRefresh), for: .valueChanged)
        webView.scrollView.refreshControl = refreshControl

        progressObservation = webView.observe(\.estimatedProgress, options: [.new]) { [weak self] view, _ in
            let value = view.estimatedProgress
            Task { @MainActor in self?.progress = value }
        }

        monitor.pathUpdateHandler = { [weak self] path in
            Task { @MainActor in
                guard let self else { return }
                let reachable = path.status == .satisfied
                let regained = reachable && !self.networkReachable
                self.networkReachable = reachable
                if regained && self.isOffline { self.reload() }
            }
        }
        monitor.start(queue: DispatchQueue(label: "devtool.network"))

        load(AppConfig.siteURL)
    }

    deinit { monitor.cancel() }

    // MARK: - Actions

    func load(_ url: URL) {
        webView.load(URLRequest(url: url, cachePolicy: .useProtocolCachePolicy, timeoutInterval: 20))
    }

    func reload() {
        isOffline = false
        if webView.url != nil, !webView.isLoading, webView.url?.absoluteString != "about:blank" {
            webView.reload()
        } else {
            load(AppConfig.siteURL)
        }
    }

    func refreshIfOfflineAndReachable() {
        if isOffline && networkReachable { reload() }
    }

    /// Deep links into the app (devtool://path) open the same path on the site. The auth callback is handled by ASWebAuthenticationSession.
    func handleIncoming(url: URL) {
        guard url.scheme == AppConfig.authCallbackScheme, url.host != "sso-callback" else { return }
        var comps = URLComponents(url: AppConfig.siteURL, resolvingAgainstBaseURL: false)!
        comps.path = url.path.isEmpty ? "/" : url.path
        if let target = comps.url { load(target) }
    }

    @objc private func pullToRefresh() {
        if isOffline || webView.url == nil { reload() } else { webView.reload() }
    }

    private func finishRefreshing() {
        if refreshControl.isRefreshing { refreshControl.endRefreshing() }
    }

    private static let offlineErrors: Set<Int> = [
        NSURLErrorNotConnectedToInternet, NSURLErrorTimedOut, NSURLErrorCannotFindHost,
        NSURLErrorCannotConnectToHost, NSURLErrorNetworkConnectionLost, NSURLErrorDNSLookupFailed,
        NSURLErrorInternationalRoamingOff, NSURLErrorDataNotAllowed, NSURLErrorSecureConnectionFailed,
    ]

    private func handle(error: Error) {
        finishRefreshing()
        isLoading = false
        let ns = error as NSError
        guard ns.domain == NSURLErrorDomain, ns.code != NSURLErrorCancelled else { return }
        if Self.offlineErrors.contains(ns.code) { isOffline = true }
    }

    private func openExternally(_ url: URL) {
        UIApplication.shared.open(url)
    }
}

// MARK: - WKNavigationDelegate

extension WebViewModel: WKNavigationDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping @MainActor @Sendable (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else { return decisionHandler(.allow) }
        let scheme = url.scheme?.lowercased() ?? ""

        // Non-web schemes (mailto:, tel:, itms-apps:, ...) go to the system.
        if !["http", "https", "about", "blob", "data", "file"].contains(scheme) {
            openExternally(url)
            return decisionHandler(.cancel)
        }

        // Google's OAuth page can't render in a web view (403 disallowed_useragent). The injected shim
        // normally reroutes the flow before we get here; this is the safety net.
        if let host = url.host?.lowercased(), host == "accounts.google.com",
           navigationAction.targetFrame?.isMainFrame ?? true {
            presentGoogleFallbackAlert()
            return decisionHandler(.cancel)
        }

        // Tapped links to other sites open in Safari. Redirects, form posts and reloads stay in-app.
        if navigationAction.navigationType == .linkActivated,
           (scheme == "http" || scheme == "https"),
           !AppConfig.isInternal(host: url.host) {
            openExternally(url)
            return decisionHandler(.cancel)
        }

        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        isLoading = true
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        isOffline = false
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        isLoading = false
        finishRefreshing()
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        handle(error: error)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        handle(error: error)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }

    private func presentGoogleFallbackAlert() {
        let alert = UIAlertController(
            title: "Google sign-in unavailable",
            message: "Google sign-in couldn't be started from this page. Use email or a passkey instead, or try again.",
            preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default))
        presentingViewController()?.present(alert, animated: true)
    }
}

// MARK: - WKUIDelegate

extension WebViewModel: WKUIDelegate {
    /// window.open / target=_blank: external sites -> Safari, own pages -> same web view.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        guard let url = navigationAction.request.url else { return nil }
        if AppConfig.isInternal(host: url.host) {
            webView.load(navigationAction.request)
        } else {
            openExternally(url)
        }
        return nil
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor @Sendable () -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        present(alert, orElse: completionHandler)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor @Sendable (Bool) -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        present(alert, orElse: { completionHandler(false) })
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor @Sendable (String?) -> Void) {
        let alert = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
        alert.addTextField { $0.text = defaultText }
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(nil) })
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(alert.textFields?.first?.text) })
        present(alert, orElse: { completionHandler(nil) })
    }

    private func present(_ alert: UIAlertController, orElse fallback: () -> Void) {
        guard let presenter = presentingViewController() else { return fallback() }
        presenter.present(alert, animated: true)
    }

    fileprivate func presentingViewController() -> UIViewController? {
        let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
            .first { $0.activationState == .foregroundActive }
        var top = scene?.keyWindow?.rootViewController
        while let next = top?.presentedViewController { top = next }
        return top
    }
}

// MARK: - Google sign-in bridge

extension WebViewModel: WKScriptMessageHandler {
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == GoogleAuthScript.handlerName,
              let body = message.body as? [String: Any],
              let id = body["id"] as? String,
              let urlString = body["url"] as? String,
              let url = URL(string: urlString),
              url.scheme?.lowercased() == "https"
        else { return }

        googleAuth.start(url: url) { [weak self] result in
            guard let self else { return }
            let js: String
            switch result {
            case .success(let nonce):
                js = "window.__devToolAuthDone(\(id.jsLiteral), \(nonce.jsLiteral), null);"
            case .failure(let error):
                js = "window.__devToolAuthDone(\(id.jsLiteral), null, \(error.localizedDescription.jsLiteral));"
            }
            self.webView.evaluateJavaScript(js, completionHandler: nil)
        }
    }
}

/// Avoids the WKUserContentController -> handler retain cycle.
private final class WeakScriptHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(c, didReceive: message)
    }
}

extension String {
    /// A JSON-quoted string literal that is safe to splice into JavaScript source.
    var jsLiteral: String {
        guard let data = try? JSONSerialization.data(withJSONObject: [self], options: []),
              let s = String(data: data, encoding: .utf8) else { return "\"\"" }
        return String(s.dropFirst().dropLast())
    }
}

// MARK: - SwiftUI wrapper

struct WebView: UIViewRepresentable {
    let model: WebViewModel
    func makeUIView(context: Context) -> WKWebView { model.webView }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}
