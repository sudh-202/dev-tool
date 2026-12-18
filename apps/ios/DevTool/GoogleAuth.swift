import AuthenticationServices
import UIKit

/// Runs the Google leg of Clerk's OAuth flow in ASWebAuthenticationSession (Google rejects embedded web views).
///
/// Flow (same as Clerk's native `useSSO`):
///  1. Injected JS (below) intercepts `authenticateWithRedirect({ strategy: 'oauth_google' })`, creates the
///     sign-in/up with `redirectUrl = devtool://sso-callback`, and posts Google's authorize URL here.
///  2. We open it in ASWebAuthenticationSession; Google -> Clerk -> `devtool://sso-callback?rotating_token_nonce=...`.
///  3. We hand the nonce back to JS, which calls `signIn.reload({ rotatingTokenNonce })`, finishes any
///     sign-in <-> sign-up transfer, and activates the session inside the web view.
@MainActor
final class GoogleAuthCoordinator: NSObject, ASWebAuthenticationPresentationContextProviding {
    enum AuthError: LocalizedError {
        case cancelled, missingNonce
        var errorDescription: String? {
            switch self {
            case .cancelled: return "Sign-in was cancelled."
            case .missingNonce: return "Sign-in did not return a session token. Make sure \(AppConfig.authCallbackURL) is allow-listed in Clerk."
            }
        }
    }

    private var session: ASWebAuthenticationSession?

    func start(url: URL, completion: @escaping (Result<String, Error>) -> Void) {
        session?.cancel()
        let session = ASWebAuthenticationSession(url: url, callbackURLScheme: AppConfig.authCallbackScheme) { [weak self] callback, error in
            Task { @MainActor in
                self?.session = nil
                if let error {
                    let cancelled = (error as? ASWebAuthenticationSessionError)?.code == .canceledLogin
                    return completion(.failure(cancelled ? AuthError.cancelled : error))
                }
                guard let callback,
                      let items = URLComponents(url: callback, resolvingAgainstBaseURL: false)?.queryItems,
                      let nonce = items.first(where: { $0.name == "rotating_token_nonce" })?.value
                else { return completion(.failure(AuthError.missingNonce)) }
                completion(.success(nonce))
            }
        }
        session.presentationContextProvider = self
        // Share cookies with Safari so the user's Google account is pre-selected.
        session.prefersEphemeralWebBrowserSession = false
        self.session = session
        if !session.start() { completion(.failure(AuthError.cancelled)) }
    }

    nonisolated func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        MainActor.assumeIsolated {
            let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
                .first { $0.activationState == .foregroundActive } ?? UIApplication.shared.connectedScenes.first as? UIWindowScene
            return scene?.keyWindow ?? scene?.windows.first ?? ASPresentationAnchor()
        }
    }
}

enum GoogleAuthScript {
    static let handlerName = "devtoolAuth"

    /// Patches Clerk's `authenticateWithRedirect` once `window.Clerk` is loaded. Only `oauth_google` is rerouted;
    /// every other strategy (email, passkey, other providers) runs unchanged in the web view.
    static var source: String {
        """
        (function () {
          if (window.__devToolAuthInstalled) return;
          window.__devToolAuthInstalled = true;
          var CALLBACK = \(AppConfig.authCallbackURL.jsLiteral);
          var waiting = {};

          window.__devToolAuthDone = function (id, nonce, err) {
            var w = waiting[id]; if (!w) return; delete waiting[id];
            if (err) w.reject(new Error(err)); else w.resolve(nonce);
          };

          function externalUrl(res, kind) {
            var v = kind === 'signIn' ? res.firstFactorVerification : (res.verifications && res.verifications.externalAccount);
            return v && v.externalVerificationRedirectURL ? v.externalVerificationRedirectURL.toString() : null;
          }
          function isTransferable(res, kind) {
            var v = kind === 'signIn' ? res.firstFactorVerification : (res.verifications && res.verifications.externalAccount);
            return !!v && v.status === 'transferable';
          }

          async function googleFlow(resource, kind, params) {
            var C = window.Clerk;
            var created = await resource.create({
              strategy: 'oauth_google',
              redirectUrl: CALLBACK,
              actionCompleteRedirectUrl: CALLBACK
            });
            var url = externalUrl(created, kind);
            if (!url) throw new Error('Clerk did not return a Google authorization URL.');

            var id = String(Date.now()) + Math.random().toString(36).slice(2);
            var nonce = await new Promise(function (resolve, reject) {
              waiting[id] = { resolve: resolve, reject: reject };
              window.webkit.messageHandlers.\(handlerName).postMessage({ id: id, url: url });
            });

            var done = await created.reload({ rotatingTokenNonce: nonce });
            var sessionId;
            if (isTransferable(done, kind)) {
              var other = kind === 'signIn' ? C.client.signUp : C.client.signIn;
              var t = await other.create({ transfer: true });
              sessionId = t.createdSessionId;
            } else {
              sessionId = done.createdSessionId;
            }
            if (!sessionId) throw new Error('Google sign-in did not complete.');
            await C.setActive({ session: sessionId });
            var dest = (params && (params.redirectUrlComplete || params.signInForceRedirectUrl || params.signUpForceRedirectUrl)) || '/';
            window.location.assign(dest);
          }

          function patch(proto, kind) {
            if (!proto || proto.__devToolPatched) return;
            var orig = proto.authenticateWithRedirect;
            if (typeof orig !== 'function') return;
            proto.__devToolPatched = true;
            proto.authenticateWithRedirect = function (params) {
              if (params && params.strategy === 'oauth_google') {
                return googleFlow(this, kind, params).catch(function (e) {
                  if (e && /cancelled/i.test(e.message || '')) return;
                  console.error('[devtool] Google sign-in failed', e);
                  alert('Google sign-in failed: ' + ((e && e.message) || e));
                });
              }
              return orig.apply(this, arguments);
            };
          }

          var tries = 0;
          var timer = setInterval(function () {
            var C = window.Clerk;
            if (C && C.loaded && C.client && C.client.signIn && C.client.signUp) {
              patch(Object.getPrototypeOf(C.client.signIn), 'signIn');
              patch(Object.getPrototypeOf(C.client.signUp), 'signUp');
              clearInterval(timer);
            } else if (++tries > 600) { clearInterval(timer); }
          }, 100);
        })();
        """
    }
}
