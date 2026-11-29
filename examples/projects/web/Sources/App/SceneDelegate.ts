import { NotificationCenter, UIColor, UIScene, type NSNotification, type UIView } from 'uikit-lit';
import { Store } from '../Store/Store.js';
import { LaunchRoute } from './LaunchRoute.js';
import { RootTabBarController } from './RootTabBarController.js';

/**
 * The scene's delegate. The host (the simulator) owns the window, so connecting builds the root view controller and
 * returns it for the host to show; the window settings apply once the root is in its window.
 */
export class SceneDelegate {
  window: UIView | null = null;

  /** scene(_:willConnectTo:options:) */
  sceneWillConnect(): RootTabBarController {
    LaunchRoute.prepareStore();
    const root = new RootTabBarController();
    // D17: the app tint is systemBlue (Swift sets it on the window, which the host owns here).
    root.tintColor = UIColor.systemBlue;
    void root.updateComplete.then(() => {
      this.window = root.window;
      // §4.1.7: one undo manager per window scene, 50 levels.
      const undoManager = root.undoManager;
      if (undoManager) undoManager.levelsOfUndo = 50;
    });
    // UIKit calls sceneDidEnterBackground(_:) itself; here the delegate observes the scene notification UIKit also posts.
    NotificationCenter.default.addObserver(this, { selector: this.sceneDidEnterBackground, name: UIScene.didEnterBackgroundNotification });
    LaunchRoute.apply(root);
    return root;
  }

  sceneDidEnterBackground(_notification: NSNotification) {
    Store.shared.flush();
  }
}
