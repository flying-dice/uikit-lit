import UIKit

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }
        LaunchRoute.prepareStore()
        let window = UIWindow(windowScene: windowScene)
        // D17: the app tint is systemBlue.
        window.tintColor = .systemBlue
        let root = RootTabBarController()
        window.rootViewController = root
        window.makeKeyAndVisible()
        // §4.1.7: one undo manager per window scene, 50 levels.
        window.undoManager?.levelsOfUndo = 50
        self.window = window
        LaunchRoute.apply(to: root)
    }

    func sceneDidEnterBackground(_ scene: UIScene) {
        Store.shared.flush()
    }
}
