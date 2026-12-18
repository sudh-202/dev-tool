import AppKit

/// The card at the bottom of the Home screen: "Update ready" with Update now, or "Updated to …" once after an
/// update. It only shows on Home, unless you asked for it from the menu (Check for Updates…).
@MainActor
final class UpdateBanner: NSVisualEffectView {
    private let icon = NSImageView()
    private let title = NSTextField(labelWithString: "")
    private let detail = NSTextField(wrappingLabelWithString: "")
    private let primary = NSButton(title: "", target: nil, action: nil)
    private let close = NSButton()
    private let spinner = NSProgressIndicator()

    var onPrimary: (() -> Void)?
    var onClose: (() -> Void)?

    override init(frame: NSRect) {
        super.init(frame: frame)
        material = .hudWindow
        blendingMode = .withinWindow
        state = .active
        appearance = NSAppearance(named: .darkAqua)
        wantsLayer = true
        layer?.cornerRadius = 16
        layer?.masksToBounds = true
        layer?.borderWidth = 1
        layer?.borderColor = NSColor.white.withAlphaComponent(0.08).cgColor

        icon.symbolConfiguration = .init(pointSize: 22, weight: .semibold)
        icon.contentTintColor = Config.accent
        icon.setContentHuggingPriority(.required, for: .horizontal)

        title.font = .systemFont(ofSize: 13.5, weight: .semibold)
        title.textColor = .white
        title.lineBreakMode = .byTruncatingTail
        detail.font = .systemFont(ofSize: 12)
        detail.textColor = NSColor.white.withAlphaComponent(0.65)
        detail.maximumNumberOfLines = 3
        detail.preferredMaxLayoutWidth = 280

        primary.bezelStyle = .rounded
        primary.controlSize = .large
        primary.keyEquivalent = ""
        primary.bezelColor = Config.accent
        primary.target = self
        primary.action = #selector(primaryTapped)
        primary.setContentHuggingPriority(.required, for: .horizontal)

        close.image = NSImage(systemSymbolName: "xmark", accessibilityDescription: "Close")
        close.isBordered = false
        close.contentTintColor = NSColor.white.withAlphaComponent(0.55)
        close.target = self
        close.action = #selector(closeTapped)
        close.setContentHuggingPriority(.required, for: .horizontal)

        spinner.style = .spinning
        spinner.controlSize = .small
        spinner.isDisplayedWhenStopped = false

        let text = NSStackView(views: [title, detail])
        text.orientation = .vertical
        text.alignment = .leading
        text.spacing = 3
        let row = NSStackView(views: [icon, text, spinner, primary, close])
        row.orientation = .horizontal
        row.alignment = .centerY
        row.spacing = 12
        row.edgeInsets = NSEdgeInsets(top: 14, left: 16, bottom: 14, right: 12)
        row.translatesAutoresizingMaskIntoConstraints = false
        addSubview(row)
        NSLayoutConstraint.activate([
            row.leadingAnchor.constraint(equalTo: leadingAnchor),
            row.trailingAnchor.constraint(equalTo: trailingAnchor),
            row.topAnchor.constraint(equalTo: topAnchor),
            row.bottomAnchor.constraint(equalTo: bottomAnchor),
        ])
    }

    required init?(coder: NSCoder) { fatalError() }

    struct Content {
        var symbol: String
        var title: String
        var detail: String
        var detailIsError = false
        var button: String?
        var busy = false
        var closable = true
    }

    func show(_ c: Content) {
        icon.image = NSImage(systemSymbolName: c.symbol, accessibilityDescription: nil)
        title.stringValue = c.title
        detail.stringValue = c.detail
        detail.isHidden = c.detail.isEmpty
        detail.textColor = c.detailIsError ? NSColor.systemRed : NSColor.white.withAlphaComponent(0.65)
        primary.title = c.button ?? ""
        primary.isHidden = c.button == nil
        close.isHidden = !c.closable
        if c.busy { spinner.startAnimation(nil) } else { spinner.stopAnimation(nil) }
    }

    @objc private func primaryTapped() { onPrimary?() }
    @objc private func closeTapped() { onClose?() }
}
