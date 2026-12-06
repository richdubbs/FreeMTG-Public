import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, advanceTo, answer, find, scenario } from '../m3/scenario';

// Automatic payment ("Auto pay", CR 601.2g-h) in real decks: it leaves the land of the color a cheap card still in hand needs (Steppe Lynx, Ephemerate,
// Cloudshift), with guild lands, shock lands, hybrid and Phyrexian costs, Treasure and mana creatures, and the payment prompt names the sources it used.
function card(name: string, cost: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const gate = (n: string, a: string, b: string): CardDef => card(n, '', 'Land — Gate', `This land enters tapped.\n{T}: Add {${a}} or {${b}}.`);
const DEFS = [
  gate('Selesnya Guildgate', 'G', 'W'), gate('Golgari Guildgate', 'B', 'G'), gate('Boros Guildgate', 'R', 'W'),
  card('Temple Garden', '', 'Land — Forest Plains', "({T}: Add {G} or {W}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped."),
  card('Steppe Lynx', '{W}', 'Creature — Cat', 'Landfall — Whenever a land you control enters, this creature gets +2/+2 until end of turn.', ['0', '1']),
  card('Kor Skyfisher', '{1}{W}', 'Creature — Kor Soldier', 'Flying\nWhen this creature enters, return a permanent you control to its owner\'s hand.', ['2', '3']),
  card('Ephemerate', '{W}', 'Instant', 'Exile target creature you control, then return it to the battlefield under its owner\'s control.\nRebound'),
  card('Cloudshift', '{W}', 'Instant', 'Exile target creature you control, then return that card to the battlefield under your control.'),
  card('Restoration Angel', '{3}{W}', 'Creature — Angel', 'Flash\nFlying\nWhen this creature enters, exile target non-Angel creature you control, then return that card to the battlefield under your control.', ['3', '4']),
  card('Watchwolf', '{G}{W}', 'Creature — Wolf', '', ['3', '3']),
  card('Centaur Healer', '{1}{G}{W}', 'Creature — Centaur Cleric', 'When this creature enters, you gain 3 life.', ['3', '3']),
  card('Putrefy', '{1}{B}{G}', 'Instant', "Destroy target artifact or creature. It can't be regenerated."),
  card('Duress', '{B}', 'Sorcery', 'Target opponent reveals their hand. You choose a noncreature, nonland card from it. That player discards that card.'),
  card('Elvish Visionary', '{1}{G}', 'Creature — Elf Shaman', 'When this creature enters, draw a card.', ['1', '1']),
  card('Kitchen Finks', '{1}{G/W}{G/W}', 'Creature — Ouphe', 'When this creature enters, you gain 2 life.\nPersist', ['3', '2']),
  card('Lightning Helix', '{R}{W}', 'Instant', 'Lightning Helix deals 3 damage to any target and you gain 3 life.'),
  card('Spectral Procession', '{2/W}{2/W}{2/W}', 'Sorcery', 'Create three 1/1 white Spirit creature tokens with flying.'),
  card('Treasure', '', 'Artifact — Treasure', '{T}, Sacrifice this artifact: Add one mana of any color.'),
];
const OWN = new Set(DEFS.map((d) => d.name));
const untapped = (s: GameState): string[] => s.zones.battlefield.filter((id) => !s.objects[id]!.tapped && s.objects[id]!.controller === 'p1').map((id) => s.defs[s.objects[id]!.defId]!.name).sort();
function autoCast(field: string[], hand: string[], spell: string): { s: GameState; preview: string[] | undefined } {
  let s = scenario([...new Set([...field, ...hand].filter((x) => !OWN.has(x)))], { defs: DEFS, p1: { hand, battlefield: field } });
  s = advanceTo(s, 3, 'main1');
  const before = new Set(s.zones.battlefield.filter((id) => !s.objects[id]!.tapped));
  s = act(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') });
  let preview: string[] | undefined;
  for (let i = 0; i < 8 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'payCost') { preview = d.autoTaps; s = answer(s, { kind: 'payCost', auto: true }); }
    else if (d.kind === 'chooseTargets') {
      const bear = s.zones.battlefield.find((id) => s.objects[id]!.controller === 'p1' && s.defs[s.objects[id]!.defId]!.faces[0]!.types.includes('Creature') && !s.defs[s.objects[id]!.defId]!.faces[0]!.types.includes('Land'));
      s = answer(s, { kind: 'chooseTargets', targets: bear ? [{ kind: 'object', id: bear }] : [{ kind: 'player', id: 'p2' }] });
    } else break;
  }
  expect(s.zones.stack.length).toBe(1);
  // the prompt named exactly the sources that were used
  const used = [...before].filter((id) => !s.objects[id] || s.objects[id]!.tapped || s.objects[id]!.zone !== 'battlefield').map((id) => s.defs[s.objects[id]!.defId]!.name).sort();
  expect([...(preview ?? [])].sort()).toEqual(used);
  return { s, preview };
}

describe('auto pay in real decks', () => {
  it('Kor Skyfisher ({1}{W}) with Plains x2 and Inkmoth Nexus, Steppe Lynx ({W}) in hand: the Nexus pays {1}, a Plains stays for the Lynx', () => {
    expect(untapped(autoCast(['Plains', 'Plains', 'Inkmoth Nexus'], ['Kor Skyfisher', 'Steppe Lynx'], 'Kor Skyfisher').s)).toEqual(['Plains']);
  });
  it('Restoration Angel ({3}{W}) with Plains x3, Island x2, Ephemerate and Cloudshift in hand: the Islands pay, a Plains stays', () => {
    expect(untapped(autoCast(['Plains', 'Plains', 'Plains', 'Island', 'Island'], ['Restoration Angel', 'Ephemerate', 'Cloudshift'], 'Restoration Angel').s)).toEqual(['Plains']);
  });
  it('Restoration Angel with Plains x4, Island x2, Ephemerate and Cloudshift: two Plains stay for both', () => {
    expect(untapped(autoCast(['Plains', 'Plains', 'Plains', 'Plains', 'Island', 'Island'], ['Restoration Angel', 'Ephemerate', 'Cloudshift'], 'Restoration Angel').s)).toEqual(['Plains', 'Plains']);
  });
  it('Centaur Healer ({1}{G}{W}) with Selesnya Guildgate, Forest, Plains, Swamp x2, Elvish Visionary ({1}{G}) in hand: a Swamp pays, the Gate stays for green', () => {
    expect(untapped(autoCast(['Selesnya Guildgate', 'Forest', 'Plains', 'Swamp', 'Swamp'], ['Centaur Healer', 'Elvish Visionary'], 'Centaur Healer').s)).toEqual(['Selesnya Guildgate', 'Swamp']);
  });
  it('Elvish Visionary with Forest x2, Golgari Guildgate, Plains, Watchwolf ({G}{W}) and Duress ({B}) in hand: the Forests pay, the Gate and Plains stay', () => {
    expect(untapped(autoCast(['Forest', 'Forest', 'Golgari Guildgate', 'Plains'], ['Elvish Visionary', 'Watchwolf', 'Duress'], 'Elvish Visionary').s)).toEqual(['Golgari Guildgate', 'Plains']);
  });
  it('Lightning Helix with Boros Guildgate, Mountain, Plains, Forest, Llanowar Elves and Lightning Bolt in hand: the basics pay, the Gate and Forest stay', () => {
    expect(untapped(autoCast(['Boros Guildgate', 'Mountain', 'Plains', 'Forest'], ['Lightning Helix', 'Llanowar Elves', 'Lightning Bolt'], 'Lightning Helix').s)).toEqual(['Boros Guildgate', 'Forest']);
  });
  it('Kitchen Finks ({1}{G/W}{G/W}) with Forest, Plains, Island, Mountain, Lightning Bolt in hand: the Mountain stays', () => {
    expect(untapped(autoCast(['Forest', 'Plains', 'Island', 'Mountain'], ['Kitchen Finks', 'Lightning Bolt'], 'Kitchen Finks').s)).toEqual(['Mountain']);
  });
  it('Spectral Procession ({2/W} x3) with Plains and Mountain x6, Lightning Bolt in hand: Plains and four Mountains pay, two Mountains stay', () => {
    expect(untapped(autoCast(['Plains', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain'], ['Spectral Procession', 'Lightning Bolt'], 'Spectral Procession').s)).toEqual(['Mountain', 'Mountain']);
  });
  it('Grizzly Bears with the five basics, Birds of Paradise and a Treasure, Watchwolf and Lightning Helix in hand: Forest and Island pay, the Birds and Treasure stay', () => {
    expect(untapped(autoCast(['Forest', 'Island', 'Mountain', 'Plains', 'Swamp', 'Birds of Paradise', 'Treasure'], ['Grizzly Bears', 'Watchwolf', 'Lightning Helix'], 'Grizzly Bears').s)).toEqual(['Birds of Paradise', 'Mountain', 'Plains', 'Swamp', 'Treasure']);
  });
});
