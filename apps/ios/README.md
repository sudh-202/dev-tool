# DevTools for iOS

SwiftUI shell around a `WKWebView` that loads the dev-tool web app.

> **Status:** written and syntax-checked (`swiftc -parse`), but **not yet built or run** — the machine that wrote
> it had only Command Line Tools, no Xcode, so there was no iOS SDK or Simulator. First thing to do after installing
> Xcode is the build below and fix any compile error it reports.

## Setup

1. Install Xcode (Mac App Store), open it once, then:
   ```bash
   sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
   ```
2. Set the site in **one place**: `DevTool/AppConfig.swift` → `siteURLString`.
   - Simulator + dev server (`npm run dev`, port 7771): `http://localhost:7771` (default; ATS allows local networking).
   - Production: the deployed `https://…` URL. (No Vercel project for this repo was found, so none is hard-coded.)
3. Build + run in the Simulator, keeping DerivedData on the external drive:
   ```bash
   cd "/Volumes/External Storage/Developer/own-projects/dev-tool/apps/ios"
   xcodebuild -project DevTool.xcodeproj -scheme DevTool \
     -destination 'platform=iOS Simulator,name=iPhone 16' \
     -derivedDataPath "/Volumes/External Storage/AppData/DerivedData/dev-tool-ios" build
   ```
   or open `DevTool.xcodeproj` and press Run. (Xcode's default DerivedData is on the internal disk; set
   *Settings → Locations → Derived Data* to `/Volumes/External Storage/AppData/DerivedData`.)

The project uses a file-system-synchronized group (Xcode 16+): new files in `DevTool/` are picked up automatically.
`project.yml` is an optional XcodeGen spec if you'd rather regenerate the project.

## What it does

| Need | Where |
|---|---|
| Persistent login | `WKWebsiteDataStore.default()` — cookies/localStorage survive restarts |
| Safe area / keyboard | SwiftUI lays the web view inside the safe area; it shrinks above the keyboard |
| Swipe back/forward | `allowsBackForwardNavigationGestures` |
| Pull to refresh | `UIRefreshControl` on the web view's scroll view |
| External links → Safari | tapped links / `window.open` to non-site hosts; `mailto:`/`tel:` too (`AppConfig.isInternal`) |
| Offline screen | `OfflineView`, shown on network errors; retries automatically when connectivity returns |
| Icon | `Assets.xcassets/AppIcon` (made by `scripts/make-icon.swift` from `public/favicon.svg`) |

## Google sign-in (Clerk)

Google rejects OAuth inside embedded web views (`disallowed_useragent`), so Google sign-in runs in
`ASWebAuthenticationSession`; email and passkey stay in the web view.

How: a user script (`GoogleAuth.swift`) patches Clerk's `authenticateWithRedirect` when `strategy === 'oauth_google'`.
It creates the sign-in/up with `redirectUrl = devtool://sso-callback`, sends Google's URL to native, native opens it
in the auth session, Google → Clerk → `devtool://sso-callback?rotating_token_nonce=…`, and JS finishes with
`signIn.reload({ rotatingTokenNonce })` + `setActive` (same steps as Clerk's native `useSSO`). If the patch isn't
active and the page navigates to `accounts.google.com`, the navigation is cancelled and an alert is shown.

**Required Clerk dashboard step (not done):** add `devtool://sso-callback` to the allow-list of redirect URLs for
native/mobile SSO (Clerk Dashboard → *Native applications*; enable the Native API if prompted). Without it Clerk
won't redirect to the custom scheme and Google sign-in fails with an alert.

Assumes the web app exposes `window.Clerk` (default for `@clerk/clerk-react`) and uses Clerk's standard
`authenticateWithRedirect` for the Google button. If the web side changes how it starts OAuth, update the script.

**Unverified:** none of this has run against a real Clerk instance yet; test it first on a Clerk dev instance.

## Passkeys

Passkeys use WebAuthn inside the web view. iOS only offers them to a web view if the app is associated with the
site's domain: add the **Associated Domains** capability with `webcredentials:<your-domain>` and host
`/.well-known/apple-app-site-association` on the site with this app's `<TeamID>.com.sudh.devtool`. This needs a
signing team (see below), so it is a device/TestFlight step, not a Simulator one.

## Running on a real iPhone (needs your Apple signing team)

Not configured — `DEVELOPMENT_TEAM` is empty on purpose.

1. Open `DevTool.xcodeproj` → target **DevTool** → *Signing & Capabilities*.
2. Tick *Automatically manage signing* and pick your Team (a free personal team works for 7-day installs).
3. Change the bundle identifier from `com.sudh.devtool` if Xcode says it's taken.
4. Plug in the iPhone (enable Developer Mode: Settings → Privacy & Security), select it as the destination, Run.
5. On-device, `localhost` is the phone, not your Mac: set `siteURLString` to the deployed `https://` URL (or your
   Mac's LAN IP, and add that host to ATS exceptions in `Info.plist`).

## Files

```
DevTool/AppConfig.swift      site URL, auth scheme, internal-host rules
DevTool/DevToolApp.swift     @main
DevTool/ContentView.swift    layout: web view + progress bar + offline overlay
DevTool/WebViewModel.swift   WKWebView, delegates, refresh, offline detection, JS dialogs
DevTool/GoogleAuth.swift     ASWebAuthenticationSession + injected Clerk shim
DevTool/OfflineView.swift    offline screen
Info.plist                   URL scheme `devtool`, ATS local networking, launch screen
scripts/make-icon.swift      regenerates the app icon
```
