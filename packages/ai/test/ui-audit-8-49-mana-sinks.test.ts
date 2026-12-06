/**
 * Firebreathing with spare mana (CR 602.1, 611.2, 510.1a): after blockers are declared, an attacker whose extra power reaches the player (unblocked, or
 * blocked with trample, CR 702.19b) is pumped with the mana no card in hand still needs this turn; never before blockers, never for a blocked attacker
 * without trample.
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
/** The steps in which the computer activated `name`. */
const pumpSteps: string[] = [];
/**
 * Until turn 2 ends. Alice passes and blocks the first attacker with `blocker` when given. The computer decides; with `attacker`, the test declares
 * Bob's attack with that creature and passes for Bob until blockers are declared, so only the computer's combat choices are tested.
 */
function run(s: S, name: string, blocker?: string, attacker?: string): S {
  pumpSteps.length = 0;
  for (let i = 0; i < 3000 && !s.result && s.turn.number <= 2; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') {
      if (attacker && s.turn.number === 2 && k === 'declareAttackers') { s = ans(s, { kind: k, attacks: [{ attacker: find(s, attacker, 'battlefield', 'p2'), defender: 'p1' }] }); continue; }
      if (attacker && s.turn.number === 2 && k === 'priority' && ['main1', 'beginCombat', 'declareAttackers'].includes(s.turn.step)) { s = step(s, { type: 'pass', player: 'p2' }); continue; }
      const v = viewFor(s, 'p2');
      const a = chooseAction(v, v.pending!, 'seed');
      if (a.type === 'activate' && s.defs[s.objects[a.source]!.defId]!.name === name) pumpSteps.push(s.turn.step);
      s = step(s, a);
      continue;
    }
    if (k === 'declareBlockers') {
      const att = s.combat?.attackers[0]?.id;
      s = ans(s, { kind: k, blocks: blocker && att ? [{ blocker: find(s, blocker, 'battlefield', 'p1'), attacker: att }] : [] });
    } else if (k === 'declareAttackers') s = ans(s, { kind: k, attacks: [] });
    else s = step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const zone = (s: GameState, name: string, p: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && o.owner === p)?.zone;

describe('spare mana into firebreathing', () => {
  it('Shivan Dragon unblocked, six Mountains, nothing in hand: all six pumps, after blockers are declared', () => {
    const s = run(sc({ p1: { battlefield: lands(2, 'Forest') }, p2: { battlefield: ['Shivan Dragon', ...lands(6, 'Mountain')] } }), 'Shivan Dragon');
    expect(pumpSteps).toEqual(lands(6, 'declareBlockers'));
    expect(lifeOf(s, 'p1')).toBe(9);
  });
  it('Nantuko Shade unblocked with four Swamps: four pumps', () => {
    const s = run(sc({ p1: { battlefield: lands(2, 'Forest') }, p2: { battlefield: ['Nantuko Shade', ...lands(4, 'Swamp')] } }), 'Nantuko Shade');
    expect(pumpSteps.length).toBe(4);
    expect(lifeOf(s, 'p1')).toBe(14);
  });
  it('Shivan Dragon unblocked with Hill Giant in hand: pumps only with the mana Hill Giant does not need, then casts it', () => {
    const s = run(sc({ p1: { battlefield: lands(2, 'Forest') }, p2: { hand: ['Hill Giant'], battlefield: ['Shivan Dragon', ...lands(6, 'Mountain')] } }), 'Shivan Dragon');
    expect(pumpSteps.length).toBe(3);
    expect(zone(s, 'Hill Giant', 'p2')).toBe('battlefield');
  });
  it('Shivan Dragon blocked by Giant Spider (no trample): no pumps, the extra power would only hit the blocker it already kills (CR 510.1a)', () => {
    const s = run(sc({ p1: { battlefield: ['Giant Spider', ...lands(2, 'Forest')] }, p2: { battlefield: ['Shivan Dragon', ...lands(6, 'Mountain')] } }), 'Shivan Dragon', 'Giant Spider', 'Shivan Dragon');
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(pumpSteps).toEqual([]);
  });
  it('Kargan Dragonlord at level 8, unblocked: its {R} pump is used with three spare Mountains', () => {
    const s = run(sc({ p1: { battlefield: lands(2, 'Forest') }, p2: { battlefield: [{ name: 'Kargan Dragonlord', counters: { level: 8 } }, ...lands(3, 'Mountain')] } }), 'Kargan Dragonlord', undefined, 'Kargan Dragonlord');
    expect(pumpSteps).toEqual(lands(3, 'declareBlockers'));
    expect(lifeOf(s, 'p1')).toBe(9);
  });
  it('Kargan Dragonlord at level 8 blocked by Giant Spider (reach): trample carries the pumps to the player', () => {
    const s = run(sc({ p1: { battlefield: ['Giant Spider', ...lands(2, 'Forest')] }, p2: { battlefield: [{ name: 'Kargan Dragonlord', counters: { level: 8 } }, ...lands(3, 'Mountain')] } }), 'Kargan Dragonlord', 'Giant Spider', 'Kargan Dragonlord');
    expect(pumpSteps.length).toBe(3);
    expect(lifeOf(s, 'p1')).toBe(13);
  });
});
