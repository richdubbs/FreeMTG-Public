/**
 * edh-e-52 (Commander group E, group type-change, second batch): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10), in four-player games. Each test is named after the rule it checks, with its negative case. CR cites are from memory unless noted.
 *
 *   CR 116.2c, 205.1a, 303.4, 613.1d, 613.1f, 611.2a, 701.3a   the Licid cycle: "{G}, {T}: ~ loses this ability and becomes an Aura enchantment with enchant creature. Attach it to target creature.
 *                                                              You may pay {G} to end this effect." (Tempting Licid and the other eleven)
 *   CR 603.8, 603.4, 205.1a, 611.2a, 613.1d                    "When an opponent controls a creature with power 4 or greater, if this permanent is an enchantment, it becomes a 4/4 Beast creature." (Hidden Predators)
 *   CR 604.1, 613.1f, 611.3a                                   "As long as enchanted creature is red, it loses all abilities." (Ray of Frost)
 *   CR 205.3m, 608.2c, 613.1d, 613.1f                          "{2}{W}: If ~ is a Warrior, it becomes a Human Spirit Warrior with trample and lifelink." (Warden of the First Tree)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { getChars, hasKeyword as hasKw } from '../../../src/rules/characteristics';
import { act, legal } from '../../m3/scenario';
import { find, mpScenario } from '../../m12/rules/helpers';
import { activations, card, drive, full, obj, resolveAll } from '../r4-cost/support';

const ch = (s: GameState, id: ObjectId) => getChars(s, id)!;
const idOf = (s: GameState, name: string, owner: 'p1' | 'p2' = 'p1') => find(s, name, 'battlefield', owner);
const WOLF = card('Test Wolf', 'Creature — Wolf', '', '{2}', ['3', '1']);

// ---- the Licid cycle ----------------------------------------------------------------------------------------------------------------------------------------------------
const LICID = card('Test Licid', 'Creature — Licid', '{G}, {T}: ~ loses this ability and becomes an Aura enchantment with enchant creature. Attach it to target creature. You may pay {G} to end this effect.\nEnchanted creature has haste.', '{1}{G}', ['2', '2']);
const board = () => mpScenario({ cards: ['Forest'], defs: [LICID, WOLF], zones: { p1: { battlefield: ['Test Licid', 'Forest', 'Forest', 'Forest'] }, p2: { battlefield: ['Test Wolf'] } } });
const specials = (s: GameState, player: 'p1' | 'p2' = 'p1') => legal(s, player, 'special').filter((a) => a.action.type === 'special' && a.action.kind === 'endEffect');
const attach = (s0: GameState): GameState => resolveAll(drive(act(s0, activations(s0, 'Test Licid')[0]!.action), { targets: [[obj(idOf(s0, 'Test Wolf', 'p2'))]] }));

describe('CR 116.2c, 205.1a, 303.4, 613.1d, 613.1f, 701.3a: the Licid cycle', () => {
  it('is full', () => expect(full(LICID)).toBe(true));
  it('the Licid becomes an Aura enchantment (no longer a creature, no longer a Licid) attached to the target creature, and has lost the ability', () => {
    const s = attach(board());
    const l = idOf(s, 'Test Licid');
    const w = idOf(s, 'Test Wolf', 'p2');
    expect(ch(s, l).types).toEqual(['Enchantment']);
    expect(ch(s, l).subtypes).toEqual(['Aura']);
    expect(s.objects[l]!.attachedTo).toBe(w);
    expect(hasKw(ch(s, w), 'haste')).toBe(true);
    expect(activations(s, 'Test Licid')).toHaveLength(0); // "loses this ability"
  });
  it('its controller may pay {G} to end the effect (a special action): it is an untapped-status-unchanged 2/2 Licid creature again, unattached, with its ability back', () => {
    const s0 = attach(board());
    expect(specials(s0)).toHaveLength(1);
    const s = drive(act(s0, specials(s0)[0]!.action));
    const l = idOf(s, 'Test Licid');
    expect(ch(s, l).types).toEqual(['Creature']);
    expect(ch(s, l).subtypes).toEqual(['Licid']);
    expect(s.objects[l]!.attachedTo ?? null).toBeNull();
    expect(hasKw(ch(s, idOf(s, 'Test Wolf', 'p2')), 'haste')).toBe(false);
    expect(s.objects[l]!.tapped).toBe(true); // it stays tapped: ending the effect does not untap it
    expect(specials(s)).toHaveLength(0);
  });
  it('negative: the opponent can not end the effect, and nobody can before it has begun', () => {
    const s0 = board();
    expect(specials(s0)).toHaveLength(0);
    const s = attach(s0);
    expect(specials(s, 'p2')).toHaveLength(0);
  });
  it('negative: with no mana left the controller can not pay to end it', () => {
    let s = attach(board());
    // tap the two untapped Forests (one paid for the activation): leave none untapped
    for (const id of s.zones.battlefield) if (s.objects[id]!.defId === 'Forest') s.objects[id]!.tapped = true;
    expect(specials(s)).toHaveLength(0);
    s = attach(board());
    expect(specials(s)).toHaveLength(1);
  });
  it('when the enchanted creature leaves the battlefield the Licid, an Aura attached to nothing, is put into its owner\'s graveyard (CR 704.5m); negative: it stays while the creature is there', () => {
    const s0 = attach(board());
    const l = idOf(s0, 'Test Licid');
    const w = idOf(s0, 'Test Wolf', 'p2');
    expect(s0.objects[l]!.zone).toBe('battlefield');
    s0.objects[w]!.damage = 9; // lethal damage: the next state-based action check destroys the Wolf
    const s = act(s0, { type: 'pass', player: s0.pending!.player });
    expect(s.zones.graveyard['p2']!.some((id) => s.objects[id]!.defId === 'Test Wolf')).toBe(true);
    expect(s.zones.battlefield).not.toContain(l);
    expect(s.zones.graveyard['p1']!.some((id) => s.objects[id]!.defId === 'Test Licid')).toBe(true);
  });
  it('negative: a Licid that targets itself becomes an Aura it can not attach to itself (CR 303.4d, 701.3b) and is put into the graveyard', () => {
    const s0 = board();
    const l = idOf(s0, 'Test Licid');
    const s = resolveAll(drive(act(s0, activations(s0, 'Test Licid')[0]!.action), { targets: [[obj(l)]] }));
    expect(s.zones.battlefield).not.toContain(l);
  });
  it('negative: the effect is not given to a second Licid (each Licid ends and begins its own effect)', () => {
    const s0 = mpScenario({ cards: ['Forest'], defs: [LICID, WOLF], zones: { p1: { battlefield: ['Test Licid', 'Test Licid', 'Forest', 'Forest', 'Forest', 'Forest'] }, p2: { battlefield: ['Test Wolf'] } } });
    const [a, b] = s0.zones.battlefield.filter((id) => s0.objects[id]!.defId === 'Test Licid');
    const first = activations(s0, 'Test Licid').find((x) => x.object === a)!;
    const s = resolveAll(drive(act(s0, first.action), { targets: [[obj(idOf(s0, 'Test Wolf', 'p2'))]] }));
    expect(ch(s, a!).types).toEqual(['Enchantment']);
    expect(ch(s, b!).types).toEqual(['Creature']);
    expect(specials(s).map((x) => (x.action as { object?: ObjectId }).object)).toEqual([a]);
  });
});

// ---- Hidden Predators ---------------------------------------------------------------------------------------------------------------------------------------------------
const PRED = card('Test Predators', 'Enchantment', 'When an opponent controls a creature with power 4 or greater, if this permanent is an enchantment, it becomes a 4/4 Beast creature.', '{3}{G}');
const BIG = card('Test Giant', 'Creature — Giant', '', '{4}', ['4', '4']);
describe('CR 603.8, 603.4, 205.1a, 613.1d: "When an opponent controls a creature with power 4 or greater, if this permanent is an enchantment, it becomes a 4/4 Beast creature."', () => {
  it('is full', () => expect(full(PRED)).toBe(true));
  it('becomes a 4/4 Beast creature (no longer an enchantment) once an opponent controls a creature with power 4 or greater', () => {
    const s = resolveAll(mpScenario({ defs: [PRED, BIG], zones: { p1: { battlefield: ['Test Predators'] }, p2: { battlefield: ['Test Giant'] } } }));
    const p = idOf(s, 'Test Predators');
    expect(ch(s, p).types).toEqual(['Creature']);
    expect(ch(s, p).subtypes).toEqual(['Beast']);
    expect([Number(ch(s, p).power), Number(ch(s, p).toughness)]).toEqual([4, 4]);
  });
  it('negative: it stays an enchantment while the opponent only controls a creature with power 3 or less', () => {
    const s = resolveAll(mpScenario({ defs: [PRED, WOLF], zones: { p1: { battlefield: ['Test Predators'] }, p2: { battlefield: ['Test Wolf'] } } }));
    expect(ch(s, idOf(s, 'Test Predators')).types).toEqual(['Enchantment']);
  });
  it('negative: a creature with power 4 or greater that YOU control does not count', () => {
    const s = resolveAll(mpScenario({ defs: [PRED, BIG], zones: { p1: { battlefield: ['Test Predators', 'Test Giant'] } } }));
    expect(ch(s, idOf(s, 'Test Predators')).types).toEqual(['Enchantment']);
  });
});

// ---- Ray of Frost ---------------------------------------------------------------------------------------------------------------------------------------------------------
const FROST = card('Test Frost', 'Enchantment — Aura', 'Enchant creature\nAs long as enchanted creature is red, it loses all abilities.', '{U}');
const BEAR_G = card('Test Green Bear', 'Creature — Bear', 'Trample', '{1}{G}', ['2', '2'], ['G']);
const REDBEAR = card('Test Red Bear', 'Creature — Bear', 'Trample', '{1}{R}', ['2', '2'], ['R']);
describe('CR 604.1, 613.1f, 611.3a: "As long as enchanted creature is red, it loses all abilities."', () => {
  it('is full', () => expect(full(FROST)).toBe(true));
  const board = (creature: string) => mpScenario({
    defs: [FROST, REDBEAR, BEAR_G], zones: { p1: { battlefield: [creature, 'Test Frost'] } },
    setup: (g) => { g.objects[find(g, 'Test Frost', 'battlefield', 'p1')]!.attachedTo = find(g, creature, 'battlefield', 'p1'); }, // test setup (CR 303.4)
  });
  it('a red enchanted creature loses all abilities', () => {
    const s = board('Test Red Bear');
    expect(hasKw(ch(s, idOf(s, 'Test Red Bear')), 'trample')).toBe(false);
  });
  it('negative: a green enchanted creature keeps its abilities', () => {
    const s = board('Test Green Bear');
    expect(hasKw(ch(s, idOf(s, 'Test Green Bear')), 'trample')).toBe(true);
  });
});

// ---- Warden of the First Tree ---------------------------------------------------------------------------------------------------------------------------------------
const WARD_W = card('Test Warden', 'Creature — Human Warrior', '{2}: If ~ is a Warrior, it becomes a Human Spirit Warrior with trample and lifelink.', '{1}', ['3', '3']);
const WARD_H = card('Test Unwarden', 'Creature — Human', '{2}: If ~ is a Warrior, it becomes a Human Spirit Warrior with trample and lifelink.', '{1}', ['1', '1']);
describe('CR 205.3m, 608.2c, 613.1d, 613.1f: "If ~ is a Warrior, it becomes a Human Spirit Warrior with trample and lifelink." (for good)', () => {
  const run = (name: string) => {
    const s0 = mpScenario({ defs: [WARD_W, WARD_H], zones: { p1: { battlefield: [name, 'Plains', 'Plains'] } } });
    return resolveAll(drive(act(s0, activations(s0, name)[0]!.action)));
  };
  it('is full', () => expect(full(WARD_W) && full(WARD_H)).toBe(true));
  it('a Warrior becomes a Human Spirit Warrior with trample and lifelink, with no end', () => {
    const s = run('Test Warden');
    const w = idOf(s, 'Test Warden');
    expect(ch(s, w).subtypes).toEqual(['Human', 'Spirit', 'Warrior']);
    expect(hasKw(ch(s, w), 'trample') && hasKw(ch(s, w), 'lifelink')).toBe(true);
  });
  it('negative: a creature that is not a Warrior is unchanged', () => {
    const s = run('Test Unwarden');
    const w = idOf(s, 'Test Unwarden');
    expect(ch(s, w).subtypes).toEqual(['Human']);
    expect(hasKw(ch(s, w), 'trample')).toBe(false);
  });
});
