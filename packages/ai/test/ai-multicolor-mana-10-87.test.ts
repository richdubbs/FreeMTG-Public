/**
 * The computer playing many-color decks:
 *  - Leyline Binding (flash, a domain cost reduction, "When this enters, exile target nonland permanent an opponent controls until this leaves the
 *    battlefield") with no nonland permanent of the opponent's to exile is kept in hand: its trigger would be removed from the stack (CR 603.3d), and the
 *    flash and the cost reduction do not make the enchantment worth anything by itself;
 *  - with a target, it is still cast;
 *  - Abzan Charm at 6 life facing two 2/2s: not the "draw two cards and you lose 2 life" mode, which leaves the computer dead to the next attack, while
 *    the +1/+1 counters mode costs no life (CR 119.3, 700.2); with no attackers facing it, the draw mode is still taken;
 *  - Prismatic Vista ("Search your library for a basic land card"): with Battlefield Forge as the only white source and Lightning Helix in hand, the
 *    Plains (white without damage, CR 120.3) over an Island; with Tribal Flames in hand (domain, CR 207.2c) on Mountain and Forest, a basic of a new
 *    type, not a third Mountain;
 *  - Arcane Signet ("Add one mana of any color in your commander's color identity") in a game without commanders adds nothing (CR 903.4f): not cast;
 *    Mind Stone still is.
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
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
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
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
const bot1 = (s: S): S => { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); };
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const zone = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)?.zone;
const DOMAIN = ['Plains', 'Island', 'Swamp', 'Mountain'];

describe('ai-multicolor-mana-10-87', () => {
  it('Leyline Binding stays in hand while the opponent has no nonland permanent', () => {
    let s = sc({ p1: { battlefield: ['Plains', 'Plains'] }, p2: { hand: ['Leyline Binding'], battlefield: DOMAIN } });
    s = run(s, 2);
    expect(logs(s).some((l) => /casts Leyline Binding/.test(l))).toBe(false);
    expect(zone(s, 'Leyline Binding')).toBe('hand');
  });
  it("Leyline Binding is still cast with a target: the opponent's Grizzly Bears", () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', 'Plains', 'Plains'] }, p2: { hand: ['Leyline Binding'], battlefield: DOMAIN } });
    s = run(s, 2);
    expect(logs(s).some((l) => /Bob casts Leyline Binding/.test(l))).toBe(true);
    expect(zone(s, 'Grizzly Bears')).toBe('exile');
  });

  it('Abzan Charm at 6 life facing 4 power: the counters mode, not the draw mode', () => {
    let s = sc({ life: 6, p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Plains'] }, p2: { hand: ['Abzan Charm'], battlefield: ['Grizzly Bears', 'Plains', 'Swamp', 'Forest'] } });
    s = run(s, 2);
    const cast = logs(s).find((l) => /Bob casts Abzan Charm/.test(l)) ?? '';
    expect(cast).not.toMatch(/draw two cards/i);
    expect(s.players[1]!.life).toBe(6);
  });
  it('Abzan Charm with nothing attacking it: the draw mode', () => {
    let s = sc({ life: 6, p1: { battlefield: ['Plains'] }, p2: { hand: ['Abzan Charm'], battlefield: ['Grizzly Bears', 'Plains', 'Swamp', 'Forest'] } });
    s = run(s, 2);
    expect(logs(s).find((l) => /Bob casts Abzan Charm/.test(l)) ?? '').toMatch(/draw two cards/i);
  });

  it('Prismatic Vista finds the Plains when the only white source is a pain land', () => {
    let s = sc({ p1: { battlefield: ['Plains'] }, p2: { hand: ['Prismatic Vista', 'Lightning Helix', 'Kitchen Finks'], battlefield: ['Battlefield Forge', 'Swamp'], library: ['Shivan Dragon', 'Island', 'Island', 'Island'] } });
    s = run(s, 2);
    expect(logs(s)).toContain('Plains is put onto the battlefield.');
  });
  it('Prismatic Vista with Tribal Flames in hand finds a basic land type the computer lacks', () => {
    let s = sc({ p1: { battlefield: ['Plains'] }, p2: { hand: ['Prismatic Vista', 'Tribal Flames', 'Grizzly Bears'], battlefield: ['Mountain', 'Forest'], library: ['Grizzly Bears', 'Mountain', 'Forest', 'Mountain', 'Forest', 'Swamp'] } });
    s = run(s, 2);
    const found = logs(s).find((l) => / is put onto the battlefield\.$/.test(l) && /^(Plains|Island|Swamp|Mountain|Forest) /.test(l));
    expect(found).toMatch(/^(Plains|Swamp) /);
  });

  it('Arcane Signet is not cast outside a Commander game; Mind Stone is', () => {
    let s = sc({ p1: { battlefield: ['Plains'] }, p2: { hand: ['Arcane Signet', 'Shivan Dragon'], battlefield: ['Mountain', 'Mountain', 'Mountain'] } });
    s = run(s, 2);
    expect(logs(s).some((l) => /casts Arcane Signet/.test(l))).toBe(false);
    let t = sc({ p1: { battlefield: ['Plains'] }, p2: { hand: ['Mind Stone', 'Shivan Dragon'], battlefield: ['Mountain', 'Mountain', 'Mountain'] } });
    t = run(t, 2);
    expect(logs(t).some((l) => /Bob casts Mind Stone/.test(l))).toBe(true);
  });
});
