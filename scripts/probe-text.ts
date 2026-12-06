/**
 * Shows how the parser reads lines of rules text: each ability it builds, the gate's verdict and the diagnostics, for a made-up card named "Probe".
 *
 *   npx tsx scripts/probe-text.ts [file]      default file: .cache/probe/in.txt (git-ignored); W=<n> sets how many characters of each ability are shown
 *
 * One line per card in the file: `<type line>|<rules text>`, with `\n` between abilities, e.g. `Instant|Draw a card.\nScry 1.`.
 */
import { readFileSync } from 'node:fs';
import type { OracleCard } from '../packages/engine/src/types/card';
import { defaultParseOptions, parseCard } from '../packages/engine/src/parser/parse';
import { TEMPLATE_SET } from '../packages/engine/src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../packages/engine/src/model/capabilities';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const width = Number(process.env['W'] ?? 600);
const file = process.argv[2] ?? process.env['PROBE'] ?? '.cache/probe/in.txt';

for (const l of readFileSync(file, 'utf8').split('\n').filter(Boolean)) {
  const bar = l.indexOf('|');
  if (bar < 0) throw new Error(`no "|" between the type line and the text: ${l}`);
  const type = l.slice(0, bar);
  const text = l.slice(bar + 1).replace(/\\n/g, '\n');
  const card = { name: 'Probe', layout: 'normal', type_line: type, oracle_text: text } as OracleCard;
  const f = parseCard(card, OPTS).faces[0]!;
  console.log('>>', text);
  for (const a of f.abilities) console.log(a.kind, JSON.stringify(a).slice(0, width));
  for (const g of f.gate) console.log('gate', g.ok, (g as { reason?: string }).reason ?? '');
  for (const d of (f as { diagnostics?: { message?: string }[] }).diagnostics ?? []) console.log('diag', String(d.message ?? JSON.stringify(d)).slice(0, 400));
}
