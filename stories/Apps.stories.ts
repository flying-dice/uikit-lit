import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { installedApps } from '../examples/simulator/src/lib/apps';
import { system } from '../examples/simulator/src/lib/system';
import '../examples/simulator/src/apps';

/**
 * The simulator's apps on their own, in the toolbar's device: Settings (a split view) and Projects, the Jira +
 * Confluence app built twice, in Swift / UIKit and in TypeScript / uikit-lit, to compare the two.
 */
const meta: Meta = { title: 'Apps' };
export default meta;

const app = (id: string): StoryObj => ({
  render: () => {
    const definition = installedApps().find((a) => a.id === id);
    if (!definition) throw new Error(`No app ${id}`);
    return definition.create({ system, goHome: () => {} });
  },
});

export const Projects = app('com.example.projects');
export const Settings = app('com.example.settings');
