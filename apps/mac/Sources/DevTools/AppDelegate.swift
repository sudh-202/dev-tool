import AppKit

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate {
    private var main: MainWindow?
    private var statusItem: NSStatusItem?

    func applicationWillFinishLaunching(_ notification: Notification) {
        // devtools://oauth-callback?... (the system browser finishing Google sign-in).
        NSAppleEventManager.shared().setEventHandler(self, andSelector: #selector(handleURL(_:reply:)),
                                                     forEventClass: AEEventClass(kInternetEventClass), andEventID: AEEventID(kAEGetURL))
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.mainMenu = makeMenu()
        makeStatusItem()
        let w = MainWindow()
        main = w
        w.showWindow(nil)
        NSApp.activate(ignoringOtherApps: true)
        Updater.shared.onChange = { [weak w] in w?.refreshBanner() }
        Updater.shared.start()
    }

    /// Closing the window keeps the app in the menu bar; the Dock icon or the menu bar item brings it back.
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        main?.show()
        return true
    }

    @objc private func handleURL(_ event: NSAppleEventDescriptor, reply: NSAppleEventDescriptor) {
        guard let raw = event.paramDescriptor(forKeyword: AEKeyword(keyDirectObject))?.stringValue,
              let url = URL(string: raw), url.scheme == Config.urlScheme else { return }
        main?.show()
        main?.oauth.deliver(url)
    }

    // MARK: Menu bar item

    private func makeStatusItem() {
        let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        if let button = item.button {
            let image = NSImage(systemSymbolName: "chevron.left.forwardslash.chevron.right", accessibilityDescription: "DevTools")
            image?.isTemplate = true
            button.image = image
            button.toolTip = "DevTools"
        }
        let m = NSMenu()
        func add(_ title: String, _ action: Selector, _ key: String = "") {
            let i = NSMenuItem(title: title, action: action, keyEquivalent: key)
            i.target = self
            m.addItem(i)
        }
        add("Open DevTools", #selector(showWindow(_:)))
        add("Home", #selector(goHome(_:)))
        add("Reload", #selector(reloadPage(_:)))
        m.addItem(.separator())
        add("Check for Updates…", #selector(checkForUpdates(_:)))
        m.addItem(.separator())
        let quit = NSMenuItem(title: "Quit DevTools", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "")
        m.addItem(quit)
        item.menu = m
        statusItem = item
    }

    // MARK: Menu actions

    @objc func showWindow(_ sender: Any?) { main?.show() }

    @objc func checkForUpdates(_ sender: Any?) {
        Task {
            let reached = await Updater.shared.check()
            if Updater.shared.available != nil {
                main?.showBannerAnywhere()
            } else {
                main?.show()
                let alert = NSAlert()
                alert.messageText = reached ? "DevTools is up to date" : "Couldn't check for updates"
                alert.informativeText = reached
                    ? "You have version \(Config.version) (\(Config.build)), the newest one."
                    : "The site could not be reached. Check your internet connection and try again."
                alert.runModal()
            }
        }
    }

    @objc func goHome(_ sender: Any?) { main?.show(); main?.open("/") }
    @objc func goBack(_ sender: Any?) { main?.web.goBack() }
    @objc func goForward(_ sender: Any?) { main?.web.goForward() }
    @objc func reloadPage(_ sender: Any?) { main?.reload() }
    @objc func zoomIn(_ sender: Any?) { main?.zoom(by: 0.1) }
    @objc func zoomOut(_ sender: Any?) { main?.zoom(by: -0.1) }
    @objc func actualSize(_ sender: Any?) { main?.zoom(by: nil) }
    @objc func openInBrowser(_ sender: Any?) { if let u = main?.web.url ?? Optional(Config.site) { NSWorkspace.shared.open(u) } }

    // MARK: Menu

    private func makeMenu() -> NSMenu {
        let bar = NSMenu()
        func item(_ title: String, _ action: Selector?, _ key: String = "", _ mods: NSEvent.ModifierFlags = .command) -> NSMenuItem {
            let i = NSMenuItem(title: title, action: action, keyEquivalent: key)
            i.keyEquivalentModifierMask = mods
            return i
        }
        func menu(_ title: String, _ items: [NSMenuItem]) -> NSMenu {
            let m = NSMenu(title: title)
            items.forEach(m.addItem)
            let holder = NSMenuItem()
            holder.submenu = m
            bar.addItem(holder)
            return m
        }

        _ = menu("DevTools", [
            item("About DevTools", #selector(NSApplication.orderFrontStandardAboutPanel(_:))),
            item("Check for Updates…", #selector(checkForUpdates(_:))),
            .separator(),
            item("Hide DevTools", #selector(NSApplication.hide(_:)), "h"),
            item("Hide Others", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option]),
            item("Show All", #selector(NSApplication.unhideAllApplications(_:))),
            .separator(),
            item("Quit DevTools", #selector(NSApplication.terminate(_:)), "q"),
        ])
        _ = menu("Edit", [
            item("Undo", Selector(("undo:")), "z"),
            item("Redo", Selector(("redo:")), "z", [.command, .shift]),
            .separator(),
            item("Cut", #selector(NSText.cut(_:)), "x"),
            item("Copy", #selector(NSText.copy(_:)), "c"),
            item("Paste", #selector(NSText.paste(_:)), "v"),
            item("Select All", #selector(NSText.selectAll(_:)), "a"),
        ])
        _ = menu("View", [
            item("Reload", #selector(reloadPage(_:)), "r"),
            .separator(),
            item("Actual Size", #selector(actualSize(_:)), "0"),
            item("Zoom In", #selector(zoomIn(_:)), "="),
            item("Zoom Out", #selector(zoomOut(_:)), "-"),
            .separator(),
            item("Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control]),
        ])
        _ = menu("Go", [
            item("Home", #selector(goHome(_:)), "h", [.command, .shift]),
            item("Back", #selector(goBack(_:)), "["),
            item("Forward", #selector(goForward(_:)), "]"),
            .separator(),
            item("Open in Browser", #selector(openInBrowser(_:)), "o", [.command, .shift]),
        ])
        let window = menu("Window", [
            item("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"),
            item("Zoom", #selector(NSWindow.performZoom(_:))),
            .separator(),
            item("Close Window", #selector(NSWindow.performClose(_:)), "w"),
        ])
        NSApp.windowsMenu = window
        return bar
    }
}
