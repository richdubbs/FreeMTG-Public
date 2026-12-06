/**
 * Season of the Burrow (CR 700.2i, 700.2d): "Choose up to five {P} worth of modes. You may choose the same mode more than once." The mode question carries the
 * budget and each mode's pawprints, so the screen can stop a choice over the budget; an answer over the budget is refused with the reason (the same question
 * stays open), never accepted.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, ChooseOptionDecision, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';

const SEASON: CardDef = compileCard({
  name: 'Season of the Burrow', layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', colors: [], keywords: [],
  oracle_text: 'Choose up to five {P} worth of modes. You may choose the same mode more than once.\n{P} — Create a 1/1 white Rabbit creature token.\n{P}{P} — Exile target nonland permanent. Its controller draws a card.\n{P}{P}{P} — Return target permanent card with mana value 3 or less from your graveyard to the battlefield with an indestructible counter on it.',
} as OracleCard);
const BEAR: CardDef = compileCard({ name: 'Test Bear', layout: 'normal', mana_cost: '{1}{G}', type_line: 'Creature — Bear', oracle_text: '', power: '2', toughness: '2', colors: [], keywords: [] } as OracleCard);

function modeQuestion(): GameState {
  const s0 = scenario([], { defs: [SEASON, BEAR], p1: { hand: ['Season of the Burrow'], graveyard: ['Test Bear'] }, p2: { battlefield: ['Test Bear'] } });
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Season of the Burrow', 'hand', 'p1') });
  for (let guard = 0; guard < 10 && s.pending?.kind === 'payCost'; guard++) s = answer(s, { kind: 'payCost', auto: true });
  expect(s.pending?.kind).toBe('chooseOption');
  return s;
}

describe('Season of the Burrow: the pawprint budget is on the mode question', () => {
  it('CR 700.2i: the question names the budget and the pawprints of each mode', () => {
    const d = modeQuestion().pending as ChooseOptionDecision;
    expect(d.pawprints).toEqual({ budget: 5, each: [1, 2, 3] });
    expect(d.allowRepeat).toBe(true);
  });
  it('CR 700.2i: 1 + 2 + 3 pawprints is refused with the reason, and the question stays open', () => {
    const s = modeQuestion();
    expect(() => answer(s, { kind: 'chooseOption', ids: ['0', '1', '2'] })).toThrow(/6 pawprints together; at most 5/);
    expect(s.pending?.kind).toBe('chooseOption');
  });
  it('CR 700.2i: 2 + 3 pawprints (exile and return) is accepted', () => {
    const s = answer(modeQuestion(), { kind: 'chooseOption', ids: ['1', '2'] });
    expect(s.pending?.kind).toBe('chooseTargets');
  });
});

const SPIRAL: CardDef = compileCard({
  name: 'Mind Spiral', layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', colors: [], keywords: [],
  oracle_text: 'Gift a tapped Fish (You may promise an opponent a gift as you cast this spell. If you do, they create a tapped 1/1 blue Fish creature token before its other effects.)\nTarget player draws three cards. If the gift was promised, tap target creature an opponent controls and put a stun counter on it. (If a permanent with a stun counter would become untapped, remove one from it instead.)',
} as OracleCard);

describe('Mind Spiral with no creature to tap: the gift is not offered', () => {
  it('CR 702.174a, 601.2c: the log says the gift could not be promised, not that a cost could not be paid', () => {
    const s0 = scenario([], { defs: [SPIRAL], p1: { hand: ['Mind Spiral'] } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Mind Spiral', 'hand', 'p1') });
    expect(s.log.some((l) => /can't promise a gift for Mind Spiral/.test(l.text))).toBe(true);
    expect(s.log.some((l) => /can't pay the gift cost/.test(l.text))).toBe(false);
  });
});
