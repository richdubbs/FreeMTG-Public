/**
 * Commander lane edh-e, round edh-e-135: scenarios played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default
 * compiler. Each test is named after the rule it checks and has its negative case. CR cites from memory, unverified where marked.
 *
 *   CR 614.1a, 614.6, 700.4, 120.3, 608.2c  "If a creature is dealt damage this way, ... If that creature would die this turn, exile it instead."  (Burn from Within)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, advanceTo, answer, find, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}),
  } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
function resolveAll(s0: GameState): GameState {
  let s = s0;
  for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = pass(pass(s));
  return s;
}
type Tgt = { kind: 'object'; id: ObjectId } | { kind: 'player'; id: 'p1' | 'p2' };
/** p1 casts `name` at `tgt` (the only target) and the stack resolves. */
function castAt(s0: GameState, name: string, tgt: Tgt): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
  for (let g = 0; g < 20 && s.pending && s.pending.kind !== 'priority'; g++) {
    const p = s.pending;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [tgt] });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return resolveAll(s);
}
const obj = (id: ObjectId): Tgt => ({ kind: 'object', id });
const zoneOf = (s: GameState, name: string): string[] => Object.values(s.objects).filter((o) => s.defs[o.defId]!.name === name).map((o) => o.zone);

describe('CR 614.1a, 614.6, 120.3: "If a creature is dealt damage this way, ... If that creature would die this turn, exile it instead." (Burn from Within wording)', () => {
  const ZAP = card('Test Cinder Lash', 'Sorcery', '~ deals 2 damage to any target. If a creature is dealt damage this way, it loses indestructible until end of turn. If that creature would die this turn, exile it instead.');
  const KILL = card('Test Plain Doom', 'Instant', 'Destroy target creature.');
  const IMP = card('Test Imp', 'Creature — Imp', '', { pt: ['1', '1'] });
  const BEAR = card('Test Tough Bear', 'Creature — Bear', '', { pt: ['2', '3'] });
  const OTHER = card('Test Other Imp', 'Creature — Imp', '', { pt: ['1', '1'] });
  const defs = [ZAP, KILL, IMP, BEAR, OTHER];
  it('is automated', () => expect(full(ZAP)).toBe(true));
  it('a creature the spell dealt lethal damage to is exiled instead of dying', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Cinder Lash'] }, p2: { battlefield: ['Test Imp'] } });
    const s = castAt(s0, 'Test Cinder Lash', obj(find(s0, 'Test Imp', 'battlefield', 'p2')));
    expect(zoneOf(s, 'Test Imp')).toEqual(['exile']);
  });
  it('a creature that survived the damage is exiled if it dies later this turn; a creature the spell did not damage goes to the graveyard', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Cinder Lash', 'Test Plain Doom', 'Test Plain Doom'] }, p2: { battlefield: ['Test Tough Bear', 'Test Other Imp'] } });
    const bear = find(s0, 'Test Tough Bear', 'battlefield', 'p2');
    const other = find(s0, 'Test Other Imp', 'battlefield', 'p2');
    const s1 = castAt(s0, 'Test Cinder Lash', obj(bear));
    expect(zoneOf(s1, 'Test Tough Bear')).toEqual(['battlefield']);
    const s2 = castAt(s1, 'Test Plain Doom', obj(bear));
    expect(zoneOf(s2, 'Test Tough Bear')).toEqual(['exile']);
    const s3 = castAt(s2, 'Test Plain Doom', obj(other));
    expect(zoneOf(s3, 'Test Other Imp')).toEqual(['graveyard']);
  });
  it('damage to a player makes no shield: a creature that dies afterwards this turn goes to the graveyard', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Cinder Lash', 'Test Plain Doom'] }, p2: { battlefield: ['Test Imp'] } });
    const s1 = castAt(s0, 'Test Cinder Lash', { kind: 'player', id: 'p2' });
    const s2 = castAt(s1, 'Test Plain Doom', obj(find(s1, 'Test Imp', 'battlefield', 'p2')));
    expect(zoneOf(s2, 'Test Imp')).toEqual(['graveyard']);
  });
  it('negative: "that creature" is a creature only: a planeswalker the spell dealt damage to is put into the graveyard, not exiled, when it dies this turn', () => {
    const WALKER = compileCard({ name: 'Test Wanderer', layout: 'normal', mana_cost: '{0}', type_line: 'Legendary Planeswalker — Test', oracle_text: '', colors: [], keywords: [], loyalty: '5' } as OracleCard);
    const KILL_PW = card('Test Plane Doom', 'Instant', 'Destroy target planeswalker.');
    const d2 = [...defs, WALKER, KILL_PW];
    const s0 = scenario([], { defs: d2, p1: { hand: ['Test Cinder Lash', 'Test Plane Doom'] }, p2: { battlefield: [{ name: 'Test Wanderer', counters: { loyalty: 5 } }] } });
    const pw = find(s0, 'Test Wanderer', 'battlefield', 'p2');
    const s1 = castAt(s0, 'Test Cinder Lash', obj(pw));
    expect(zoneOf(s1, 'Test Wanderer')).toEqual(['battlefield']);
    const s2 = castAt(s1, 'Test Plane Doom', obj(pw));
    expect(zoneOf(s2, 'Test Wanderer')).toEqual(['graveyard']);
  });
  it('it applies this turn only: a creature dealt damage this way that dies on a later turn goes to the graveyard', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Cinder Lash', 'Test Plain Doom'] }, p2: { battlefield: ['Test Tough Bear'] } });
    const bear = find(s0, 'Test Tough Bear', 'battlefield', 'p2');
    const s1 = castAt(s0, 'Test Cinder Lash', obj(bear));
    const s2 = pass(advanceTo(s1, 2, 'upkeep'));
    const s3 = castAt(s2, 'Test Plain Doom', obj(bear));
    expect(zoneOf(s3, 'Test Tough Bear')).toEqual(['graveyard']);
  });
});

describe('CR 708.7, 608.2c: "Choose target creature you control. Turn it face up if it\'s face down. Then it deals damage equal to its power to each other creature." (Showstopping Surprise wording)', () => {
  const SURPRISE = card('Test Grand Reveal', 'Instant', "Choose target creature you control. Turn it face up if it's face down. Then it deals damage equal to its power to each other creature.");
  const OGRE = card('Test Hidden Ogre', 'Creature — Ogre', '', { pt: ['4', '4'] });
  const BEAR = card('Test Tough Bear', 'Creature — Bear', '', { pt: ['2', '3'] });
  const ELK = card('Test Own Elk', 'Creature — Elk', '', { pt: ['2', '2'] });
  const defs = [SURPRISE, OGRE, BEAR, ELK];
  const faceDownIn = (s0: GameState, id: ObjectId): GameState => {
    const s = structuredClone(s0);
    s.objects[id] = { ...s.objects[id]!, faceDown: true, faceDownInfo: { by: 'effect', profile: 'plain' } } as typeof s.objects[typeof id];
    return s;
  };
  it('is automated', () => expect(full(SURPRISE)).toBe(true));
  it('a face-down creature is turned face up first: its face-up power (4) is the damage, to every other creature, and not to itself', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Grand Reveal'], battlefield: ['Test Hidden Ogre', 'Test Own Elk'] }, p2: { battlefield: ['Test Tough Bear'] } });
    const ogre = find(s0, 'Test Hidden Ogre', 'battlefield', 'p1');
    const down = faceDownIn(s0, ogre);
    expect(down.objects[ogre]!.faceDown).toBe(true);
    const s = castAt(down, 'Test Grand Reveal', obj(ogre));
    expect(s.objects[ogre]!.faceDown).toBe(false);
    expect(zoneOf(s, 'Test Hidden Ogre')).toEqual(['battlefield']);
    expect(zoneOf(s, 'Test Tough Bear')).toEqual(['graveyard']);
    expect(zoneOf(s, 'Test Own Elk')).toEqual(['graveyard']);
  });
  it('negative: a creature that is already face up is not "turned"; it deals its power (4) all the same, and the creature itself takes no damage', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Grand Reveal'], battlefield: ['Test Hidden Ogre'] }, p2: { battlefield: ['Test Tough Bear'] } });
    const ogre = find(s0, 'Test Hidden Ogre', 'battlefield', 'p1');
    const s = castAt(s0, 'Test Grand Reveal', obj(ogre));
    expect(zoneOf(s, 'Test Hidden Ogre')).toEqual(['battlefield']);
    expect(zoneOf(s, 'Test Tough Bear')).toEqual(['graveyard']);
  });
});
