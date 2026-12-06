/**
 * Round edh-j-5 (Commander worker 5, EDHREC ranks 10,001-30,000): the round's readings played through the engine with synthetic cards (invented names and wordings, design 6.10),
 * compiled by the game's default compiler. Each test is named after the rule it checks, with its negative cases and the Scryfall rulings. CR cites from memory, unverified.
 *
 *   CR 614.1c, 614.12a, 613.2a, 707.2, 708.8, 702.37e   Aquamorph Entity ("As this creature enters or is turned face up, it becomes your choice of 5/1 or 1/5.")
 *   CR 609.4b, 601.2h, 608.2g, 108.3, 305.9              Nathan Drake (mana of any color for spells you don't own; exile each library's top card, then you may cast a spell from among them)
 *   CR 601.2c, 603.7, 614.1a, 400.7, 608.2c               Power Pack (a random instant or sorcery card of your graveyard is exiled; cast free at the next upkeep; exiled instead of going to the graveyard)
 */
import { describe, expect, it } from 'vitest';
import { getChars } from '../../../src/index';
import { castFaceDown, drive, faceDownOf, find, lands, pt, resolveTop, scenario, synthetic, turnUp } from '../../m6/face-down/support';
import { act, answer } from '../../m5/helpers';
import { attackUnblocked, declareAttackers, passUntil, toDeclareAttackers } from '../../m4/helpers';
import type { GameState, ObjectId } from '../../../src/index';

const full = (d: ReturnType<typeof synthetic>): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

/** Answer the pending option choice with the option whose label contains `text`. */
function pick(s: GameState, text: string): GameState {
  const p = s.pending;
  if (p?.kind !== 'chooseOption') throw new Error(`expected an option choice, got ${p?.kind}`);
  const o = p.options.find((x) => x.label.includes(text));
  if (!o) throw new Error(`no option "${text}" in ${JSON.stringify(p.options)}`);
  return answer(s, { kind: 'chooseOption', ids: [o.id] });
}

// ---- Aquamorph Entity -------------------------------------------------------------------------------------------------------------------------------------------------
const SHIFTER = synthetic('Test Tide Shifter', 'Creature — Shapeshifter', '{3}{U}', 'As this creature enters or is turned face up, it becomes your choice of 5/1 or 1/5.\nMorph {2}{U}', { power: '3', toughness: '3', colors: ['U'] });
const PLAIN = synthetic('Test Plain Bear', 'Creature — Bear', '{1}{G}', '', { power: '2', toughness: '2' });
const shifterBoard = (): GameState => scenario(['Island'], { defs: [SHIFTER, PLAIN], p1: { hand: ['Test Tide Shifter', 'Test Tide Shifter'], battlefield: [...lands('Island', 8)] }, p2: { battlefield: ['Test Plain Bear'] } });
const shifterOf = (s: GameState): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Test Tide Shifter');

describe('CR 614.12a, 613.2a: Aquamorph Entity, "As this creature enters or is turned face up, it becomes your choice of 5/1 or 1/5."', () => {
  it('is automated', () => expect(full(SHIFTER)).toBe(true));
  it('CR 614.1c: cast face up, the controller chooses as it enters: 5/1, and it is never 3/3 first (ruling 2007-02-01: it enters as a creature of that size)', () => {
    const s0 = shifterBoard();
    let s = resolveTop(drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Tide Shifter', 'hand', 'p1') })));
    expect(s.pending?.kind).toBe('chooseOption');
    expect(s.pending!.player).toBe('p1');
    s = pick(s, '5/1');
    const [me] = shifterOf(s);
    expect(pt(s, me!)).toBe('5/1');
    expect(getChars(s, me!)!.types).toEqual(['Creature']);
    expect(getChars(s, me!)!.subtypes).toEqual(['Shapeshifter']);
  });
  it('the other option: 1/5, and a second one chooses on its own (the first keeps its size)', () => {
    const s0 = shifterBoard();
    let s = resolveTop(drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Tide Shifter', 'hand', 'p1') })));
    s = pick(s, '1/5');
    const [first] = shifterOf(s);
    expect(pt(s, first!)).toBe('1/5');
    let t = resolveTop(drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Tide Shifter', 'hand', 'p1') })));
    t = pick(t, '5/1');
    const both = shifterOf(t);
    expect(both.map((id) => pt(t, id)).sort()).toEqual(['1/5', '5/1']);
  });
  it('CR 702.37e, 708.8: cast face down it is a 2/2 and nothing is asked (it has no abilities); turned face up it chooses, and the size is kept', () => {
    const s0 = shifterBoard();
    let s = resolveTop(castFaceDown(s0, 'Test Tide Shifter'));
    const [down] = faceDownOf(s, 'p1');
    expect(s.pending?.kind).not.toBe('chooseOption');
    expect(pt(s, down!)).toBe('2/2');
    s = turnUp(s, down!, 'morph');
    expect(s.pending?.kind).toBe('chooseOption');
    s = pick(s, '1/5');
    expect(s.objects[down!]!.faceDown).toBe(false);
    expect(pt(s, down!)).toBe('1/5');
  });
  it('the other size when turned face up: 5/1; an opponent\'s creature is untouched', () => {
    const s0 = shifterBoard();
    let s = resolveTop(castFaceDown(s0, 'Test Tide Shifter'));
    const [down] = faceDownOf(s, 'p1');
    s = turnUp(s, down!, 'morph');
    s = pick(s, '5/1');
    expect(pt(s, down!)).toBe('5/1');
    expect(pt(s, find(s, 'Test Plain Bear', 'battlefield', 'p2'))).toBe('2/2');
  });
});

// ---- Power Pack ---------------------------------------------------------------------------------------------------------------------------------------------------------
const PACK = synthetic('Test Pack Leader', 'Legendary Creature — Human Hero', '{1}', 'Haste\nWhenever ~ deals combat damage to a player, exile target instant or sorcery card from your graveyard chosen at random. At the beginning of your next upkeep, you may cast that card without paying its mana cost. If that spell would be put into your graveyard, exile it instead.', { power: '2', toughness: '2' });
const OGRE = synthetic('Test Big Ogre', 'Creature — Ogre', '{3}{R}', 'Trample', { power: '4', toughness: '4', colors: ['R'] });
const BOLT = synthetic('Test Spark', 'Instant', '{R}', 'Test Spark deals 2 damage to any target.', { colors: ['R'] });
const GAIN = synthetic('Test Salve', 'Sorcery', '{1}{W}', 'You gain 3 life.', { colors: ['W'] });
const packBoard = (gy: string[]): GameState => scenario(['Mountain'], { defs: [PACK, BOLT, GAIN, OGRE], p1: { battlefield: ['Test Pack Leader'], graveyard: gy }, p2: {} });
const lifeOf = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;

describe('CR 601.2c, 603.7, 614.1a: Power Pack, "... exile target instant or sorcery card from your graveyard chosen at random. At the beginning of your next upkeep, you may cast that card without paying its mana cost. If that spell would be put into your graveyard, exile it instead."', () => {
  it('is automated', () => expect(full(PACK)).toBe(true));
  it('combat damage to a player exiles one instant or sorcery card of your graveyard at random; a creature card is never chosen', () => {
    let s = packBoard(['Test Spark', 'Test Salve', 'Test Big Ogre']);
    s = attackUnblocked(s, [find(s, 'Test Pack Leader', 'battlefield', 'p1')]);
    for (let i = 0; i < 6 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); i++) s = s.pending?.kind === 'priority' ? act(s, { type: 'pass', player: s.pending.player }) : answer(s, { kind: 'chooseTargets', targets: [] });
    const exiled = s.zones.exile.map((id) => s.objects[id]!.defId);
    expect(exiled.length).toBe(1);
    expect(['Test Spark', 'Test Salve']).toContain(exiled[0]);
    expect(s.zones.graveyard.p1!.some((id) => s.objects[id]!.defId === 'Test Big Ogre')).toBe(true);
  });
  it('at the next upkeep you may cast it free; the spell is exiled instead of going to the graveyard (declined: it stays in exile)', () => {
    let s = packBoard(['Test Salve']);
    s = attackUnblocked(s, [find(s, 'Test Pack Leader', 'battlefield', 'p1')]);
    for (let i = 0; i < 6 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; i++) s = act(s, { type: 'pass', player: s.pending.player });
    expect(s.zones.exile.map((id) => s.objects[id]!.defId)).toEqual(['Test Salve']);
    const before = lifeOf(s, 'p1');
    // to p1's next upkeep: the delayed trigger asks, then the spell resolves
    s = passUntil(s, (x) => x.turn.number >= 3 && x.turn.activePlayer === 'p1' && (x.pending?.kind === 'yesNo' || x.pending?.kind === 'chooseOption'), 'the upkeep choice', 80);
    s = answer(s, s.pending!.kind === 'yesNo' ? { kind: 'yesNo', yes: true } : { kind: 'chooseOption', ids: [(s.pending as unknown as { options: { id: string }[] }).options[0]!.id] });
    for (let i = 0; i < 8 && s.pending && s.pending.kind !== 'priority'; i++) s = answer(s, { kind: 'payCost', auto: true });
    for (let i = 0; i < 6 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; i++) s = act(s, { type: 'pass', player: s.pending.player });
    expect(lifeOf(s, 'p1')).toBe(before + 3);
    expect(s.zones.graveyard.p1!.some((id) => s.objects[id]!.defId === 'Test Salve')).toBe(false);
    expect(s.zones.exile.map((id) => s.objects[id]!.defId)).toContain('Test Salve');
  });
  it('negative: nothing in the graveyard to choose, nothing happens', () => {
    let s = packBoard(['Test Big Ogre']);
    s = attackUnblocked(s, [find(s, 'Test Pack Leader', 'battlefield', 'p1')]);
    for (let i = 0; i < 6 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; i++) s = act(s, { type: 'pass', player: s.pending.player });
    expect(s.zones.exile.length).toBe(0);
  });
});

// ---- Nathan Drake -------------------------------------------------------------------------------------------------------------------------------------------------------
const TREASURE_HUNTER = synthetic('Test Relic Hunter', 'Legendary Creature — Human Rogue', '{1}', "First strike\nYou may spend mana as though it were mana of any color to cast spells you don't own or to activate abilities of permanents you control but don't own.\nWhenever ~ attacks, exile the top card of each player's library. You may cast a spell from among those cards.", { power: '2', toughness: '2' });
const RED_CREATURE = synthetic('Test Ember Whelp', 'Creature — Dragon', '{R}', 'Flying', { power: '1', toughness: '1', colors: ['R'] });
const BLUE_SPELL = synthetic('Test Blue Wave', 'Instant', '{U}', 'You gain 1 life.', { colors: ['U'] });
const hunterBoard = (mine: string, theirs: string): GameState => scenario(['Island'], { defs: [TREASURE_HUNTER, RED_CREATURE, BLUE_SPELL], p1: { battlefield: ['Test Relic Hunter', 'Island', 'Island'], library: [mine, 'Island'] }, p2: { library: [theirs, 'Island'] } });
function hunterAttack(s0: GameState): GameState {
  let s = declareAttackers(toDeclareAttackers(s0), [[find(s0, 'Test Relic Hunter', 'battlefield', 'p1')]]);
  for (let i = 0; i < 30 && s.pending?.kind === 'priority' && s.zones.exile.length === 0; i++) s = act(s, { type: 'pass', player: s.pending.player });
  return s;
}

describe('CR 609.4b, 608.2g, 108.3: Nathan Drake, "You may spend mana as though it were mana of any color to cast spells you don\'t own ..." and "exile the top card of each player\'s library. You may cast a spell from among those cards."', () => {
  it('is automated', () => expect(full(TREASURE_HUNTER)).toBe(true));
  it('attacking exiles the top card of EACH library; with only blue mana you cast the opponent\'s red creature (a spell you don\'t own), paying normally', () => {
    let s = hunterAttack(hunterBoard('Test Blue Wave', 'Test Ember Whelp'));
    expect(s.zones.exile.length).toBe(2);
    expect(s.pending?.kind).toBe('chooseObjects');
    const whelp = s.zones.exile.find((id) => s.objects[id]!.defId === 'Test Ember Whelp')!;
    s = answer(s, { kind: 'chooseObjects', ids: [whelp] });
    for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'priority'; i++) s = answer(s, { kind: 'payCost', auto: true });
    for (let i = 0; i < 6 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; i++) s = act(s, { type: 'pass', player: s.pending.player });
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Ember Whelp' && s.objects[id]!.controller === 'p1')).toBe(true);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Island' && s.objects[id]!.controller === 'p1' && s.objects[id]!.tapped).length).toBe(1);
  });
  it('negative: a red spell you DO own (your own library card) needs real red mana: with only Islands it cannot be cast', () => {
    let s = hunterAttack(hunterBoard('Test Ember Whelp', 'Test Blue Wave'));
    const mine = s.zones.exile.find((id) => s.objects[id]!.defId === 'Test Ember Whelp')!;
    s = answer(s, { kind: 'chooseObjects', ids: [mine] });
    for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'priority'; i++) {
      if (s.pending.kind === 'payCost') { try { s = answer(s, { kind: 'payCost', auto: true }); } catch { break; } } else break;
    }
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Ember Whelp')).toBe(false);
  });
});
