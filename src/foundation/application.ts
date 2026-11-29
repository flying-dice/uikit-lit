/**
 * App and scene lifecycle notifications (UIApplication.h, UIScene.h), posted to NotificationCenter.default.
 *
 *   NotificationCenter.default.addObserver(this, { selector: this.sceneDidEnterBackground, name: UIScene.didEnterBackgroundNotification });
 *
 * The page is the app and its one scene: when the document becomes hidden (another tab, minimise, page close) the kit
 * posts UIScene.didEnterBackgroundNotification then UIApplication.didEnterBackgroundNotification, and the
 * willEnterForeground pair when it becomes visible again. A host that runs several apps in one page (the simulator)
 * posts the scene notifications itself, with the backgrounded app as the object (postSceneLifecycle).
 * Write unsaved work in didEnterBackground: browsers may discard a hidden page without further warning.
 */
import { NotificationCenter, NSNotification } from './notification-center.js';

export type UIApplicationState = 'active' | 'inactive' | 'background';

export class UIApplication {
  /** UIApplication.shared */
  static readonly shared = new UIApplication();
  static readonly didEnterBackgroundNotification = NSNotification.Name('UIApplicationDidEnterBackgroundNotification');
  static readonly willEnterForegroundNotification = NSNotification.Name('UIApplicationWillEnterForegroundNotification');
  static readonly didBecomeActiveNotification = NSNotification.Name('UIApplicationDidBecomeActiveNotification');
  static readonly willResignActiveNotification = NSNotification.Name('UIApplicationWillResignActiveNotification');
  /** UIApplication.applicationState */
  get applicationState(): UIApplicationState {
    return typeof document !== 'undefined' && document.visibilityState === 'hidden' ? 'background' : 'active';
  }
}

export class UIScene {
  static readonly didEnterBackgroundNotification = NSNotification.Name('UISceneDidEnterBackgroundNotification');
  static readonly willEnterForegroundNotification = NSNotification.Name('UISceneWillEnterForegroundNotification');
  static readonly didActivateNotification = NSNotification.Name('UISceneDidActivateNotification');
  static readonly willDeactivateNotification = NSNotification.Name('UISceneWillDeactivateNotification');
}

/**
 * Posts a scene's lifecycle notifications for a host that runs several apps in one page (the simulator's home
 * gesture backgrounds one app while the page stays visible). `object` identifies the scene, e.g. the app's root view.
 */
export function postSceneLifecycle(state: 'background' | 'foreground', object: unknown = null) {
  const center = NotificationCenter.default;
  if (state === 'background') {
    center.post({ name: UIScene.willDeactivateNotification, object });
    center.post({ name: UIScene.didEnterBackgroundNotification, object });
  } else {
    center.post({ name: UIScene.willEnterForegroundNotification, object });
    center.post({ name: UIScene.didActivateNotification, object });
  }
}

let installed = false;
function installPageLifecycle() {
  if (installed || typeof document === 'undefined' || typeof window === 'undefined' || typeof document.addEventListener !== 'function') return;
  installed = true;
  const center = NotificationCenter.default;
  let background = document.visibilityState === 'hidden';
  const enterBackground = () => {
    if (background) return;
    background = true;
    center.post({ name: UIApplication.willResignActiveNotification, object: UIApplication.shared });
    postSceneLifecycle('background');
    center.post({ name: UIApplication.didEnterBackgroundNotification, object: UIApplication.shared });
  };
  const enterForeground = () => {
    if (!background) return;
    background = false;
    center.post({ name: UIApplication.willEnterForegroundNotification, object: UIApplication.shared });
    postSceneLifecycle('foreground');
    center.post({ name: UIApplication.didBecomeActiveNotification, object: UIApplication.shared });
  };
  document.addEventListener('visibilitychange', () => (document.visibilityState === 'hidden' ? enterBackground() : enterForeground()));
  // pagehide fires on navigation and close, sometimes without a visibilitychange first.
  window.addEventListener('pagehide', enterBackground);
}
installPageLifecycle();
