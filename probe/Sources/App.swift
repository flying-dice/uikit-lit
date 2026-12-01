import UIKit

/// UIKit probe: instantiates real UIKit components for every fixture in
/// harness/fixtures.json, dumps their view/layer trees, resolved colors, fonts,
/// materials and bezier paths to JSON, snapshots them, then exits.
/// Output directory: $PROBE_OUT (pass with SIMCTL_CHILD_PROBE_OUT).
@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let window = UIWindow(frame: UIScreen.main.bounds)
        let root = UIViewController()
        root.view.backgroundColor = .systemBackground
        window.rootViewController = root
        window.makeKeyAndVisible()
        self.window = window
        Task { @MainActor in
            if ProcessInfo.processInfo.environment["PROBE_BEHAVIOUR2"] != nil {
                let out = URL(fileURLWithPath: ProcessInfo.processInfo.environment["PROBE_OUT"] ?? NSTemporaryDirectory())
                await Behaviour2.run(window: window, root: root, out: out)
                exit(0)
            }
            let probe = Probe(window: window, root: root)
            await probe.run()
            print("[probe] finished")
            exit(0)
        }
        return true
    }
}
