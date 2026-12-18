package app.devtool

/**
 * Clerk "Continue with Google" without Google ever loading in the web view (it answers disallowed_useragent).
 * This is the flow Clerk's own native SDKs use, run through the page's `window.Clerk`:
 *
 *  1. A tap on a Clerk social button for Google is caught (capture phase, before Clerk's handler).
 *  2. The page creates the sign-in with strategy oauth_google and redirectUrl devtools-app://auth, and hands the
 *     provider URL (externalVerificationRedirectURL) to the app: Bridge.openAuth opens it in Chrome Custom Tabs.
 *  3. After Google, Clerk redirects the tab to devtools-app://auth?rotating_token_nonce=…; the manifest
 *     intent-filter brings the app forward (MainActivity.onNewIntent) and it calls __dtAuthFinish(url).
 *  4. The page reloads that same sign-in with the nonce (so no cookie from the Custom Tab is needed), creates the
 *     account if the person is new (sign-up transfer), and activates the session in the web view's own Clerk client.
 *
 * Needs, in the Clerk dashboard: the redirect URL `devtools-app://auth` allowlisted (Native applications / Redirect
 * URLs) and Google enabled as a social connection. Email, password and passkey sign-in work in the web view as is.
 *
 * Also exposed for a custom button: `window.DevToolsAuth.signInWithOAuth('oauth_google')`.
 */
internal val AUTH_SCRIPT = """
(function () {
  if (!window.__dtAuthFinish) {
    var REDIRECT = '${MainActivity.AUTH_SCHEME}://${MainActivity.AUTH_HOST}';
    var INTERCEPT = ['google'];   // providers that refuse web views

    var clerkReady = function (ms) {
      return new Promise(function (resolve, reject) {
        var t0 = Date.now();
        (function wait() {
          var c = window.Clerk;
          if (c && c.loaded && c.client) return resolve(c);
          if (Date.now() - t0 > ms) return reject(new Error('the sign-in service did not load'));
          setTimeout(wait, 200);
        })();
      });
    };
    var fail = function (e) {
      try { window.DevToolsApp.authError(String((e && e.message) || e)); } catch (_) {}
    };

    var start = function (strategy) {
      return clerkReady(10000).then(function (clerk) {
        var signIn = clerk.client.signIn;
        return signIn.create({ strategy: strategy, redirectUrl: REDIRECT, actionCompleteRedirectUrl: REDIRECT })
          .then(function () {
            var v = signIn.firstFactorVerification;
            var url = v && v.externalVerificationRedirectURL;
            if (!url) throw new Error('no provider address from Clerk');
            window.DevToolsApp.openAuth(String(url));
          });
      }).catch(fail);
    };

    window.__dtAuthFinish = function (returnUrl) {
      var nonce = '';
      try { nonce = new URL(returnUrl).searchParams.get('rotating_token_nonce') || ''; } catch (_) {}
      return clerkReady(20000).then(function (clerk) {
        var signIn = clerk.client.signIn;
        return signIn.reload({ rotatingTokenNonce: nonce }).then(function () {
          var v = signIn.firstFactorVerification;
          if (v && v.status === 'transferable') {      // first time with this Google account: create the user
            var signUp = clerk.client.signUp;
            return signUp.create({ transfer: true }).then(function () { return signUp.createdSessionId; });
          }
          return signIn.createdSessionId;
        }).then(function (sessionId) {
          if (!sessionId) throw new Error('Clerk did not return a session');
          return clerk.setActive({ session: sessionId });
        }).then(function () { location.replace('/'); });
      }).catch(fail);
    };

    window.DevToolsAuth = { signInWithOAuth: start };

    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest && e.target.closest('button[class*="cl-socialButtons"], a[class*="cl-socialButtons"]');
      if (!b) return;
      var m = /cl-socialButtons(?:Block|Icon)Button__([a-z0-9_]+)/i.exec(b.getAttribute('class') || '');
      if (!m || INTERCEPT.indexOf(m[1].toLowerCase()) < 0) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      start('oauth_' + m[1].toLowerCase());
    }, true);
  }
})();
""".trimIndent()
