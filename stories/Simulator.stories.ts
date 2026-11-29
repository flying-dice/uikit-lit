import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { mount, unmount } from 'svelte';
import App from '../examples/simulator/src/App.svelte';

/**
 * The local iOS / iPadOS simulator: home screen, app launch and the home gesture, with the built-in apps (Settings)
 * and Projects. Device, rotation and appearance are in its own header; ⌘⇧H goes home.
 */
const meta: Meta = {
  title: 'Simulator',
  parameters: { deviceFrame: false, layout: 'fullscreen' },
};
export default meta;

let mounted: ReturnType<typeof mount> | null = null;

export const HomeScreen: StoryObj = {
  name: 'Home screen',
  render: () => {
    if (mounted) { unmount(mounted); mounted = null; }
    const host = document.createElement('div');
    // The standalone simulator's page (examples/simulator/index.html).
    host.style.cssText = 'height:100vh;overflow:hidden;background:#1c1c1e;color:#f2f2f7;font:13px/1.4 system-ui,-apple-system,sans-serif';
    mounted = mount(App, { target: host });
    return host;
  },
};
