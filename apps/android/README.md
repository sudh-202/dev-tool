# DevTools for Android

A native shell (Kotlin, platform WebView + `androidx.browser` + `androidx.swiperefreshlayout`) around the live
site. App id `in.sudh.devtool`, minSdk 26. Modelled on `cinestream/apps/android`.

## Build

```bash
apps/android/build.sh              # debug APK   → dist/DevTools-debug.apk
apps/android/build.sh --release    # release APK → dist/DevTools.apk (R8-shrunk; what the updater ships)
apps/android/build.sh --install    # build, then adb install on every phone/emulator (or: install.sh [apk])
DEVTOOL_SITE=http://10.0.2.2:7771 apps/android/build.sh   # emulator → Mac dev server (npm run dev, port 7771)
```

Site URL: one constant, `site` in `app/build.gradle.kts` (default `https://allinonedevtools.pages.dev`, the repo's
GitHub homepage), or `DEVTOOL_SITE` at build time. Cleartext HTTP is allowed only to `10.0.2.2` and `localhost`
(`res/xml/network_security_config.xml`). JDK 17, Android SDK and the Gradle cache live on
`/Volumes/External Storage/AppData` (`android-sdk`, `gradle`); the first build downloads dependencies (~10 min).
Both build types are signed with `~/.android/debug.keystore`, so debug/release/updated APKs install over each other.

## What it does

| | |
|---|---|
| Login survives restarts | cookies (incl. third-party, for Clerk's frontend API) + DOM storage on; `CookieManager.flush()` on pause/stop/page finish |
| Back | in-page history first, then moves the app to the background; works with Android 13+ predictive back |
| Links | same site and Clerk hosts stay in the app; every other link, `target=_blank`, `window.open`, `mailto:` goes to the browser |
| Pull to refresh | only when the page and any scroller under the finger are at the top |
| Offline | "Can't reach DevTools" screen on network errors and main-frame 404/5xx; auto-retries when the network returns |
| Theme | status bar / window colour follow the page background (light/dark) |
| Icon | adaptive (`res/drawable/ic_launcher_foreground.xml`, the favicon mark on `#09090B`) plus a themed monochrome layer |
| Updates | see below |

## Google sign-in (Clerk) — why it is special

Google answers `disallowed_useragent` inside embedded WebViews, so Google never loads in the app's WebView:

1. `AuthScript.kt` is injected on every page. It catches a tap on a Clerk Google button (`cl-socialButtons…__google`),
   creates the sign-in on the page's own Clerk client with `redirectUrl = devtools-app://auth`, and passes the
   Google URL to the app (`DevToolsApp.openAuth`), which opens it in **Chrome Custom Tabs**.
   A custom button can call `window.DevToolsAuth.signInWithOAuth('oauth_google')` instead.
2. After Google, Clerk redirects the tab to `devtools-app://auth?rotating_token_nonce=…`. The manifest
   intent-filter (`devtools-app://auth`, `singleTask`) brings the app forward; `MainActivity.onNewIntent` runs
   `__dtAuthFinish(url)`, which reloads that same sign-in with the nonce (no cookie from Chrome needed), handles the
   new-user transfer, calls `Clerk.setActive` and goes to `/`. This is the flow Clerk's Expo/native SDKs use.
3. Fallback: if a Google/OAuth URL still reaches the WebView as a main-frame navigation, it is diverted to a Custom Tab.

Email, password and passkey sign-in run inside the WebView unchanged.

**Clerk dashboard setup (required once):** allowlist the redirect URL `devtools-app://auth` (Native applications →
redirect URLs) and enable Google as a social connection. The flow assumes `@clerk/react` exposes `window.Clerk`
(it does) and Clerk's default `cl-socialButtons…` class names. Not yet exercised against a real Clerk instance.

## Updates

`apps/android/publish-update.sh "What changed"` bumps `apps/VERSION`, builds the release APK, writes
`public/app/DevTools.apk` and the `"android"` entry of `public/app/update.json` (other entries are preserved), commits
and pushes `main`. The app reads `<site>/app/update.json` at launch (then at most hourly), shows an "Update ready"
card on the home page, downloads the APK, verifies size + SHA-256 and hands it to `PackageInstaller`. The first time,
Android asks to allow installs from DevTools. Flags: `--keep-version`, `--no-push`, `--site URL`.
