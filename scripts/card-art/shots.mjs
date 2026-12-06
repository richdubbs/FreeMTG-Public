// node shots.mjs <outDir> <module...>: one 800x560 PNG per picture.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [out, ...mods] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 400, height: 280 }, deviceScaleFactor: 2 });
for (const m of mods) {
  const mod = await import(`./${m}.mjs`);
  for (const [name, fn] of Object.entries(mod)) {
    if (typeof fn !== 'function' || fn.length) continue;
    await p.setContent(`<html><body style="margin:0">${fn().replace('<svg ', '<svg width="400" height="280" ')}</body></html>`);
    await p.screenshot({ path: `${out}/${name}.png` });
  }
}
await b.close();
