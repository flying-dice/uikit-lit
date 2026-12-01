import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import {
  UIMenuSystem, UIMenu, UICommand, menu, NSUserActivity, UIStateRestorationStore, UISceneManager, UISceneDelegate,
  UIActivityViewController, UIActivity,
} from 'uikit-lit';
import type { UIWindowScene, UISceneSession, UISceneConnectionOptions } from 'uikit-lit';

/** App scenes: the main menu, state restoration, multiple scenes and the share sheet. Logic APIs, shown with a live log. */
const meta: Meta = { title: 'Components/Scenes and Sharing', tags: ['autodocs'] };
export default meta;

const mono = 'font:12px ui-monospace,monospace;white-space:pre-wrap;background:var(--ui-secondary-system-background,#f2f2f7);padding:8px;border-radius:8px;min-height:60px;margin:8px 0';
const btn = 'font:15px system-ui;margin:0 6px 0 0;padding:6px 12px';

export const MainMenu: StoryObj = {
  name: 'Main menu (UIMenuBuilder)',
  parameters: { deviceFrame: false, docs: { description: { story: `The menu bar model: customise the standard menus in \`buildMenu\`, validate commands, route key equivalents. No visual UIKit probe exists for the iOS menu bar, so this is a logic twin. Usage:

\`\`\`ts
const system = UIMenuSystem.main;
system.delegate = {
  buildMenu(builder) {
    builder.insertChild(menu({ identifier: 'app.issue', options: ['displayInline'], children: [
      UICommand.keyCommand({ title: 'New Issue', input: 'n', modifierFlags: ['command'], identifier: 'new', action: () => newIssue() }),
    ] }), { atStartOfMenu: UIMenu.Identifier.file });
  },
  validate(command) { if (command.identifier === 'new') command.attributes = canCreate ? [] : ['disabled']; },
};
system.setNeedsRebuild();
window.addEventListener('keydown', (e) => system.performKeyEquivalent(e));
\`\`\`` } } },
  render: () => {
    const system = new UIMenuSystem();
    let allowed = true;
    system.delegate = {
      buildMenu: (b) => b.insertChild(menu({ identifier: 'app.issue', options: ['displayInline'], children: [
        UICommand.keyCommand({ title: 'New Issue', input: 'n', modifierFlags: ['command'], identifier: 'new', action: () => log('New Issue ran') }),
      ] }), { atStartOfMenu: UIMenu.Identifier.file }),
      validate: (c) => { if (c.identifier === 'new') c.attributes = allowed ? [] : ['disabled']; },
    };
    system.rebuildNow();
    const out = document.createElement('pre'); out.style.cssText = mono;
    const log = (s: string) => { out.textContent += s + '\n'; };
    const show = () => { out.textContent = system.menuBarMenus.map((m) => `${m.title}: ${m.children.flatMap((c) => c.kind === 'menu' ? c.children : [c]).map((c) => c instanceof UICommand ? `${c.title} ${c.shortcutDisplay}${c.isDisabled ? ' (disabled)' : ''}` : '').filter(Boolean).join(', ')}`).join('\n') + '\n'; };
    show();
    const press = document.createElement('button'); press.textContent = 'Press ⌘N'; press.style.cssText = btn;
    press.onclick = () => { const handled = system.performKeyEquivalent({ key: 'n', metaKey: true, shiftKey: false, altKey: false, ctrlKey: false } as KeyboardEvent); if (!handled) log('⌘N not handled'); };
    const toggle = document.createElement('button'); toggle.textContent = 'Toggle validate'; toggle.style.cssText = btn;
    toggle.onclick = () => { allowed = !allowed; system.revalidateNow(); show(); };
    return html`<div>${press}${toggle}${out}</div>`;
  },
};

export const SceneRestoration: StoryObj = {
  name: 'Scenes and state restoration (UIWindowScene, NSUserActivity)',
  parameters: { deviceFrame: false, docs: { description: { story: `Each scene has a session. Its delegate returns a \`stateRestorationActivity\` when it backgrounds; the manager persists it (localStorage) and \`restoreSessions()\` reconnects the open scenes after a reload. Usage:

\`\`\`ts
class SceneDelegate extends UISceneDelegate {
  project = 'MOB';
  sceneWillConnectTo(scene, session, options) {
    this.project = (session.stateRestorationActivity ?? options.userActivities[0])?.userInfo.project ?? 'MOB';
    // create a <ui-window> for this scene and show this.project
  }
  stateRestorationActivity() { const a = new NSUserActivity('com.example.project'); a.userInfo = { project: this.project }; return a; }
}
const scenes = new UISceneManager({ configurationForConnecting: () => ({ name: 'Default', delegateClass: SceneDelegate }) },
  new UIStateRestorationStore());
scenes.restoreSessions();
scenes.requestSceneSessionActivation(null, null);   // File > New Window
\`\`\`` } } },
  render: () => {
    const out = document.createElement('pre'); out.style.cssText = mono;
    const log = (s: string) => { out.textContent += s + '\n'; };
    class Delegate extends UISceneDelegate {
      project = 'MOB';
      sceneWillConnectTo(scene: UIWindowScene, session: UISceneSession, o: UISceneConnectionOptions) {
        this.project = String((session.stateRestorationActivity ?? o.userActivities[0])?.userInfo.project ?? 'MOB');
        log(`connect ${session.persistentIdentifier}: ${this.project}`);
      }
      sceneDidDisconnect(s: UIWindowScene) { log(`disconnect ${s.session.persistentIdentifier}`); }
      stateRestorationActivity() { const a = new NSUserActivity('com.example.project'); a.userInfo = { project: this.project }; return a; }
    }
    const make = () => new UISceneManager({ configurationForConnecting: () => ({ name: 'Default', delegateClass: Delegate }) }, new UIStateRestorationStore(null));
    let manager = make();
    const add = document.createElement('button'); add.textContent = 'New scene'; add.style.cssText = btn;
    let i = 0;
    add.onclick = () => { const a = new NSUserActivity('x'); a.userInfo = { project: ['MOB', 'WEB', 'HOME'][i++ % 3] }; manager.requestSceneSessionActivation(null, a); };
    const relaunch = document.createElement('button'); relaunch.textContent = 'Background all and relaunch'; relaunch.style.cssText = btn;
    relaunch.onclick = () => {
      const store = manager.store;
      for (const s of manager.openSessions) if (s.scene) manager.sceneDidEnterBackground(s.scene);
      log('-- relaunch --');
      manager = new UISceneManager({ configurationForConnecting: () => ({ name: 'Default', delegateClass: Delegate }) }, store);
      manager.restoreSessions();
    };
    return html`<div>${add}${relaunch}${out}</div>`;
  },
};

export const ShareSheet: StoryObj = {
  name: 'Share sheet (UIActivityViewController)',
  parameters: { docs: { description: { story: `A kit-drawn share sheet (link-preview header, app row, Copy and application activities, Edit Actions) fitted to UIKit's sheet (card 072). More opens the Web Share API, Messages and Mail open sms: and mailto:. Usage:

\`\`\`ts
class ExportActivity extends UIActivity {
  get activityType() { return 'com.example.export'; }
  get activityTitle() { return 'Export CSV'; }
  perform() { download(); this.activityDidFinish(true); }
}
const vc = new UIActivityViewController(['MOB-4: Fix the crash'], [new ExportActivity()]);
vc.excludedActivityTypes = [UIActivity.ActivityType.copyToPasteboard];
vc.completionWithItemsHandler = (type, completed) => console.log(type, completed);
vc.present();
\`\`\`` } } },
  render: () => {
    const out = document.createElement('pre'); out.style.cssText = mono;
    class ExportActivity extends UIActivity {
      override get activityType() { return 'com.example.export'; }
      override get activityTitle() { return 'Export CSV'; }
      override get activityImage() { return 'square.and.arrow.down'; }
    }
    const share = document.createElement('button'); share.textContent = 'Share…'; share.style.cssText = btn;
    share.onclick = () => {
      const vc = new UIActivityViewController(['MOB-4: Fix the crash'], [new ExportActivity()]);
      vc.completionWithItemsHandler = (type, completed) => { out.textContent += `completed=${completed} type=${type}\n`; };
      void vc.present();
    };
    void UIActivity;
    return html`<div>${share}${out}</div>`;
  },
};
void UIMenu;
