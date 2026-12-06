/**
 * Activated abilities on the computer's permanents (CR 602): a pump that ends with the turn (CR 611.2, 514.2) is not bought at the opponent's end step;
 * a mana rock's "Sacrifice ~: Draw a card." is cashed in once lands are plentiful (CR 701.21a); a creature nobody can block attacks when the mana for
 * its firebreathing makes the attack lethal (CR 510.1a, 704.5a); Butcher Orgg divides its damage when blocked (CR 510.1a, 510.1c).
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
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice passes, never attacks, and blocks the first attacker with `blocker` when given; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number, blocker?: string): S {
  for (let i = 0; i < 3000 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); continue; }
    if (k === 'declareBlockers') {
      const att = s.combat?.attackers[0]?.id;
      s = ans(s, { kind: k, blocks: blocker && att ? [{ blocker: find(s, blocker, 'battlefield', 'p1'), attacker: att }] : [] });
    } else if (k === 'declareAttackers') s = ans(s, { kind: k, attacks: [] });
    else s = step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const activations = (s: GameState, name: string): number => s.log.filter((e) => e.text.startsWith(`Bob activates ${name}`)).length;
const zone = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)?.zone;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

describe('ai-abilities', () => {
  it('Frozen Shade is not pumped at the end of the opponent\'s turn (the boost ends with the turn)', () => {
    const s = run(sc({ p1: { battlefield: lands(2, 'Forest') }, p2: { battlefield: ['Frozen Shade', ...lands(5, 'Swamp')] } }), 1);
    expect(activations(s, 'Frozen Shade')).toBe(0);
  });
  it('Shivan Dragon is not pumped at the end of the opponent\'s turn', () => {
    const s = run(sc({ p1: { battlefield: lands(2, 'Forest') }, p2: { battlefield: ['Shivan Dragon', ...lands(6, 'Mountain')] } }), 1);
    expect(activations(s, 'Shivan Dragon')).toBe(0);
  });
  it('Shivan Dragon still pumps an unblocked attack into a lethal one, and only as much as needed', () => {
    const s = run(sc({ life: 8, p1: { battlefield: lands(2, 'Forest') }, p2: { battlefield: ['Shivan Dragon', ...lands(6, 'Mountain')] } }), 2);
    expect(s.result?.winner).toBe('p2');
    expect(activations(s, 'Shivan Dragon')).toBe(3);
  });
  it('a 0-power Frozen Shade nobody can block attacks when its mana makes the attack lethal', () => {
    const s = run(sc({ life: 5, p1: { battlefield: lands(2, 'Forest') }, p2: { battlefield: ['Frozen Shade', ...lands(5, 'Swamp')] } }), 2);
    expect(s.result?.winner).toBe('p2');
  });
  it('Mind Stone is sacrificed for a card at the end of the opponent\'s turn once the computer has seven lands', () => {
    const s = run(sc({ p1: { battlefield: lands(2, 'Forest') }, p2: { hand: ['Grizzly Bears'], battlefield: ['Mind Stone', ...lands(7, 'Island')] } }), 1);
    expect(zone(s, 'Mind Stone')).toBe('graveyard');
  });
  it('Commander\'s Sphere is sacrificed for a card once the computer has seven lands', () => {
    const s = run(sc({ p1: { battlefield: lands(2, 'Forest') }, p2: { hand: ['Grizzly Bears'], battlefield: ["Commander's Sphere", ...lands(7, 'Island')] } }), 1);
    expect(zone(s, "Commander's Sphere")).toBe('graveyard');
  });
  it('Mind Stone is kept with only three lands', () => {
    const s = run(sc({ p1: { battlefield: lands(2, 'Forest') }, p2: { battlefield: ['Mind Stone', ...lands(3, 'Island')] } }), 1);
    expect(zone(s, 'Mind Stone')).toBe('battlefield');
  });
  it('Mind Stone is kept while a card in hand costs more than the lands make', () => {
    const s = run(sc({ p1: { battlefield: lands(2, 'Forest') }, p2: { hand: ['Darksteel Colossus'], battlefield: ['Mind Stone', ...lands(7, 'Island')] } }), 1);
    expect(zone(s, 'Mind Stone')).toBe('battlefield');
  });
  it('Butcher Orgg blocked by a 2/2 kills the blocker and the 1/1 beside it and sends the rest to the player', () => {
    const s = run(sc({ p1: { battlefield: ['Grizzly Bears', 'Llanowar Elves', ...lands(2, 'Forest')] }, p2: { battlefield: ['Butcher Orgg', ...lands(2, 'Mountain')] } }), 2, 'Grizzly Bears');
    expect(zone(s, 'Grizzly Bears')).toBe('graveyard');
    expect(zone(s, 'Llanowar Elves')).toBe('graveyard');
    expect(lifeOf(s, 'p1')).toBe(17);
  });
  it('Butcher Orgg blocked sends all its damage to a player it kills', () => {
    const s = run(sc({ life: 6, p1: { battlefield: ['Grizzly Bears', ...lands(2, 'Forest')] }, p2: { battlefield: ['Butcher Orgg', ...lands(2, 'Mountain')] } }), 2, 'Grizzly Bears');
    expect(s.result?.winner).toBe('p2');
  });
});
