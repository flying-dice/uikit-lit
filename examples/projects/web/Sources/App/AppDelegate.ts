import { SceneDelegate } from './SceneDelegate.js';

/**
 * The app delegate. UIKit's `@main` creates it and asks it for each new scene's configuration; on the web the host
 * (the simulator's app registry) calls `AppDelegate.main()` for the app's one scene.
 */
export class AppDelegate {
  private static shared: AppDelegate | null = null;
  /** The scene delegates, kept alive for their scenes as UIKit keeps them. */
  private readonly sceneDelegates: SceneDelegate[] = [];

  /** application(_:configurationForConnecting:options:) */
  configurationForConnecting(): { name: string; delegateClass: typeof SceneDelegate } {
    return { name: 'Default Configuration', delegateClass: SceneDelegate };
  }

  /** What UIKit does when a scene connects: makes its delegate from the configuration and connects it. */
  static main(): HTMLElement {
    const app = (AppDelegate.shared ??= new AppDelegate());
    const configuration = app.configurationForConnecting();
    const sceneDelegate = new configuration.delegateClass();
    app.sceneDelegates.push(sceneDelegate);
    return sceneDelegate.sceneWillConnect();
  }
}
