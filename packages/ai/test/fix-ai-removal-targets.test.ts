/**
 * Removal aimed by the bot: -N/-N kills an indestructible creature once its toughness is 0 or less (CR 704.5f, 702.12b), so a shrink spell goes at
 * the indestructible creature it kills rather than at a bigger creature it only shrinks until end of turn (CR 514.2).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { battlefieldNames, scenario } from '../../engine/test/m3/scenario';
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
function play(s: GameState, upTo = 2): GameState {
  for (let n = 0; n < 600 && !s.result && s.pending && s.turn.number < upTo; n++) {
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

const swamps = ['Swamp', 'Swamp'];

describe('shrink removal and indestructible creatures (CR 704.5f, 702.12b)', () => {
  it('Grasp of Darkness with Darksteel Gargoyle and Shivan Dragon out: the Gargoyle, which it kills', () => {
    let s = sc(['Grasp of Darkness', 'Darksteel Gargoyle', 'Shivan Dragon', 'Swamp'], { p1: { hand: ['Grasp of Darkness'], battlefield: swamps }, p2: { battlefield: ['Darksteel Gargoyle', 'Shivan Dragon'] } });
    s = play(s);
    expect(battlefieldNames(s, 'p2')).not.toContain('Darksteel Gargoyle');
    expect(battlefieldNames(s, 'p2')).toContain('Shivan Dragon');
  }, 60000);
  it('Grasp of Darkness with only Darksteel Gargoyle out: cast on it', () => {
    let s = sc(['Grasp of Darkness', 'Darksteel Gargoyle', 'Swamp'], { p1: { hand: ['Grasp of Darkness'], battlefield: swamps }, p2: { battlefield: ['Darksteel Gargoyle'] } });
    s = play(s);
    expect(battlefieldNames(s, 'p2')).not.toContain('Darksteel Gargoyle');
  }, 60000);
  it('Grasp of Darkness with Darksteel Gargoyle and Hill Giant out: the Gargoyle, the creature only a shrink can answer', () => {
    let s = sc(['Grasp of Darkness', 'Darksteel Gargoyle', 'Hill Giant', 'Swamp'], { p1: { hand: ['Grasp of Darkness'], battlefield: swamps }, p2: { battlefield: ['Darksteel Gargoyle', 'Hill Giant'] } });
    s = play(s);
    expect(battlefieldNames(s, 'p2')).not.toContain('Darksteel Gargoyle');
  }, 60000);
});
