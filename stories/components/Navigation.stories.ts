import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { UITab, UITabGroup, UISearchTab } from 'uikit-lit';

/** Containers: navigation stacks with large titles, and the iOS 18 tab bar controller (bottom bar, floating bar, sidebar). */
const meta: Meta = { title: 'Components/Navigation' };
export default meta;

export const NavigationController: StoryObj<{ prefersLargeTitles: boolean; title: string }> = {
  args: { prefersLargeTitles: true, title: 'Projects' },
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
