/**
 * Champion (CR 702.72a): the trigger reads "unless you exile another Elf you control" (not "another an Elf"), and its question names what may be exiled
 * ("Exile another Elf you control?"), not "Exile 1 permanent you control?".
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const REMIND = '(When this enters, sacrifice it unless you exile another {X} you control. When this leaves the battlefield, that card returns to the battlefield.)';
const ELF_CHAMP = card('Test Elf Champ', 'Creature — Elf Warrior', `Champion an Elf ${REMIND.replace('{X}', 'Elf')}`, ['5', '5']);
const ANY_CHAMP = card('Test Any Champ', 'Creature — Shapeshifter', `Champion a creature ${REMIND.replace('{X}', 'creature')}`, ['5', '5']);
const ELF = card('Test Elf', 'Creature — Elf', '', ['1', '1']);

const question = (name: string): string => {
  const s0 = scenario([], { defs: [ELF_CHAMP, ANY_CHAMP, ELF], p1: { hand: [name], battlefield: ['Test Elf'] } });
  let s: GameState = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
  for (let i = 0; i < 10 && s.pending?.kind === 'priority'; i++) s = pass(s);
  return s.pending?.kind === 'yesNo' ? s.pending.prompt : `no question (${s.pending?.kind})`;
};

describe('champion: wording of the trigger and its question', () => {
  it('the trigger text has no doubled article', () => {
    expect(question('Test Elf Champ')).toContain('(When Test Elf Champ enters, sacrifice it unless you exile another Elf you control.)');
    expect(question('Test Any Champ')).toContain('(When Test Any Champ enters, sacrifice it unless you exile another creature you control.)');
  });
  it('the question names what may be exiled', () => {
    expect(question('Test Elf Champ')).toMatch(/^Test Elf Champ: Exile another Elf you control\?/);
    expect(question('Test Any Champ')).toMatch(/^Test Any Champ: Exile another creature you control\?/);
  });
});
