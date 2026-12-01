import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { UITab, UITabGroup, UISearchTab, UISearchController } from 'uikit-lit';

/** Containers: navigation stacks with large titles, and the iOS 18 tab bar controller (bottom bar, floating bar, sidebar). */
const code = (s: string) => '```ts\n' + s + '\n```';
const meta: Meta = { title: 'Components/Navigation' };
export default meta;

export const NavigationController: StoryObj<{ prefersLargeTitles: boolean; title: string }> = {
  args: { prefersLargeTitles: true, title: 'Projects' },
  parameters: { docs: { description: { story: `UINavigationController hosting a view controller with a large title. Usage:\n\n${code(`<ui-navigation-controller prefers-large-titles>\n  <ui-view-controller title="Projects">\n    <ui-bar-button-item slot="trailing-items" system-item="add"></ui-bar-button-item>\n  </ui-view-controller>\n</ui-navigation-controller>`)}` } } },
  render: (a) => html`<ui-navigation-controller ?prefers-large-titles=${a.prefersLargeTitles}>
    <ui-view-controller title=${a.title} view-background-color="systemGroupedBackground">
      <ui-bar-button-item slot="trailing-items" system-item="add"></ui-bar-button-item>
      <ui-collection-view list-appearance="insetGrouped" scrolls="false">
        <ui-list-section header="Recent">
          <ui-collection-view-list-cell text="Offline map downloads" secondary-text="MOB-4" image="map" accessories="disclosureIndicator"></ui-collection-view-list-cell>
          <ui-collection-view-list-cell text="Fix login crash" secondary-text="MOB-12" image="ant" accessories="disclosureIndicator"></ui-collection-view-list-cell>
        </ui-list-section>
      </ui-collection-view>
    </ui-view-controller>
  </ui-navigation-controller>`,
};

/** UITabBarController with a tab group (sidebar on iPad, a tab on iPhone) and a search tab. Switch the device to iPad for the sidebar. */
export const TabBarController: StoryObj<{ mode: string }> = {
  args: { mode: 'tabSidebar' },
  argTypes: { mode: { control: 'select', options: ['automatic', 'tabBar', 'tabSidebar'] } },
  parameters: { docs: { description: { story: `UITabBarController with \`mode\` (automatic, tabBar, tabSidebar). Usage:\n\n${code(`const tbc = document.createElement('ui-tab-bar-controller');\ntbc.mode = 'tabSidebar';\ntbc.tabs = [new UITab({ title: 'Home', image: 'house', identifier: 'home', viewControllerProvider: () => homeNav })];`)}` } } },
  render: (a) => {
    const nav = (title: string) => { const n = document.createElement('ui-navigation-controller'); n.prefersLargeTitles = true; const v = document.createElement('ui-view-controller'); v.title = title; v.viewBackgroundColor = 'systemGroupedBackground'; n.append(v); return n; };
    const tbc = document.createElement('ui-tab-bar-controller');
    tbc.mode = a.mode as 'tabSidebar';
    const group = new UITabGroup({ title: 'Projects', image: 'square.stack.3d.up', identifier: 'projects', children: [
      new UITab({ title: 'Mobile App', image: 'iphone', identifier: 'mob', viewControllerProvider: () => nav('Mobile App') }),
      new UITab({ title: 'Website', image: 'globe', identifier: 'web', viewControllerProvider: () => nav('Website') }),
    ] });
    tbc.tabs = [
      new UITab({ title: 'Recent', image: 'clock', identifier: 'recent', viewControllerProvider: () => nav('Recent') }),
      group,
      new UISearchTab(() => nav('Search')),
    ];
    return tbc;
  },
};

type VC = import('uikit-lit').UIViewController;

/** UINavigationItem: title, largeTitleDisplayMode, hidesBackButton, prompt, titleView on a view controller's navigation item. */
export const NavigationItemTitle: StoryObj<{ title: string; prompt: string; largeTitleDisplayMode: string; hidesBackButton: boolean }> = {
  args: { title: 'Mobile App', prompt: '', largeTitleDisplayMode: 'automatic', hidesBackButton: false },
  argTypes: { largeTitleDisplayMode: { control: 'inline-radio', options: ['automatic', 'always', 'never'], description: 'UINavigationItem.largeTitleDisplayMode' } },
  parameters: { docs: { description: { story: `A view controller's \`navigationItem\` holds its bar state. Usage:\n\n${code(`const vc = document.createElement('ui-view-controller');
vc.navigationItem.title = 'Mobile App';
vc.navigationItem.prompt = 'Choose a project';
vc.navigationItem.largeTitleDisplayMode = 'never';
vc.navigationItem.hidesBackButton = true;
vc.navigationItem.rightBarButtonItem = addButton;
nav.pushViewController(vc, true);`)}` } } },
  render: (a) => {
    const nav = document.createElement('ui-navigation-controller'); nav.prefersLargeTitles = true;
    const root = document.createElement('ui-view-controller') as VC; root.title = 'Projects'; root.viewBackgroundColor = 'systemGroupedBackground';
    const vc = document.createElement('ui-view-controller') as VC; vc.viewBackgroundColor = 'systemGroupedBackground';
    const add = document.createElement('ui-bar-button-item') as import('uikit-lit').UIBarButtonItem; add.systemItem = 'add';
    vc.navigationItem.title = a.title;
    vc.navigationItem.prompt = a.prompt || null;
    vc.navigationItem.largeTitleDisplayMode = a.largeTitleDisplayMode as 'automatic';
    vc.navigationItem.hidesBackButton = a.hidesBackButton;
    vc.navigationItem.rightBarButtonItem = add;
    nav.append(root); nav.append(vc);
    return nav;
  },
};

/** UINavigationItem.searchController: UISearchController with scope buttons and a results updater. */
export const NavigationItemSearchController: StoryObj = {
  parameters: { docs: { description: { story: `Focusing the field activates search (Cancel, scope bar, dimmed content). Usage:\n\n${code(`const searchController = new UISearchController(null);
searchController.obscuresBackgroundDuringPresentation = false;
searchController.searchResultsUpdater = { updateSearchResults(sc) { console.log(sc.searchBar.text); } };
searchController.searchBar.placeholder = 'Issues and Pages';
searchController.searchBar.scopeButtonTitles = ['All', 'Issues', 'Pages'];
vc.navigationItem.searchController = searchController;
vc.navigationItem.hidesSearchBarWhenScrolling = false;`)}` } } },
  render: () => {
    const nav = document.createElement('ui-navigation-controller'); nav.prefersLargeTitles = true;
    const vc = document.createElement('ui-view-controller') as VC; vc.title = 'Search'; vc.viewBackgroundColor = 'systemGroupedBackground';
    const sc = new UISearchController(null);
    sc.obscuresBackgroundDuringPresentation = false;
    sc.searchResultsUpdater = { updateSearchResults: () => {} };
    sc.searchBar.placeholder = 'Issues and Pages';
    sc.searchBar.scopeButtonTitles = ['All', 'Issues', 'Pages'];
    vc.navigationItem.searchController = sc;
    vc.navigationItem.hidesSearchBarWhenScrolling = false;
    nav.append(vc);
    return nav;
  },
};

/** UINavigationController.interactivePopGestureRecognizer.isEnabled: the left-edge swipe back. */
export const InteractivePopGestureRecognizer: StoryObj<{ isEnabled: boolean }> = {
  args: { isEnabled: true },
  argTypes: { isEnabled: { control: 'boolean', description: 'interactivePopGestureRecognizer.isEnabled' } },
  parameters: { docs: { description: { story: `Swipe from the left edge of the second screen to pop; turn it off while editing. Usage:\n\n${code(`nav.interactivePopGestureRecognizer.isEnabled = false;   // the edge swipe no longer pops
await nav.pushViewController(detail, true);`)}` } } },
  render: (a) => {
    const nav = document.createElement('ui-navigation-controller'); nav.prefersLargeTitles = true;
    const mk = (t: string) => { const v = document.createElement('ui-view-controller') as VC; v.title = t; v.viewBackgroundColor = 'systemGroupedBackground'; return v; };
    nav.interactivePopGestureRecognizer.isEnabled = a.isEnabled;
    nav.append(mk('Projects'), mk('Mobile App'));
    return nav;
  },
};

/** UITab, UITabGroup, UISearchTab and the tab sidebar: identifiers, subtitles, badges, sidebar delegate hooks (item tint, footer). */
export const TabsAndSidebar: StoryObj<{ badge: string }> = {
  args: { badge: '3' },
  parameters: { docs: { description: { story: `Tabs carry an identifier; a \`UITabGroup\` is a sidebar section; \`UISearchTab\` is the magnifier tab (the floating bar hides while its search controller presents). Switch the device to iPad for the sidebar. Usage:\n\n${code(`const home = new UITab({ title: 'Home', image: 'house', identifier: 'home', viewControllerProvider: () => nav('Home') });
home.badgeValue = '3';
const group = new UITabGroup({ title: 'Projects', image: 'folder', identifier: 'projects', children: [mobile, web] });
tbc.tabs = [home, group, new UISearchTab(() => nav('Search'))];
tbc.tab('home');                       // tab(forIdentifier:)
tbc.sidebar.delegate = {               // itemFor / updateItem / contextMenuConfigurationFor
  updateItem(_tbc, _sidebar, item) { item.contentConfiguration = item.defaultContentConfiguration(); },
};`)}` } } },
  render: (a) => {
    const nav = (title: string) => { const n = document.createElement('ui-navigation-controller'); const v = document.createElement('ui-view-controller'); v.title = title; n.append(v); return n; };
    const tbc = document.createElement('ui-tab-bar-controller');
    tbc.mode = 'tabSidebar';
    const home = new UITab({ title: 'Home', image: 'house', identifier: 'home', viewControllerProvider: () => nav('Home') });
    home.badgeValue = a.badge || null;
    tbc.tabs = [
      home,
      new UITab({ title: 'Library', image: 'folder', identifier: 'library', viewControllerProvider: () => nav('Library') }),
      new UISearchTab(() => nav('Search')),
    ];
    return tbc;
  },
};
