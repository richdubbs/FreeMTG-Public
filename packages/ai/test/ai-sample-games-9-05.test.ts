/**
 * Mistakes seen in whole computer-vs-computer games with the app's built-in decks:
 *  - a creature whose "{T}: this creature deals 1 damage to any target" does what its attack would (Prodigal Pyromancer) stays home and pings instead of
 *    attacking into open mana (CR 602.2, 508.1f); it still joins an attack that is lethal;
 *  - the life an attacker's own attack trigger surely takes (Archon of Cruelty: "target opponent ... loses 3 life", CR 508.1m, 603.3) counts toward a
 *    lethal attack, two players and four;
 *  - a land woken into a creature until end of turn (Restless Anchorage, CR 611.2a) is no blocker on the opponent's turn, so it is not kept home for defense
 *    once its mana is spent;
 *  - "X damage, twice X if X is 6 or more" (Shatterskull Smashing) is read as X below 6 (CR 107.3, 608.2c): X = 1 is not cast at a 2/2 it can't kill.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { mpScenario } from '../../engine/test/m12/rules/helpers';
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
const botFor = (s: S, p: string): S => { const v = viewFor(s, p as 'p1'); return step(s, chooseAction(v, v.pending!, 'seed')); };
const bot = (s: S): S => botFor(s, 'p2');
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : k === 'priority' ? step(s, { type: 'pass', player: 'p1' }) : botFor(s, 'p1');
  }
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const zone = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)?.zone;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const handOf = (s: GameState, p: string): string[] => s.zones.hand[p as 'p1']!.map((id) => s.defs[s.objects[id]!.defId]!.name);

describe('built-in decks in whole games (9-05)', () => {
  it('Prodigal Pyromancer stays home against open mana and pings at the end of the turn', () => {
    let s = sc({ p1: { battlefield: lands(3, 'Plains'), hand: ['Raise the Alarm'] }, p2: { battlefield: ['Prodigal Pyromancer', ...lands(5, 'Mountain')], hand: ['Hill Giant'] } });
    s = run(s, 3);
    expect(s.log.some((e) => e.text.includes('attacks with Prodigal Pyromancer'))).toBe(false);
    expect(lifeOf(s, 'p1')).toBe(19);
  });
  it('Prodigal Pyromancer and Hill Giant still finish a player at 4 life', () => {
    let s = sc({ p1: { battlefield: lands(3, 'Plains') }, p2: { battlefield: ['Prodigal Pyromancer', 'Hill Giant', ...lands(5, 'Mountain')] } });
    s.players[0]!.life = 4;
    s = run(s, 2);
    expect(s.result?.winner).toBe('p2');
  });
  it("Archon of Cruelty attacks into a deathtouch blocker when its attack trigger's 3 life loss is lethal", () => {
    let s = sc({ p1: { battlefield: ['Vampire Nighthawk', ...lands(3, 'Swamp')] }, p2: { battlefield: ['Archon of Cruelty', ...lands(5, 'Swamp')] } });
    s.players[0]!.life = 2;
    s = run(s, 2);
    expect(s.result?.winner).toBe('p2');
  });
  it('Archon of Cruelty stays home against the deathtouch blocker when the trigger is not lethal', () => {
    let s = sc({ p1: { battlefield: ['Vampire Nighthawk', ...lands(3, 'Swamp')] }, p2: { battlefield: ['Archon of Cruelty', ...lands(5, 'Swamp')] } });
    s.players[0]!.life = 5;
    s = run(s, 2);
    expect(s.log.some((e) => e.text.includes('attacks with Archon of Cruelty'))).toBe(false);
  });
  it('four players: Archon of Cruelty attacks the player its trigger finishes', () => {
    const defs = ['Archon of Cruelty', 'Vampire Nighthawk', 'Swamp'].map(indexCard);
    const nh = { battlefield: ['Vampire Nighthawk', 'Swamp', 'Swamp'] };
    let s = mpScenario({ defs, zones: { p1: nh, p2: { battlefield: ['Archon of Cruelty', 'Swamp', 'Swamp', 'Swamp'] }, p3: nh, p4: nh } }) as S;
    s.players[2]!.life = 2;
    for (let i = 0; i < 400 && s.turn.number < 3 && !s.players[2]!.hasLost; i++) {
      const p = s.pending.player;
      const k = s.pending.kind;
      if (p === 'p2') s = botFor(s, p);
      else if (k === 'declareAttackers') s = ans(s, { kind: k, attacks: [] });
      else if (k === 'priority') s = step(s, { type: 'pass', player: p });
      else s = botFor(s, p);
    }
    expect(s.players[2]!.hasLost).toBe(true);
  });
  it('Restless Anchorage woken at 2 life attacks instead of staying home as a blocker it will not be', () => {
    let s = sc({ p1: { battlefield: ['Colossal Dreadmaw', 'Craw Wurm', ...lands(6, 'Forest')] }, p2: { battlefield: ['Restless Anchorage', 'Spyglass Siren', 'Novice Inspector', ...lands(4, 'Island')] } });
    s.players[1]!.life = 2;
    s = run(s, 2);
    const woke = s.log.some((e) => e.text.includes('activates Restless Anchorage'));
    expect(!woke || s.log.some((e) => e.text.includes('attacks with') && e.text.includes('Restless Anchorage'))).toBe(true);
  });
  it('Shatterskull Smashing with X = 1 is not cast at a 2/2 it cannot kill', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', ...lands(3, 'Forest')] }, p2: { battlefield: lands(2, 'Mountain'), library: ['Hill Giant', 'Hill Giant'], hand: ['Shatterskull Smashing // Shatterskull, the Hammer Pass', 'Mountain'] } });
    s = run(s, 2);
    expect(s.log.some((e) => e.text.includes('casts Shatterskull Smashing'))).toBe(false);
    expect(zone(s, 'Grizzly Bears')).toBe('battlefield');
  });
  it('Shatterskull Smashing with X = 2 kills the 2/2', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', ...lands(3, 'Forest')] }, p2: { battlefield: lands(3, 'Mountain'), library: ['Cancel', 'Cancel'], hand: ['Shatterskull Smashing // Shatterskull, the Hammer Pass', 'Mountain'] } });
    s = run(s, 2);
    expect(zone(s, 'Grizzly Bears')).toBe('graveyard');
  });
});
