/**
 * Storybook hosts the kit: component stories in a simulated device, a story per UIKit probe fixture, the full
 * simulator (home screen and apps) and each app on its own. Vite is configured like the simulator's: the kit is the
 * live source (`uikit-lit` → src/index.ts) and Svelte compiles the simulator shell.
 */
import type { StorybookConfig } from '@storybook/web-components-vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('..', import.meta.url));

const config: StorybookConfig = {
  framework: '@storybook/web-components-vite',
  stories: ['../stories/**/*.mdx', '../stories/**/*.stories.ts'],
  addons: ['@storybook/addon-docs'],
  staticDirs: [{ from: '../stories/framework7', to: '/framework7' }],
  core: { disableTelemetry: true },
  async viteFinal(config) {
    const { mergeConfig } = await import('vite');
    return mergeConfig(config, {
      plugins: [svelte()],
      resolve: {
        alias: { 'uikit-lit': `${repo}src/index.ts` },
        // One copy of Lit, its context package and Svelte, whichever package a file imports them from.
        dedupe: ['lit', '@lit/context', 'svelte'],
      },
      server: { fs: { allow: [repo] } },
    });
  },
};
export default config;
