/**
 * Burn at the face (CR 120.3a, 704.5a): an instant that can only usefully hit the opponent is fired at the end of their turn once the rest of the bot's
 * burn in hand finishes them, rather than held for a creature that never comes; far from that, it is still held, and a creature is still the target
 * when there is one worth killing.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { battlefieldNames, scenario, zoneNames } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { applyAction, compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Zones = Parameters<typeof scenario>[1];
function sc(names: string[], opts: Zones = {}): GameState {
  const fixture = names.filter((n) => FIXTURE.has(n));
  const index = [...new Set(names.filter((n) => !FIXTURE.has(n)))].map(indexCard);
  return scenario(fixture, { ...opts, defs: [...index, ...(opts?.defs ?? [])] });
}

/** p1 = the bot; p2 only passes and never attacks. Until turn `upTo` begins. */
function play(s: GameState, upTo: number): GameState {
  for (let n = 0; n < 900 && !s.result && s.pending && s.turn.number < upTo; n++) {
    const d = s.pending;
    const v = viewFor(s, d.player);
    const a = d.player === 'p1' ? chooseAction(v, v.pending!, 'k' + n)
      : d.kind === 'declareAttackers' ? { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } }
      : d.kind === 'priority' ? { type: 'pass', player: 'p2' } : chooseAction(v, v.pending!, 'k' + n);
    const r = applyAction(s, a as never);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}

const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const setLife = (s: GameState, p: string, n: number): GameState => { s.players.find((x) => x.id === p)!.life = n; return s; };
/** Libraries of a card the bot can never cast here, so it draws no land. */
const NO_LANDS = Array(10).fill('Shivan Dragon') as string[];

describe('burn at the face when the burn in hand finishes the opponent', () => {
  it('two Lightning Bolts, one Mountain, opponent at 6 with no creatures: one Bolt at the end of their turn, the other on the next', () => {
    let s = setLife(sc(['Mountain', 'Lightning Bolt', 'Shivan Dragon'], { p1: { hand: ['Lightning Bolt', 'Lightning Bolt'], battlefield: ['Mountain'], library: NO_LANDS }, p2: { library: NO_LANDS } }), 'p2', 6);
    s = play(s, 3);
    expect(lifeOf(s, 'p2')).toBe(3);
    s = play(s, 4);
    expect(s.result?.winner).toBe('p1');
  }, 120000);
  it('three Lightning Helix, two lands, opponent at 9: one at the end of their turn', () => {
    let s = setLife(sc(['Mountain', 'Plains', 'Lightning Helix', 'Shivan Dragon'], { p1: { hand: ['Lightning Helix', 'Lightning Helix', 'Lightning Helix'], battlefield: ['Mountain', 'Plains'], library: NO_LANDS }, p2: { library: NO_LANDS } }), 'p2', 9);
    s = play(s, 3);
    expect(lifeOf(s, 'p2')).toBe(6);
  }, 120000);
  it('far from it, one is still kept back: two Lightning Bolts against an opponent at 20 with no creatures (the spare one goes at the face)', () => {
    let s = sc(['Mountain', 'Lightning Bolt', 'Shivan Dragon'], { p1: { hand: ['Lightning Bolt', 'Lightning Bolt'], battlefield: ['Mountain', 'Mountain'], library: NO_LANDS }, p2: { library: NO_LANDS } });
    s = play(s, 5);
    expect(lifeOf(s, 'p2')).toBe(17);
    expect(zoneNames(s, 'hand', 'p1').filter((n) => n === 'Lightning Bolt')).toHaveLength(1);
  }, 120000);
  it('a creature the burn cannot kill does not hold it back: two Lightning Bolts, one Mountain, opponent at 6 behind a Shivan Dragon', () => {
    let s = setLife(sc(['Mountain', 'Lightning Bolt', 'Shivan Dragon'], { p1: { hand: ['Lightning Bolt', 'Lightning Bolt'], battlefield: ['Mountain'], library: NO_LANDS }, p2: { battlefield: ['Shivan Dragon'], library: NO_LANDS } }), 'p2', 6);
    s = play(s, 3);
    expect(lifeOf(s, 'p2')).toBe(3);
  }, 120000);
  it('a creature worth killing is still the target: Grizzly Bears, opponent at 6', () => {
    let s = setLife(sc(['Mountain', 'Lightning Bolt', 'Grizzly Bears', 'Shivan Dragon'], { p1: { hand: ['Lightning Bolt', 'Lightning Bolt'], battlefield: ['Mountain'], library: NO_LANDS }, p2: { battlefield: ['Grizzly Bears'], library: NO_LANDS } }), 'p2', 6);
    s = play(s, 3);
    expect(battlefieldNames(s, 'p2')).not.toContain('Grizzly Bears');
  }, 120000);
});
