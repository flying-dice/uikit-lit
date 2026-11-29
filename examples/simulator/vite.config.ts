import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../..', import.meta.url));

export default defineConfig({
  plugins: [svelte()],
  resolve: {
    // Apps use the kit's live source, so kit changes show up without a build step.
    alias: { 'uikit-lit': `${repo}src/index.ts` },
    // Lit and its context package resolve from the repo root; keep a single copy.
    dedupe: ['lit', '@lit/context'],
  },
  server: { port: 5310, fs: { allow: [repo] } },
});
