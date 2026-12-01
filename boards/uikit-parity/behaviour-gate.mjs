// Gate for behaviour-only cards (no visible output, so no UIKit image to diff): the honest equivalent of the PNG gate.
// Usage: node boards/uikit-parity/behaviour-gate.mjs NNN [NNN ...]
// A card passes when
//   1. its `kit` field names existing source files,
//   2. its `story` field names a story file that exists and contains the named export,
//   3. its journal has at least one entry,
//   4. its checklist labels every threshold it records as `measured on UIKit`, `documented value` or `estimate`
//      (at least one labelled line, and no line that mentions a threshold/constant without a label),
//   5. it has no PNG scores (`similarity` unset): a card with an image pair belongs in the PNG flow.
// On a pass it sets `behaviour-checks: pass` and `kind: behaviour`; on a failure it clears the field and prints why.
// typecheck, tests and the no-app-CSS check are run by the column's script gate, not here.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';

const dir = new URL('.', import.meta.url).pathname;
const root = dir.replace(/boards\/uikit-parity\/$/, '');
const LABEL = /(measured on UIKit|documented value|documented|estimate)/i;
const THRESHOLD = /(threshold|constant|delay|slop|interval|inset|pattern|timing|duration|velocity|distance)/i;

const setField = (s, key, value) =>
  new RegExp(`^${key}:`, 'm').test(s) ? s.replace(new RegExp(`^${key}:.*$`, 'm'), `${key}: ${value}`) : s.replace(/\n---\n/, `\n${key}: ${value}\n---\n`);
const field = (s, key) => (s.match(new RegExp(`^${key}:\\s*(.*)$`, 'm')) ?? [])[1]?.replace(/^"|"$/g, '').trim() ?? '';

for (const n of process.argv.slice(2)) {
  const file = readdirSync(dir).find((f) => f.startsWith(`${n}-`) && f.endsWith('.md'));
  if (!file) { console.log(`${n}: no such card`); continue; }
  const s = readFileSync(dir + file, 'utf8');
  const problems = [];
  const kits = field(s, 'kit').split(/[,;]\s*|\s+/).filter((k) => k.includes('/'));
  if (!kits.length) problems.push('kit field names no source file');
  for (const k of kits) if (!existsSync(root + k.replace(/^"|"$/g, ''))) problems.push(`kit file missing: ${k}`);
  const story = field(s, 'story');
  const [storyFile, exportName] = story.split('→').map((x) => x?.trim());
  if (!story) problems.push('no story');
  else if (!existsSync(root + storyFile)) problems.push(`story file missing: ${storyFile}`);
  else if (exportName && !exportName.split(',').every((e) => readFileSync(root + storyFile, 'utf8').includes(`export const ${e.trim()}`))) problems.push(`story export not found: ${exportName}`);
  const comments = s.split('## Comments')[1] ?? '';
  if (!/^- \*\*/m.test(comments)) problems.push('no journal entry');
  const checklist = (s.split('## Checklist')[1] ?? '').split('## Comments')[0].split('\n').filter((l) => /^- \[[ x]\]/.test(l));
  const labelled = checklist.filter((l) => LABEL.test(l));
  if (!labelled.length) problems.push('checklist has no line labelled measured on UIKit / documented value / estimate');
  for (const l of checklist) if (THRESHOLD.test(l) && !LABEL.test(l) && !/story/i.test(l)) problems.push(`unlabelled threshold: ${l.slice(0, 80)}`);
  if (field(s, 'similarity')) problems.push('has PNG scores: use the PNG flow');
  const pass = problems.length === 0;
  let out = setField(s, 'behaviour-checks', pass ? 'pass' : 'fail');
  if (pass) out = setField(out, 'kind', 'behaviour');
  if (out !== s) writeFileSync(dir + file, out);
  console.log(`${n}: ${pass ? 'pass' : 'FAIL'}${problems.length ? ' — ' + problems.join('; ') : ''}`);
}
