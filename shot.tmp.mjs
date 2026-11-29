import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] }).catch(() => chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }));
const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => m.type()==='error' && errs.push(m.text()));
await p.goto('file://' + process.argv[2]); await p.waitForTimeout(2000);
const h = await p.evaluate(() => document.body.scrollHeight);
const n = Math.ceil(h / 900);
for (let i = 0; i < n; i++) { await p.evaluate((y) => window.scrollTo(0, y), i * 900); await p.waitForTimeout(300); await p.screenshot({ path: `/tmp/g${i}.png` }); }
console.log('height', h, 'shots', n, 'errors', JSON.stringify(errs.slice(0, 5)));
await b.close();
