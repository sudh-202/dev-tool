import SwiftUI

struct ContentView: View {
    @StateObject private var web = WebViewModel()
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        ZStack(alignment: .top) {
            // Fills the area behind the status bar / home indicator so the edges never flash white.
            Color("LaunchBackground").ignoresSafeArea()

            // The web view respects the safe area (notch, Dynamic Island, home indicator)
            // and shrinks above the keyboard, so inputs stay visible.
            WebView(model: web)

            if web.isLoading && !web.isOffline {
                ProgressView(value: web.progress)
                    .progressViewStyle(.linear)
                    .tint(.accentColor)
                    .transition(.opacity)
            }

            if web.isOffline {
                OfflineView(retry: web.reload)
                    .transition(.opacity)
            }
        }
        .animation(.easeInOut(duration: 0.2), value: web.isOffline)
        .animation(.easeInOut(duration: 0.2), value: web.isLoading)
        .onOpenURL { web.handleIncoming(url: $0) }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active { web.refreshIfOfflineAndReachable() }
        }
    }
}
