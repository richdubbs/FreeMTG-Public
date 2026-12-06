/**
 * Commander worker, round edh-j-505: the name-count rule of Diligent Farmhand played through the engine with synthetic cards (invented names, design 6.10), compiled by the
 * game's default compiler. CR cites are written from memory: unverified.
 *
 *   CR 201.2, 201.3, 400.7   "If this card is in a graveyard, effects from spells named Muscle Burst count it as a card named Muscle Burst."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { full } from '../cmd3/helpers';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [],
    ...(pt ? { power: pt[0], toughness: pt[1] } : {}),
  } as OracleCard);
}
const BURST = 'Target creature gets +X/+X until end of turn, where X is 3 plus the number of cards named Test Burst in all graveyards.';
const burst = card('Test Burst', 'Instant', BURST);
const other = card('Test Other Spell', 'Instant', BURST);
const mule = card('Test Mule', 'Creature — Human', '{1}{G}, Sacrifice this creature: Add {G}.\nIf this card is in a graveyard, effects from spells named Test Burst count it as a card named Test Burst.', ['1', '1']);
const plain = card('Test Plain', 'Creature — Bear', '', ['2', '2']);
const wrong = card('Test Wrong Mule', 'Creature — Human', 'If this card is in a graveyard, effects from spells named Test Burst count it as a card named Test Other Spell.', ['1', '1']);

function settle(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; guard < 40; guard++) {
    if (s.pending && s.pending.kind !== 'priority') {
      const p = s.pending as unknown as { kind: string; options: string[]; min: number };
      if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Test Plain', 'battlefield', 'p1') }] } as never);
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected decision ${p.kind}`);
    } else if (s.zones.stack.length > 0) s = pass(s);
    else break;
  }
  return s;
}
const power = (s: GameState): number => Number(getChars(s, find(s, 'Test Plain', 'battlefield', 'p1')).power);
const play = (spell: string, gy: string[], hand: string[] = []): number => {
  const s0 = scenario([], { defs: [burst, other, mule, plain, wrong], p1: { hand: [spell, ...hand], graveyard: gy, battlefield: ['Test Plain'] }, p2: {} } as never);
  return power(settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, spell, 'hand', 'p1') })));
};

describe('CR 201.2, 201.3: a card that counts as named for spells with that name', () => {
  it('is full', () => {
    expect(full(mule)).toBe(true);
    expect(JSON.stringify(mule)).toContain('countsAsNamed');
    expect(full(wrong)).toBe(false); // two different names: the render gate refuses it
  });
  it('counts once in a graveyard for the named spell: +3 alone, +4 with one such card, +5 with a real copy too', () => {
    expect(play('Test Burst', [])).toBe(2 + 3);
    expect(play('Test Burst', ['Test Mule'])).toBe(2 + 4);
    expect(play('Test Burst', ['Test Mule', 'Test Burst'])).toBe(2 + 5);
  });
  it('does not count in hand, and not for a spell with another name', () => {
    expect(play('Test Burst', [], ['Test Mule'])).toBe(2 + 3);
    expect(play('Test Other Spell', ['Test Mule'])).toBe(2 + 3);
    expect(play('Test Other Spell', ['Test Mule', 'Test Burst'])).toBe(2 + 4);
  });
  it('a card that names another card is not counted for a spell named something else', () => {
    expect(play('Test Burst', ['Test Wrong Mule'])).toBe(2 + 3);
  });
});
