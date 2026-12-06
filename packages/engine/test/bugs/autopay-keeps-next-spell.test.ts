import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, advanceTo, answer, find, scenario } from '../m3/scenario';

// Automatic payment ("Auto pay", CR 601.2g-h) leaves the player the sources their next spell needs: the color of a card the rest of the mana can still cast,
// a filter land, a dual land whose other color a card in hand needs, a creature that could still attack, no Treasure and no pain while lands pay.
function card(name: string, cost: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Duress', '{B}', 'Sorcery', 'Target opponent reveals their hand. You choose a noncreature, nonland card from it. That player discards that card.'),
  card('Adarkar Wastes', '', 'Land', '{T}: Add {C}.\n{T}: Add {W} or {U}. This land deals 1 damage to you.'),
  card("Archon's Glory", '{W}', 'Instant', 'Bargain (You may sacrifice an artifact, enchantment, or token as you cast this spell.)\nTarget creature gets +2/+2 until end of turn. If this spell was bargained, that creature also gains flying and lifelink until end of turn.'),
  card('Become Brutes', '{1}{R}', 'Sorcery', 'One or two target creatures each gain haste until end of turn. For each of those creatures, create a Monster Role token attached to it. (If you control another Role on it, put that one into the graveyard. Enchanted creature gets +1/+1 and has trample.)'),
  card('Cursed Courtier', '{2}{W}', 'Creature — Human Noble', 'Lifelink\nWhen this creature enters, create a Cursed Role token attached to it. (Enchanted creature is 1/1.)', ['3', '3']),
  card('Glacial Fortress', '', 'Land', 'This land enters tapped unless you control a Plains or an Island.\n{T}: Add {W} or {U}.'),
  card('Glory Seeker', '{1}{W}', 'Creature — Human Soldier', '', ['2', '2']),
  card('Hill Giant', '{3}{R}', 'Creature — Giant', '', ['3', '3']),
  card('Merry Bards', '{2}{R}', 'Creature — Human Bard', 'When this creature enters, you may pay {1}. When you do, create a Young Hero Role token attached to target creature you control. (If you control another Role on it, put that one into the graveyard. Enchanted creature has "Whenever this creature attacks, if its toughness is 3 or less, put a +1/+1 counter on it.")', ['3', '2']),
  card('Mystic Gate', '', 'Land', '{T}: Add {C}.\n{W/U}, {T}: Add {W}{W}, {W}{U}, or {U}{U}.'),
  card('Opt', '{U}', 'Instant', 'Scry 1. (Look at the top card of your library. You may put that card on the bottom.)\nDraw a card.'),
  card('Woodland Cemetery', '', 'Land', 'This land enters tapped unless you control a Swamp or a Forest.\n{T}: Add {B} or {G}.'),
  card('Treasure', '', 'Artifact — Treasure', '{T}, Sacrifice this artifact: Add one mana of any color.'),
];
const OWN = new Set(DEFS.map((d) => d.name));
const untapped = (s: GameState): string[] => s.zones.battlefield.filter((id) => !s.objects[id]!.tapped && s.objects[id]!.controller === 'p1').map((id) => s.defs[s.objects[id]!.defId]!.name).sort();
const lifeOf = (s: GameState): number => s.players.find((p) => p.id === 'p1')!.life;
function autoCast(field: string[], hand: string[], spell: string): GameState {
  let s = scenario([...new Set([...field, ...hand].filter((x) => !OWN.has(x)))], { defs: DEFS, p1: { hand, battlefield: field } });
  s = advanceTo(s, 3, 'main1');
  s = act(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') });
  for (let i = 0; i < 6 && s.pending && s.pending.kind === 'payCost'; i++) s = answer(s, { kind: 'payCost', auto: true });
  expect(s.zones.stack.length).toBe(1);
  return s;
}

describe('auto pay keeps what the next spell needs', () => {
  it("Cursed Courtier ({2}{W}) with Plains x3 and Mountain, Archon's Glory ({W}) and two red cards too dear for the mana left: a Plains is kept", () => {
    const s = autoCast(['Plains', 'Plains', 'Plains', 'Mountain'], ['Cursed Courtier', "Archon's Glory", 'Become Brutes', 'Merry Bards'], 'Cursed Courtier');
    expect(untapped(s)).toEqual(['Plains']);
  });
  it('with Plains x3 and Mountain x2, a {W} and a {1}{R} card: the Mountains pay the generic part, two Plains are kept (only one is needed, both colors could be)', () => {
    const s = autoCast(['Plains', 'Plains', 'Plains', 'Mountain', 'Mountain'], ['Cursed Courtier', "Archon's Glory", 'Become Brutes'], 'Cursed Courtier');
    expect(untapped(s)).toEqual(['Plains', 'Plains']);
  });
  it('Glory Seeker ({1}{W}) with Mystic Gate, Island, Plains x2 and Counterspell in hand: the Plains pay, the Gate and Island stay for {U}{U}', () => {
    const s = autoCast(['Mystic Gate', 'Island', 'Plains', 'Plains'], ['Glory Seeker', 'Counterspell'], 'Glory Seeker');
    expect(untapped(s)).toEqual(['Island', 'Mystic Gate']);
  });
  it('Grizzly Bears ({1}{G}) with Forest, Llanowar Elves and Woodland Cemetery: the lands pay, the Elves can attack', () => {
    const s = autoCast(['Forest', 'Llanowar Elves', 'Woodland Cemetery'], ['Grizzly Bears'], 'Grizzly Bears');
    expect(untapped(s)).toEqual(['Llanowar Elves']);
  });
  it('the same with Duress ({B}) in hand: the Elves pay and Woodland Cemetery stays for the black card', () => {
    const s = autoCast(['Forest', 'Llanowar Elves', 'Woodland Cemetery'], ['Grizzly Bears', 'Duress'], 'Grizzly Bears');
    expect(untapped(s)).toEqual(['Woodland Cemetery']);
  });
  it('Grizzly Bears with Forest x2 and Llanowar Elves: the Forests pay', () => {
    const s = autoCast(['Forest', 'Forest', 'Llanowar Elves'], ['Grizzly Bears'], 'Grizzly Bears');
    expect(untapped(s)).toEqual(['Llanowar Elves']);
  });
  it('Glory Seeker with Glacial Fortress and Plains x2, Counterspell in hand: the basics pay, the dual is kept', () => {
    const s = autoCast(['Glacial Fortress', 'Plains', 'Plains'], ['Glory Seeker', 'Counterspell'], 'Glory Seeker');
    expect(untapped(s)).toEqual(['Glacial Fortress']);
  });
  it('Glory Seeker with Adarkar Wastes x2 and Plains x2: the Plains pay, no damage', () => {
    const s = autoCast(['Adarkar Wastes', 'Adarkar Wastes', 'Plains', 'Plains'], ['Glory Seeker'], 'Glory Seeker');
    expect(untapped(s)).toEqual(['Adarkar Wastes', 'Adarkar Wastes']);
    expect(lifeOf(s)).toBe(20);
  });
  it("Glory Seeker with Adarkar Wastes and Plains: the Wastes' {C} pays {1}, no damage", () => {
    const s = autoCast(['Adarkar Wastes', 'Plains'], ['Glory Seeker'], 'Glory Seeker');
    expect(lifeOf(s)).toBe(20);
  });
  it('Glory Seeker with Plains x2 and a Treasure: the Treasure stays', () => {
    const s = autoCast(['Plains', 'Plains', 'Treasure'], ['Glory Seeker'], 'Glory Seeker');
    expect(untapped(s)).toEqual(['Treasure']);
  });
  it('Glory Seeker with Plains, Glacial Fortress and a Treasure: the lands pay, the Treasure stays', () => {
    const s = autoCast(['Plains', 'Glacial Fortress', 'Treasure'], ['Glory Seeker'], 'Glory Seeker');
    expect(untapped(s)).toEqual(['Treasure']);
  });
  it('Glory Seeker with Plains and a Treasure: the Treasure is used when nothing else pays', () => {
    const s = autoCast(['Plains', 'Treasure'], ['Glory Seeker'], 'Glory Seeker');
    expect(untapped(s)).toEqual([]);
  });
  it('Hill Giant ({3}{R}) with Island and Mountain x3, Opt ({U}) in hand: all four are needed', () => {
    const s = autoCast(['Island', 'Mountain', 'Mountain', 'Mountain'], ['Hill Giant', 'Opt'], 'Hill Giant');
    expect(untapped(s)).toEqual([]);
  });
  it('Glory Seeker with Island x2 and Plains x3, Counterspell in hand: the Plains pay, both Islands are kept', () => {
    const s = autoCast(['Island', 'Island', 'Plains', 'Plains', 'Plains'], ['Glory Seeker', 'Counterspell'], 'Glory Seeker');
    expect(untapped(s)).toEqual(['Island', 'Island', 'Plains']);
  });
});
