/** Builds the gallery into one self-contained HTML file (dist-gallery/index.html). */
import { build } from 'vite';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const out = join(root, '..', 'dist-gallery');
await build({
  root, logLevel: 'warn',
  build: { outDir: out, emptyOutDir: true, assetsInlineLimit: 100_000_000, cssCodeSplit: false, modulePreload: false,
    rollupOptions: { input: join(root, 'index.html'), output: { inlineDynamicImports: true } } },
});
let html = readFileSync(join(out, 'index.html'), 'utf8');
const assets = join(out, 'assets');
for (const f of readdirSync(assets)) {
  const code = readFileSync(join(assets, f), 'utf8');
  if (f.endsWith('.js')) {
    html = html.replace(new RegExp(`<script type="module" crossorigin src="[^"]*${f}"></script>`), () => `<script type="module">${code.replace(/<\/script/g, '<\\/script')}</script>`);
  } else if (f.endsWith('.css')) {
    html = html.replace(new RegExp(`<link rel="stylesheet" crossorigin href="[^"]*${f}">`), () => `<style>${code}</style>`);
  }
}
writeFileSync(join(out, 'index.html'), html);
console.log(`single-file gallery: ${(html.length / 1024).toFixed(0)} KB`);
