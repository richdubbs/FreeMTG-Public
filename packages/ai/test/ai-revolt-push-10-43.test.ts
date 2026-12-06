/**
 * Fatal Push ("Destroy target creature if it has mana value 2 or less. Revolt — ... 4 or less instead if a permanent left the battlefield under your
 * control this turn"): without revolt the bot does not spend it on a mana value 3 or 4 creature, where it does nothing (CR 608.2c); with revolt it does.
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
const NO_LANDS = Array(10).fill('Shivan Dragon') as string[];

describe('the bot reads revolt before aiming Fatal Push', () => {
  it('no revolt: Fatal Push is kept, not cast at a Hill Giant (mana value 4) it cannot destroy', () => {
    let s = sc(['Swamp', 'Fatal Push', 'Hill Giant', 'Shivan Dragon'], { p1: { hand: ['Fatal Push', 'Fatal Push'], battlefield: ['Swamp', 'Swamp'], library: NO_LANDS }, p2: { battlefield: ['Hill Giant'], library: NO_LANDS } });
    s = play(s, 4);
    expect(zoneNames(s, 'hand', 'p1').filter((n) => n === 'Fatal Push').length).toBe(2);
    expect(battlefieldNames(s, 'p2')).toEqual(['Hill Giant']);
  }, 120000);

  it('no revolt: Fatal Push still destroys a Grizzly Bears (mana value 2)', () => {
    let s = sc(['Swamp', 'Fatal Push', 'Grizzly Bears', 'Shivan Dragon'], { p1: { hand: ['Fatal Push'], battlefield: ['Swamp'], library: NO_LANDS }, p2: { battlefield: ['Grizzly Bears'], library: NO_LANDS } });
    s = play(s, 4);
    expect(battlefieldNames(s, 'p2')).toEqual([]);
  }, 120000);

  it('revolt: with Evolving Wilds to sacrifice, the bot turns revolt on and destroys the Hill Giant', () => {
    let s = sc(['Swamp', 'Evolving Wilds', 'Fatal Push', 'Hill Giant', 'Shivan Dragon'], { p1: { hand: ['Fatal Push'], battlefield: ['Swamp', 'Evolving Wilds'], library: ['Swamp', ...NO_LANDS] }, p2: { battlefield: ['Hill Giant'], library: NO_LANDS } });
    s = play(s, 6);
    expect(battlefieldNames(s, 'p2')).toEqual([]);
  }, 120000);
});
