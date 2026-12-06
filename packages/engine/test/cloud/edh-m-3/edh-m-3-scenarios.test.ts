/**
 * edh-m-3 (Commander group E, part 3): the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default
 * compiler. Each test is named after the rule it checks, with its negative case. CR cites from memory, unverified.
 *
 *   CR 614.1a, 614.6, 701.8a, 120.6   "The next time target creature would be destroyed this turn, remove all damage marked on it instead."
 *   CR 701.20a, 608.2c-d, 400.3      "That player reveals the top two cards of their library. You choose one of those cards and put it into their graveyard."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { runCombat } from '../../m4/helpers';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}),
  } as OracleCard);
}
const noManual = (d: CardDef): boolean => !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const chars = (s: GameState, id: ObjectId) => getChars(s, id);

function drive(s0: GameState, o: { targets?: ObjectId[]; players?: PlayerId[]; pick?: ObjectId[] } = {}): GameState {
  let s = s0;
  const targets = [...(o.targets ?? [])];
  const players = [...(o.players ?? [])];
  const pick = [...(o.pick ?? [])];
  for (let guard = 0; guard < 60 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') {
      const d = p as unknown as { players: PlayerId[]; objects: ObjectId[]; min: number };
      const pl = players.find((x) => d.players.includes(x));
      const ob = targets.find((x) => d.objects.includes(x));
      if (pl !== undefined) { players.splice(players.indexOf(pl), 1); s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: pl }] }); }
      else if (ob !== undefined) { targets.splice(targets.indexOf(ob), 1); s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: ob }] }); }
      else s = answer(s, { kind: 'chooseTargets', targets: d.min === 0 ? [] : d.players.length > 0 ? [{ kind: 'player', id: d.players[0]! }] : [{ kind: 'object', id: d.objects[0]! }] });
    }
    else if (p.kind === 'chooseObjects') {
      const want = pick.filter((x) => p.options.includes(x));
      if (want.length > 0) { pick.splice(pick.indexOf(want[0]!), 1); s = answer(s, { kind: 'chooseObjects', ids: [want[0]!] }); }
      else s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.max) });
    }
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
function resolveAll(s0: GameState, o: Parameters<typeof drive>[1] = {}): GameState {
  let s = drive(s0, o);
  for (let i = 0; i < 24 && s.zones.stack.length > 0; i++) s = drive(pass(s), o);
  return s;
}
const cast = (s: GameState, name: string, p: PlayerId = 'p1'): GameState => act(s, { type: 'cast', player: p, card: find(s, name, 'hand', p) });
const inGy = (s: GameState, p: PlayerId, name: string): boolean => s.zones.graveyard[p]!.some((id) => chars(s, id).name === name);

// ---- Pyramids -----------------------------------------------------------------------------------------------------------------------------------------------------
const SHIELD = card('Test Mend Ward', 'Instant', 'The next time target creature would be destroyed this turn, remove all damage marked on it instead.');
const SMITE = card('Test Smite', 'Instant', 'Destroy target creature.');
const PING = card('Test Ping', 'Instant', 'Test Ping deals 1 damage to any target.');
const OGRE = card('Test Ogre', 'Creature — Ogre', '', { pt: ['4', '4'] });
const BEAR = card('Test Plain Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
describe('CR 614.1a, 614.6, 701.8a, 120.6: "The next time target creature would be destroyed this turn, remove all damage marked on it instead."', () => {
  it('is fully automated', () => { expect(noManual(SHIELD) && SHIELD.automation.level === 'full').toBe(true); });
  it('the first destroy is replaced: the creature stays and its damage is removed; the second destroy kills it (one use)', () => {
    const s0 = scenario([], { defs: [SHIELD, SMITE, PING, OGRE], p1: { hand: ['Test Mend Ward', 'Test Ping', 'Test Smite', 'Test Smite'] }, p2: { battlefield: ['Test Ogre'] } });
    const ogre = find(s0, 'Test Ogre', 'battlefield', 'p2');
    let s = resolveAll(cast(s0, 'Test Mend Ward'), { targets: [ogre] });
    s = resolveAll(cast(s, 'Test Ping'), { targets: [ogre] });
    expect(s.objects[ogre]!.damage).toBe(1);
    s = resolveAll(cast(s, 'Test Smite'), { targets: [ogre] });
    expect(s.zones.battlefield.includes(ogre)).toBe(true);
    expect(s.objects[ogre]!.damage).toBe(0);
    s = resolveAll(cast(s, 'Test Smite'), { targets: [ogre] });
    expect(s.zones.battlefield.includes(ogre)).toBe(false);
    expect(inGy(s, 'p2', 'Test Ogre')).toBe(true);
  });
  it('negative: another creature is destroyed as usual', () => {
    const s0 = scenario([], { defs: [SHIELD, SMITE, OGRE, BEAR], p1: { hand: ['Test Mend Ward', 'Test Smite'] }, p2: { battlefield: ['Test Ogre', 'Test Plain Bear'] } });
    const ogre = find(s0, 'Test Ogre', 'battlefield', 'p2');
    const bear = find(s0, 'Test Plain Bear', 'battlefield', 'p2');
    let s = resolveAll(cast(s0, 'Test Mend Ward'), { targets: [ogre] });
    s = resolveAll(cast(s, 'Test Smite'), { targets: [bear] });
    expect(s.zones.battlefield.includes(bear)).toBe(false);
    expect(s.zones.battlefield.includes(ogre)).toBe(true);
  });
  it('negative: exile is not a destruction, so the shield does not stop it', () => {
    const EXILE = card('Test Banish', 'Instant', 'Exile target creature.');
    const s0 = scenario([], { defs: [SHIELD, EXILE, OGRE], p1: { hand: ['Test Mend Ward', 'Test Banish'] }, p2: { battlefield: ['Test Ogre'] } });
    const ogre = find(s0, 'Test Ogre', 'battlefield', 'p2');
    let s = resolveAll(cast(s0, 'Test Mend Ward'), { targets: [ogre] });
    s = resolveAll(cast(s, 'Test Banish'), { targets: [ogre] });
    expect(s.zones.battlefield.includes(ogre)).toBe(false);
  });
});

// ---- Balshan Beguiler ---------------------------------------------------------------------------------------------------------------------------------------------
const BEGUILER = card('Test Beguiler', 'Creature — Human Wizard', 'Whenever this creature deals combat damage to a player, that player reveals the top two cards of their library. You choose one of those cards and put it into their graveyard.', { pt: ['1', '1'] });
const TOP_A = card('Test Top Card A', 'Creature — Bear', '', { pt: ['1', '1'] });
const TOP_B = card('Test Top Card B', 'Creature — Bear', '', { pt: ['1', '1'] });
describe('CR 701.20a, 608.2c-d, 400.3: "that player reveals the top two cards of their library. You choose one of those cards and put it into their graveyard."', () => {
  it('is fully automated', () => { expect(noManual(BEGUILER) && BEGUILER.automation.level === 'full').toBe(true); });
  it('the damaged player reveals two cards; you choose one of them; it goes to THEIR graveyard, the other stays on top of their library', () => {
    const s0 = scenario([], { defs: [BEGUILER, TOP_A, TOP_B], p1: { battlefield: [{ name: 'Test Beguiler', since: -1 }] }, p2: { library: ['Test Top Card A', 'Test Top Card B'] } });
    const guy = find(s0, 'Test Beguiler', 'battlefield', 'p1');
    const a = find(s0, 'Test Top Card A', 'library', 'p2');
    const b = find(s0, 'Test Top Card B', 'library', 'p2');
    let s = runCombat(s0, { attack: [[guy, 'p2']], until: 'combatDamage' });
    s = resolveAll(s, { pick: [b] });
    expect(inGy(s, 'p2', 'Test Top Card B')).toBe(true);
    expect(inGy(s, 'p1', 'Test Top Card B')).toBe(false);
    expect(inGy(s, 'p2', 'Test Top Card A')).toBe(false);
    expect(s.zones.library['p2']!.includes(a)).toBe(true);
  });
  it('the other card is the one that goes when you pick it (the choice is yours, not the first card)', () => {
    const s0 = scenario([], { defs: [BEGUILER, TOP_A, TOP_B], p1: { battlefield: [{ name: 'Test Beguiler', since: -1 }] }, p2: { library: ['Test Top Card A', 'Test Top Card B'] } });
    const guy = find(s0, 'Test Beguiler', 'battlefield', 'p1');
    const a = find(s0, 'Test Top Card A', 'library', 'p2');
    const b = find(s0, 'Test Top Card B', 'library', 'p2');
    let s = runCombat(s0, { attack: [[guy, 'p2']], until: 'combatDamage' });
    s = resolveAll(s, { pick: [a] });
    expect(inGy(s, 'p2', 'Test Top Card A')).toBe(true);
    expect(inGy(s, 'p2', 'Test Top Card B')).toBe(false);
    expect(s.zones.library['p2']!.includes(b)).toBe(true);
  });
  it('negative: a blocked creature deals no damage to the player, so nothing is revealed and no card moves', () => {
    const s0 = scenario([], { defs: [BEGUILER, TOP_A, TOP_B, BEAR], p1: { battlefield: [{ name: 'Test Beguiler', since: -1 }] }, p2: { battlefield: ['Test Plain Bear'], library: ['Test Top Card A', 'Test Top Card B'] } });
    const guy = find(s0, 'Test Beguiler', 'battlefield', 'p1');
    const bear = find(s0, 'Test Plain Bear', 'battlefield', 'p2');
    const a = find(s0, 'Test Top Card A', 'library', 'p2');
    let s = runCombat(s0, { attack: [[guy, 'p2']], block: [[bear, guy]], until: 'endCombat' });
    s = resolveAll(s);
    expect(inGy(s, 'p2', 'Test Top Card A')).toBe(false);
    expect(s.zones.library['p2']!.includes(a)).toBe(true);
  });
});
