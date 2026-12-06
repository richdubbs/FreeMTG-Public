/**
 * Ability-word conditions in the bot's reading of its own spells (CR 207.2c): "deals 4 damage instead if you control three or more artifacts"
 * (metalcraft), "6 damage instead" with four card types in the graveyard (delirium), "-13/-13 instead if a creature died this turn" (morbid). The bot
 * counts the bigger effect only while the condition holds; otherwise it aims the spell as what it will really do, or keeps it.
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

describe('the bot reads its ability-word conditions before counting the bigger effect', () => {
  it('Galvanic Blast without metalcraft kills the 2/2, not the 3/3 it cannot kill; with three artifacts, the 3/3', () => {
    const names = ['Mountain', 'Galvanic Blast', 'Hill Giant', 'Grizzly Bears', 'Shivan Dragon', 'Ornithopter'];
    let s = sc(names, { p1: { hand: ['Galvanic Blast'], battlefield: ['Mountain'], library: NO_LANDS }, p2: { battlefield: ['Hill Giant', 'Grizzly Bears'], library: NO_LANDS } });
    s = play(s, 4);
    expect(zoneNames(s, 'graveyard', 'p1')).toContain('Galvanic Blast');
    expect(battlefieldNames(s, 'p2')).toEqual(['Hill Giant']);
    s = sc(names, { p1: { hand: ['Galvanic Blast'], battlefield: ['Mountain', 'Ornithopter', 'Ornithopter', 'Ornithopter'], library: NO_LANDS }, p2: { battlefield: ['Hill Giant', 'Grizzly Bears'], library: NO_LANDS } });
    s = play(s, 4);
    expect(battlefieldNames(s, 'p2')).toEqual(['Grizzly Bears']);
  }, 120000);

  it('Unholy Heat with 3 card types in the graveyard kills the 2/2; with delirium (4 types), the 4/4', () => {
    const names = ['Mountain', 'Unholy Heat', 'Serra Angel', 'Grizzly Bears', 'Shivan Dragon', 'Lightning Bolt', 'Ornithopter'];
    const p2 = { battlefield: ['Serra Angel', 'Grizzly Bears'], library: NO_LANDS };
    let s = sc(names, { p1: { hand: ['Unholy Heat'], battlefield: ['Mountain'], graveyard: ['Grizzly Bears', 'Mountain', 'Lightning Bolt'], library: NO_LANDS }, p2 });
    s = play(s, 4);
    expect(battlefieldNames(s, 'p2')).toEqual(['Serra Angel']);
    s = sc(names, { p1: { hand: ['Unholy Heat'], battlefield: ['Mountain'], graveyard: ['Grizzly Bears', 'Mountain', 'Lightning Bolt', 'Ornithopter'], library: NO_LANDS }, p2 });
    s = play(s, 4);
    expect(battlefieldNames(s, 'p2')).toEqual(['Grizzly Bears']);
  }, 120000);

  it('Tragic Slip with no creature dead this turn is kept, not spent as -1/-1 on a 3/3 out of combat', () => {
    let s = sc(['Swamp', 'Tragic Slip', 'Hill Giant', 'Shivan Dragon'], { p1: { hand: ['Tragic Slip'], battlefield: ['Swamp'], library: NO_LANDS }, p2: { battlefield: ['Hill Giant'], library: NO_LANDS } });
    s = play(s, 4);
    expect(zoneNames(s, 'hand', 'p1')).toContain('Tragic Slip');
    expect(battlefieldNames(s, 'p2')).toEqual(['Hill Giant']);
  }, 120000);
});
