/** report/summary.json → gallery/fidelity.json (fixture → [light %, dark %]) */
import { readFileSync, writeFileSync } from 'node:fs';
const [summaryPath, out = 'gallery/fidelity.json', source = '18.6'] = process.argv.slice(2);
const s = JSON.parse(readFileSync(summaryPath, 'utf8'));
const result: Record<string, unknown> = { source };
for (const idiom of ['pad', 'phone']) {
  result[idiom] = Object.fromEntries(Object.entries<any>(s[idiom] ?? {}).filter(([, r]) => !r.error)
    .map(([id, r]) => [id, [r.pixels?.light?.mismatch ?? null, r.pixels?.dark?.mismatch ?? null]]));
}
writeFileSync(out, JSON.stringify(result, null, 1));
console.log(`wrote ${out}`);
