import AppKit

@main
@MainActor
enum DevToolsApp {
    /// NSApplication holds its delegate weakly; this keeps it alive.
    static let delegate = AppDelegate()

    static func main() {
        let app = NSApplication.shared
        app.delegate = delegate
        app.setActivationPolicy(.regular)
        app.run()
    }
}
