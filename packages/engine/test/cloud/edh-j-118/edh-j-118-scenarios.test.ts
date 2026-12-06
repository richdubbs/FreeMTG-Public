/**
 * edh-j-118 (Commander round edh-j-118): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and wordings,
 * design 6.10). Alice (p1) controls the card under test unless a group says otherwise. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (unverified).
 *
 *   CR 118.12, 122.1, 608.2c         "You may pay {2} for each wage counter on it. If you don't, remove all wage counters from this creature and an opponent gains control of it." (Rogue Skycaptain)
 *   CR 614.10, 502.1, 701.26a-b      "Each player skips their untap step." and "that player simultaneously untaps each tapped artifact, creature, and land they control and taps each untapped ..." (Sands of Time)
 *   CR 105.1, 601.2i, 608.2h         "You draw X cards and gain X life, where X is the number of colors among permanents you control and spells you've cast this turn." (First Family)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type TargetChoice } from '../../../src/index';
import { act, advanceTo, answer, castAuto, find, life, pass, scenario } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; cost?: string; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const automated = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');

interface Picks { yes?: boolean; opponent?: string; targets?: TargetChoice[][] }
/** Answer every decision until a player has priority: yes/no by `yes`, an opponent by `opponent`, mana automatically. */
function drive(s0: GameState, o: Picks = {}): GameState {
  let s = s0;
  const tq = [...(o.targets ?? [])];
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending as unknown as { kind: string; options?: ObjectId[]; min?: number; max?: number; items?: { id: string }[]; players?: string[] };
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: o.yes ?? true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options!.slice(0, Math.max(p.min ?? 0, 1)).slice(0, p.max) });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items!.map((i) => i.id) });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: tq.shift() ?? [] });
    else if (p.kind === 'chooseOption' && o.opponent !== undefined) s = answer(s, { kind: 'chooseOption', ids: [o.opponent] } as DecisionAnswer);
    else throw new Error(`unexpected decision ${JSON.stringify(s.pending)}`);
  }
  return s;
}
function resolveAll(s0: GameState, o: Picks = {}): GameState {
  let s = drive(s0, o);
  for (let guard = 0; guard < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) s = s.pending?.kind === 'priority' ? pass(s) : drive(s, o);
  return s;
}
const onField = (s: GameState, name: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name);
const controllerOf = (s: GameState, name: string): string => s.objects[onField(s, name)[0]!]!.controller;
const counters = (s: GameState, name: string, kind: string): number => s.objects[onField(s, name)[0]!]!.counters[kind] ?? 0;
const tapped = (s: GameState, id: ObjectId): boolean => s.objects[id]!.tapped;

// ---- Rogue Skycaptain -----------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 118.12, 122.1, 608.2c: "At the beginning of your upkeep, put a wage counter on this creature. You may pay {2} for each wage counter on it. If you don\'t, remove all wage counters from this creature and an opponent gains control of it."', () => {
  const HIRELING = card('Test Hireling', 'Creature — Human Rogue', "At the beginning of your upkeep, put a wage counter on this creature. You may pay {2} for each wage counter on it. If you don't, remove all wage counters from this creature and an opponent gains control of it.", { pt: ['2', '2'] });
  const defs = [HIRELING];
  const lands = (n: number): string[] => Array(n).fill('Mountain') as string[];
  const upkeep = (counters: number, nLands: number, pick: Picks): GameState => {
    const s0 = scenario(['Mountain'], { p1: { battlefield: [{ name: 'Test Hireling', counters: counters > 0 ? { wage: counters } : {} }, ...lands(nLands)] }, defs });
    return resolveAll(advanceTo(s0, 3, 'upkeep'), pick);
  };
  it('is automated', () => expect(automated(HIRELING)).toBe(true));
  it('with one counter put on it you pay {2}: you keep it and the counter stays', () => {
    const s = upkeep(0, 2, { yes: true });
    expect(controllerOf(s, 'Test Hireling')).toBe('p1');
    expect(counters(s, 'Test Hireling', 'wage')).toBe(1);
  });
  it('the payment grows with the counters: with two on it before the new one, {6} for three', () => {
    const s = upkeep(2, 6, { yes: true });
    expect(controllerOf(s, 'Test Hireling')).toBe('p1');
    expect(counters(s, 'Test Hireling', 'wage')).toBe(3);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Mountain' && !s.objects[id]!.tapped).length).toBe(0);
  });
  it('you say no: the counters are removed and an opponent gains control of it', () => {
    const s = upkeep(2, 6, { yes: false });
    expect(controllerOf(s, 'Test Hireling')).toBe('p2');
    expect(counters(s, 'Test Hireling', 'wage')).toBe(0);
  });
  it('NEGATIVE: you say yes but can not pay the whole amount ({6} with five lands): it is the same as not paying', () => {
    const s = upkeep(2, 5, { yes: true });
    expect(controllerOf(s, 'Test Hireling')).toBe('p2');
    expect(counters(s, 'Test Hireling', 'wage')).toBe(0);
  });
  it('NEGATIVE: the trigger is only on your own upkeep: on the opponent\'s upkeep nothing is put on it and nothing is asked', () => {
    const s0 = scenario(['Mountain'], { p1: { battlefield: ['Test Hireling', ...lands(2)] }, defs });
    const s = advanceTo(s0, 2, 'upkeep');
    expect(s.pending?.kind).toBe('priority');
    expect(counters(s, 'Test Hireling', 'wage')).toBe(0);
  });
  it('in a four-player game the opponent you choose gains control of it (and it is never you)', () => {
    const s0 = mpScenario({ defs, zones: { p1: { battlefield: ['Test Hireling'] } } });
    const s = resolveAll(advanceTo(s0, 5, 'upkeep'), { yes: false, opponent: 'p3' });
    expect(controllerOf(s, 'Test Hireling')).toBe('p3');
    expect(counters(s, 'Test Hireling', 'wage')).toBe(0);
  });
});

// ---- Sands of Time ------------------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 614.10, 502.1, 701.26a-b: "Each player skips their untap step." and "that player simultaneously untaps each tapped artifact, creature, and land they control and taps each untapped artifact, creature, and land they control."', () => {
  const SANDS = card('Test Hourglass', 'Artifact', "Each player skips their untap step.\nAt the beginning of each player's upkeep, that player simultaneously untaps each tapped artifact, creature, and land they control and taps each untapped artifact, creature, and land they control.", { cost: '{4}' });
  const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
  const GEM = card('Test Gem', 'Artifact Creature — Construct', '', { pt: ['1', '1'] });
  const SHRINE = card('Test Shrine', 'Enchantment', '');
  const defs = [SANDS, BEAR, GEM, SHRINE];
  const at = (s: GameState, name: string, owner: string): ObjectId => find(s, name, 'battlefield', owner as never);
  it('is automated', () => expect(automated(SANDS)).toBe(true));
  it('the untap step is skipped (the tapped creature is still tapped at the upkeep, before the trigger resolves) and the upkeep swaps: tapped artifact, creature and land untap, untapped ones tap', () => {
    const s0 = scenario(['Mountain'], { p1: { battlefield: ['Test Hourglass', { name: 'Test Bear', tapped: true }, 'Test Gem', { name: 'Mountain', tapped: true }, 'Mountain'] }, defs });
    const s1 = advanceTo(s0, 3, 'upkeep');
    expect(s1.zones.stack.length).toBe(1); // the trigger waits
    expect(tapped(s1, at(s1, 'Test Bear', 'p1'))).toBe(true); // the untap step untapped nothing
    const s = resolveAll(s1);
    expect(tapped(s, at(s, 'Test Bear', 'p1'))).toBe(false);
    expect(tapped(s, at(s, 'Test Gem', 'p1'))).toBe(true);
    const mountains = s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Mountain' && s.objects[id]!.controller === 'p1');
    expect(mountains.map((id) => tapped(s, id)).sort()).toEqual([false, true]);
  });
  it('simultaneously: an untapped permanent is tapped, a permanent that was tapped is untapped and not tapped again, a permanent of two of the types (an artifact creature) once', () => {
    const s0 = scenario(['Mountain'], { p1: { battlefield: ['Test Hourglass', { name: 'Test Gem', tapped: true }, 'Test Bear'] }, defs });
    const s = resolveAll(advanceTo(s0, 3, 'upkeep'));
    expect(tapped(s, at(s, 'Test Gem', 'p1'))).toBe(false);
    expect(tapped(s, at(s, 'Test Bear', 'p1'))).toBe(true);
  });
  it('NEGATIVE: only the player whose upkeep it is: the opponent\'s permanents are untouched on your upkeep, and an enchantment is not an artifact, creature or land', () => {
    const s0 = scenario(['Mountain'], { p1: { battlefield: ['Test Hourglass', 'Test Bear', 'Test Shrine'] }, p2: { battlefield: [{ name: 'Test Bear', tapped: true }, 'Test Gem'] }, defs });
    const s1 = advanceTo(s0, 3, 'upkeep');
    const theirs = s1.zones.battlefield.filter((id) => s1.objects[id]!.controller === 'p2');
    const s = resolveAll(s1);
    expect(tapped(s, at(s, 'Test Bear', 'p1'))).toBe(true);
    expect(theirs.map((id) => tapped(s, id))).toEqual(theirs.map((id) => tapped(s1, id)));
    expect(tapped(s, at(s, 'Test Shrine', 'p1'))).toBe(false);
  });
  it('the opponent\'s upkeep does the same for the opponent\'s permanents', () => {
    const s0 = scenario(['Mountain'], { p1: { battlefield: ['Test Hourglass', 'Test Bear'] }, p2: { battlefield: [{ name: 'Test Bear', tapped: true }, 'Test Gem'] }, defs });
    const s = resolveAll(advanceTo(s0, 2, 'upkeep'));
    expect(tapped(s, at(s, 'Test Bear', 'p2'))).toBe(false);
    expect(tapped(s, at(s, 'Test Gem', 'p2'))).toBe(true);
    expect(tapped(s, at(s, 'Test Bear', 'p1'))).toBe(false);
  });
});

// ---- First Family -------------------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 105.1, 601.2i, 608.2h: "You draw X cards and gain X life, where X is the number of colors among permanents you control and spells you\'ve cast this turn."', () => {
  const FAMILY = card('Test Clan', 'Instant', "You draw X cards and gain X life, where X is the number of colors among permanents you control and spells you've cast this turn.", { cost: '{U}', colors: ['U'] });
  const FLASH = card('Test Spark', 'Instant', 'Test Spark deals 1 damage to each opponent.', { cost: '{R}', colors: ['R'] });
  const BEAR = card('Test Green Bear', 'Creature — Bear', '', { pt: ['2', '2'], cost: '{G}', colors: ['G'] });
  const DUO = card('Test Duo', 'Creature — Elf Knight', '', { pt: ['2', '2'], cost: '{G}{W}', colors: ['G', 'W'] });
  const GEM = card('Test Colorless Gem', 'Artifact', '');
  const defs = [FAMILY, FLASH, BEAR, DUO, GEM];
  const handSize = (s: GameState, p: string): number => s.zones.hand[p]!.length;
  const play = (own: string[], theirs: string[], hand: string[], castFirst: string[] = []): { s: GameState; before: number } => {
    const s0 = scenario(['Mountain', 'Island'], { p1: { hand: ['Test Clan', ...hand], battlefield: [...own, 'Island', 'Mountain', 'Island', 'Island'] }, p2: { battlefield: theirs }, defs });
    let s = s0;
    for (const n of castFirst) s = resolveAll(castAuto(s, n));
    const before = handSize(s, 'p1') - 1;
    return { s: resolveAll(castAuto(s, 'Test Clan')), before };
  };
  it('is automated', () => expect(automated(FAMILY)).toBe(true));
  it('counts each color once among your permanents and the spells you cast this turn, the spell itself included: green, white (one two-colored permanent), red (a spell cast before) and blue (itself) = 4', () => {
    const { s, before } = play(['Test Duo', 'Test Green Bear'], [], ['Test Spark'], ['Test Spark']);
    expect(life(s, 'p1')).toBe(24);
    expect(handSize(s, 'p1')).toBe(before + 4);
  });
  it('with no colored permanent the spell itself is one color: draw 1 and gain 1', () => {
    const { s, before } = play(['Test Colorless Gem'], [], []);
    expect(life(s, 'p1')).toBe(21);
    expect(handSize(s, 'p1')).toBe(before + 1);
  });
  it('NEGATIVE: the opponent\'s permanents do not count (a green creature they control adds nothing)', () => {
    const { s } = play([], ['Test Green Bear', 'Test Duo'], []);
    expect(life(s, 'p1')).toBe(21);
  });
  it('NEGATIVE: a spell the opponent cast this turn does not count (they respond with a green spell; only your blue one counts)', () => {
    const GREEN = card('Test Growth', 'Instant', 'You gain 1 life.', { cost: '{G}', colors: ['G'] });
    const s0 = scenario(['Mountain', 'Island', 'Forest'], { p1: { hand: ['Test Clan'], battlefield: ['Island'] }, p2: { hand: ['Test Growth'], battlefield: ['Forest'] }, defs: [...defs, GREEN] });
    const s1 = castAuto(s0, 'Test Clan');
    const s2 = castAuto(pass(s1), 'Test Growth', { player: 'p2' });
    expect(life(resolveAll(s2), 'p1')).toBe(21);
  });
  it('NEGATIVE: a permanent card in your hand does not count', () => {
    const s0 = scenario(['Mountain', 'Island'], { p1: { hand: ['Test Clan', 'Test Duo'], battlefield: ['Island'] }, defs });
    expect(life(resolveAll(castAuto(s0, 'Test Clan')), 'p1')).toBe(21);
  });
  it('NEGATIVE (CR 707.10): a copy of an opponent\'s green spell is not cast, so its color does not count', () => {
    const GREEN = card('Test Growth', 'Instant', 'You gain 1 life.', { cost: '{G}', colors: ['G'] });
    const COPYCAT = card('Test Copycat', 'Instant', 'Copy target instant or sorcery spell. You may choose new targets for the copy.', { cost: '{U}', colors: ['U'] });
    const s0 = scenario(['Mountain', 'Island', 'Forest'], { p1: { hand: ['Test Clan', 'Test Copycat'], battlefield: ['Island', 'Island', 'Island'] }, p2: { hand: ['Test Growth'], battlefield: ['Forest'] }, defs: [...defs, GREEN, COPYCAT] });
    const s1 = castAuto(s0, 'Test Clan');
    const s2 = castAuto(pass(s1), 'Test Growth', { player: 'p2' });
    const growth = s2.zones.stack.find((id) => s2.objects[id]!.defId === 'Test Growth')!;
    const s3 = castAuto(pass(s2), 'Test Copycat', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: growth }] }] });
    // p1 gains 1 from the copy of Test Growth, then X = 1 (blue only): 20 + 1 + 1
    expect(life(resolveAll(s3), 'p1')).toBe(22);
  });
});
