import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const G = await import('./green.mjs'), Rd = await import('./red.mjs'), O = await import('./other.mjs');
const rows = [
  ['Green creatures, cost 1 to 8+', [[G.g1,'Cost 1'],[G.g2,'Cost 2'],[G.g3,'Cost 3'],[G.g4,'Cost 4'],[G.g5,'Cost 5'],[G.g6,'Cost 6'],[G.g7,'Cost 7'],[G.g8,'Cost 8 and up']]],
  ['Red creatures, cost 1 to 8+', [[Rd.r1g,'Cost 1'],[Rd.r2g,'Cost 2'],[Rd.r3g,'Cost 3'],[Rd.r4g,'Cost 4'],[Rd.r5g,'Cost 5'],[Rd.r6g,'Cost 6'],[Rd.r7g,'Cost 7'],[Rd.r8g,'Cost 8 and up']]],
  ['Other kinds', [[O.wu3,'White-blue creature, cost 3'],[O.c2art,'Colorless artifact, cost 2'],[O.u1inst,'Blue instant, cost 1'],[O.b5sorc,'Black sorcery, cost 5'],[O.treasure,'Treasure token']]],
];
let k=0;
const pic=(fn)=>{k++;return fn().replace('<svg ','<svg width="300" height="210" ').replace(/id="([^"]+)"/g,`id="p${k}$1"`).replace(/url\(#([^)]+)\)/g,`url(#p${k}$1)`);};
const html=`<html><body style="margin:0;background:#1b1b1f;color:#eee;font:15px system-ui,sans-serif;padding:16px;width:1300px">
<h1 style="font-size:24px;margin:0 0 4px">Card picture samples</h1><div style="color:#aaa;margin-bottom:12px">20 sample pictures. Each group of cards (type, color, cost) gets its own.</div>
${rows.map(([t,items])=>`<h2 style="font-size:18px;margin:16px 0 8px">${t}</h2><div style="display:flex;flex-wrap:wrap;gap:12px">${items.map(([f,l])=>`<div style="width:300px"><div style="border-radius:6px;overflow:hidden;height:210px">${pic(f)}</div><div style="margin-top:4px;color:#ccc">${l}</div></div>`).join('')}</div>`).join('')}
</body></html>`;
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1332,height:600},deviceScaleFactor:2});
await p.setContent(html);await p.screenshot({path:process.argv[2],fullPage:true});await b.close();
