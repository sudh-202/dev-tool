# DevTools apps (Mac, Android, iOS)

Native shells around the live site (default `https://allinonedevtools.pages.dev`, set in one place per app; dev
server is `http://localhost:7771`). The site updates on every push as before; the apps only need updating when
their own code changes.

| | Mac |
|---|---|
| Code | `apps/mac` (Swift, AppKit + WebKit, no dependencies) |
| Build | `apps/mac/build.sh` → `apps/mac/dist/DevTools.app`, `DevTools-Mac.zip` (Apple silicon) |
| Installed at | `~/Applications/DevTools.app` (bundle id `in.sudh.devtools`) |
| Site URL | `defaultSite` in `apps/mac/Sources/DevTools/Config.swift` (or `DEVTOOLS_SITE=… build.sh`) |
| Updates | at launch, every 6 hours, menu → Check for Updates… |

Shared: `apps/VERSION` (version number), `apps/icon/` (`mark.svg` → `make-icon.swift` → `AppIcon.icns`,
`icon-1024.png` for the Android/iOS launchers), `apps/publish-update.sh`. Android and iOS live in their own
folders (`apps/android`, `apps/ios`) when added.

## Mac app

- Title bar: Back, Forward, Home. Menu bar: full app menu plus a status-bar item (Open, Home, Reload, Check for
  Updates, Quit). Closing the window keeps the app in the menu bar; the Dock icon reopens it.
- The web session (Clerk cookies, local storage) persists in the default WebKit store, so you stay signed in
  across restarts and updates.
- Links to other sites open in the default browser; downloads (exports) go to `~/Downloads`; the window
  colour follows the site's light/dark theme.
- Email and passkey sign-in work inside the window. **Google sign-in cannot** (Google blocks embedded web
  views with `disallowed_useragent`), so it runs in the system browser stack. See below.

### Google sign-in

The app detects any navigation or popup to `accounts.google.com`, cancels it in the web view and opens it in an
`ASWebAuthenticationSession` (Safari's cookie jar). The flow must end on a `devtools://` URL, which returns to
the app. Registered URL scheme: `devtools`.

The page gets `window.devtools` (only inside the app; also the user agent contains `DevToolsApp/<version>`):

```js
window.devtools.isApp                  // true
window.devtools.signInWithBrowser(url) // open url in the system browser session
window.devtools.openExternal(url)      // open url in the default browser
window.addEventListener('devtools-oauth', e => e.detail) // { url, params: {…query}, cancelled }
```

What the web app has to do (Clerk, `@clerk/react`), because the sign-in attempt must belong to the Clerk
client inside the web view, while Google runs in the other cookie jar:

1. In the app (`window.devtools?.isApp`), don't call `authenticateWithRedirect`. Instead
   `const si = await signIn.create({ strategy: 'oauth_google', redirectUrl: 'devtools://oauth-callback' })`
   and `window.devtools.signInWithBrowser(si.firstFactorVerification.externalVerificationRedirectURL)`.
2. On `devtools-oauth` with `params.rotating_token_nonce`: `await signIn.reload({ rotatingTokenNonce:
   params.rotating_token_nonce })`, then if `signIn.status === 'complete'`
   `await setActive({ session: signIn.createdSessionId })`. (Same flow Clerk's native SDKs use; a sign-up
   path needs the same with `signUp`.)
3. In the Clerk dashboard, allow `devtools://oauth-callback` as a redirect URL for native apps.

Until the page does this, tapping Google opens the system browser session but the app cannot complete login;
use email/passkey meanwhile.

## Updates

```bash
apps/publish-update.sh "What changed, in one plain line"
```

Bumps `apps/VERSION`, builds, writes `public/app/update.json` + `DevTools-Mac.zip`, commits and pushes `main`
(personal GitHub account `sudh-202`). After Vercel deploys, the Mac app shows "Update ready" on Home; Update now
downloads, checks size / SHA-256 / code signature, replaces itself and reopens. Options: `--keep-version`,
`--no-push` (just write `public/app/`), `--site URL`.

## First install

```bash
apps/mac/build.sh --install
```

(or `apps/mac/install.sh` for the last build). A downloaded copy is ad-hoc signed, not notarized: first open
needs right-click → Open.

## Testing against the local dev server

```bash
defaults write in.sudh.devtools SiteURL http://localhost:7771
defaults delete in.sudh.devtools SiteURL        # back to the deployed site
```

`open -a DevTools --args --install-update` installs a ready update without a click.
