import Foundation

enum AppConfig {
    /// The one place to point the app at a site.
    /// - Simulator + local dev server (`npm run dev`, port 7771): "http://localhost:7771"
    /// - Production: the deployed URL, e.g. "https://your-devtool.vercel.app"
    static let siteURLString = "http://localhost:7771"

    static var siteURL: URL { URL(string: siteURLString)! }

    /// Custom URL scheme used by ASWebAuthenticationSession for Google sign-in.
    /// Must match CFBundleURLSchemes in Info.plist and the redirect URL allow-listed in the Clerk dashboard.
    static let authCallbackScheme = "devtool"
    static var authCallbackURL: String { "\(authCallbackScheme)://sso-callback" }

    /// Hosts whose pages may load inside the web view (in addition to the site itself).
    /// Everything else tapped as a link opens in Safari.
    static let trustedHostSuffixes = ["clerk.com", "clerk.accounts.dev", "clerk.dev", "accountsclerk.com"]

    static func isInternal(host: String?) -> Bool {
        guard let host = host?.lowercased() else { return false }
        guard let siteHost = siteURL.host?.lowercased() else { return false }
        if host == siteHost || host.hasSuffix("." + siteHost) { return true }
        // Clerk frontend API / hosted account pages (e.g. clerk.<your-domain>, accounts.<your-domain>)
        let siteRoot = siteHost.split(separator: ".").suffix(2).joined(separator: ".")
        if host == "clerk." + siteRoot || host == "accounts." + siteRoot { return true }
        return trustedHostSuffixes.contains { host == $0 || host.hasSuffix("." + $0) }
    }
}
