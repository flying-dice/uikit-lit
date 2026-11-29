/**
 * Lines of code, Swift vs TypeScript, for DX.md: every Projects source file paired by path
 * (`uikit/Sources/X/Y.swift` ↔ `web/Sources/X/Y.ts`), grouped by screen (or by folder outside Screens/).
 *
 *   npx tsx examples/projects/dx-loc.ts            (prints the Markdown table)
 *
 * "Code" lines exclude blank lines and comment-only lines (`//`, `///`, and the lines of `/* … *\/` blocks).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const roots = { swift: join(here, 'uikit/Sources'), ts: join(here, 'web/Sources') };

function files(dir: string, ext: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p, ext) : p.endsWith(ext) ? [p] : [];
  });
}

/** Total and code lines of a source file. */
function count(path: string): { total: number; code: number } {
  const lines = readFileSync(path, 'utf8').split('\n');
  let code = 0, inBlock = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (inBlock) { if (line.includes('*/')) inBlock = false; continue; }
    if (!line || line.startsWith('//')) continue;
    if (line.startsWith('/*')) { if (!line.includes('*/')) inBlock = true; continue; }
    code++;
  }
  return { total: lines.length, code };
}

/** "Screens/Backlog" for screen files, else the top folder ("Shared", "Store", …). */
function group(rel: string): string {
  const parts = rel.split('/');
  return parts[0] === 'Screens' ? `Screens/${parts[1]}` : parts[0];
}

type Totals = { files: number; total: number; code: number };
const groups = new Map<string, { swift: Totals; ts: Totals }>();
const blank = (): Totals => ({ files: 0, total: 0, code: 0 });
for (const [lang, root, ext] of [['swift', roots.swift, '.swift'], ['ts', roots.ts, '.ts']] as const) {
  for (const f of files(root, ext)) {
    const g = group(relative(root, f));
    const entry = groups.get(g) ?? { swift: blank(), ts: blank() };
    const c = count(f);
    entry[lang].files++; entry[lang].total += c.total; entry[lang].code += c.code;
    groups.set(g, entry);
  }
}

const rows = [...groups].sort(([a], [b]) => a.localeCompare(b));
const sum = (k: 'swift' | 'ts') => rows.reduce((t, [, g]) => ({ files: t.files + g[k].files, total: t.total + g[k].total, code: t.code + g[k].code }), blank());
const ratio = (s: number, t: number) => (s ? `${Math.round((t / s) * 100)}%` : '–');
const out = [
  '| Group | Swift files | Swift code lines | TS files | TS code lines | TS / Swift |',
  '|---|---:|---:|---:|---:|---:|',
  ...rows.map(([g, v]) => `| ${g} | ${v.swift.files} | ${v.swift.code} | ${v.ts.files} | ${v.ts.code} | ${ratio(v.swift.code, v.ts.code)} |`),
  (() => { const s = sum('swift'), t = sum('ts'); return `| **All** | **${s.files}** | **${s.code}** | **${t.files}** | **${t.code}** | **${ratio(s.code, t.code)}** |`; })(),
];
console.log(out.join('\n'));
