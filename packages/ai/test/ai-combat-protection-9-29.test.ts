/**
 * The computer's protection tricks in a fight (CR 702.16e: damage from a source with the quality is prevented; CR 702.16f: a creature with the
 * quality can't block it). Gods Willing, Mother of Runes and Brave the Elements are used after blockers are declared to keep a creature that would
 * die in the fight, and in the main phase to make an attacker the opponent's only blockers can't block when that is lethal. Kept when the creature
 * lives anyway. The log names the amount and the protection that stopped the damage.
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

describe('protection to win a fight, after blockers are declared', () => {
  it('Gods Willing: Savannah Lions blocks Grizzly Bears, gets protection from green, kills it and lives', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', ...lands(4, 'Forest')] }, p2: { hand: ['Gods Willing'], battlefield: ['Savannah Lions', ...lands(2, 'Plains')] } });
    s = run(s, toTurn(1), ['Grizzly Bears']);
    expect(logs(s)).toContain('Bob casts Gods Willing targeting Savannah Lions.');
    expect(logs(s)).toContain('Bob chooses green (Gods Willing).');
    expect(logs(s)).toContain("Grizzly Bears's 2 damage to Savannah Lions is prevented by protection from green.");
    expect(onField(s, 'Savannah Lions', 'p2')).toBe(1);
    expect(onField(s, 'Grizzly Bears', 'p1')).toBe(0);
  });
  it('Gods Willing: the computer at 3 chump-blocks a Hill Giant with Savannah Lions and keeps the Lions (protection from red)', () => {
    let s = sc({ p1: { battlefield: ['Hill Giant', ...lands(4, 'Mountain')] }, p2: { hand: ['Gods Willing'], battlefield: ['Savannah Lions', ...lands(2, 'Plains')] } });
    s.players[1]!.life = 3;
    s = run(s, toTurn(1), ['Hill Giant']);
    expect(logs(s)).toContain('Bob chooses red (Gods Willing).');
    expect(onField(s, 'Savannah Lions', 'p2')).toBe(1);
    expect(s.players[1]!.life).toBe(3);
  });
  it('Gods Willing: its attacking Savannah Lions blocked by Grizzly Bears wins the fight', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', ...lands(4, 'Forest')] }, p2: { hand: ['Gods Willing'], battlefield: ['Savannah Lions', ...lands(2, 'Plains')] } });
    s = run(s, (t) => t.turn.number === 2);
    s = run(s, toTurn(2), [], [['Grizzly Bears', 'Savannah Lions']]);
    expect(logs(s)).toContain('Bob chooses green (Gods Willing).');
    expect(onField(s, 'Savannah Lions', 'p2')).toBe(1);
    expect(onField(s, 'Grizzly Bears', 'p1')).toBe(0);
  });
  it('Brave the Elements: its blocked white attacker gets protection from green and lives', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', ...lands(4, 'Forest')] }, p2: { hand: ['Brave the Elements'], battlefield: ['Savannah Lions', ...lands(2, 'Plains')] } });
    s = run(s, (t) => t.turn.number === 2);
    s = run(s, toTurn(2), [], [['Grizzly Bears', 'Savannah Lions']]);
    expect(logs(s)).toContain('Bob chooses green (Brave the Elements).');
    expect(onField(s, 'Savannah Lions', 'p2')).toBe(1);
  });
  it('Mother of Runes: on Alice\'s turn its Savannah Lions blocks a Hill Giant and Mother gives it protection from red', () => {
    let s = sc({ p1: { battlefield: ['Hill Giant', ...lands(4, 'Mountain')] }, p2: { battlefield: W2('Mother of Runes') } });
    s = run(s, (t) => t.turn.number === 3);
    s.players[1]!.life = 3;
    s = run(s, toTurn(3), ['Hill Giant']);
    expect(logs(s).some((t) => t.startsWith('Bob activates Mother of Runes targeting Savannah Lions') || t.startsWith('Bob activates Mother of Runes targeting Mother of Runes'))).toBe(true);
    expect(logs(s).some((t) => /Hill Giant's 3 damage to .* is prevented by protection from red\./.test(t))).toBe(true);
    expect(s.players[1]!.life).toBe(3);
  });
  it('kept when the creature lives anyway: Serra Angel blocks Grizzly Bears, no Gods Willing', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', ...lands(4, 'Forest')] }, p2: { hand: ['Gods Willing'], battlefield: ['Serra Angel', ...lands(2, 'Plains')] } });
    s = run(s, toTurn(1), ['Grizzly Bears']);
    expect(used(s, 'Gods Willing')).toBe(false);
  });
});

describe('protection to get past the blockers, before blocks', () => {
  it('Gods Willing: Alice at 2 with only Grizzly Bears; Lions gets protection from green in the main phase and attacks for the win', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', ...lands(4, 'Forest')] }, p2: { hand: ['Gods Willing'], battlefield: ['Savannah Lions', ...lands(2, 'Plains')] } });
    s.players[0]!.life = 2;
    s = run(s, (t) => t.turn.number === 2);
    s = run(s, toTurn(2), [], [['Grizzly Bears', 'Savannah Lions']]);
    expect(logs(s)).toContain('Bob chooses green (Gods Willing).');
    expect(s.result?.winner).toBe('p2');
  });
  it('Mother of Runes gives the Lions, not herself, protection from green, and the Lions attack for the win', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', ...lands(4, 'Forest')] }, p2: { battlefield: W2('Mother of Runes') } });
    s.players[0]!.life = 2;
    s = run(s, (t) => t.turn.number === 2);
    s = run(s, toTurn(2), [], [['Grizzly Bears', 'Savannah Lions']]);
    expect(logs(s).some((t) => t.startsWith('Bob activates Mother of Runes targeting Savannah Lions'))).toBe(true);
    expect(s.result?.winner).toBe('p2');
  });
  it('not lethal (Alice at 20): Gods Willing is not spent before the attack', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', ...lands(4, 'Forest')] }, p2: { hand: ['Gods Willing'], battlefield: ['Savannah Lions', ...lands(2, 'Plains')] } });
    s = run(s, (t) => t.turn.number === 2);
    s = run(s, (t) => t.turn.number === 2 && (t.turn.step !== 'main1' && t.turn.step !== 'upkeep' && t.turn.step !== 'draw' && t.turn.step !== 'untap'));
    expect(used(s, 'Gods Willing')).toBe(false);
  });
});
