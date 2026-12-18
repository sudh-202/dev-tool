import AppKit
import WebKit

/// The window: the live site in a web view, the update card on Home, and a "can't reach" screen when offline.
@MainActor
final class MainWindow: NSWindowController, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate, NSWindowDelegate {
    let web: WKWebView
    let oauth = OAuthBridge()
    private let bridge = BridgeMessages()
    private let banner = UpdateBanner()
    private let offline = OfflineView()
    private var urlWatch: NSKeyValueObservation?
    /// Hidden with ✕ until the next launch (or until you choose Check for Updates…).
    private var bannerDismissed = false
    private var bannerForced = false
    private var downloadTargets: [ObjectIdentifier: URL] = [:]

    init() {
        let config = WKWebViewConfiguration()
        // Cookies and local storage persist on disk, so the Clerk login survives restarts and updates.
        config.websiteDataStore = .default()
        config.preferences.isElementFullscreenEnabled = true
        // Look like Safari (Google and Clerk's bot checks reject odd agents), and tell the site it is the app.
        config.applicationNameForUserAgent = "Version/18.0 Safari/605.1.15 DevToolsApp/\(Config.version) (Mac)"
        let theme = ThemeMessages()
        config.userContentController.add(theme, name: "devtoolsTheme")
        config.userContentController.addUserScript(
            WKUserScript(source: Self.themeScript, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        config.userContentController.add(bridge, name: OAuthBridge.handlerName)
        config.userContentController.addUserScript(OAuthBridge.userScript)
        web = WKWebView(frame: .zero, configuration: config)
        web.allowsBackForwardNavigationGestures = true
        web.setValue(false, forKey: "drawsBackground")
        web.underPageBackgroundColor = Config.background
        if #available(macOS 13.3, *) { web.isInspectable = true }

        let window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 1320, height: 840),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered, defer: false
        )
        window.title = "DevTools"
        window.titleVisibility = .hidden
        window.titlebarAppearsTransparent = true
        window.backgroundColor = Config.background
        window.minSize = NSSize(width: 820, height: 560)
        window.tabbingMode = .disallowed
        window.isReleasedWhenClosed = false
        window.center()
        window.setFrameAutosaveName("Main")
        super.init(window: window)

        let root = NSView()
        root.wantsLayer = true
        root.layer?.backgroundColor = Config.background.cgColor
        window.contentView = root
        for v in [web, offline, banner] as [NSView] {
            v.translatesAutoresizingMaskIntoConstraints = false
            root.addSubview(v)
        }
        NSLayoutConstraint.activate([
            web.leadingAnchor.constraint(equalTo: root.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: root.trailingAnchor),
            web.topAnchor.constraint(equalTo: root.topAnchor),
            web.bottomAnchor.constraint(equalTo: root.bottomAnchor),
            offline.leadingAnchor.constraint(equalTo: root.leadingAnchor),
            offline.trailingAnchor.constraint(equalTo: root.trailingAnchor),
            offline.topAnchor.constraint(equalTo: root.topAnchor),
            offline.bottomAnchor.constraint(equalTo: root.bottomAnchor),
            banner.centerXAnchor.constraint(equalTo: root.centerXAnchor),
            banner.bottomAnchor.constraint(equalTo: root.bottomAnchor, constant: -28),
            banner.widthAnchor.constraint(equalToConstant: 500),
        ])
        offline.isHidden = true
        offline.onRetry = { [weak self] in self?.reload() }
        banner.isHidden = true
        banner.onPrimary = { [weak self] in self?.bannerPrimary() }
        banner.onClose = { [weak self] in self?.bannerClose() }

        theme.owner = self
        bridge.oauth = oauth
        oauth.web = web
        oauth.window = window
        let nav = NavButtons(web: web)
        nav.onHome = { [weak self] in self?.open("/") }
        window.addTitlebarAccessoryViewController(nav)
        window.delegate = self
        if let saved = UserDefaults.standard.string(forKey: "PageColor") { applyPageColor(saved) }
        web.navigationDelegate = self
        web.uiDelegate = self
        urlWatch = web.observe(\.url, options: [.new]) { [weak self] _, _ in
            Task { @MainActor in self?.refreshBanner() }
        }
        web.load(URLRequest(url: Config.site))
    }

    required init?(coder: NSCoder) { fatalError() }

    // MARK: Navigation helpers

    func open(_ path: String) {
        web.load(URLRequest(url: URL(string: path, relativeTo: Config.site)!.absoluteURL))
    }

    func reload() {
        let wasOffline = !offline.isHidden
        offline.isHidden = true
        if web.url == nil || wasOffline { web.load(URLRequest(url: web.url ?? Config.site)) } else { web.reload() }
    }

    func zoom(by step: Double?) {
        guard let step else { web.pageZoom = 1; return }
        web.pageZoom = min(2, max(0.5, web.pageZoom + step))
    }

    func show() {
        window?.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    // MARK: Theme

    /// Reports the page colour ("r,g,b") now and whenever the theme changes (the site's `--background` is a
    /// shadcn "H S% L%" triplet).
    private static let themeScript = """
    (function () {
      if (window.__devtoolsTheme) return;
      window.__devtoolsTheme = true;
      var c = document.createElement('canvas'); c.width = c.height = 1;
      var x = c.getContext('2d', { willReadFrequently: true });
      function rgb(col) {
        x.clearRect(0, 0, 1, 1); x.fillStyle = 'rgba(0,0,0,0)'; x.fillStyle = col; x.fillRect(0, 0, 1, 1);
        var d = x.getImageData(0, 0, 1, 1).data;
        return d[3] < 200 ? '' : d[0] + ',' + d[1] + ',' + d[2];
      }
      var last = '';
      function send() {
        var el = document.documentElement;
        // The colour actually painted at the top edge of the page (first opaque background going up from there),
        // else the site's `--background` ("H S% L%" triplet).
        var bg = '', n = document.elementFromPoint(Math.floor(innerWidth / 2), 1);
        while (!bg && n && n.nodeType === 1) { bg = rgb(getComputedStyle(n).backgroundColor); n = n.parentElement; }
        if (!bg) {
          var v = getComputedStyle(el).getPropertyValue('--background').trim();
          bg = v && (rgb(v) || rgb('hsl(' + v + ')'));
        }
        if (!bg || bg === last) return;
        last = bg;
        window.webkit.messageHandlers.devtoolsTheme.postMessage(bg);
      }
      new MutationObserver(send).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] });
      send();
      window.addEventListener('load', send);
      [300, 1000, 2500].forEach(function (t) { setTimeout(send, t); });   // the app's CSS can arrive after this script
    })();
    """

    /// Paint the title bar and window with the page colour; light pages get the light window chrome.
    func applyPageColor(_ rgb: String) {
        let p = rgb.split(separator: ",").compactMap { Double($0.trimmingCharacters(in: .whitespaces)) }
        guard p.count == 3, let window else { return }
        let color = NSColor(srgbRed: p[0] / 255, green: p[1] / 255, blue: p[2] / 255, alpha: 1)
        let light = 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2] > 150
        window.backgroundColor = color
        window.appearance = NSAppearance(named: light ? .aqua : .darkAqua)
        window.contentView?.layer?.backgroundColor = color.cgColor
        web.underPageBackgroundColor = color
        UserDefaults.standard.set(rgb, forKey: "PageColor")
    }

    // MARK: Update card

    private var onHome: Bool {
        guard let url = web.url, Config.isSite(url) else { return false }
        return url.path.isEmpty || url.path == "/"
    }

    func showBannerAnywhere() {
        bannerDismissed = false
        bannerForced = true
        show()
        refreshBanner()
    }

    func refreshBanner() {
        let u = Updater.shared
        let busy = u.phase != .idle
        var content: UpdateBanner.Content?
        if let r = u.available, (!bannerDismissed && (onHome || bannerForced)) || busy {
            let name = "DevTools \(r.versionName)"
            switch u.phase {
            case .idle:
                content = .init(symbol: "arrow.down.circle.fill", title: "Update ready: \(name)",
                                detail: r.notes ?? "A new version of the Mac app is ready.", button: "Update now")
            case .downloading:
                content = .init(symbol: "arrow.down.circle.fill", title: "Downloading \(name)…",
                                detail: "This takes a few seconds.", busy: true, closable: false)
            case .installing:
                content = .init(symbol: "arrow.triangle.2.circlepath.circle.fill", title: "Installing \(name)…",
                                detail: "DevTools will close and open again.", busy: true, closable: false)
            case .failed(let why):
                content = .init(symbol: "exclamationmark.circle.fill", title: "The update didn't install",
                                detail: why, detailIsError: true, button: "Try again")
            }
        } else if u.justUpdated, onHome {
            content = .init(symbol: "checkmark.circle.fill", title: "Updated to DevTools \(Config.version)",
                            detail: u.currentNotes ?? "You're on the newest version of the Mac app.", button: "OK")
        }
        if let content { banner.show(content) }
        let hide = content == nil
        guard banner.isHidden != hide else { return }
        if hide {
            NSAnimationContext.runAnimationGroup({ ctx in
                ctx.duration = 0.18
                banner.animator().alphaValue = 0
            }, completionHandler: { [weak self] in
                Task { @MainActor in if self?.banner.alphaValue == 0 { self?.banner.isHidden = true } }
            })
        } else {
            banner.alphaValue = 0
            banner.isHidden = false
            NSAnimationContext.runAnimationGroup { ctx in
                ctx.duration = 0.25
                banner.animator().alphaValue = 1
            }
        }
    }

    private func bannerPrimary() {
        let u = Updater.shared
        if u.available != nil { u.install() } else { u.dismissUpdated() }
    }

    private func bannerClose() {
        let u = Updater.shared
        if u.available == nil { u.dismissUpdated() }
        bannerDismissed = true
        bannerForced = false
        refreshBanner()
    }

    // MARK: WKNavigationDelegate

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if action.shouldPerformDownload { decisionHandler(.download); return }
        guard action.targetFrame?.isMainFrame == true else { decisionHandler(.allow); return }
        // Google sign-in: never inside the web view (disallowed_useragent). Run it in the system browser stack.
        if Config.isEmbeddedBlockedOAuth(url) {
            oauth.start(url)
            decisionHandler(.cancel)
            return
        }
        // The OAuth round-trip returning through the URL scheme (e.g. from a redirect inside the window).
        if url.scheme == Config.urlScheme {
            oauth.deliver(url)
            decisionHandler(.cancel)
            return
        }
        if Config.isSite(url) || Config.isAuthHost(url) || ["about", "blob", "data"].contains(url.scheme ?? "") {
            decisionHandler(.allow)
            return
        }
        // Everything else a link on the page leads to opens in the default browser.
        if action.navigationType == .linkActivated || action.navigationType == .other,
           ["http", "https", "mailto"].contains(url.scheme ?? "") {
            NSWorkspace.shared.open(url)
        }
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
                 decisionHandler: @escaping @MainActor (WKNavigationResponsePolicy) -> Void) {
        if response.isForMainFrame, !response.canShowMIMEType { decisionHandler(.download); return }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { offline.isHidden = true }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        let e = error as NSError
        // Cancelled loads (a new click before the last one finished, or one we stopped) are not failures.
        if e.domain == NSURLErrorDomain, e.code == NSURLErrorCancelled { return }
        if e.domain == "WebKitErrorDomain", e.code == 102 || e.code == 101 { return }
        offline.isHidden = false
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }

    // MARK: Downloads (exports, blobs) go to ~/Downloads

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String,
                  completionHandler: @escaping @MainActor (URL?) -> Void) {
        let fm = FileManager.default
        let dir = fm.urls(for: .downloadsDirectory, in: .userDomainMask).first ?? fm.temporaryDirectory
        let base = (suggestedFilename as NSString).deletingPathExtension, ext = (suggestedFilename as NSString).pathExtension
        var dest = dir.appendingPathComponent(suggestedFilename), n = 1
        while fm.fileExists(atPath: dest.path) {
            dest = dir.appendingPathComponent(ext.isEmpty ? "\(base) \(n)" : "\(base) \(n).\(ext)"); n += 1
        }
        downloadTargets[ObjectIdentifier(download)] = dest
        completionHandler(dest)
    }

    func downloadDidFinish(_ download: WKDownload) {
        if let url = downloadTargets.removeValue(forKey: ObjectIdentifier(download)) {
            NSWorkspace.shared.activateFileViewerSelecting([url])
        }
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        downloadTargets.removeValue(forKey: ObjectIdentifier(download))
    }

    // MARK: WKUIDelegate

    /// New windows: Google sign-in goes to the system browser stack, the site's own links stay in this window,
    /// other sites open in your browser.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        guard let url = action.request.url, ["http", "https"].contains(url.scheme ?? "") else { return nil }
        if Config.isEmbeddedBlockedOAuth(url) { oauth.start(url) }
        else if Config.isSite(url) || Config.isAuthHost(url) { webView.load(action.request) }
        else { NSWorkspace.shared.open(url) }
        return nil
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor () -> Void) {
        guard let window else { completionHandler(); return }
        let alert = NSAlert()
        alert.messageText = message
        alert.beginSheetModal(for: window) { _ in completionHandler() }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor (Bool) -> Void) {
        guard let window else { completionHandler(false); return }
        let alert = NSAlert()
        alert.messageText = message
        alert.addButton(withTitle: "OK")
        alert.addButton(withTitle: "Cancel")
        alert.beginSheetModal(for: window) { completionHandler($0 == .alertFirstButtonReturn) }
    }

    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping @MainActor ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = parameters.allowsDirectories
        guard let window else { completionHandler(nil); return }
        panel.beginSheetModal(for: window) { completionHandler($0 == .OK ? panel.urls : nil) }
    }
}

/// Receives the page colour from themeScript (main frame only).
@MainActor
final class ThemeMessages: NSObject, WKScriptMessageHandler {
    weak var owner: MainWindow?

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let rgb = message.body as? String else { return }
        owner?.applyPageColor(rgb)
    }
}

/// Shown when the site can't be reached.
@MainActor
final class OfflineView: NSView {
    var onRetry: (() -> Void)?

    override init(frame: NSRect) {
        super.init(frame: frame)
        wantsLayer = true
        layer?.backgroundColor = Config.background.cgColor
        let icon = NSImageView(image: NSImage(systemSymbolName: "wifi.exclamationmark", accessibilityDescription: nil)!)
        icon.symbolConfiguration = .init(pointSize: 40, weight: .regular)
        icon.contentTintColor = Config.accent
        let title = NSTextField(labelWithString: "Can't reach DevTools")
        title.font = .systemFont(ofSize: 20, weight: .semibold)
        title.textColor = .white
        let detail = NSTextField(labelWithString: "Check your internet connection, then try again.")
        detail.font = .systemFont(ofSize: 13)
        detail.textColor = NSColor.white.withAlphaComponent(0.6)
        let retry = NSButton(title: "Try again", target: self, action: #selector(retryTapped))
        retry.bezelStyle = .rounded
        retry.controlSize = .large
        retry.bezelColor = Config.accent
        let stack = NSStackView(views: [icon, title, detail, retry])
        stack.orientation = .vertical
        stack.spacing = 12
        stack.setCustomSpacing(20, after: detail)
        stack.translatesAutoresizingMaskIntoConstraints = false
        addSubview(stack)
        NSLayoutConstraint.activate([
            stack.centerXAnchor.constraint(equalTo: centerXAnchor),
            stack.centerYAnchor.constraint(equalTo: centerYAnchor),
        ])
    }

    required init?(coder: NSCoder) { fatalError() }

    @objc private func retryTapped() { onRetry?() }
}
