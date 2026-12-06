/**
 * The computer and its own planeswalkers:
 *  - a minus that uses the planeswalker up is used when it takes away the creature that would kill the computer on the opponent's next turn
 *    (Liliana of the Veil at 2, -2 edict, against a lone Craw Wurm with the computer on 6 life; CR 701.21a, 704.5a, 704.5i), but not for a creature that
 *    is no such threat;
 *  - an attack that is not lethal keeps home the creature that guards a planeswalker from an attacker that would take it to 0 loyalty (CR 306.8, 506.3),
 *    unless the planeswalker dies to the rest anyway.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Opts = NonNullable<Parameters<typeof scenario>[1]>;
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const walker = (name: string, loyalty: number): { name: string; counters: Record<string, number> } => ({ name, counters: { loyalty } });
/** p2 (Bob) is the computer, with the computer's stops; Bob's life is `bobLife`; cards from the fixture when it has them, else from the card index. */
function sc(opts: Opts, bobLife = 20): S {
  const o: Opts = { ...opts, p1: { library: lands(10, 'Plains'), ...opts.p1 }, p2: { library: lands(10, 'Island'), ...opts.p2 } };
  const names = new Set<string>();
  for (const p of [o.p1, o.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...o, defs: [...names].filter((n) => !FIXTURE.has(n)).map(indexCard) });
  s.players[1]!.stops = { ...AI_STOPS };
  s.players[1]!.life = bobLife;
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Alice passes and never blocks; she attacks with `attacks` when she is asked; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number, attacks: (s: S) => unknown[] = () => []): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: s.turn.number > 1 ? attacks(s) : [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const zone = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)?.zone;

describe('a minus that uses the planeswalker up', () => {
  it('Liliana of the Veil at 2, Bob on 6 life, Alice has a lone Craw Wurm: the -2 edict, and the Wurm is gone', () => {
    const s = run(sc({ p1: { battlefield: ['Craw Wurm'] }, p2: { battlefield: [walker('Liliana of the Veil', 2), ...lands(3, 'Swamp')] } }, 6), 2);
    expect(logs(s).some((l) => /activates Liliana of the Veil targeting Alice: -2/.test(l))).toBe(true);
    expect(zone(s, 'Craw Wurm')).toBe('graveyard');
  }, 60000);
  it('Liliana of the Veil at 2, Bob on 20, Alice has a Grizzly Bears: no -2 (the Bears is no threat to Bob)', () => {
    const s = run(sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: [walker('Liliana of the Veil', 2), ...lands(3, 'Swamp')] } }), 2);
    expect(logs(s).some((l) => /activates Liliana of the Veil.*-2/.test(l))).toBe(false);
    expect(zone(s, 'Liliana of the Veil')).toBe('battlefield');
  }, 60000);
  it('Liliana of the Veil at 2, Bob on 6, Alice has a Craw Wurm and a Grizzly Bears: no -2 (Alice would give up the Bears)', () => {
    const s = run(sc({ p1: { battlefield: ['Craw Wurm', 'Grizzly Bears'] }, p2: { battlefield: [walker('Liliana of the Veil', 2), ...lands(3, 'Swamp')] } }, 6), 2);
    expect(logs(s).some((l) => /activates Liliana of the Veil.*-2/.test(l))).toBe(false);
  }, 60000);
});

describe("attacking without leaving the computer's planeswalker open", () => {
  it("Chandra, Torch of Defiance at 2 (3 after her +1), Air Elemental, Alice's Hill Giant: the Elemental stays home and saves Chandra next turn", () => {
    let s = run(sc({ p1: { battlefield: ['Hill Giant'] }, p2: { battlefield: [walker('Chandra, Torch of Defiance', 2), 'Air Elemental', 'Mountain'] } }), 2);
    expect(logs(s).some((l) => /Bob attacks with Air Elemental/.test(l))).toBe(false);
    s = run(s, 3, (x) => [{ attacker: find(x, 'Hill Giant', 'battlefield', 'p1'), defender: find(x, 'Chandra, Torch of Defiance', 'battlefield', 'p2') }]);
    expect(logs(s).some((l) => /Air Elemental blocks Hill Giant/.test(l))).toBe(true);
    expect(zone(s, 'Chandra, Torch of Defiance')).toBe('battlefield');
  }, 60000);
  it('Chandra at 2, Air Elemental, Alice has two Hill Giants: Chandra falls to the other Giant anyway, so the Elemental attacks', () => {
    const s = run(sc({ p1: { battlefield: ['Hill Giant', 'Hill Giant'] }, p2: { battlefield: [walker('Chandra, Torch of Defiance', 2), 'Air Elemental', 'Mountain'] } }), 2);
    expect(logs(s).some((l) => /Bob attacks with Air Elemental/.test(l))).toBe(true);
  }, 60000);
  it('Chandra at 2, Air Elemental, Alice has only a Grizzly Bears (it cannot finish Chandra at 3): the Elemental attacks', () => {
    const s = run(sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: [walker('Chandra, Torch of Defiance', 2), 'Air Elemental', 'Mountain'] } }), 2);
    expect(logs(s).some((l) => /Bob attacks with Air Elemental/.test(l))).toBe(true);
  }, 60000);
});
