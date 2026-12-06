// node render.mjs <module> [scale]: writes out/<name>.svg for every exported picture, then a contact sheet PNG.
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const mods = process.argv.slice(2);
mkdirSync(new URL('../../.cache/card-art/', import.meta.url), { recursive: true });
const items = [];
for (const m of mods) {
  const mod = await import(`./${m}.mjs`);
  for (const [name, fn] of Object.entries(mod)) {
    if (typeof fn !== 'function' || fn.length) continue;
    const s = fn();
    writeFileSync(new URL(`../../.cache/card-art/${name}.svg`, import.meta.url), s);
    items.push([name, s]);
  }
}
const html = `<html><body style="margin:0;background:#222;display:flex;flex-wrap:wrap;gap:8px;padding:8px;width:1660px;font:14px sans-serif;color:#ddd">${items
  .map(([n, s]) => `<div><div style="width:400px;height:280px;overflow:hidden">${s.replace('<svg ', '<svg width="400" height="280" ')}</div>${n}</div>`)
  .join('')}</body></html>`;
// unique ids per picture when inlined together
let k = 0;
const fixed = html.replace(/<svg [\s\S]*?<\/svg>/g, (one) => {
  k++;
  return one.replace(/id="([^"]+)"/g, `id="p${k}$1"`).replace(/url\(#([^)]+)\)/g, `url(#p${k}$1)`);
});
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1680, height: 400 }, deviceScaleFactor: 1 });
await p.setContent(fixed);
await p.screenshot({ path: new URL(`../../.cache/card-art/sheet-${mods.join('-')}.png`, import.meta.url).pathname, fullPage: true });
await b.close();
console.log(items.length, 'pictures');
