import AppKit

/// Where the app points. The ONE place the site URL lives is `defaultSite` below (build.sh can override it
/// through DEVTOOLS_SITE, which is baked into Info.plist). For testing against the dev server:
///   defaults write in.sudh.devtools SiteURL http://localhost:7771
///   defaults delete in.sudh.devtools SiteURL        (back to the live site)
/// The update file is <site>/app/update.json unless UpdateURL is set the same way.
enum Config {
    /// The deployed site. (dev server: http://localhost:7771)
    static let defaultSite = "https://allinonedevtools.pages.dev"
    /// Custom URL scheme the OAuth round-trip returns through: devtools://oauth-callback?...
    static let urlScheme = "devtools"

    private static func info(_ key: String) -> String? {
        (Bundle.main.object(forInfoDictionaryKey: key) as? String).flatMap { $0.isEmpty ? nil : $0 }
    }

    static var site: URL {
        let raw = UserDefaults.standard.string(forKey: "SiteURL") ?? info("DevToolsSiteURL") ?? defaultSite
        return URL(string: raw.hasSuffix("/") ? String(raw.dropLast()) : raw)!
    }

    static var updates: URL {
        if let raw = UserDefaults.standard.string(forKey: "UpdateURL"), let url = URL(string: raw) { return url }
        return site.appendingPathComponent("app/update.json")
    }

    /// Build number: only ever goes up, so the updater can tell newer from older.
    static var build: Int { Int(info("CFBundleVersion") ?? "") ?? 0 }
    static var version: String { info("CFBundleShortVersionString") ?? "1.0" }

    /// Same site: host and port match.
    static func isSite(_ url: URL) -> Bool {
        url.host?.lowercased() == site.host?.lowercased() && url.port == site.port
    }

    /// Hosts of the sign-in service (Clerk) that must load inside the window: the site's own Clerk
    /// frontend API (clerk.<domain>, *.clerk.accounts.dev, *.clerk.com) and challenge/captcha frames.
    static func isAuthHost(_ url: URL) -> Bool {
        guard let h = url.host?.lowercased() else { return false }
        return h.hasPrefix("clerk.") || h.hasSuffix(".clerk.accounts.dev") || h.hasSuffix(".clerk.com")
            || h.hasSuffix(".accounts.dev") || h == "challenges.cloudflare.com"
            || h.hasSuffix(".neon.tech")                       // Neon Auth, until the Clerk switch is live
            || (h.hasPrefix("accounts.") && !isEmbeddedBlockedOAuth(url))   // Clerk account portal
    }

    /// Google (and other IdPs) refuse to sign in inside an embedded web view: those go to the system.
    static func isEmbeddedBlockedOAuth(_ url: URL) -> Bool {
        guard let h = url.host?.lowercased() else { return false }
        return h == "accounts.google.com" || h.hasSuffix(".accounts.google.com")
    }

    static let background = NSColor(srgbRed: 10 / 255, green: 10 / 255, blue: 12 / 255, alpha: 1)
    static let accent = NSColor(srgbRed: 0, green: 125 / 255, blue: 252 / 255, alpha: 1)
}
