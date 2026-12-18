import AppKit
import CryptoKit
import Foundation

/// The app updates itself from the site. apps/publish-update.sh puts a new build and public/app/update.json on
/// the site; this checks that file at launch and every 6 hours, the Home screen shows "Update ready", and
/// Update now swaps the app for the new one and reopens it. Your list, history and settings stay (they live in
/// the web view's storage, not in the app bundle).
@MainActor
final class Updater {
    static let shared = Updater()

    struct Release: Decodable {
        var versionCode: Int
        var versionName: String
        var url: String
        var size: Int
        var sha256: String
        var notes: String?
    }

    private struct Manifest: Decodable {
        var mac: Release?
    }

    enum Phase: Equatable { case idle, downloading, installing, failed(String) }

    /// A newer build than this one, when the site has one.
    private(set) var available: Release?
    /// Notes for the build that is running now (shown once after an update).
    private(set) var currentNotes: String?
    /// True for the first launch after an update.
    private(set) var justUpdated = false
    private(set) var phase: Phase = .idle { didSet { onChange?() } }
    var onChange: (() -> Void)?
    private var timer: Timer?

    func start() {
        let defaults = UserDefaults.standard
        let last = defaults.integer(forKey: "LastRunBuild")
        justUpdated = last > 0 && Config.build > last
        defaults.set(Config.build, forKey: "LastRunBuild")
        Task {
            await check()
            // `open -a DevTools --args --install-update` installs a ready update without a click (scripts, tests).
            if CommandLine.arguments.contains("--install-update"), available != nil { install() }
        }
        timer = Timer.scheduledTimer(withTimeInterval: 6 * 3600, repeats: true) { _ in
            Task { @MainActor in await Updater.shared.check() }
        }
    }

    /// Returns false when the site could not be reached.
    @discardableResult
    func check() async -> Bool {
        var req = URLRequest(url: Config.updates, timeoutInterval: 20)
        req.cachePolicy = .reloadIgnoringLocalAndRemoteCacheData
        guard let (data, resp) = try? await URLSession.shared.data(for: req),
              (resp as? HTTPURLResponse)?.statusCode == 200,
              let manifest = try? JSONDecoder().decode(Manifest.self, from: data) else { return false }
        let mac = manifest.mac
        if let mac, mac.versionCode == Config.build { currentNotes = mac.notes }
        available = (mac?.versionCode ?? 0) > Config.build ? mac : nil
        if phase != .idle, available == nil { phase = .idle }
        onChange?()
        return true
    }

    func dismissUpdated() {
        justUpdated = false
        onChange?()
    }

    func install() {
        guard let r = available, phase == .idle || phase.isFailed,
              let url = URL(string: r.url, relativeTo: Config.updates)?.absoluteURL else { return }
        phase = .downloading
        Task {
            do {
                var req = URLRequest(url: url, timeoutInterval: 300)
                req.cachePolicy = .reloadIgnoringLocalAndRemoteCacheData
                let (zip, resp) = try await URLSession.shared.data(for: req)
                guard (resp as? HTTPURLResponse)?.statusCode == 200 else { throw Self.err("The update file is missing on the site.") }
                let sha = SHA256.hash(data: zip).map { String(format: "%02x", $0) }.joined()
                guard zip.count == r.size, sha == r.sha256 else { throw Self.err("The download was damaged. Try again.") }
                phase = .installing
                try await Task.detached { try Self.swap(zip) }.value
                try? await Task.sleep(nanoseconds: 600_000_000)   // let "Installing…" show for a moment
                NSApp.terminate(nil)
            } catch {
                phase = .failed((error as NSError).localizedDescription)
            }
        }
    }

    /// Unzip, check the signature, then let a small script replace this app once it quits and open the new one.
    nonisolated private static func swap(_ zip: Data) throws {
        let fm = FileManager.default
        let work = fm.temporaryDirectory.appendingPathComponent("devtools-update-\(UUID().uuidString.prefix(8))")
        try fm.createDirectory(at: work, withIntermediateDirectories: true)
        let file = work.appendingPathComponent("update.zip")
        try zip.write(to: file)
        try run("/usr/bin/ditto", ["-x", "-k", file.path, work.appendingPathComponent("x").path])
        guard let app = fm.enumerator(at: work.appendingPathComponent("x"), includingPropertiesForKeys: nil)?
            .compactMap({ $0 as? URL }).first(where: { $0.lastPathComponent == "DevTools.app" }) else {
            throw err("The update has no app in it.")
        }
        try run("/usr/bin/codesign", ["--verify", "--deep", app.path])
        let dest = Bundle.main.bundleURL.resolvingSymlinksInPath().path
        let script = """
        while kill -0 \(ProcessInfo.processInfo.processIdentifier) 2>/dev/null; do sleep 0.3; done
        rm -rf "\(dest).old"
        mv "\(dest)" "\(dest).old" && /usr/bin/ditto "\(app.path)" "\(dest)" && rm -rf "\(dest).old" || mv "\(dest).old" "\(dest)"
        /usr/bin/xattr -dr com.apple.quarantine "\(dest)" 2>/dev/null
        open "\(dest)"
        rm -rf "\(work.path)"
        """
        let p = Process()
        p.executableURL = URL(fileURLWithPath: "/bin/zsh")
        p.arguments = ["-c", script]
        p.standardOutput = FileHandle.nullDevice
        p.standardError = FileHandle.nullDevice
        try p.run()   // keeps running after this app quits
    }

    nonisolated private static func run(_ tool: String, _ args: [String]) throws {
        let p = Process()
        p.executableURL = URL(fileURLWithPath: tool)
        p.arguments = args
        p.standardOutput = FileHandle.nullDevice
        p.standardError = FileHandle.nullDevice
        try p.run()
        p.waitUntilExit()
        if p.terminationStatus != 0 {
            throw err("The update could not be checked (\(URL(fileURLWithPath: tool).lastPathComponent)).")
        }
    }

    nonisolated private static func err(_ text: String) -> NSError {
        NSError(domain: "DevTools.Update", code: 1, userInfo: [NSLocalizedDescriptionKey: text])
    }
}

extension Updater.Phase {
    var isFailed: Bool { if case .failed = self { return true }; return false }
}
