/**
 * Scenes (UIScene.h, UIWindowScene.h, UISceneSession): the Window Scene API twin. Each scene has a session; the
 * UISceneManager (the scene half of UIApplication) creates scenes through the app's configuration, connects them to
 * their delegate (`scene(_:willConnectTo:options:)`), and persists each session's state-restoration activity so a
 * reload brings the scenes back. The host (the simulator, an app) maps a connected scene to a `<ui-window>`.
 *
 *   const manager = new UISceneManager({
 *     configurationForConnecting: () => ({ name: 'Default', delegateClass: MySceneDelegate }),
 *   });
 *   manager.restoreSessions();                        // reconnect what was open
 *   manager.requestSceneSessionActivation(null, null); // File > New Window
 */
import { UIScene as UISceneNotifications, postSceneLifecycle } from './application.js';
import { NSUserActivity, UIStateRestorationStore } from './user-activity.js';

export type UISceneActivationState = 'unattached' | 'foregroundActive' | 'foregroundInactive' | 'background';
export type UISceneSessionRole = 'windowApplication' | 'windowExternalDisplayNonInteractive';

export interface UISceneConfiguration { name: string | null; role?: UISceneSessionRole; delegateClass: new () => UISceneDelegate }
export interface UISceneConnectionOptions { userActivities: NSUserActivity[]; urlContexts: string[]; }

export class UISceneSession {
  /** UISceneSession.persistentIdentifier */
  readonly persistentIdentifier: string;
  readonly role: UISceneSessionRole;
  readonly configuration: UISceneConfiguration;
  /** stateRestorationActivity: written when the scene backgrounds; read at the next connect. */
  stateRestorationActivity: NSUserActivity | null = null;
  userInfo: { [key: string]: unknown } = {};
  scene: UIScene | null = null;
  constructor(configuration: UISceneConfiguration, persistentIdentifier?: string) {
    this.configuration = configuration;
    this.role = configuration.role ?? 'windowApplication';
    this.persistentIdentifier = persistentIdentifier ?? `scene-${Math.random().toString(36).slice(2, 10)}`;
  }
}

/** UISceneDelegate / UIWindowSceneDelegate */
export class UISceneDelegate {
  /** scene(_:willConnectTo:options:): build the window; session.stateRestorationActivity restores state. */
  sceneWillConnectTo?(scene: UIScene, session: UISceneSession, options: UISceneConnectionOptions): void;
  sceneDidDisconnect?(scene: UIScene): void;
  sceneDidBecomeActive?(scene: UIScene): void;
  sceneWillResignActive?(scene: UIScene): void;
  sceneWillEnterForeground?(scene: UIScene): void;
  sceneDidEnterBackground?(scene: UIScene): void;
  /** stateRestorationActivity(for:) */
  stateRestorationActivity?(scene: UIScene): NSUserActivity | null;
  /** scene(_:continue:) */
  sceneContinue?(scene: UIScene, userActivity: NSUserActivity): void;
}

/** The scene itself; UIScene's notification names live on the class exported from application.ts, which this extends. */
export class UISceneObject extends UISceneNotifications {
  activationState: UISceneActivationState = 'unattached';
  title = '';
  constructor(readonly session: UISceneSession, readonly delegate: UISceneDelegate) { super(); }
}
type UIScene = UISceneObject;
/** UIWindowScene: a scene that hosts windows (the host keeps the `<ui-window>` elements here). */
export class UIWindowScene extends UISceneObject { windows: HTMLElement[] = []; }

export interface UISceneManagerDelegate {
  /** application(_:configurationForConnecting:options:) */
  configurationForConnecting(session: UISceneSession | null, options: UISceneConnectionOptions): UISceneConfiguration;
  /** application(_:didDiscardSceneSessions:) */
  didDiscardSceneSessions?(sessions: UISceneSession[]): void;
}

export class UISceneManager {
  #sessions: UISceneSession[] = [];
  /** Hook for the host: show or hide the window for a scene. */
  onSceneConnect: ((scene: UIWindowScene) => void) | null = null;
  onSceneDisconnect: ((scene: UIWindowScene) => void) | null = null;

  constructor(readonly delegate: UISceneManagerDelegate, readonly store: UIStateRestorationStore = new UIStateRestorationStore(null, 'UIScene.')) {}

  /** UIApplication.openSessions */
  get openSessions(): UISceneSession[] { return [...this.#sessions]; }
  /** UIApplication.connectedScenes */
  get connectedScenes(): UIWindowScene[] { return this.#sessions.flatMap((s) => (s.scene ? [s.scene as UIWindowScene] : [])); }

  /** requestSceneSessionActivation(_:userActivity:options:): a new scene, or foreground an existing session. */
  requestSceneSessionActivation(session: UISceneSession | null, userActivity: NSUserActivity | null): UISceneSession {
    if (session && this.#sessions.includes(session)) {
      if (session.scene) { this.#foreground(session.scene); if (userActivity) session.scene.delegate.sceneContinue?.(session.scene, userActivity); return session; }
      return this.#connect(session, userActivity);
    }
    const options: UISceneConnectionOptions = { userActivities: userActivity ? [userActivity] : [], urlContexts: [] };
    const fresh = new UISceneSession(this.delegate.configurationForConnecting(null, options));
    this.#sessions.push(fresh);
    return this.#connect(fresh, userActivity);
  }

  /** requestSceneSessionDestruction(_:options:): disconnect and discard the session (its restoration state goes too). */
  requestSceneSessionDestruction(session: UISceneSession) {
    if (!this.#sessions.includes(session)) return;
    if (session.scene) this.#disconnect(session.scene as UIWindowScene);
    this.#sessions = this.#sessions.filter((s) => s !== session);
    this.store.remove(session.persistentIdentifier);
    this.#saveIndex();
    this.delegate.didDiscardSceneSessions?.([session]);
  }

  /** The user closes a window (swipes it away in the app switcher): disconnects the scene, keeps the session. */
  disconnect(scene: UIWindowScene) { this.#disconnect(scene); }

  /** A scene backgrounds: ask its delegate for the restoration activity and persist it. */
  sceneDidEnterBackground(scene: UIScene) {
    scene.activationState = 'background';
    scene.delegate.sceneDidEnterBackground?.(scene);
    postSceneLifecycle('background', scene);
    this.saveState(scene.session);
  }
  saveState(session: UISceneSession) {
    const scene = session.scene;
    if (scene) session.stateRestorationActivity = scene.delegate.stateRestorationActivity?.(scene) ?? session.stateRestorationActivity;
    this.store.save(session.persistentIdentifier, session.stateRestorationActivity);
  }
  saveAll() { for (const s of this.#sessions) this.saveState(s); }

  /** Launch: recreate the sessions that were open, with their persisted restoration activities, and connect them. */
  restoreSessions(): UISceneSession[] {
    let ids: string[] = [];
    try { ids = JSON.parse(this.store.restore('__index__')?.userInfo.ids as string ?? '[]'); } catch { ids = []; }
    const restored: UISceneSession[] = [];
    for (const id of ids) {
      if (this.#sessions.some((s) => s.persistentIdentifier === id)) continue;
      const probe: UISceneConnectionOptions = { userActivities: [], urlContexts: [] };
      const session = new UISceneSession(this.delegate.configurationForConnecting(null, probe), id);
      session.stateRestorationActivity = this.store.restore(id);
      this.#sessions.push(session);
      this.#connect(session, null);
      restored.push(session);
    }
    return restored;
  }

  #connect(session: UISceneSession, userActivity: NSUserActivity | null): UISceneSession {
    const scene = new UIWindowScene(session, new session.configuration.delegateClass());
    session.scene = scene;
    const options: UISceneConnectionOptions = { userActivities: userActivity ? [userActivity] : [], urlContexts: [] };
    scene.delegate.sceneWillConnectTo?.(scene, session, options);
    this.onSceneConnect?.(scene);
    scene.activationState = 'foregroundInactive';
    scene.delegate.sceneWillEnterForeground?.(scene);
    this.#activate(scene);
    this.#saveIndex();
    return session;
  }
  #activate(scene: UIScene) {
    for (const other of this.connectedScenes) if (other !== scene && other.activationState === 'foregroundActive') { other.delegate.sceneWillResignActive?.(other); other.activationState = 'foregroundInactive'; }
    scene.activationState = 'foregroundActive';
    scene.delegate.sceneDidBecomeActive?.(scene);
    postSceneLifecycle('foreground', scene);
  }
  #foreground(scene: UIScene) {
    if (scene.activationState === 'background') { scene.activationState = 'foregroundInactive'; scene.delegate.sceneWillEnterForeground?.(scene); }
    this.#activate(scene);
  }
  #disconnect(scene: UIWindowScene) {
    this.saveState(scene.session);
    scene.activationState = 'unattached';
    scene.delegate.sceneDidDisconnect?.(scene);
    this.onSceneDisconnect?.(scene);
    scene.session.scene = null;
    this.#saveIndex();
  }
  #saveIndex() {
    const a = new NSUserActivity('UIScene.index');
    a.userInfo = { ids: JSON.stringify(this.#sessions.filter((s) => s.scene).map((s) => s.persistentIdentifier)) };
    this.store.save('__index__', a);
  }
}
