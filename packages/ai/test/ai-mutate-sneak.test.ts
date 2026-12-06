/**
 * The computer and its own "swap in" and merge plays:
 *  - mutate (CR 702.140a-c): it casts a creature for its mutate cost onto its own non-Human creature (its target is not taken back), and puts the spell
 *    on top, or underneath when the creature below has the bigger printed body (CR 731.2a);
 *  - sneak (CR 702.190a-b): in its declare blockers step it returns an unblocked attacker to cast a card for its sneak cost.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const card = (o: Partial<OracleCard>) => compileCard({ layout: 'normal', colors: [], ...o } as OracleCard);
const VULPIKEET = card({ name: 'Vulpikeet', mana_cost: '{3}{W}', type_line: 'Creature — Fox Bird', power: '2', toughness: '3', colors: ['W'], keywords: ['Flying', 'Mutate'],
  oracle_text: 'Mutate {2}{W} (If you cast this spell for its mutate cost, put it over or under target non-Human creature you own. They mutate into the creature on top plus all abilities from under it.)\nFlying\nWhenever this creature mutates, put a +1/+1 counter on it.' });
const OUTCAST = card({ name: 'Changeling Outcast', mana_cost: '{B}', type_line: 'Creature — Shapeshifter', power: '1', toughness: '1', colors: ['B'], keywords: ['Changeling'],
  oracle_text: "Changeling (This card is every creature type.)\nThis creature can't block and can't be blocked." });
const ELEKTRA = card({ name: 'Elektra, Daughter of the Hand', mana_cost: '{2}{B}{B}', type_line: 'Legendary Creature — Human Ninja Villain', power: '3', toughness: '3', colors: ['B'], keywords: ['Sneak'],
  oracle_text: 'Sneak {1}{B}{B} (You may cast this spell for {1}{B}{B} if you also return an unblocked attacker you control to hand during the declare blockers step. She enters tapped and attacking.)\nWhen Elektra enters, destroy target creature an opponent controls with power 3 or less.' });
const TECHNIQUE = card({ name: "Donatello's Technique", mana_cost: '{2}{U}', type_line: 'Sorcery', colors: ['U'], keywords: ['Sneak'],
  oracle_text: 'Sneak {U} (You may cast this spell for {U} if you also return an unblocked attacker you control to hand during the declare blockers step.)\nDraw two cards.' });

const texts = (s: GameState): string[] => s.log.map((l) => (l as { text: string }).text);
const onField = (s: GameState, name: string): boolean => s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]?.name === name);

/** p1 = the computer for every decision; p2 passes priority (its other decisions are the computer's too). */
function computerTurn(s: GameState): GameState {
  for (let n = 0; n < 400 && !s.result && s.turn.number <= 1; n++) {
    const d = s.pending!;
    const v = viewFor(s, d.player);
    s = applyAction(s, d.player === 'p1' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: d.player }).state;
  }
  return s;
}

describe('mutate (CR 702.140a-c)', () => {
  it('Vulpikeet mutates onto Grizzly Bears, on top (a 2/3 flier over a 2/2)', () => {
    let s = scenario(['Plains', 'Grizzly Bears'], { p1: { hand: ['Vulpikeet'], battlefield: ['Plains', 'Plains', 'Plains', 'Grizzly Bears'] }, defs: [VULPIKEET] });
    s = computerTurn(s);
    const log = texts(s);
    expect(log).toContain('Alice casts Vulpikeet with mutate targeting Grizzly Bears.');
    expect(log.some((t) => t.startsWith('Vulpikeet mutates onto Grizzly Bears'))).toBe(true);
    expect(log).not.toContain('Alice cancels.');
    expect(onField(s, 'Vulpikeet')).toBe(true);
  });
  it('Vulpikeet goes underneath Colossal Dreadmaw (the 6/6 body stays and gains flying)', () => {
    let s = scenario(['Plains', 'Colossal Dreadmaw'], { p1: { hand: ['Vulpikeet'], battlefield: ['Plains', 'Plains', 'Plains', 'Colossal Dreadmaw'] }, defs: [VULPIKEET] });
    s = computerTurn(s);
    expect(texts(s).some((t) => t.startsWith('Vulpikeet mutates under Colossal Dreadmaw'))).toBe(true);
    expect(onField(s, 'Colossal Dreadmaw')).toBe(true);
  });
  it('Gemrazer mutates and destroys the opponent\'s enchantment', () => {
    let s = scenario(['Forest', 'Grizzly Bears', 'Gemrazer', 'Glorious Anthem'], { p1: { hand: ['Gemrazer'], battlefield: ['Forest', 'Forest', 'Forest', 'Grizzly Bears'] }, p2: { battlefield: ['Glorious Anthem'] } });
    s = computerTurn(s);
    expect(texts(s).some((t) => t.startsWith('Gemrazer mutates onto Grizzly Bears'))).toBe(true);
    expect(onField(s, 'Glorious Anthem')).toBe(false);
  });
});

describe('sneak (CR 702.190a-b)', () => {
  it('Elektra is cast for her sneak cost, returning the unblockable Changeling Outcast, and destroys Grizzly Bears', () => {
    let s = scenario(['Swamp', 'Grizzly Bears'], { p1: { hand: ['Elektra, Daughter of the Hand'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Changeling Outcast'] }, p2: { battlefield: ['Grizzly Bears'] }, defs: [ELEKTRA, OUTCAST] });
    s = computerTurn(s);
    const log = texts(s);
    expect(log).toContain('Alice casts Elektra, Daughter of the Hand with sneak.');
    expect(log).toContain('Alice returns Changeling Outcast to their hand (cost of Elektra, Daughter of the Hand).');
    expect(onField(s, 'Grizzly Bears')).toBe(false);
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(17);
  });
  it("Donatello's Technique is cast for {U}, returning Llanowar Elves", () => {
    let s = scenario(['Island', 'Llanowar Elves'], { p1: { hand: ["Donatello's Technique"], battlefield: ['Island', 'Llanowar Elves'] }, defs: [TECHNIQUE] });
    s = computerTurn(s);
    expect(texts(s)).toContain("Alice casts Donatello's Technique with sneak.");
  });
  it('a sneak creature smaller than the unblocked attacker stays in the hand', () => {
    let s = scenario(['Swamp', 'Colossal Dreadmaw'], { p1: { hand: ['Elektra, Daughter of the Hand'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Colossal Dreadmaw'] }, defs: [ELEKTRA] });
    s = computerTurn(s);
    expect(texts(s).some((t) => /with sneak/.test(t))).toBe(false);
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(14);
  });
});
