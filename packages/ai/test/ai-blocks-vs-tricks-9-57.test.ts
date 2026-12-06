/**
 * The computer picks blocks with its own instant-speed tricks in mind (CR 509.1, then the trick after blocks, CR 509.2, 116.3): a pump spell (Giant
 * Growth), a protection shield (Gods Willing, Brave the Elements, Mother of Runes: CR 702.16e) or a creature's own pump ability (Frozen Shade) lets a
 * blocker kill the attacker and live. Without the mana, or when the trick would not win the fight, it does not block.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => { const l = LINES.find((l) => (JSON.parse(l) as { name: string }).name === name); if (!l) throw new Error(name); return compileCard(JSON.parse(l)); };
const FIXTURE = new Set(fixtureCardNames());
type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values((p ?? {}) as object)) for (const x of (z as (string | { name: string })[]) ?? []) names.add(typeof x === 'string' ? x : x.name);
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  for (const p of s.players.slice(1)) p.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function botStep(s: S): S { const v = viewFor(s, s.pending.player); return step(s, chooseAction(v, v.pending!, 'seed')); }
const nm = (s: GameState, id: string) => s.defs[s.objects[id]!.defId]!.name;
function run(s: S, until: (s: S) => boolean, p1Atk: string[] = [], p1Blk: [string, string][] = []): S {
  for (let i = 0; i < 400 && !s.result && !until(s); i++) {
    const k = s.pending.kind;
    const d = s.pending as unknown as { candidates: { id: string }[]; attackers?: string[] };
    if (s.pending.player !== 'p1') { s = botStep(s); continue; }
    if (k === 'declareAttackers') s = ans(s, { kind: k, attacks: d.candidates.filter((c) => p1Atk.includes(nm(s, c.id))).map((c) => ({ attacker: c.id, defender: 'p2' })) });
    else if (k === 'declareBlockers') {
      const atk = s.combat!.attackers.map((a) => a.id);
      const mine = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
      const blocks = p1Blk.flatMap(([b, a]) => { const bi = mine.find((x) => nm(s, x) === b); const ai = atk.find((x) => nm(s, x) === a); return bi && ai ? [{ blocker: bi, attacker: ai }] : []; });
      s = ans(s, { kind: k, blocks });
    } else if (k === 'priority') s = step(s, { type: 'pass', player: 'p1' });
    else s = botStep(s);
  }
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const show = (title: string, s: GameState, from = 0) => console.log(`\n=== ${title}\n` + s.log.slice(from).map((e) => e.text).filter((t) => !/passes|untaps|draws|Step|step|phase/.test(t)).join('\n'));
const toTurn = (n: number) => (t: S) => t.turn.number === n && t.turn.step === 'main2' || t.turn.number > n;

const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const onField = (s: GameState, name: string, owner: string): number =>
  Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === name && o.owner === owner && o.zone === 'battlefield').length;
const used = (s: GameState, name: string): boolean => logs(s).some((t) => t.startsWith(`Bob casts ${name}`) || t.startsWith(`Bob activates ${name}`));
const W2 = (card: string, extra: string[] = []): string[] => [card, 'Savannah Lions', ...extra, ...lands(2, 'Plains')];
const blocks = (s: GameState, b: string, a: string): boolean => logs(s).some((t) => t.startsWith('Bob blocks:') && t.includes(`${b} blocks ${a}`));
const p2 = (s: GameState): number => s.players[1]!.life;
const attack = (opts: NonNullable<Opts>, atk: string): S => run(sc(opts), toTurn(1), [atk]);

describe('blocks that a trick wins', () => {
  it('Giant Growth: Grizzly Bears blocks Hill Giant, pumps, the Giant dies and the Bears live', () => {
    const s = attack({ p1: { battlefield: ['Hill Giant', ...lands(4, 'Mountain')] }, p2: { hand: ['Giant Growth'], battlefield: ['Grizzly Bears', 'Forest'] } }, 'Hill Giant');
    expect(blocks(s, 'Grizzly Bears', 'Hill Giant')).toBe(true);
    expect(used(s, 'Giant Growth')).toBe(true);
    expect(onField(s, 'Hill Giant', 'p1')).toBe(0);
    expect(onField(s, 'Grizzly Bears', 'p2')).toBe(1);
    expect(p2(s)).toBe(20);
  });
  it('Gods Willing: Serra Angel blocks Typhoid Rats and gets protection from black', () => {
    const s = attack({ p1: { battlefield: ['Typhoid Rats', ...lands(4, 'Swamp')] }, p2: { hand: ['Gods Willing'], battlefield: ['Serra Angel', 'Plains'] } }, 'Typhoid Rats');
    expect(blocks(s, 'Serra Angel', 'Typhoid Rats')).toBe(true);
    expect(logs(s)).toContain('Bob chooses black (Gods Willing).');
    expect(onField(s, 'Typhoid Rats', 'p1')).toBe(0);
    expect(onField(s, 'Serra Angel', 'p2')).toBe(1);
  });
  it('Brave the Elements: Serra Angel blocks Typhoid Rats and the white creatures get protection from black', () => {
    const s = attack({ p1: { battlefield: ['Typhoid Rats', ...lands(4, 'Swamp')] }, p2: { hand: ['Brave the Elements'], battlefield: ['Serra Angel', 'Plains'] } }, 'Typhoid Rats');
    expect(blocks(s, 'Serra Angel', 'Typhoid Rats')).toBe(true);
    expect(logs(s)).toContain('Bob chooses black (Brave the Elements).');
    expect(onField(s, 'Typhoid Rats', 'p1')).toBe(0);
    expect(onField(s, 'Serra Angel', 'p2')).toBe(1);
  });
  it('Mother of Runes beside Serra Angel: one of them blocks Typhoid Rats with protection from black, both live', () => {
    const s = attack({ p1: { battlefield: ['Typhoid Rats', ...lands(4, 'Swamp')] }, p2: { battlefield: ['Serra Angel', { name: 'Mother of Runes', since: -1 }, 'Plains'] } }, 'Typhoid Rats');
    expect(blocks(s, 'Serra Angel', 'Typhoid Rats') || blocks(s, 'Mother of Runes', 'Typhoid Rats')).toBe(true);
    expect(logs(s)).toContain('Bob chooses black (Mother of Runes).');
    expect(onField(s, 'Typhoid Rats', 'p1')).toBe(0);
    expect(onField(s, 'Serra Angel', 'p2') + onField(s, 'Mother of Runes', 'p2')).toBe(2);
    expect(p2(s)).toBe(20);
  });
  it('Mother of Runes alone: she blocks Typhoid Rats, gives herself protection from black and lives', () => {
    const s = attack({ p1: { battlefield: ['Typhoid Rats', ...lands(4, 'Swamp')] }, p2: { battlefield: [{ name: 'Mother of Runes', since: -1 }, 'Plains'] } }, 'Typhoid Rats');
    expect(blocks(s, 'Mother of Runes', 'Typhoid Rats')).toBe(true);
    expect(logs(s).some((t) => t.startsWith('Bob activates Mother of Runes targeting Mother of Runes'))).toBe(true);
    expect(onField(s, 'Typhoid Rats', 'p1')).toBe(0);
    expect(onField(s, 'Mother of Runes', 'p2')).toBe(1);
  });
  it('Frozen Shade with three Swamps blocks Hill Giant and pumps itself three times', () => {
    const s = attack({ p1: { battlefield: ['Hill Giant', ...lands(4, 'Mountain')] }, p2: { battlefield: ['Frozen Shade', ...lands(3, 'Swamp')] } }, 'Hill Giant');
    expect(blocks(s, 'Frozen Shade', 'Hill Giant')).toBe(true);
    expect(logs(s).filter((t) => t.startsWith('Bob activates Frozen Shade')).length).toBe(3);
    expect(onField(s, 'Hill Giant', 'p1')).toBe(0);
    expect(onField(s, 'Frozen Shade', 'p2')).toBe(1);
  });
});

describe('no block when the trick is not there or does not win', () => {
  it('Giant Growth with no untapped Forest: no block, takes 3', () => {
    const s = attack({ p1: { battlefield: ['Hill Giant', ...lands(4, 'Mountain')] }, p2: { hand: ['Giant Growth'], battlefield: ['Grizzly Bears'] } }, 'Hill Giant');
    expect(logs(s)).toContain('Bob declares no blockers.');
    expect(p2(s)).toBe(17);
  });
  it('Giant Growth against Craw Wurm (the pumped Bears still die): no block', () => {
    const s = attack({ p1: { battlefield: ['Craw Wurm', ...lands(6, 'Forest')] }, p2: { hand: ['Giant Growth'], battlefield: ['Grizzly Bears', 'Forest'] } }, 'Craw Wurm');
    expect(logs(s)).toContain('Bob declares no blockers.');
    expect(onField(s, 'Grizzly Bears', 'p2')).toBe(1);
  });
  it('Frozen Shade with two Swamps against Hill Giant: no block', () => {
    const s = attack({ p1: { battlefield: ['Hill Giant', ...lands(4, 'Mountain')] }, p2: { battlefield: ['Frozen Shade', ...lands(2, 'Swamp')] } }, 'Hill Giant');
    expect(logs(s)).toContain('Bob declares no blockers.');
    expect(onField(s, 'Frozen Shade', 'p2')).toBe(1);
  });
  it('one Giant Growth, two Hill Giants attack, two Grizzly Bears: only one Bears blocks', () => {
    const s = attack({ p1: { battlefield: ['Hill Giant', 'Hill Giant', ...lands(4, 'Mountain')] }, p2: { hand: ['Giant Growth'], battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Forest'] } }, 'Hill Giant');
    expect(onField(s, 'Grizzly Bears', 'p2')).toBe(2);
    expect(onField(s, 'Hill Giant', 'p1')).toBe(1);
    expect(p2(s)).toBe(17);
  });
});
