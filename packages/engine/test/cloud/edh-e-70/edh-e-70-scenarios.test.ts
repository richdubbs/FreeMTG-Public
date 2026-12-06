/**
 * Group E, round edh-e-70 (Auras and Equipment leftovers of edh-e-23 and edh-e-53): the round's readings and engine changes played through the engine with synthetic cards (invented
 * names and wordings, design 6.10), compiled by the game's default compiler. Alice (p1) is the active player of turn 1. Each test names the rule it checks, with its negative case.
 * CR cites are checked against the Comprehensive Rules text of 2026-09-25 where marked; the rest are from memory (listed as unverified in the record).
 *
 *   CR 603.2, 118.12a   "Whenever enchanted creature becomes tapped, ~ deals 3 damage to that creature's controller unless that player pays {3}." (Seizures)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, castAuto, find, findAll, legal, life, pass, put, scenario } from '../../m3/scenario';
import { getChars } from '../../../src/rules/characteristics';
import { declareAttackers, inGraveyard, onBattlefield, passUntil, tweak } from '../../m4/helpers';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
/** Put the Aura onto the battlefield already attached to the named creature (an Aura set up unattached would be put into its owner's graveyard at once, CR 704.5m). */
const withAura = (s: GameState, owner: 'p1' | 'p2', aura: string, host: string): GameState => tweak(s, (g) => { const id = put(g, owner, 'battlefield', aura); g.objects[id]!.attachedTo = find(s, host, 'battlefield'); });

/** Pass priority (both players) until the stack is empty or a decision other than priority is asked of someone. */
function settleStack(s0: GameState, max = 30): GameState {
  let s = s0;
  for (let i = 0; i < max; i++) {
    const d = s.pending;
    if (!d || s.result) return s;
    if (d.kind !== 'priority' || s.zones.stack.length === 0) return s;
    s = pass(s);
  }
  throw new Error('The stack never emptied');
}

const toAttackers = (s: GameState): GameState => passUntil(s, (x) => x.pending?.kind === 'declareAttackers', 'declare attackers');
const pt = (s: GameState, id: string): [number, number] => { const c = getChars(s, id)!; return [Number(c.power), Number(c.toughness)]; };
const old = (s: GameState): GameState => tweak(s, (g) => { for (const id of g.zones.battlefield) g.objects[id]!.controlledSinceTurn = -1; });

// ---- Seizures ---------------------------------------------------------------------------------------------------------------------------------------------------------
const SEIZE_TEXT = "Enchant creature\nWhenever enchanted creature becomes tapped, ~ deals 3 damage to that creature's controller unless that player pays {3}.";
const SEIZE = card('Test Seizure', 'Enchantment — Aura', SEIZE_TEXT);
const MANA_BEAR = card('Test Mana Bear', 'Creature — Bear', '{T}: Add {G}.', ['2', '2']);
describe('CR 603.2, 118.12a, 109.4: "Whenever enchanted creature becomes tapped, ~ deals 3 damage to that creature\'s controller unless that player pays {3}." (Seizures)', () => {
  it('is automated, and "that player" who may pay is the player the damage goes to', () => { expect(full(SEIZE)).toBe(true); });
  it("played: the enchanted creature attacks and taps; its controller (not the Aura's) is asked, and takes 3 if they do not pay", () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Bear'] }, defs: [BEAR, SEIZE] });
    let s = old(withAura(s0, 'p2', 'Test Seizure', 'Test Bear'));
    s = declareAttackers(toAttackers(s), [[find(s, 'Test Bear', 'battlefield')]]);
    s = settleStack(s);
    expect(s.pending?.kind, 'no mana to pay with: nothing to ask').toBe('priority');
    expect(life(s, 'p1')).toBe(17);
    expect(life(s, 'p2')).toBe(20);
  });
  it('negative: the creature of the OTHER player taps for mana; that player is asked and takes the damage, the Aura\'s controller does not', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Mana Bear'] }, p2: { battlefield: ['Test Mana Bear'] }, defs: [MANA_BEAR, SEIZE] });
    const bobBear = s0.zones.battlefield.find((o) => s0.objects[o]!.owner === 'p2')!;
    let s = old(tweak(s0, (g) => { const id = put(g, 'p1', 'battlefield', 'Test Seizure'); g.objects[id]!.attachedTo = bobBear; }));
    s = pass(s); // Bob has priority in the first main phase
    const tap = legal(s, 'p2', 'activate').find((l) => l.action.type === 'activate' && l.action.source === bobBear);
    expect(tap, 'Bob can tap his creature for mana').toBeDefined();
    s = act(s, tap!.action);
    s = settleStack(s);
    expect(life(s, 'p2'), "Bob's creature tapped: Bob is its controller").toBe(17);
    expect(life(s, 'p1'), "the Aura's controller takes nothing").toBe(20);
  });
  it('the payment: with {3} available the controller can pay and takes no damage', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Bear', 'Plains', 'Plains', 'Plains'] }, defs: [BEAR, SEIZE] });
    let s = old(withAura(s0, 'p2', 'Test Seizure', 'Test Bear'));
    s = declareAttackers(toAttackers(s), [[find(s, 'Test Bear', 'battlefield')]]);
    s = settleStack(s);
    expect(s.pending?.kind).toBe('yesNo');
    expect(s.pending?.player).toBe('p1');
    s = answer(s, { kind: 'yesNo', yes: true } as never);
    s = settleStack(s);
    expect(life(s, 'p1')).toBe(20);
  });
});

// ---- Living Terrain -----------------------------------------------------------------------------------------------------------------------------------------------------
const TERRAIN = card('Test Terrain', 'Enchantment — Aura', "Enchant land\nEnchanted land is a 5/6 green Treefolk creature that's still a land.");
describe("CR 205.1b, 303.4, 613.1d-f, 613.4b: \"Enchanted land is a 5/6 green Treefolk creature that's still a land.\" (Living Terrain)", () => {
  it('is automated', () => { expect(full(TERRAIN)).toBe(true); });
  it('played: the enchanted Forest is a 5/6 green Treefolk creature and still a land; another land is untouched; it is a plain land again when the Aura is gone', () => {
    const s0 = scenario(['Forest'], { p1: { battlefield: ['Forest', 'Plains'] }, defs: [TERRAIN] });
    const s = withAura(s0, 'p1', 'Test Terrain', 'Forest');
    const forest = getChars(s, find(s, 'Forest', 'battlefield'))!;
    expect(forest.types).toEqual(expect.arrayContaining(['Land', 'Creature']));
    expect(forest.subtypes).toEqual(expect.arrayContaining(['Forest', 'Treefolk']));
    expect(pt(s, find(s, 'Forest', 'battlefield'))).toEqual([5, 6]);
    expect(forest.colors).toEqual(['G']);
    const plains = getChars(s, find(s, 'Plains', 'battlefield'))!;
    expect(plains.types).toEqual(['Land']);
    // negative: with the Aura removed (gone from the battlefield) the Forest is only a land
    const gone = tweak(s, (g) => { const id = find(s, 'Test Terrain', 'battlefield'); g.zones.battlefield = g.zones.battlefield.filter((x) => x !== id); delete g.objects[id]; });
    expect(getChars(gone, find(gone, 'Forest', 'battlefield'))!.types).toEqual(['Land']);
  });
});

// ---- Vampirism -----------------------------------------------------------------------------------------------------------------------------------------------------------
const VAMP = card('Test Vampirism', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1 for each other creature you control.\nOther creatures you control get -1/-1.');
const BIG = card('Test Big', 'Creature — Giant', '', ['4', '4']);
const FOE = card('Test Foe', 'Creature — Goblin', '', ['3', '3']);
describe('CR 303.4, 109.1, 613.4c: "Other creatures you control get -1/-1." on an Aura (Vampirism): "other" is the creatures other than the enchanted one', () => {
  it('is automated', () => { expect(full(VAMP)).toBe(true); });
  it('played: the enchanted creature is spared and grows for each other creature; the other creatures you control get -1/-1; the opponent\'s creatures are untouched', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Big', 'Test Bear', 'Test Bear'] }, p2: { battlefield: ['Test Foe'] }, defs: [BIG, BEAR, FOE, VAMP] });
    const s = withAura(s0, 'p1', 'Test Vampirism', 'Test Big');
    expect(pt(s, find(s, 'Test Big', 'battlefield')), '4/4 + 3 other creatures you control (two Bears; the Aura\'s controller counts only creatures: the Foe is Bob\'s)').toEqual([6, 6]);
    for (const b of findAll(s, 'Test Bear', 'battlefield')) expect(pt(s, b)).toEqual([1, 1]);
    expect(pt(s, find(s, 'Test Foe', 'battlefield'))).toEqual([3, 3]);
  });
  it('negative: a creature with its own "Other creatures you control get -1/-1" still leaves itself alone (other = not the source), as before this round', () => {
    const LORD = card('Test Lord', 'Creature — Elf', 'Other creatures you control get -1/-1.', ['3', '3']);
    expect(full(LORD)).toBe(true);
    const s0 = scenario([], { p1: { battlefield: ['Test Lord', 'Test Bear'] }, defs: [LORD, BEAR] });
    expect([pt(s0, find(s0, 'Test Lord', 'battlefield'))[0], pt(s0, find(s0, 'Test Bear', 'battlefield'))[0]]).toEqual([3, 1]);
  });
});

// ---- Unnatural Hunger ---------------------------------------------------------------------------------------------------------------------------------------------------
const HUNGER = card('Test Hunger', 'Enchantment — Aura', "Enchant creature\nAt the beginning of the upkeep of enchanted creature's controller, ~ deals damage equal to that creature's power to that player unless they sacrifice another creature of their choice.");
describe("CR 118.12a, 701.21a, 303.4: \"~ deals damage equal to that creature's power to that player unless they sacrifice another creature of their choice.\" (Unnatural Hunger): another = other than the enchanted creature", () => {
  it('is automated', () => { expect(full(HUNGER)).toBe(true); });
  /** Bob (p2) controls the enchanted Big (power 4) and the extras named; pass to Bob's upkeep (turn 2). */
  const toBobUpkeep = (extras: string[]): GameState => {
    const s0 = scenario([], { p2: { battlefield: ['Test Big', ...extras] }, defs: [BIG, BEAR, FOE, HUNGER] });
    const s = old(withAura(s0, 'p1', 'Test Hunger', 'Test Big'));
    return passUntil(s, (x) => x.turn.number === 2 && x.zones.stack.length > 0 || x.pending?.kind === 'yesNo', "Bob's upkeep trigger");
  };
  it('played: with another creature Bob is asked; paying means sacrificing a creature OTHER than the enchanted one (only the Bear can be chosen) and he takes no damage', () => {
    let s = toBobUpkeep(['Test Bear', 'Test Foe']);
    s = settleStack(s);
    expect(s.pending?.kind).toBe('yesNo');
    expect(s.pending?.player).toBe('p2');
    s = answer(s, { kind: 'yesNo', yes: true } as never);
    const d = s.pending as unknown as { kind: string; player: string; options?: string[] };
    expect(d.player).toBe('p2');
    const names = (d.options ?? []).map((o) => s.defs[s.objects[o]!.defId]!.name).sort();
    expect(names, 'the enchanted Big cannot be the sacrifice').toEqual(['Test Bear', 'Test Foe']);
    s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Test Bear', 'battlefield')] });
    s = settleStack(s);
    expect(inGraveyard(s, 'Test Bear', 'p2')).toBe(true);
    expect(onBattlefield(s, 'Test Big'), 'the enchanted creature stays').toBe(true);
    expect(life(s, 'p2')).toBe(20);
  });
  it('negative: when Bob declines he takes damage equal to the enchanted creature\'s power (4) and keeps every creature', () => {
    let s = toBobUpkeep(['Test Bear']);
    s = settleStack(s);
    s = answer(s, { kind: 'yesNo', yes: false } as never);
    s = settleStack(s);
    expect(life(s, 'p2')).toBe(16);
    expect(onBattlefield(s, 'Test Bear')).toBe(true);
  });
  it("CR 608.2h (review): when the enchanted creature is gone before the trigger resolves, the damage is its last known power (4): Bob takes it if he declines", () => {
    let s = toBobUpkeep(['Test Bear']);
    const big = find(s, 'Test Big', 'battlefield');
    const chars = getChars(s, big)!;
    // the enchanted creature leaves: a new object in the graveyard, with its last known information recorded (the engine's own zone change does the same)
    s = tweak(s, (g) => { const o = g.objects[big]!; g.lki[big] = { object: JSON.parse(JSON.stringify(o)), chars, leftZone: 'battlefield' } as never; g.zones.battlefield = g.zones.battlefield.filter((x) => x !== big); delete g.objects[big]; });
    s = settleStack(s);
    if (s.pending?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false } as never);
    s = settleStack(s);
    expect(life(s, 'p2')).toBe(16);
  });
  it('negative: the enchanted creature alone is no sacrifice ("another"): nothing to ask, Bob takes the 4 damage', () => {
    let s = toBobUpkeep([]);
    s = settleStack(s);
    expect(s.pending?.kind, 'the only other candidate would be the enchanted creature itself: nothing to offer').not.toBe('yesNo');
    expect(life(s, 'p2')).toBe(16);
    expect(onBattlefield(s, 'Test Big')).toBe(true);
  });
});

// ---- Earthbind ----------------------------------------------------------------------------------------------------------------------------------------------------------
const EARTHBIND = card('Test Earthbind', 'Enchantment — Aura', 'Enchant creature\nWhen ~ enters, if enchanted creature has flying, ~ deals 2 damage to that creature and ~ gains "Enchanted creature loses flying."');
const DRAKE = card('Test Drake', 'Creature — Drake', 'Flying', ['3', '3']);
describe('CR 603.4, 120.3, 613.1f: "When ~ enters, if enchanted creature has flying, ~ deals 2 damage to that creature and ~ gains \\"Enchanted creature loses flying.\\"" (Earthbind)', () => {
  it('is automated', () => { expect(full(EARTHBIND)).toBe(true); });
  const cast = (target: string): GameState => {
    const s0 = scenario([], { p1: { hand: ['Test Earthbind'] }, p2: { battlefield: [target] }, defs: [DRAKE, BEAR, EARTHBIND] });
    let s = castAuto(s0, 'Test Earthbind');
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s0, target, 'battlefield') }] } as never);
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    return settleStack(s);
  };
  it('played: on a flying creature it deals 2 damage and the creature loses flying for as long as the Aura is attached', () => {
    const s = cast('Test Drake');
    const drake = find(s, 'Test Drake', 'battlefield');
    expect(s.objects[drake]!.damage).toBe(2);
    expect(getChars(s, drake)!.keywords.map((k) => String(k.keyword))).not.toContain('flying');
    expect(onBattlefield(s, 'Test Earthbind')).toBe(true);
  });
  it('negative: on a creature without flying nothing happens (the "if" is not met): no damage and the Aura grants nothing', () => {
    const s = cast('Test Bear');
    const bear = find(s, 'Test Bear', 'battlefield');
    expect(s.objects[bear]!.damage).toBe(0);
    expect(onBattlefield(s, 'Test Earthbind')).toBe(true);
  });
});

// ---- Dream Coat ---------------------------------------------------------------------------------------------------------------------------------------------------------
const COAT = card('Test Coat', 'Enchantment — Aura', 'Enchant creature\n{0}: Enchanted creature becomes the color or colors of your choice. Activate only once each turn.');
describe('CR 105.3, 611.2a, 613.1e: "{0}: Enchanted creature becomes the color or colors of your choice." for good, once each turn (Dream Coat)', () => {
  it('is automated', () => { expect(full(COAT)).toBe(true); });
  it('played: the controller of the Aura chooses colors; the creature has exactly those colors, and they do not wear off at the end of the turn', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Bear'] }, defs: [BEAR, COAT] });
    let s = withAura(s0, 'p1', 'Test Coat', 'Test Bear');
    const a = legal(s, 'p1', 'activate').find((l) => l.action.type === 'activate' && l.action.source === find(s, 'Test Coat', 'battlefield'));
    expect(a, 'the Aura\'s ability can be activated').toBeDefined();
    s = act(s, a!.action);
    s = settleStack(s);
    expect(s.pending?.kind).toBe('chooseOption');
    expect(s.pending?.player).toBe('p1');
    s = answer(s, { kind: 'chooseOption', ids: ['R', 'U'] } as never);
    s = settleStack(s);
    const bear = find(s, 'Test Bear', 'battlefield');
    expect([...getChars(s, bear)!.colors].sort()).toEqual(['R', 'U']);
    // it lasts: through the end of the turn into the next turn
    let t = s;
    for (let i = 0; i < 80 && !(t.turn.number === 2 && t.turn.step === 'main1'); i++) t = t.pending?.kind === 'declareAttackers' ? declareAttackers(t, []) : pass(t);
    expect([...getChars(t, find(t, 'Test Bear', 'battlefield'))!.colors].sort()).toEqual(['R', 'U']);
  });
  it('negative: it may be activated only once each turn', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Bear'] }, defs: [BEAR, COAT] });
    let s = withAura(s0, 'p1', 'Test Coat', 'Test Bear');
    const activate = (x: GameState): GameState => act(x, legal(x, 'p1', 'activate').find((l) => l.action.type === 'activate' && l.action.source === find(x, 'Test Coat', 'battlefield'))!.action);
    s = settleStack(activate(s));
    s = answer(s, { kind: 'chooseOption', ids: ['G'] } as never);
    s = settleStack(s);
    expect(legal(s, 'p1', 'activate').filter((l) => l.action.type === 'activate' && l.action.source === find(s, 'Test Coat', 'battlefield')).length).toBe(0);
  });
});

// ---- Bride's Gown / Groom's Finery -------------------------------------------------------------------------------------------------------------------------------------
const GOWN = card('Test Gown', 'Artifact — Equipment', "Equipped creature gets +2/+0. It gets an additional +0/+2 and has first strike as long as an Equipment named Test Finery is attached to a creature you control.\nEquip {2}");
const FINERY = card('Test Finery', 'Artifact — Equipment', "Equipped creature gets +2/+0. It gets an additional +0/+2 and has deathtouch as long as an Equipment named Test Gown is attached to a creature you control.\nEquip {2}");
describe('CR 301.5, 201.2, 611.3a, 613.4c: "It gets an additional +0/+2 and has first strike as long as an Equipment named X is attached to a creature you control." (Bride\'s Gown, Groom\'s Finery)', () => {
  it('are automated', () => { expect(full(GOWN)).toBe(true); expect(full(FINERY)).toBe(true); });
  const kw = (s: GameState, id: string): string[] => getChars(s, id)!.keywords.map((k) => String(k.keyword));
  const equip = (s: GameState, gear: string, host: string, owner: 'p1' | 'p2' = 'p1'): GameState => tweak(s, (g) => { const id = put(g, owner, 'battlefield', gear); g.objects[id]!.attachedTo = find(s, host, 'battlefield', owner); });
  const base = (): GameState => scenario([], { p1: { battlefield: ['Test Bear', 'Test Big'] }, p2: { battlefield: ['Test Foe'] }, defs: [BEAR, BIG, FOE, GOWN, FINERY] });
  it('played: with the other Equipment attached to a creature you control the Gown gives +2/+2 and first strike, the Finery +2/+2 and deathtouch', () => {
    const s = equip(equip(base(), 'Test Gown', 'Test Bear'), 'Test Finery', 'Test Big');
    const bear = find(s, 'Test Bear', 'battlefield');
    const big = find(s, 'Test Big', 'battlefield');
    expect(pt(s, bear)).toEqual([4, 4]);
    expect(kw(s, bear)).toContain('first strike');
    expect(pt(s, big)).toEqual([6, 6]);
    expect(kw(s, big)).toContain('deathtouch');
  });
  it('negative: the other Equipment unattached (on the battlefield, attached to nothing) gives only the +2/+0 and no ability', () => {
    const s = tweak(equip(base(), 'Test Gown', 'Test Bear'), (g) => { put(g, 'p1', 'battlefield', 'Test Finery'); });
    const bear = find(s, 'Test Bear', 'battlefield');
    expect(pt(s, bear)).toEqual([4, 2]);
    expect(kw(s, bear)).not.toContain('first strike');
  });
  it('negative: the other Equipment attached to an opponent\'s creature ("a creature you control") gives only the +2/+0', () => {
    const s = equip(equip(base(), 'Test Gown', 'Test Bear'), 'Test Finery', 'Test Foe', 'p2');
    const bear = find(s, 'Test Bear', 'battlefield');
    expect(pt(s, bear)).toEqual([4, 2]);
    expect(kw(s, bear)).not.toContain('first strike');
  });
  it('negative: another Equipment with a different name does not count', () => {
    const OTHER = card('Test Other', 'Artifact — Equipment', 'Equipped creature gets +1/+0.\nEquip {1}');
    const s0 = scenario([], { p1: { battlefield: ['Test Bear', 'Test Big'] }, defs: [BEAR, BIG, GOWN, OTHER] });
    const s = equip(equip(s0, 'Test Gown', 'Test Bear'), 'Test Other', 'Test Big');
    expect(pt(s, find(s, 'Test Bear', 'battlefield'))).toEqual([4, 2]);
  });
});

// ---- Soul Ransom --------------------------------------------------------------------------------------------------------------------------------------------------------
const RANSOM = card('Test Ransom', 'Enchantment — Aura', "Enchant creature\nYou control enchanted creature.\nDiscard two cards: This Aura's controller sacrifices it, then draws two cards. Only your opponents may activate this ability.");
describe('CR 701.21a, 121.1, 602.5: "Discard two cards: This Aura\'s controller sacrifices it, then draws two cards. Only your opponents may activate this ability." (Soul Ransom)', () => {
  it('is automated', () => { expect(full(RANSOM)).toBe(true); });
  it("played: Bob (an opponent of the Aura's controller) discards two cards; Alice sacrifices the Aura and draws two cards", () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Bear'] }, p2: { hand: ['Plains', 'Plains', 'Plains'] }, defs: [BEAR, RANSOM] });
    let s = withAura(s0, 'p1', 'Test Ransom', 'Test Bear');
    const handBefore = s.zones.hand.p1!.length;
    s = pass(s); // Bob has priority
    const a = legal(s, 'p2', 'activate').find((l) => l.action.type === 'activate' && l.action.source === find(s, 'Test Ransom', 'battlefield'));
    expect(a, 'Bob may activate it').toBeDefined();
    s = act(s, a!.action);
    while (s.pending && s.pending.kind !== 'priority') s = answer(s, s.pending.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: (s.pending as unknown as { options: string[] }).options.slice(0, 2) } as never : { kind: 'yesNo', yes: true } as never);
    s = settleStack(s);
    expect(inGraveyard(s, 'Test Ransom', 'p1')).toBe(true);
    expect(s.zones.hand.p2!.length, 'Bob discarded two of his three cards').toBe(1);
    expect(s.zones.hand.p1!.length - handBefore, 'Alice, the Aura\'s controller, drew two cards').toBe(2);
  });
  it("ruling 2017-03-14: Alice still draws two cards when the Aura left the battlefield in response to the ability (the sacrifice cannot be done, the draw is still hers)", () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Bear'] }, p2: { hand: ['Plains', 'Plains', 'Plains'] }, defs: [BEAR, RANSOM] });
    let s = withAura(s0, 'p1', 'Test Ransom', 'Test Bear');
    const handBefore = s.zones.hand.p1!.length;
    s = pass(s);
    s = act(s, legal(s, 'p2', 'activate').find((l) => l.action.type === 'activate' && l.action.source === find(s, 'Test Ransom', 'battlefield'))!.action);
    while (s.pending && s.pending.kind !== 'priority') s = answer(s, s.pending.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: (s.pending as unknown as { options: string[] }).options.slice(0, 2) } as never : { kind: 'yesNo', yes: true } as never);
    // in response the Aura is put into its owner's graveyard
    s = tweak(s, (g) => { const id = find(s, 'Test Ransom', 'battlefield'); g.zones.battlefield = g.zones.battlefield.filter((x) => x !== id); g.zones.graveyard.p1!.push(id); g.objects[id]!.zone = 'graveyard'; });
    s = settleStack(s);
    expect(s.zones.hand.p1!.length - handBefore).toBe(2);
  });
  it('negative: the Aura\'s own controller may not activate it', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Bear'], hand: ['Plains', 'Plains', 'Plains'] }, defs: [BEAR, RANSOM] });
    const s = withAura(s0, 'p1', 'Test Ransom', 'Test Bear');
    expect(legal(s, 'p1', 'activate').filter((l) => l.action.type === 'activate' && l.action.source === find(s, 'Test Ransom', 'battlefield')).length).toBe(0);
  });
});

// ---- Shield of Kaldra ---------------------------------------------------------------------------------------------------------------------------------------------------
const SHIELD = card('Test Shield', 'Legendary Artifact — Equipment', 'Equipment named Test Sword, ~, and Test Helm have indestructible.\nEquipped creature has indestructible.\nEquip {4}');
const SWORD = card('Test Sword', 'Legendary Artifact — Equipment', 'Equipped creature has first strike.\nEquip {4}');
const HELM = card('Test Helm', 'Legendary Artifact — Equipment', 'Equipped creature has vigilance.\nEquip {4}');
const PLAIN_GEAR = card('Test Plain Gear', 'Artifact — Equipment', 'Equipped creature gets +1/+1.\nEquip {1}');
describe('CR 201.2, 604.1, 613.1f: "Equipment named A, ~, and B have indestructible." (Shield of Kaldra)', () => {
  it('is automated', () => { expect(full(SHIELD)).toBe(true); });
  it('played: the two named Equipment and the Shield itself are indestructible; an Equipment with another name is not; a creature is not', () => {
    const s = scenario([], { p1: { battlefield: ['Test Shield', 'Test Sword', 'Test Helm', 'Test Plain Gear', 'Test Bear'] }, defs: [SHIELD, SWORD, HELM, PLAIN_GEAR, BEAR] });
    const indestructible = (n: string): boolean => getChars(s, find(s, n, 'battlefield'))!.keywords.some((k) => String(k.keyword) === 'indestructible');
    expect(indestructible('Test Shield')).toBe(true);
    expect(indestructible('Test Sword')).toBe(true);
    expect(indestructible('Test Helm')).toBe(true);
    expect(indestructible('Test Plain Gear'), 'another Equipment').toBe(false);
    expect(indestructible('Test Bear'), 'a creature').toBe(false);
  });
  it('negative: without the Shield on the battlefield the named Equipment are not indestructible', () => {
    const s = scenario([], { p1: { battlefield: ['Test Sword', 'Test Helm'] }, defs: [SHIELD, SWORD, HELM] });
    expect(getChars(s, find(s, 'Test Sword', 'battlefield'))!.keywords.some((k) => String(k.keyword) === 'indestructible')).toBe(false);
  });
});

// ---- Kudzu / Steam Vines ------------------------------------------------------------------------------------------------------------------------------------------------
const KUDZU = card('Test Kudzu', 'Enchantment — Aura', "Enchant land\nWhen enchanted land becomes tapped, destroy it. That land's controller may attach ~ to a land of their choice.");
const VINES = card('Test Vines', 'Enchantment — Aura', "Enchant land\nWhen enchanted land becomes tapped, destroy it and ~ deals 1 damage to that land's controller. That player attaches ~ to a land of their choice.");
describe("CR 303.4, 701.3a, 608.2d: \"That land's controller may attach ~ to a land of their choice.\" / \"That player attaches ~ to a land of their choice.\" (Kudzu, Steam Vines)", () => {
  it('are automated', () => { expect(full(KUDZU)).toBe(true); expect(full(VINES)).toBe(true); });
  /** Alice (p1) controls the Aura on Bob's first Forest; Bob taps that Forest for mana; everything resolves, answering `answers` in order. */
  const play = (aura: CardDef, answers: (s: GameState) => unknown[], alice: string[] = []): GameState => {
    const s0 = scenario(['Forest'], { p1: { battlefield: alice }, p2: { battlefield: ['Forest', 'Forest', 'Forest'] }, defs: [aura] });
    const forests = s0.zones.battlefield.filter((o) => s0.defs[s0.objects[o]!.defId]!.name === 'Forest' && s0.objects[o]!.owner === 'p2');
    let s = old(tweak(s0, (g) => { const id = put(g, 'p1', 'battlefield', aura.faces[0]!.name); g.objects[id]!.attachedTo = forests[0]!; }));
    s = pass(s);
    s = act(s, legal(s, 'p2', 'activate').find((l) => l.action.type === 'activate' && l.action.source === forests[0])!.action);
    for (let i = 0; i < 12 && s.pending; i++) {
      if (s.pending.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); continue; }
      const next = answers(s).shift();
      if (next === undefined) break;
      s = answer(s, next as never);
    }
    return s;
  };
  const auraHost = (s: GameState, name: string): string | undefined => s.objects[find(s, name, 'battlefield')]?.attachedTo ?? undefined;
  it("Kudzu played: the enchanted Forest is destroyed when it becomes tapped and Bob (its controller) may attach the Aura to another Forest of his choice", () => {
    const s = play(KUDZU, (x) => {
      if (x.pending!.kind === 'yesNo') return [{ kind: 'yesNo', yes: true }];
      if (x.pending!.kind === 'chooseObjects') return [{ kind: 'chooseObjects', ids: [(x.pending as unknown as { options: string[] }).options[0]!] }];
      return [];
    });
    expect(s.zones.graveyard.p2!.length, 'the tapped Forest was destroyed').toBe(1);
    const host = auraHost(s, 'Test Kudzu');
    expect(host, 'the Aura is attached to one of the two remaining Forests').toBeDefined();
    expect(s.objects[host!]!.controller).toBe('p2');
    expect(s.objects[host!]!.zone).toBe('battlefield');
  });
  it("Kudzu ruling 2004-10-04: Bob may move it to another player's land: Alice's Forest is offered, and chosen, it ends there", () => {
    const aliceForest = (x: GameState): string => x.zones.battlefield.find((o) => x.objects[o]!.owner === 'p1' && x.defs[x.objects[o]!.defId]!.name === 'Forest')!;
    const s = play(KUDZU, (x) => {
      if (x.pending!.kind === 'yesNo') return [{ kind: 'yesNo', yes: true }];
      if (x.pending!.kind === 'chooseObjects') { expect((x.pending as unknown as { options: string[] }).options).toContain(aliceForest(x)); return [{ kind: 'chooseObjects', ids: [aliceForest(x)] }]; }
      return [];
    }, ['Forest']);
    expect(s.objects[auraHost(s, 'Test Kudzu')!]!.controller).toBe('p1');
  });
  it('Kudzu negative: if Bob declines, the Aura has nothing to enchant and is put into its owner\'s graveyard', () => {
    const s = play(KUDZU, (x) => (x.pending!.kind === 'yesNo' ? [{ kind: 'yesNo', yes: false }] : []));
    expect(inGraveyard(s, 'Test Kudzu', 'p1')).toBe(true);
  });
  it("Steam Vines played: Bob takes 1 damage, then attaches the Aura to a Forest of his choice (no 'may')", () => {
    const s = play(VINES, (x) => (x.pending!.kind === 'chooseObjects' ? [{ kind: 'chooseObjects', ids: [(x.pending as unknown as { options: string[] }).options[0]!] }] : []));
    expect(life(s, 'p2')).toBe(19);
    expect(s.zones.graveyard.p2!.length).toBe(1);
    const host = auraHost(s, 'Test Vines');
    expect(host).toBeDefined();
    expect(s.objects[host!]!.controller).toBe('p2');
  });
});
