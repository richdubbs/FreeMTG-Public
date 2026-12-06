/**
 * An all-out attack into open mana (CR 508.1, 704.5a): when the opponent has untapped mana and a card in hand, an attack that is lethal only with every
 * attacker, and that leaves the bot dead to the next attack, is not made; with spare damage, without open mana or without a card in hand it still is.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type OracleCard } from '@openmtg/engine';
import { scenario, type PutOptions } from '../../engine/test/m3/scenario';
import { toDeclareAttackers } from '../../engine/test/m4/helpers';
import { chooseAction } from '../src/index';

const card = (name: string, p: string, t: string, cost: string): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: 'Creature — Beast', oracle_text: '', colors: [], power: p, toughness: t } as OracleCard);
const defs = [card('Raiding Bear', '2', '2', '{2}'), card('Guarding Elk', '4', '4', '{4}')];
const ELKS: PutOptions[] = [{ name: 'Guarding Elk' }, { name: 'Guarding Elk', tapped: true }, { name: 'Guarding Elk', tapped: true }];

/** The bot (p1, 10 life) attacks with these bears; p2 (6 life) has one untapped 4/4, two tapped 4/4s, and these lands and cards in hand. */
function attackers(bears: number, o: { lands: number; tappedLands?: boolean; hand: number; elks?: PutOptions[] }): number {
  const lands: PutOptions[] = Array.from({ length: o.lands }, () => ({ name: 'Island', tapped: o.tappedLands }));
  const s0 = scenario(['Island'], {
    p1: { battlefield: Array(bears).fill('Raiding Bear') }, p2: { battlefield: [...(o.elks ?? ELKS), ...lands], hand: Array(o.hand).fill('Island') }, defs,
  });
  s0.players.find((p) => p.id === 'p1')!.life = 10;
  s0.players.find((p) => p.id === 'p2')!.life = 6;
  const s = toDeclareAttackers(s0);
  const v = viewFor(s, 'p1');
  const a = chooseAction(v, v.pending!, 'ai-open-mana-6-08');
  if (a.type !== 'answer' || a.answer.kind !== 'declareAttackers') throw new Error('not a declaration');
  return a.answer.attacks.length;
}

describe('the computer and the opponent\'s open mana', () => {
  it('does not send everything at exactly lethal into three open mana and three cards when the swing back would kill it', () => {
    // three go wide past the one untapped 4/4 (4 of the 6 life gets through) and one stays home for the swing back
    expect(attackers(4, { lands: 3, hand: 3 })).toBe(3);
  });
  it('still attacks with everything when one attacker more than lethal is attacking', () => {
    expect(attackers(5, { lands: 3, hand: 3 })).toBe(5);
  });
  it('still attacks with everything when the opponent has no untapped mana or no cards in hand', () => {
    expect(attackers(4, { lands: 0, hand: 3 })).toBe(4);
    expect(attackers(4, { lands: 3, tappedLands: true, hand: 3 })).toBe(4);
    expect(attackers(4, { lands: 3, hand: 0 })).toBe(4);
  });
  it('still attacks with everything when the swing back could not kill it', () => {
    expect(attackers(4, { lands: 3, hand: 3, elks: [{ name: 'Guarding Elk' }] })).toBe(4);
  });
});
