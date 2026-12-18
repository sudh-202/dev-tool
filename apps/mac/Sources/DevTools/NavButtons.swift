import AppKit
import WebKit

/// Back, Forward and Home in the title bar, right after the window's red/yellow/green buttons.
@MainActor
final class NavButtons: NSTitlebarAccessoryViewController {
    private weak var web: WKWebView?
    private let back = NavButtons.button("chevron.left", label: "Back", tip: "Back (⌘[)")
    private let forward = NavButtons.button("chevron.right", label: "Forward", tip: "Forward (⌘])")
    private let home = NavButtons.button("house", label: "Home", tip: "Home (⇧⌘H)")
    private var watches: [NSKeyValueObservation] = []
    var onHome: (() -> Void)?

    init(web: WKWebView) {
        self.web = web
        super.init(nibName: nil, bundle: nil)
        layoutAttribute = .left
    }

    required init?(coder: NSCoder) { fatalError() }

    override func loadView() {
        back.target = self; back.action = #selector(goBack)
        forward.target = self; forward.action = #selector(goForward)
        home.target = self; home.action = #selector(goHome)
        let stack = NSStackView(views: [back, forward, home])
        stack.orientation = .horizontal
        stack.spacing = 2
        stack.edgeInsets = NSEdgeInsets(top: 0, left: 10, bottom: 0, right: 4)
        stack.setCustomSpacing(8, after: forward)
        let height = (NSWindow.frameRect(forContentRect: .zero, styleMask: [.titled]).height)
        stack.frame = NSRect(x: 0, y: 0, width: 108, height: max(height, 28))
        view = stack
        if let web {
            watches = [
                web.observe(\.canGoBack, options: [.initial, .new]) { [weak self] w, _ in
                    Task { @MainActor in self?.back.isEnabled = w.canGoBack }
                },
                web.observe(\.canGoForward, options: [.initial, .new]) { [weak self] w, _ in
                    Task { @MainActor in self?.forward.isEnabled = w.canGoForward }
                },
            ]
        }
    }

    @objc private func goBack() { web?.goBack() }
    @objc private func goForward() { web?.goForward() }
    @objc private func goHome() { onHome?() }

    private static func button(_ symbol: String, label: String, tip: String) -> NSButton {
        let image = NSImage(systemSymbolName: symbol, accessibilityDescription: label)!
            .withSymbolConfiguration(.init(pointSize: 13, weight: .semibold))!
        let b = NSButton(image: image, target: nil, action: nil)
        b.bezelStyle = .accessoryBarAction
        b.showsBorderOnlyWhileMouseInside = true
        b.isBordered = true
        b.contentTintColor = .secondaryLabelColor
        b.toolTip = tip
        b.setAccessibilityLabel(label)
        b.translatesAutoresizingMaskIntoConstraints = false
        NSLayoutConstraint.activate([
            b.widthAnchor.constraint(equalToConstant: 28),
            b.heightAnchor.constraint(equalToConstant: 22),
        ])
        return b
    }
}
