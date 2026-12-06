/**
 * Round edh-e-89: the behaviour it changed, played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 *
 *   CR 106.6, 107.4c, 602.2b, 601.2f  "{T}: Add {C}. Spend this mana only to cast a colorless spell, activate an ability of a colorless permanent, or pay a cost that contains {C}." (Cultivator Drone)
 *   CR 106.6, 701.40f, 702.37e, 116.2b "... only to cast a face-down creature spell, pay a mana cost to turn a manifested creature face up, or pay a morph cost." (Qarsi Deceiver)
 *   CR 701.17a, 202.3, 608.2c, 608.2h "Choose any target, then mill three cards. ~ deals damage to that permanent or player equal to the greatest mana value among the milled cards." (Heretic's Punishment)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ManaRestriction } from '../../../src/index';
import { spendAllows } from '../../../src/rules/sources';
import { act, answer, find, labels, legal, life, reject, scenario } from '../../m3/scenario';
import { putFaceDown, turnUp, turnUpActions } from '../../m6/face-down/support';
import { compileCard, type CardDef, type OracleCard } from '../../../src/index';
import { card as plain, full, resolveAll } from '../cmd3/helpers';

/** A synthetic card; `colors` makes it colored (the shared helper's cards are colorless). */
function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}', colors: string[] = []): CardDef {
  return colors.length === 0 ? plain(name, type, text, pt, cost) : compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}

const restrictionOf = (d: ReturnType<typeof card>, i = 0): ManaRestriction => {
  const steps = (d.faces[0]!.abilities[i] as unknown as { effect: { steps: { restriction?: ManaRestriction }[] } }).effect.steps;
  return steps.find((x) => x.restriction)!.restriction!;
};

// ---- Cultivator Drone ------------------------------------------------------------------------------------------------------------------------------------
const DRONE = card('Test Drone', 'Creature — Eldrazi Drone', '{T}: Add {C}. Spend this mana only to cast a colorless spell, activate an ability of a colorless permanent, or pay a cost that contains {C}.', ['1', '1']);
const TRINKET = card('Test Trinket', 'Artifact', '', undefined, '{1}');
const RED_SPELL = card('Test Bolt', 'Sorcery', 'You gain 1 life.', undefined, '{1}{R}', ['R']);
const C_SPELL = card('Test Cspell', 'Sorcery', 'You gain 1 life.', undefined, '{C}{R}', ['R']);
const FONT = card('Test Font', 'Artifact', '{1}, {T}: You gain 1 life.', undefined, '{1}');
const RED_IDOL = card('Test Red Idol', 'Creature — Idol', '{1}, {T}: You gain 1 life.', ['1', '1'], '{R}', ['R']);
const C_IDOL = card('Test C Idol', 'Creature — Idol', '{C}, {T}: You gain 1 life.', ['1', '1'], '{R}', ['R']);
const DRONE_DEFS = [DRONE, TRINKET, RED_SPELL, C_SPELL, FONT, RED_IDOL, C_IDOL];
const activatable = (s: GameState, name: string): boolean => legal(s, 'p1', 'activate').some((a) => !a.isMana && s.defs[s.objects[a.object!]!.defId]!.name === name);

describe('CR 106.6, 107.4c: "Spend this mana only to cast a colorless spell, activate an ability of a colorless permanent, or pay a cost that contains {C}." (Cultivator Drone)', () => {
  it('the card is fully automated and the restriction is data on the addMana step', () => {
    expect(full(DRONE)).toBe(true);
    expect(restrictionOf(DRONE)).toEqual({ spells: { colorless: true }, abilities: { colorless: true, zone: 'battlefield' }, costHasC: true });
  });
  const board = (hand: string[], battlefield: string[]): GameState => scenario(['Mountain'], { defs: DRONE_DEFS, p1: { hand, battlefield: ['Test Drone', ...battlefield] } });
  it('it pays a colorless spell, not a red one', () => {
    const s = board(['Test Trinket', 'Test Bolt'], ['Mountain']);
    expect(labels(s, 'p1')).toContain('Cast Test Trinket');
    expect(labels(s, 'p1')).not.toContain('Cast Test Bolt'); // {1}{R}: the Drone's mana can't pay the {1}, the Mountain pays only the {R}
  });
  it('it pays any part of a cost that contains {C} (the colored {R} is paid by the Mountain), though the spell is red', () => {
    const s = board(['Test Cspell'], ['Mountain']);
    expect(labels(s, 'p1')).toContain('Cast Test Cspell');
    expect(life(resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Cspell', 'hand') })), 'p1')).toBe(21);
  });
  it('it pays an ability of a colorless permanent, not one of a red creature', () => {
    expect(activatable(board([], ['Test Font']), 'Test Font')).toBe(true);
    expect(activatable(board([], ['Test Red Idol']), 'Test Red Idol')).toBe(false);
  });
  it('it pays an ability whose cost contains {C} even on a colored permanent', () => {
    expect(activatable(board([], ['Test C Idol']), 'Test C Idol')).toBe(true);
  });
  it('negative: it pays no cost an effect asks for and no special action (spendAllows)', () => {
    const s = board(['Test Trinket'], []);
    const r = restrictionOf(DRONE);
    const id = find(s, 'Test Trinket', 'hand');
    expect(spendAllows(s, 'p1', undefined)(r, undefined)).toBe(false);
    expect(spendAllows(s, 'p1', { kind: 'special', id })(r, undefined)).toBe(false);
    expect(spendAllows(s, 'p1', { kind: 'faceUp', id })(r, undefined)).toBe(false);
    expect(spendAllows(s, 'p1', { kind: 'spell', id, cCost: true })(r, undefined)).toBe(true);
    expect(spendAllows(s, 'p1', { kind: 'ability', id })(r, undefined)).toBe(false); // the hand card is not a colorless PERMANENT
  });
  // review of edh-e-89, Scryfall ruling 2016-01-22 (Bearer of Silence): the mana pays a cost an effect asks for when that cost contains {C}
  const BEARER = card('Test Bearer', 'Sorcery', 'When you cast this spell, you may pay {C}{C}. If you do, you gain 5 life.\nYou gain 1 life.', undefined, '{0}');
  const GENERIC = card('Test Tither', 'Sorcery', 'When you cast this spell, you may pay {2}. If you do, you gain 5 life.\nYou gain 1 life.', undefined, '{0}');
  const effectGame = (spell: string, defs: CardDef[]): GameState => {
    const s0 = scenario([], { defs: [DRONE, ...defs], p1: { hand: [spell], battlefield: ['Test Drone', 'Test Drone'] } });
    return resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, spell, 'hand') }), { yes: true });
  };
  it('it pays "you may pay {C}{C}" asked by an effect (two Drones)', () => {
    expect(life(effectGame('Test Bearer', [BEARER]), 'p1')).toBe(26);
  });
  it('negative: it does not pay a cost an effect asks for that has no {C} ("you may pay {2}")', () => {
    expect(life(effectGame('Test Tither', [GENERIC]), 'p1')).toBe(21);
  });
  // review of edh-e-89: the cost paid is the TOTAL cost: a kicker cost with {C} counts (CR 601.2f)
  const SPORE = card('Test Spore', 'Sorcery', 'Kicker {1}{C}\nYou gain 1 life. If this spell was kicked, you gain 5 life instead.', undefined, '{G}', ['G']);
  const POND = card('Test Pond', 'Sorcery', 'Kicker {1}{G}\nYou gain 1 life. If this spell was kicked, you gain 5 life instead.', undefined, '{G}', ['G']);
  it('a green spell with Kicker {1}{C} is kicked with the Drones\' mana (the total cost contains {C})', () => {
    const s0 = scenario(['Forest'], { defs: [DRONE, SPORE], p1: { hand: ['Test Spore'], battlefield: ['Test Drone', 'Test Drone', 'Forest'] } });
    let t = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Spore', 'hand') });
    t = answer(t, { kind: 'yesNo', yes: true });
    t = answer(t, { kind: 'payCost', auto: true });
    expect(t.objects[t.zones.stack[0]!]!.stack!.costsPaid.kicked).toBe(1);
  });
  it('negative: a kicker cost with no {C} gives the Drones nothing to pay (the kicker is not offered with only Drones and a Forest)', () => {
    const s0 = scenario(['Forest'], { defs: [DRONE, POND], p1: { hand: ['Test Pond'], battlefield: ['Test Drone', 'Test Drone', 'Forest'] } });
    const t = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Pond', 'hand') });
    expect(t.pending?.kind).not.toBe('yesNo');
  });
  it('negative: a colorless card that is not on the battlefield is not a colorless permanent (an ability from the hand or the graveyard)', () => {
    const s = board(['Test Font'], []);
    const font = find(s, 'Test Font', 'hand');
    expect(spendAllows(s, 'p1', { kind: 'ability', id: font })(restrictionOf(DRONE), undefined)).toBe(false);
  });
});

// ---- Qarsi Deceiver --------------------------------------------------------------------------------------------------------------------------------------
const QARSI = card('Test Deceiver', 'Creature — Snake Wizard', '{T}: Add {C}. Spend this mana only to cast a face-down creature spell, pay a mana cost to turn a manifested creature face up, or pay a morph cost.', ['0', '2']);
const HIDDEN = card('Test Hidden Bear', 'Creature — Bear', 'Morph {2}', ['3', '3'], '{3}');
const MEGA = card('Test Mega Bear', 'Creature — Bear', 'Megamorph {2}', ['3', '3'], '{3}');
const DISGUISED = card('Test Veiled Bear', 'Creature — Bear', 'Disguise {2}', ['3', '3'], '{3}');
const VANILLA = card('Test Plain Bear', 'Creature — Bear', '', ['2', '2'], '{1}');
const QARSI_DEFS = [QARSI, HIDDEN, MEGA, DISGUISED, VANILLA];

describe('CR 106.6, 701.40f, 702.37e: Qarsi Deceiver\'s mana', () => {
  it('the card is fully automated and the restriction is data on the addMana step', () => {
    expect(full(QARSI)).toBe(true);
    expect(restrictionOf(QARSI)).toEqual({ spells: { types: ['Creature'], faceDown: true }, manifestedCost: true, morphCost: true });
  });
  it('it pays the {3} of a morph cast face down, not a face-up creature spell', () => {
    const s = scenario([], { defs: QARSI_DEFS, p1: { hand: ['Test Hidden Bear', 'Test Plain Bear'], battlefield: Array(3).fill('Test Deceiver') as string[] } });
    const casts = legal(s, 'p1', 'cast').map((a) => ({ name: s.defs[s.objects[a.object!]!.defId]!.name, method: (a.action as { method?: string }).method }));
    expect(casts).toContainEqual({ name: 'Test Hidden Bear', method: 'morph' });
    expect(casts.some((c) => c.name === 'Test Plain Bear')).toBe(false);
  });
  it('it pays a morph cost to turn the creature face up (CR 702.37e), and a megamorph cost', () => {
    for (const d of [HIDDEN, MEGA]) {
      const [s, id] = putFaceDown(scenario([], { p1: { battlefield: ['Test Deceiver', 'Test Deceiver'] }, defs: QARSI_DEFS }), 'p1', d.name);
      expect(turnUpActions(s).map((a) => a.object), d.name).toEqual([id]);
      expect(turnUp(s, id).objects[id]!.faceDown, d.name).toBe(false);
    }
  });
  it('negative: it does not pay a disguise cost (disguise is not morph)', () => {
    const [s, id] = putFaceDown(scenario([], { p1: { battlefield: ['Test Deceiver', 'Test Deceiver'] }, defs: QARSI_DEFS }), 'p1', 'Test Veiled Bear', { by: 'disguise', profile: 'plain' });
    expect(turnUpActions(s).map((a) => a.object)).not.toContain(id);
  });
  it('the mana cost of a manifested creature (via manifest) is paid with it, a cloaked creature\'s is not (spendAllows)', () => {
    const s = scenario([], { defs: QARSI_DEFS, p1: { hand: ['Test Plain Bear'], battlefield: ['Test Deceiver'] } });
    const id = find(s, 'Test Plain Bear', 'hand');
    const r = restrictionOf(QARSI);
    expect(spendAllows(s, 'p1', { kind: 'faceUp', id, via: 'manifest' })(r, undefined)).toBe(true);
    expect(spendAllows(s, 'p1', { kind: 'faceUp', id, via: 'cloak' })(r, undefined)).toBe(false);
    expect(spendAllows(s, 'p1', { kind: 'faceUp', id, via: 'disguise' })(r, undefined)).toBe(false);
    expect(spendAllows(s, 'p1', { kind: 'faceUp', id, via: 'morph' })(r, undefined)).toBe(true);
    expect(spendAllows(s, 'p1', { kind: 'faceUp', id })(r, undefined)).toBe(false); // no procedure named
    expect(spendAllows(s, 'p1', { kind: 'ability', id })(r, undefined)).toBe(false);
  });
});

// ---- Heretic's Punishment --------------------------------------------------------------------------------------------------------------------------------
const PUNISH = card('Test Punisher', 'Enchantment', '{3}{R}: Choose any target, then mill three cards. ~ deals damage to that permanent or player equal to the greatest mana value among the milled cards.');
const ONE = card('Test One', 'Artifact', '', undefined, '{1}');
const FOUR = card('Test Four', 'Artifact', '', undefined, '{4}');
const TWO = card('Test Two', 'Artifact', '', undefined, '{2}');
const SIX = card('Test Six', 'Artifact', '', undefined, '{6}');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '5'], '{1}');
const PUNISH_DEFS = [PUNISH, ONE, FOUR, TWO, SIX, BEAR];

describe('CR 701.17a, 202.3, 608.2h: Heretic\'s Punishment', () => {
  it('the card is fully automated', () => { expect(full(PUNISH)).toBe(true); });
  const play = (library: string[], target: { kind: 'player' | 'object'; id: string }): GameState => {
    const s0 = scenario(['Mountain'], { defs: PUNISH_DEFS, p1: { library, battlefield: ['Test Punisher', 'Mountain', 'Mountain', 'Mountain', 'Mountain'] }, p2: { battlefield: ['Test Bear'] } });
    const t = target.kind === 'object' ? { kind: 'object' as const, id: find(s0, 'Test Bear', 'battlefield') } : target;
    return resolveAll(act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Punisher', 'battlefield'), ability: 'p:0:0' }), { targets: [t as never] });
  };
  it('the damage is the greatest mana value among the three cards milled (4 of 1, 4, 2), dealt to the chosen player', () => {
    const s = play(['Test One', 'Test Four', 'Test Two', 'Test Six'], { kind: 'player', id: 'p2' });
    expect(life(s, 'p2')).toBe(20 - 4);
    expect((s.zones.graveyard['p1'] ?? []).map((id) => s.objects[id]!.defId).sort()).toEqual(['Test Four', 'Test One', 'Test Two']);
  });
  it('only the milled cards count: the fourth card (mana value 6) stays in the library', () => {
    const s = play(['Test One', 'Test Two', 'Test One', 'Test Six'], { kind: 'player', id: 'p2' });
    expect(life(s, 'p2')).toBe(20 - 2);
  });
  it('the chosen target may be a creature: 4 damage is marked on a 2/5 Bear, which survives', () => {
    const s = play(['Test One', 'Test Four', 'Test Two', 'Test Six'], { kind: 'object', id: 'bear' });
    const bear = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Bear')!;
    expect(s.objects[bear]!.damage).toBe(4);
  });
  it('Scryfall ruling 2011-09-22: a library with fewer than three of its own cards still mills all it has (the helper pads one Plains) and the damage is the greatest among them', () => {
    const s = play(['Test One', 'Test Four'], { kind: 'player', id: 'p2' });
    expect(life(s, 'p2')).toBe(20 - 4);
    expect((s.zones.graveyard['p1'] ?? []).map((id) => s.objects[id]!.defId).sort()).toEqual(expect.arrayContaining(['Test Four', 'Test One']));
  });
  it('negative: lands and other cards with no mana value mill for 0 damage', () => {
    const s = play(['Mountain', 'Mountain', 'Mountain', 'Test Six'], { kind: 'player', id: 'p2' });
    expect(life(s, 'p2')).toBe(20);
  });
  it('negative: it can\'t be activated without the {3}{R} (reject)', () => {
    const s0 = scenario(['Mountain'], { defs: PUNISH_DEFS, p1: { battlefield: ['Test Punisher', 'Mountain'] } });
    expect(reject(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Punisher', 'battlefield'), ability: 'p:0:0' }).message).toBeTruthy();
  });
});
