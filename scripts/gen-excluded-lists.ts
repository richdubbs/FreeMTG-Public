/**
 * Writes packages/cards/src/excluded-ids.json and excluded-names.json.
 *
 *   npx tsx scripts/gen-excluded-lists.ts --oracle <oracle-cards-*.jsonl.gz> --default-cards <default-cards-*.jsonl.gz>
 *
 * --oracle is Scryfall's Oracle bulk (the file the index is built from: one object per card, so the rule predicate sees what index-store sees);
 * --default-cards is Scryfall's all-printings file. Two groups are listed by Oracle id because the Oracle bulk cannot tell them (it shows one printing
 * per card, so its `digital` / `games` say nothing about the card): a card with NO paper printing at all (Arena / MTGO / Shandalar / Dreamcast only; the cards a rule already
 * excludes are listed too, because a one-off Scryfall lookup may show another printing of the card) and the Theros challenge-deck cards and tokens (sets thp1-3, tbth, tdag, tfth). The names file holds the name (and face names)
 * of every excluded card with its kind, silver-border / acorn / playtest cards and tokens included, so a deck list can say "not in this game";
 * a name that a card that stays in the game also has is left out (the real card answers to it).
 * Run it again after every card-index refresh: a new digital-only card is not excluded until the list names it.
 */
import { createReadStream, writeFileSync } from 'node:fs';
import { createGunzip } from 'node:zlib';
import { createInterface } from 'node:readline';
import { CHALLENGE_DECK_SETS, classifyCard, excludedKindByRules, type ExcludedKind } from '../packages/cards/src/trim';
import { looseName } from '../packages/cards/src/normalize';

const arg = (k: string): string => {
  const i = process.argv.indexOf(k);
  if (i < 0 || !process.argv[i + 1]) throw new Error(`missing ${k}`);
  return process.argv[i + 1]!;
};
type Obj = Record<string, any>;
async function* objects(file: string): AsyncGenerator<Obj> {
  const rl = createInterface({ input: createReadStream(file).pipe(createGunzip()), crlfDelay: Infinity });
  for await (const line of rl) if (line.startsWith('{')) yield JSON.parse(line.replace(/,$/, '')) as Obj;
}
const idOf = (o: Obj): string | undefined => (o.oracle_id ?? o.card_faces?.[0]?.oracle_id) as string | undefined;
const namesOf = (o: Obj): string[] => [o.name, ...((o.card_faces ?? []) as Array<{ name: string }>).map((f) => f.name)];

const paper = new Set<string>();
const challenge = new Map<string, string>();
for await (const p of objects(arg('--default-cards'))) {
  const id = idOf(p);
  if (!id) continue;
  if (Array.isArray(p.games) && p.games.includes('paper')) paper.add(id);
  if (CHALLENGE_DECK_SETS.includes(p.set)) challenge.set(id, p.name);
}
const sorted = <T>(o: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
const digitalOnly: Record<string, string> = {};
const challengeDeck: Record<string, string> = {};
const oracle: Obj[] = [];
for await (const c of objects(arg('--oracle'))) oracle.push(c);
for (const c of oracle) {
  const id = idOf(c);
  if (!id) continue;
  if (challenge.has(id)) challengeDeck[id] = c.name; // also the ones the raw `set` rule catches: a trimmed card (an older index) has no `set`
  else if ((classifyCard(c) === 'card' || classifyCard(c) === 'excluded') && !paper.has(id)) digitalOnly[id] = c.name; // every card with no paper printing, the rule-excluded ones too: a one-off Scryfall lookup can show another printing of the card ('excluded' here = a card the lists of the previous run caught)
}
const madeFrom = /oracle-cards-(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/.exec(arg('--oracle'));
if (!madeFrom) throw new Error('--oracle must keep its Scryfall file name (oracle-cards-YYYYMMDDhhmmss...): the lists are stamped with that time');
const madeFromBulk = `${madeFrom[1]}-${madeFrom[2]}-${madeFrom[3]}T${madeFrom[4]}:${madeFrom[5]}:${madeFrom[6]}Z`;
writeFileSync('packages/cards/src/excluded-ids.json', JSON.stringify({ madeFromBulk, digitalOnly: sorted(digitalOnly), challengeDeck: sorted(challengeDeck) }, null, 1) + '\n');
const names: Record<string, ExcludedKind> = {};
const kept = new Set<string>();
for (const c of oracle) {
  const id = idOf(c) ?? '';
  const kind: ExcludedKind | null = challengeDeck[id] ? 'special_mode' : (excludedKindByRules(c) ?? (digitalOnly[id] ? 'alchemy' : null));
  const scope = classifyCard(c);
  for (const n of namesOf(c)) {
    if (kind !== null) names[looseName(n)] ??= kind;
    else if (scope === 'card') kept.add(looseName(n));
  }
}
for (const k of kept) delete names[k]; // a name a card that stays in the game also has is not an excluded name
writeFileSync('packages/cards/src/excluded-names.json', JSON.stringify(sorted(names), null, 1) + '\n');
console.log(`digital-only ${Object.keys(digitalOnly).length}, challenge-deck ${Object.keys(challengeDeck).length}, excluded names ${Object.keys(names).length}`);
