/**
 * Sarkhan, Dragon Ascendant (CR 205.1b, 611.2, 613.1d): "Whenever a Dragon you control enters, put a +1/+1 counter on Sarkhan. Until end of turn, Sarkhan becomes
 * a Dragon in addition to his other types and gains flying." The card's picture still says "Human Druid", so the board says "Is a Dragon until end of turn"
 * (it matters for "behold a Dragon" and "Dragon you control"), to both players.
 */
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { lastingMarkers } from '../../src/board/lasting';
import { act, answer, find, legal, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Sarkhan, Dragon Ascendant', 'Legendary Creature — Human Druid', 'When Sarkhan enters, you may behold a Dragon. If you do, create a Treasure token. (To behold a Dragon, choose a Dragon you control or reveal a Dragon card from your hand.)\nWhenever a Dragon you control enters, put a +1/+1 counter on Sarkhan. Until end of turn, Sarkhan becomes a Dragon in addition to his other types and gains flying.', ['2', '2']),
  card('Test Whelp', 'Creature — Dragon', 'Flying', ['1', '1']),
];

describe('a creature that becomes a Dragon until end of turn says so on the board', () => {
  it('CR 205.1b, 611.2: Sarkhan shows "Is a Dragon until end of turn" after a Dragon enters', () => {
    let s: GameState = scenario([], { p1: { battlefield: ['Sarkhan, Dragon Ascendant'], hand: ['Test Whelp'] }, defs: DEFS });
    for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
    s = act(s, legal(s, 'p1').find((a) => a.label.includes('Test Whelp'))!.action);
    for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'priority'; i++) s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    for (let i = 0; i < 10 && s.zones.stack.length > 0; i++) s = pass(s);
    const sarkhan = find(s, 'Sarkhan, Dragon Ascendant', 'battlefield', 'p1');
    for (const p of ['p1', 'p2'] as const) {
      const v = viewFor(s, p);
      expect(lastingMarkers(v, v.objects[sarkhan]!).map((m) => m.text)).toContain('Is a Dragon until end of turn (Sarkhan, Dragon Ascendant)');
    }
  });
});
