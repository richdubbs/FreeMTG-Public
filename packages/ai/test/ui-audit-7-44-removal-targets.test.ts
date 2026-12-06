/**
 * Removal aimed by the bot: a creature with persist or undying comes back when it dies (CR 702.79a, 702.93a), so destroy removal goes at a creature
 * that stays dead; exile removal still takes it. A lord's boost to its controller's other creatures (CR 613.4c) is part of what removing it takes.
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

/** p1 = the bot; p2 only passes and never attacks. Until turn 2 begins. */
function play(s: GameState): GameState {
  for (let n = 0; n < 600 && !s.result && s.pending && s.turn.number < 2; n++) {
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

const B = ['Swamp', 'Swamp', 'Swamp'];

describe('removal targets: creatures that come back, and lords', () => {
  it('Murder with Kitchen Finks (persist) and Hill Giant out: the Hill Giant', () => {
    const s = play(sc(['Murder', 'Kitchen Finks', 'Hill Giant', 'Swamp'], { p1: { hand: ['Murder'], battlefield: B }, p2: { battlefield: ['Kitchen Finks', 'Hill Giant'] } }));
    expect(battlefieldNames(s, 'p2')).not.toContain('Hill Giant');
    expect(battlefieldNames(s, 'p2')).toContain('Kitchen Finks');
  }, 60000);
  it('Doom Blade with Kitchen Finks and Grizzly Bears out: the Bears', () => {
    const s = play(sc(['Doom Blade', 'Kitchen Finks', 'Grizzly Bears', 'Swamp'], { p1: { hand: ['Doom Blade'], battlefield: B }, p2: { battlefield: ['Kitchen Finks', 'Grizzly Bears'] } }));
    expect(battlefieldNames(s, 'p2')).not.toContain('Grizzly Bears');
  }, 60000);
  it('Swords to Plowshares with Kitchen Finks and Hill Giant out: still the Finks (exile, it does not come back)', () => {
    const s = play(sc(['Swords to Plowshares', 'Kitchen Finks', 'Hill Giant', 'Plains'], { p1: { hand: ['Swords to Plowshares'], battlefield: ['Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Kitchen Finks', 'Hill Giant'] } }));
    expect(battlefieldNames(s, 'p2')).not.toContain('Kitchen Finks');
    expect(battlefieldNames(s, 'p2')).toContain('Hill Giant');
  }, 60000);
  it('Murder with Goblin King, Goblin Piker and Raging Goblin out: the King', () => {
    const s = play(sc(['Murder', 'Goblin King', 'Goblin Piker', 'Raging Goblin', 'Swamp'], { p1: { hand: ['Murder'], battlefield: B }, p2: { battlefield: ['Goblin King', 'Goblin Piker', 'Raging Goblin'] } }));
    expect(battlefieldNames(s, 'p2')).not.toContain('Goblin King');
    expect(battlefieldNames(s, 'p2')).toContain('Goblin Piker');
  }, 60000);
});
