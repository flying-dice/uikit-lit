#!/usr/bin/env node
/**
 * plan.md rule 2: the web app writes no CSS of its own. Every look comes from kit APIs used the way the Swift app uses
 * UIKit. The only exceptions are explicit calls that mirror an explicit Swift call, each listed in MAPPING.md's
 * "CSS allowlist" table as `path:line` (relative to this folder) with the Swift call it mirrors.
 *
 *   npm run projects:check-css
 *
 * Fails on any match outside the allowlist, and on allowlist entries that no longer match (so the list stays exact).
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const roots = ['Sources', 'Tests'];

/** What counts as app-level CSS. */
const patterns = [
  ['<style', /<style\b/],
  ['css`', /\bcss\s*`/],
  ['unsafeCSS', /\bunsafeCSS\b/],
  // An HTML style attribute, not a variable named style (`const style = new NSMutableParagraphStyle()`).
  ['style=', /(?<!\b(?:const|let|var)\s+)\bstyle\s*=(?!=)/],
  ['.style', /\.style\s*(\.|\[|=(?!=))/],
  ['setAttribute(style)', /setAttribute\(\s*['"`]style['"`]/],
  ['styleMap', /\bstyleMap\b/],
  ['cssText', /\bcssText\b/],
  ['adoptedStyleSheets', /\badoptedStyleSheets\b/],
  ['CSSStyleSheet', /\bCSSStyleSheet\b/],
  ["setProperty('--", /setProperty\(\s*['"`]--/],
];

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(ts|js|mjs)$/.test(name) ? [path] : [];
  });
}

/** `path:line` entries from MAPPING.md's "CSS allowlist" section. */
function allowlist() {
  const mapping = readFileSync(join(here, 'MAPPING.md'), 'utf8');
  const section = mapping.split(/^## /m).find((s) => s.startsWith('CSS allowlist'));
  if (!section) throw new Error('MAPPING.md has no "## CSS allowlist" section');
  return new Set([...section.matchAll(/^\|\s*`([^`]+:\d+)`/gm)].map((m) => m[1]));
}

const allowed = allowlist();
const hits = [];
for (const root of roots) {
  for (const file of files(join(here, root))) {
    const rel = relative(here, file);
    readFileSync(file, 'utf8').split('\n').forEach((text, i) => {
      for (const [name, re] of patterns) if (re.test(text)) hits.push({ at: `${rel}:${i + 1}`, name, text: text.trim() });
    });
  }
}

const violations = hits.filter((h) => !allowed.has(h.at));
const matched = new Set(hits.map((h) => h.at));
const stale = [...allowed].filter((at) => !matched.has(at));

for (const v of violations) console.error(`${v.at}: app CSS (${v.name}) not in the MAPPING.md allowlist: ${v.text}`);
for (const at of stale) console.error(`${at}: allowlisted in MAPPING.md but no CSS there any more; update the allowlist`);
if (violations.length || stale.length) process.exit(1);
console.log(`No app CSS outside the allowlist (${allowed.size} allowlisted ${allowed.size === 1 ? 'entry' : 'entries'}).`);
