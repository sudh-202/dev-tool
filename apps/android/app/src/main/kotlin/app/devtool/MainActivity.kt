package app.devtool

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.graphics.Color
import android.net.ConnectivityManager
import android.net.Network
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import android.window.OnBackInvokedDispatcher
import androidx.browser.customtabs.CustomTabsIntent
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import org.json.JSONObject
import kotlin.concurrent.thread

/**
 * DevTools for Android: the live site in a full-screen web view, plus what an app needs on top: a login that
 * survives restarts, the back button, pull to refresh, links to other sites in the browser, Google sign-in in
 * Chrome Custom Tabs (Google refuses OAuth inside web views), a "can't reach" screen, and self-update.
 */
class MainActivity : Activity() {
    companion object {
        /** The activity on screen, so the install receiver can report back. */
        var current: MainActivity? = null

        /** Android does not let an app reopen itself after an update, so say what happens. */
        const val INSTALLING = "Installing… Android closes DevTools to finish. Open it again from your home screen."

        /** Deep link the Custom Tab returns to: devtools-app://auth?rotating_token_nonce=… (see AndroidManifest). */
        const val AUTH_SCHEME = "devtools-app"
        const val AUTH_HOST = "auth"
    }

    private lateinit var root: FrameLayout
    private lateinit var refresh: SwipeRefreshLayout
    private lateinit var web: WebView
    private lateinit var card: UpdateCard
    private lateinit var offline: OfflineView
    private val main = Handler(Looper.getMainLooper())

    private lateinit var site: Uri
    private var pageColor = BG
    private var pageLight = false
    private var loadFailed = false
    private var lastUrl: String? = null
    @Volatile private var scrolledInside = false     // the page reports whether a scroller under the finger is not at its top
    private var pendingAuthReturn: String? = null   // a sign-in deep link that arrived before the page was ready

    private var onHome = true
    private var release: Release? = null
    private var currentNotes = ""
    private var justUpdated = false
    private var cardDismissed = false
    private var updateState: String? = null      // null idle, "Downloading 40%", "Installing…"
    private var updateError: String? = null
    private var lastCheck = 0L

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        site = Uri.parse(getString(R.string.site_url).trimEnd('/'))
        root = FrameLayout(this).apply { setBackgroundColor(BG) }
        web = WebView(this).apply { setBackgroundColor(BG) }
        refresh = SwipeRefreshLayout(this).apply {
            setColorSchemeColors(ACCENT)
            setOnRefreshListener { reload() }
            // Pull to refresh only from the very top: not while the page, or a list inside it, is scrolled down.
            setOnChildScrollUpCallback { _, _ -> web.scrollY > 0 || scrolledInside }
            addView(web, -1, -1)
        }
        offline = OfflineView(this)
        card = UpdateCard(this).apply { visibility = View.GONE }
        root.addView(refresh, FrameLayout.LayoutParams(-1, -1))
        root.addView(offline, FrameLayout.LayoutParams(-1, -1))
        root.addView(card, FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM).apply { setMargins(dp(12), 0, dp(12), dp(16)) })
        setContentView(root)
        edgeToEdge()
        getSharedPreferences("app", MODE_PRIVATE).getString("pageColor", null)?.let(::applyPageColor)

        if (0 != applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) WebView.setWebContentsDebuggingEnabled(true)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true                 // Clerk keeps its state in local storage and cookies
            setSupportMultipleWindows(true)          // target=_blank and window.open come to onCreateWindow
            javaScriptCanOpenWindowsAutomatically = true
            // Look like Chrome (no "wv") and tell the site it runs inside the app.
            userAgentString = userAgentString.replace("; wv)", ")").replace(" Version/4.0", "") +
                " DevToolsApp/${Updater.installed(this@MainActivity).second} (Android)"
        }
        // Persistent cookies: Clerk's session cookies live on its own (third-party) domain, so both must be accepted.
        CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(web, true)
        }
        web.addJavascriptInterface(Bridge(), "DevToolsApp")
        web.webViewClient = Client()
        web.webChromeClient = Chrome()
        web.setDownloadListener { url, _, _, _, _ -> openOutside(Uri.parse(url)) }

        offline.retry.setOnClickListener { retry() }
        card.primary.setOnClickListener { cardPrimary() }
        card.close.setOnClickListener { cardDismissed = true; justUpdated = false; refreshCard() }

        if (Build.VERSION.SDK_INT >= 33) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) { back() }
        }
        // Back online while the "can't reach" screen is up: try again by itself.
        (getSystemService(CONNECTIVITY_SERVICE) as ConnectivityManager).registerDefaultNetworkCallback(
            object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) { main.post { if (offline.visibility == View.VISIBLE) retry() } }
            },
        )

        val prefs = getSharedPreferences("app", MODE_PRIVATE)
        val build = Updater.installed(this).first
        val last = prefs.getLong("lastRunBuild", 0)
        justUpdated = last in 1 until build
        prefs.edit().putLong("lastRunBuild", build).apply()

        if (savedInstanceState != null) web.restoreState(savedInstanceState)
        handleIntent(intent)
        if (web.url == null) web.loadUrl(site.toString())
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIntent(intent)
    }

    /** The Custom Tab finished Google sign-in and sent us devtools-app://auth?…: finish the sign-in in the page. */
    private fun handleIntent(intent: Intent?) {
        val u = intent?.data ?: return
        if (u.scheme != AUTH_SCHEME || u.host != AUTH_HOST) return
        intent.data = null
        val url = u.toString()
        if (web.url?.let { isSite(Uri.parse(it)) } == true && !web.progressIsLoading()) runAuthReturn(url) else pendingAuthReturn = url
    }

    private fun WebView.progressIsLoading() = progress < 100

    private fun runAuthReturn(url: String) {
        pendingAuthReturn = null
        web.evaluateJavascript(AUTH_SCRIPT + "\nwindow.__dtAuthFinish(${JSONObject.quote(url)});", null)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onResume() {
        super.onResume()
        current = this
        web.onResume()
        // At launch, then at most once an hour while the app is used.
        if (System.currentTimeMillis() - lastCheck > 3_600_000) checkForUpdate()
        if (updateState == INSTALLING) { updateState = null; refreshCard() }
    }

    override fun onPause() {
        if (current === this) current = null
        web.onPause()
        CookieManager.getInstance().flush()          // write cookies to disk now, so the login survives the app being killed
        super.onPause()
    }

    override fun onStop() {
        CookieManager.getInstance().flush()
        super.onStop()
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }

    @Deprecated("Android 13+ uses the OnBackInvokedCallback registered in onCreate.")
    override fun onBackPressed() = back()

    private fun back() {
        when {
            offline.visibility == View.VISIBLE -> moveTaskToBack(true)
            web.canGoBack() -> web.goBack()
            else -> moveTaskToBack(true)   // keep the page as it was
        }
    }

    private fun reload() {
        refresh.postDelayed({ refresh.isRefreshing = false }, 4_000)   // never leave the spinner stuck
        if (offline.visibility == View.VISIBLE) retry() else web.reload()
    }

    private fun retry() {
        offline.visibility = View.GONE
        loadFailed = false
        val u = lastUrl
        if (u != null) web.loadUrl(u) else web.loadUrl(site.toString())
    }

    // ---- Window and insets ----

    private fun edgeToEdge() {
        if (Build.VERSION.SDK_INT < 30) return   // older Android keeps the bars outside the page (theme colours)
        window.setDecorFitsSystemWindows(false)
        @Suppress("DEPRECATION")
        if (Build.VERSION.SDK_INT < 35) { window.statusBarColor = Color.TRANSPARENT; window.navigationBarColor = Color.TRANSPARENT }
        root.setOnApplyWindowInsetsListener { v, insets ->
            val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
            val ime = insets.getInsets(WindowInsets.Type.ime())
            v.setPadding(bars.left, bars.top, bars.right, maxOf(bars.bottom, ime.bottom))
            insets
        }
    }

    // ---- Links ----

    private fun isSite(u: Uri): Boolean =
        u.scheme in setOf("http", "https") && u.host.equals(site.host, true) && u.port == site.port

    /** Clerk's own pages (its frontend API, an Account Portal) stay in the web view: sign-in email links, SSO callbacks. */
    private fun isAuthHost(u: Uri): Boolean {
        val h = u.host?.lowercase() ?: return false
        val siteRoot = site.host?.split('.')?.takeLast(2)?.joinToString(".")
        return h.endsWith(".clerk.accounts.dev") || h.endsWith(".accounts.dev") || h.endsWith(".clerk.com") ||
            h.endsWith(".lcl.dev") || h.endsWith(".lclclerk.com") ||
            ((h.startsWith("clerk.") || h.startsWith("accounts.")) && siteRoot != null && h.endsWith(siteRoot))
    }

    /** Pages that must not load in a web view: Google (disallowed_useragent) and other OAuth consent screens. */
    private fun isOAuthProvider(u: Uri): Boolean {
        val h = u.host?.lowercase() ?: return false
        return h == "accounts.google.com" || h.endsWith(".google.com") && (u.path ?: "").contains("/o/oauth2") ||
            h == "appleid.apple.com" || h == "login.microsoftonline.com" || (u.path ?: "").startsWith("/login/oauth") ||
            (u.path ?: "").contains("/oauth2/")
    }

    private fun openOutside(u: Uri) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (_: ActivityNotFoundException) {
        }
    }

    /** Sign-in with a provider that refuses web views: Chrome Custom Tabs, which return through devtools-app://auth. */
    private fun openCustomTab(u: Uri) {
        try {
            CustomTabsIntent.Builder().setShowTitle(true).build().launchUrl(this, u)
        } catch (_: Exception) {
            openOutside(u)
        }
    }

    /**
     * Main-frame navigation policy. Returns true when the web view must not load [u] itself.
     * The site and Clerk stay in the app; OAuth consent goes to a Custom Tab; everything else to the browser.
     */
    private fun route(u: Uri): Boolean {
        return when {
            isSite(u) || isAuthHost(u) -> false
            u.scheme == AUTH_SCHEME -> { handleIntent(Intent(Intent.ACTION_VIEW, u)); true }
            u.scheme == "about" || u.scheme == "blob" || u.scheme == "data" -> false
            isOAuthProvider(u) -> { openCustomTab(u); true }
            else -> { openOutside(u); true }   // other sites, mailto:, tel:, intent:
        }
    }

    // ---- Page colour (the site has Light, Dark and System themes) ----

    /** Reports the page background whenever it changes, so the window behind the page and the status-bar icons match. */
    private val themeScript = """
        (function () {
          if (window.__dtTheme || !window.DevToolsApp) return;
          window.__dtTheme = true;
          var c = document.createElement('canvas'); c.width = c.height = 1;
          var x = c.getContext('2d', { willReadFrequently: true });
          function rgb(col) {
            if (!col) return '';
            if (!/^(#|rgb|hsl)/.test(col)) col = 'hsl(' + col + ')';   // shadcn: --background: 240 10% 3.9%
            x.clearRect(0, 0, 1, 1); x.fillStyle = 'rgba(0,0,0,0)'; x.fillStyle = col; x.fillRect(0, 0, 1, 1);
            var d = x.getImageData(0, 0, 1, 1).data;
            return d[3] < 200 ? '' : d[0] + ',' + d[1] + ',' + d[2];
          }
          var last = '';
          function send() {
            var el = document.documentElement;
            var bg = rgb(getComputedStyle(el).backgroundColor) || rgb(getComputedStyle(document.body || el).backgroundColor) ||
                     rgb(getComputedStyle(el).getPropertyValue('--background').trim());
            if (!bg || bg === last) return;
            last = bg;
            window.DevToolsApp.theme(bg);
          }
          new MutationObserver(send).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] });
          if (document.body) new MutationObserver(send).observe(document.body, { attributes: true, attributeFilter: ['class', 'style'] });
          // Pull to refresh must not fire while a list inside the page is scrolled down.
          document.addEventListener('touchstart', function (e) {
            var n = e.target, inside = false;
            while (n && n.nodeType === 1) { if (n.scrollTop > 0) { inside = true; break; } n = n.parentElement; }
            window.DevToolsApp.scrolled(inside);
          }, { passive: true, capture: true });
          send();
        })();
    """.trimIndent()

    private inner class Bridge {
        @JavascriptInterface
        fun theme(rgb: String) {
            main.post {
                applyPageColor(rgb)
                getSharedPreferences("app", MODE_PRIVATE).edit().putString("pageColor", rgb).apply()
            }
        }

        @JavascriptInterface
        fun scrolled(inside: Boolean) { scrolledInside = inside }

        /** The page asks for a sign-in screen that must not run in a web view (see AUTH_SCRIPT). */
        @JavascriptInterface
        fun openAuth(url: String) {
            val u = Uri.parse(url)
            if (u.scheme == "https" || u.scheme == "http") main.post { openCustomTab(u) }
        }

        @JavascriptInterface
        fun authError(message: String) {
            main.post { Toast.makeText(this@MainActivity, "Sign-in didn't complete: $message", Toast.LENGTH_LONG).show() }
        }
    }

    /** "r,g,b" from the page: paint the window with it and pick status-bar icons that show on it. */
    private fun applyPageColor(rgb: String) {
        val p = rgb.split(',').mapNotNull { it.trim().toIntOrNull() }
        if (p.size != 3) return
        val color = Color.rgb(p[0], p[1], p[2])
        val light = 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2] > 150
        pageColor = color
        pageLight = light
        root.setBackgroundColor(color)
        web.setBackgroundColor(color)
        offline.tint(color, light)
        if (Build.VERSION.SDK_INT >= 30) {
            val mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
            window.insetsController?.setSystemBarsAppearance(if (light) mask else 0, mask)
        } else {
            @Suppress("DEPRECATION")
            window.statusBarColor = color
            @Suppress("DEPRECATION")
            window.navigationBarColor = color
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = if (light)
                View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR else 0
        }
    }

    private inner class Client : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean {
            if (!req.isForMainFrame) return false
            return route(req.url)
        }

        override fun onPageStarted(view: WebView, url: String?, favicon: android.graphics.Bitmap?) {
            loadFailed = false
            if (url != null && !url.startsWith("about:")) lastUrl = url
        }

        override fun onPageCommitVisible(view: WebView, url: String?) {
            view.evaluateJavascript(themeScript, null)
        }

        override fun onPageFinished(view: WebView, url: String?) {
            refresh.isRefreshing = false
            if (!loadFailed) offline.visibility = View.GONE
            view.evaluateJavascript(themeScript, null)
            view.evaluateJavascript(AUTH_SCRIPT, null)
            pendingAuthReturn?.let { if (!loadFailed && url?.let { u -> isSite(Uri.parse(u)) } == true) runAuthReturn(it) }
            CookieManager.getInstance().flush()
        }

        override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) {
            val u = url?.let(Uri::parse)
            onHome = u != null && isSite(u) && (u.path.isNullOrEmpty() || u.path == "/")
            refreshCard()
        }

        override fun onReceivedError(view: WebView, req: WebResourceRequest, error: WebResourceError) {
            if (req.isForMainFrame) showOffline("Can't reach DevTools", "Check your internet connection, then try again.")
        }

        override fun onReceivedHttpError(view: WebView, req: WebResourceRequest, response: WebResourceResponse) {
            // 5xx, or 404 on a site that always answers (a deployment that is down or gone).
            if (req.isForMainFrame && (response.statusCode >= 500 || response.statusCode == 404)) {
                showOffline("DevTools isn't available right now", "The site answered with an error (${response.statusCode}). Try again in a moment.")
            }
        }

        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            recreate()
            return true
        }
    }

    private fun showOffline(title: String, detail: String) {
        loadFailed = true
        refresh.isRefreshing = false
        offline.setMessage(title, detail)
        offline.visibility = View.VISIBLE
    }

    private inner class Chrome : WebChromeClient() {
        /** target=_blank and window.open: same-site links open here, everything else follows the same rules as links. */
        override fun onCreateWindow(view: WebView, isDialog: Boolean, isUserGesture: Boolean, resultMsg: android.os.Message): Boolean {
            val temp = WebView(this@MainActivity)
            temp.webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(v: WebView, req: WebResourceRequest): Boolean = handle(v, req.url)
                override fun onPageStarted(v: WebView, url: String?, favicon: android.graphics.Bitmap?) {
                    if (url != null) handle(v, Uri.parse(url))
                }

                private fun handle(v: WebView, u: Uri): Boolean {
                    if (u.scheme == "about") return false
                    if (isSite(u)) main.post { web.loadUrl(u.toString()) } else route(u)
                    v.stopLoading()
                    main.post { v.destroy() }
                    return true
                }
            }
            (resultMsg.obj as WebView.WebViewTransport).webView = temp
            resultMsg.sendToTarget()
            return true
        }
    }

    // ---- Updates ----

    private fun checkForUpdate() {
        lastCheck = System.currentTimeMillis()
        val installed = Updater.installed(this).first
        thread {
            val r = Updater.fetch(this) ?: return@thread
            main.post {
                if (r.versionCode == installed) currentNotes = r.notes
                release = if (r.versionCode > installed) r else null
                refreshCard()
            }
        }
    }

    private fun refreshCard() {
        val r = release
        val busy = updateState != null
        when {
            r != null && (busy || updateError != null || (onHome && !cardDismissed)) -> {
                val name = "DevTools ${r.versionName}"
                when {
                    busy -> card.show("Updating to $name", updateState!!, null, busy = true, closable = false)
                    updateError != null -> card.show("The update didn't install", updateError!!, "Try again", error = true)
                    else -> card.show("Update ready: $name", r.notes.ifEmpty { "A new version of the app is ready." }, "Update now")
                }
                card.visibility = View.VISIBLE
            }
            justUpdated && onHome -> {
                card.show(
                    "Updated to DevTools ${Updater.installed(this).second}",
                    currentNotes.ifEmpty { "You're on the newest version of the app." }, "OK",
                )
                card.visibility = View.VISIBLE
            }
            else -> card.visibility = View.GONE
        }
    }

    private fun cardPrimary() {
        val r = release
        if (r == null) { justUpdated = false; refreshCard(); return }
        if (updateState != null) return
        // Android asks once to let DevTools install apps; after that, Update now just works.
        if (Build.VERSION.SDK_INT >= 26 && !packageManager.canRequestPackageInstalls()) {
            updateError = "Turn on \"Allow from this source\" on the next screen, then come back to DevTools and update again."
            refreshCard()
            try {
                startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName")))
            } catch (_: ActivityNotFoundException) {
            }
            return
        }
        updateError = null
        updateState = "Downloading 0%"
        refreshCard()
        thread {
            val error = Updater.run(this, r) { pct -> main.post { if (updateState != null) { updateState = "Downloading $pct%"; refreshCard() } } }
            main.post {
                if (error != null) { updateState = null; updateError = error } else updateState = INSTALLING
                refreshCard()
            }
        }
    }

    /** From the install receiver: cancelled (null) or failed (a plain line). */
    fun updateStopped(error: String?) {
        updateState = null
        updateError = error
        refreshCard()
    }
}
