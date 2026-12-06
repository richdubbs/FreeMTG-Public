/**
 * Creatures whose value is the hit on a player:
 *  - Equipment before combat goes on the creature none of the opponent's untapped creatures could block (Sword of Fire and Ice on Phantom Warrior,
 *    not on a Hill Giant that a Craw Wurm would stop), so its "deals combat damage to a player" trigger happens;
 *  - a 0-power attacker that pays off when unblocked (Swamp Mosquito, CR 508.1m, 509.5) is blocked by a creature that survives it (Ornithopter);
 *  - the "you may" question of the player's own trigger shows what a yes costs (Ophidian: "If you do, ... assigns no combat damage");
 *  - the computer still attacks with Ophidian and Hypnotic Specter, and the random discard says what was discarded.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());
type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
const nm = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Bob's turn 2: who attacks, what got equipped */
function bobTurn(opts: NonNullable<Opts>, prep?: (s: S) => void): string[] {
  let s = sc(opts); prep?.(s); const out: string[] = [];
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= 2; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') {
      const v = viewFor(s, 'p2'); const a = chooseAction(v, v.pending!, 'seed') as any;
      if (k === 'declareAttackers') out.push('attacks: ' + (a.answer?.attacks ?? []).map((x: { attacker: string }) => nm(s, x.attacker)).join(','));
      s = step(s, a);
    } else s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  for (const o of Object.values(s.objects)) if (o.attachedTo) out.push(`${nm(s, o.id)} on ${nm(s, o.attachedTo)}`);
  out.push(...s.log.map((e) => e.text).filter((t) => /Bob|Alice/.test(t)));
  return out;
}
/** Alice attacks with all her creatures on turn 1; Bob blocks. */
function aliceAttacks(opts: NonNullable<Opts>, prep?: (s: S) => void): string[] {
  let s = sc(opts); prep?.(s); const out: string[] = [];
  for (let i = 0; i < 400 && !s.result && s.turn.number <= 1; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') {
      const v = viewFor(s, 'p2'); const a = chooseAction(v, v.pending!, 'seed') as any;
      if (k === 'declareBlockers') out.push('blocks: ' + (a.answer?.blocks ?? []).map((x: { attacker: string; blocker: string }) => `${nm(s, x.blocker)}->${nm(s, x.attacker)}`).join(','));
      s = step(s, a);
    } else if (k === 'declareAttackers') {
      const d = s.pending as any; s = ans(s, { kind: k, attacks: d.candidates.map((c: any) => ({ attacker: c.id, defender: 'p2' })) });
    } else if (k === 'declareBlockers') s = ans(s, { kind: k, blocks: [] });
    else if (s.pending.player === 'p1' && k !== 'priority') { out.push('ALICE DECISION ' + k + ': ' + JSON.stringify(s.pending)); const v = viewFor(s, 'p1'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
    else s = step(s, { type: 'pass', player: 'p1' });
  }
  out.push(...s.log.map((e) => e.text).slice(-8));
  out.push('poison Bob ' + s.players[1]!.poison + ' life Bob ' + s.players[1]!.life);
  return out;
}
const equip = (e: string, c: string) => (s: S): void => { const f = (n: string) => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === n)!; f(e).attachedTo = f(c).id; };
const L = (n: number, x = 'Island'): string[] => Array(n).fill(x) as string[];
const has = (out: string[], re: RegExp): boolean => out.some((l) => re.test(l));

describe('ui-audit 9-01: creatures that pay off on hitting a player', () => {
  it('Sword of Fire and Ice goes on the unblockable Phantom Warrior, not on the Hill Giant the Craw Wurm would stop, and its trigger happens', () => {
    const out = bobTurn({ p2: { battlefield: ['Sword of Fire and Ice', 'Hill Giant', 'Phantom Warrior', ...L(2)] }, p1: { battlefield: ['Craw Wurm'] } });
    expect(out).toContain('Sword of Fire and Ice on Phantom Warrior');
    expect(out).toContain('attacks: Phantom Warrior');
    expect(has(out, /^Bob's Sword of Fire and Ice triggers targeting Alice:/)).toBe(true);
  });
  it('Sword of Feast and Famine goes on the flying Wind Drake when the opponent has only a Craw Wurm', () => {
    const out = bobTurn({ p2: { battlefield: ['Sword of Feast and Famine', 'Hill Giant', 'Wind Drake', ...L(2)] }, p1: { battlefield: ['Craw Wurm'], hand: ['Plains'] } });
    expect(out).toContain('Sword of Feast and Famine on Wind Drake');
  });
  it('against no possible blocker the biggest creature still gets the Sword (nothing changes)', () => {
    const out = bobTurn({ p2: { battlefield: ['Sword of Fire and Ice', 'Hill Giant', 'Phantom Warrior', ...L(2)] }, p1: { battlefield: [] } });
    expect(out).toContain('Sword of Fire and Ice on Hill Giant');
  });
  it('Swamp Mosquito (0/1 flier) attacking is blocked by Ornithopter, so no poison counter', () => {
    const out = aliceAttacks({ p1: { battlefield: ['Swamp Mosquito'] }, p2: { battlefield: ['Ornithopter'] } });
    expect(out).toContain('blocks: Ornithopter->Swamp Mosquito');
    expect(out).toContain('poison Bob 0 life Bob 20');
  });
  it("the player's own Ophidian question says that drawing means no combat damage", () => {
    const out = aliceAttacks({ p1: { battlefield: ['Ophidian'] }, p2: { battlefield: [], hand: ['Island'] } });
    expect(has(out, /ALICE DECISION yesNo: .*Ophidian: you may draw a card\. Do you\? \(.*If you do, Ophidian assigns no combat damage this turn\.\)/)).toBe(true);
  });
  it('the computer attacks with Ophidian past Grizzly Bears and draws', () => {
    const out = bobTurn({ p2: { battlefield: ['Ophidian'] }, p1: { battlefield: ['Grizzly Bears'], hand: ['Island'] } });
    expect(out).toContain('attacks: Ophidian');
    expect(has(out, /Bob chooses to: draw a card \(Ophidian\)/)).toBe(true);
  });
  it("the computer's Hypnotic Specter attacks and the log names the card discarded at random", () => {
    const out = bobTurn({ p2: { battlefield: ['Hypnotic Specter'] }, p1: { battlefield: ['Grizzly Bears'], hand: ['Plains', 'Island'] } });
    expect(out).toContain('attacks: Hypnotic Specter');
    expect(has(out, /^The ability of Hypnotic Specter resolves: Alice discards [A-Z][a-z]+ at random\.$/)).toBe(true);
  });
});
