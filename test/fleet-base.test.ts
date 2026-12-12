/**
 * fleet-base.css publishes the look the approved cards share (src/tokens/fleet-app.ts) for browser apps. These checks
 * keep the stylesheet and the data equal, so the values have one source, and keep the recipes' hooks on the tokens.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fleetAppColors, fleetAppTypeRamp } from '../src/tokens/fleet-app.js';
import { SYSTEM_FONT_STACK, SYSTEM_FONT_STACK_MONO } from '../src/tokens/typography.js';

const css = readFileSync(new URL('../src/assets/styles/fleet-base.css', import.meta.url), 'utf8');
const root = [...css.matchAll(/:root(?:, ui-window)?\s*\{([\s\S]*?)\n\}/g)].map((m) => m[1]).join('\n');
const declared = new Map([...root.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const normal = (value: string) => value.replace(/\s+/g, ' ').replace(/rgb\(([^)]*?)\s*\/\s*1\)/g, 'rgb($1 / 1)').toLowerCase();

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log(`ok  ${name}`); };

test('every card colour is declared once, as light-dark() of its canonical values', () => {
  for (const [name, { light, dark }] of Object.entries(fleetAppColors)) {
    const value = declared.get(`--fleet-${name}`);
    assert.ok(value, `--fleet-${name} is missing`);
    const toRgb = (c: string) => c.replace(/^rgb\((\S+) (\S+) (\S+) \/ (\S+)\)$/, 'rgb($1 $2 $3 / $4)');
    assert.equal(normal(value), normal(`light-dark(${toRgb(light)}, ${toRgb(dark)})`), `--fleet-${name}`);
  }
  const extra = [...declared.keys()].filter((k) => k.startsWith('--fleet-') && !k.startsWith('--fleet-font')
    && !(k.slice(8) in fleetAppColors));
  assert.deepEqual(extra, [], 'colour tokens not in src/tokens/fleet-app.ts');
});

test('the type ramp uses the kit faces at the card sizes', () => {
  assert.equal(declared.get('--fleet-font-family'), SYSTEM_FONT_STACK);
  assert.equal(declared.get('--fleet-font-family-mono'), SYSTEM_FONT_STACK_MONO);
  for (const [name, f] of Object.entries(fleetAppTypeRamp)) {
    const family = 'monospaced' in f ? 'var(--fleet-font-family-mono)' : 'var(--fleet-font-family)';
    assert.equal(declared.get(`--fleet-font-${name}`), `${f.weight} ${f.size}px/${f.lineHeight}px ${family}`, name);
  }
});

test('the recipes draw with the tokens, not with colours of their own', () => {
  const hooks = [...declared].filter(([k]) => k.startsWith('--ui-'));
  assert.ok(hooks.length >= 20);
  for (const [name, value] of hooks) {
    // A token, a wash of the window's tint, or the focus ring: the tint moved to a contrasting lightness.
    assert.ok(/^(var\(--(fleet|ui)-|color-mix\(in srgb, var\(--ui-tint, var\(--fleet-tint\)\)|light-dark\(oklch\(from var\(--ui-tint, var\(--fleet-tint\)\))/.test(value), `${name}: ${value}`);
  }
});

test('the base layer covers what apps used to restate', () => {
  for (const rule of ['[hidden] { display: none !important; }', ':focus-visible', 'ui-window { display: block; width: 100%; height: 100%;',
    'button, input, select, textarea { font: inherit; color: inherit;', '*, ::before, ::after { box-sizing: border-box; }', '.ui-visually-hidden { position: absolute;']) {
    assert.ok(css.includes(rule), rule);
  }
});

console.log(`${n} fleet-base checks passed`);
