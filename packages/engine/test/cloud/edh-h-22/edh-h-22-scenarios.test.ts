/**
 * Commander group F, round edh-h-22: the round's readings played through the engine with synthetic cards (invented names, design 6.10) compiled by the game's default compiler, in
 * 4-player games, each with its negative cases. Scryfall rulings could not be fetched (the network refuses api.scryfall.com): rulings named below are from memory, UNVERIFIED, as are the CR cites.
 *
 *   CR 701.23a, 201.2, 608.2c   "Target player reveals their hand, then you choose a card other than a basic land card from it. Search that player's graveyard, hand, and library for all cards with
 *                               the same name as the chosen card and exile them. Then that player shuffles." (Lobotomy)
 *   CR 120.1, 201.2, 603.10a    "... X is 3 plus the amount of damage dealt to this creature this turn by other sources named ~." (Blazing Effigy)
 *   CR 701.8a, 701.19c, 608.2c  "If that creature has three or more +1/+0 counters on it, it deals damage equal to its power to its controller, then destroy that creature and it can't be regenerated." (Consuming Ferocity)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find, legal } from '../../m3/scenario';
import { lifeOf, mpScenario } from '../../m12/rules/helpers';
import { declareAttackers, declareBlockers, passUntil, toDeclareAttackers, tweak } from '../../m4/helpers';
import { getChars } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[]; defense?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}), ...(opts.defense ? { defense: opts.defense } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const pl = (id: PlayerId): TargetChoice => ({ kind: 'player', id }) as TargetChoice;
const ob = (id: ObjectId): TargetChoice => ({ kind: 'object', id }) as TargetChoice;

interface Script { targets?: TargetChoice[][]; names?: string[]; objects?: ObjectId[][]; yes?: boolean }
/** Answer the decisions that come up until someone has priority: object choices come from `objects` in order (the first `min` options when it runs out). */
function drive(s0: GameState, script: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 100 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes ?? false });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] });
    else if (p.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: script.names?.shift() ?? 'Plains' });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: script.objects?.shift() ?? (p as unknown as { options: ObjectId[]; min: number }).options.slice(0, (p as unknown as { min: number }).min) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
/** Everyone passes until the stack is empty again, answering what comes up. */
function settle(s0: GameState, script: Script = {}): GameState {
  let s = drive(s0, script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 60; guard++) s = drive(act(s, { type: 'pass', player: s.pending.player }), script);
  return s;
}
const cast = (s: GameState, name: string, script: Script = {}, player: PlayerId = 'p1'): GameState => settle(drive(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), script), script);
const activation = (s: GameState, player: PlayerId, source: ObjectId, index = 0) => legal(s, player, 'activate').filter((a) => a.action.type === 'activate' && a.action.source === source)[index]!.action;
const activate = (s: GameState, source: ObjectId, script: Script = {}, player: PlayerId = 'p1'): GameState => settle(drive(act(s, activation(s, player, source)), script), script);

const nameOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const counters = (s: GameState, id: ObjectId, kind: string): number => s.objects[id]?.counters[kind] ?? 0;
const hand = (s: GameState, p: PlayerId): string[] => s.zones.hand[p]!.map((id) => nameOf(s, id)).filter((n) => n !== 'Plains');
const yard = (s: GameState, p: PlayerId): string[] => (s.zones.graveyard[p] ?? []).map((id) => nameOf(s, id));
const lib = (s: GameState, p: PlayerId): string[] => s.zones.library[p]!.map((id) => nameOf(s, id));
const field = (s: GameState, p?: PlayerId): string[] => s.zones.battlefield.filter((id) => p === undefined || s.objects[id]!.controller === p).map((id) => nameOf(s, id)).filter((n) => n !== 'Plains');
const exiled = (s: GameState): string[] => s.zones.exile.map((id) => nameOf(s, id));
const pt = (s: GameState, id: ObjectId): [number, number] => { const c = getChars(s, id)!; return [Number(c.power), Number(c.toughness)]; };
const onField = (s: GameState, name: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => nameOf(s, id) === name && (p === undefined || s.objects[id]!.controller === p));

const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'], colors: ['G'] });
const ELF = card('Test Elf', 'Creature — Elf', '', { pt: ['1', '1'], colors: ['G'] });
const RELIC = card('Test Relic', 'Artifact', '');
const WALL = card('Test Big Wall', 'Creature — Wall', '', { pt: ['0', '9'] });
const BLADE = card('Test Blade', 'Artifact — Equipment', 'Equipped creature gets +1/+0.\nEquip {1}');
const ALL = [BEAR, ELF, RELIC, WALL, BLADE];
const sameCount = (s: GameState, name: string, p: PlayerId, zone: 'hand' | 'graveyard' | 'library'): number => s.zones[zone][p]!.filter((id) => nameOf(s, id) === name).length;

// ---- Lobotomy -----------------------------------------------------------------------------------------------------------------------------------------
describe('CR 701.23a, 201.2, 608.2c: "Target player reveals their hand, then you choose a card other than a basic land card from it. Search that player\'s graveyard, hand, and library for all cards with the same name as the chosen card and exile them. Then that player shuffles."', () => {
  const LOBO = card('Test Mind Wipe', 'Sorcery', "Target player reveals their hand, then you choose a card other than a basic land card from it. Search that player's graveyard, hand, and library for all cards with the same name as the chosen card and exile them. Then that player shuffles.");
  const start = (): GameState => mpScenario({ defs: [LOBO, ...ALL], zones: { p1: { hand: ['Test Mind Wipe'], library: ['Test Bear'] }, p3: { hand: ['Test Bear', 'Test Bear', 'Test Elf', 'Plains'], graveyard: ['Test Bear', 'Test Relic'], library: ['Test Bear', 'Test Elf'] } } });
  it('is full', () => expect(full(LOBO), JSON.stringify(LOBO.automation)).toBe(true));
  it('every card with the chosen name leaves that player\'s hand, graveyard and library for exile; other cards stay; the caster\'s own Bear stays in the caster\'s library', () => {
    const s0 = start();
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Mind Wipe', 'hand', 'p1') }), { targets: [[pl('p3')]] });
    for (let guard = 0; guard < 10 && s.pending?.kind === 'priority'; guard++) s = act(s, { type: 'pass', player: s.pending.player });
    s = answer(s, { kind: 'chooseObjects', ids: [find(s0, 'Test Bear', 'hand', 'p3')] });
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p1' }); // (the cards of the public zone are taken; the player finds the hidden ones, CR 701.23b)
    s = settle(answer(s, { kind: 'chooseObjects', ids: (s.pending as never as { options: ObjectId[] }).options.filter((id) => nameOf(s, id) === 'Test Bear') }));
    expect(sameCount(s, 'Test Bear', 'p3', 'hand') + sameCount(s, 'Test Bear', 'p3', 'graveyard') + sameCount(s, 'Test Bear', 'p3', 'library')).toBe(0);
    expect(exiled(s).filter((n) => n === 'Test Bear')).toHaveLength(4);
    expect(sameCount(s, 'Test Elf', 'p3', 'hand')).toBe(1);
    expect(sameCount(s, 'Test Relic', 'p3', 'graveyard')).toBe(1);
    expect(sameCount(s, 'Test Bear', 'p1', 'hand') + sameCount(s, 'Test Bear', 'p1', 'library')).toBe(1); // (the caster's own Bear: drawn on turn 1 or still in the library, never exiled)
  });
  it('negative: a basic land card cannot be the chosen card (only the other card is offered); a hand of only basic lands chooses nothing and exiles nothing', () => {
    const s0 = start();
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Mind Wipe', 'hand', 'p1') }), { targets: [[pl('p3')]] });
    for (let guard = 0; guard < 10 && s.pending?.kind === 'priority'; guard++) s = act(s, { type: 'pass', player: s.pending.player });
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p1' });
    expect(() => answer(s, { kind: 'chooseObjects', ids: [find(s, 'Plains', 'hand', 'p3')] })).toThrow();
    const only = mpScenario({ defs: [LOBO, ...ALL], zones: { p1: { hand: ['Test Mind Wipe'] }, p3: { hand: ['Plains', 'Plains'], graveyard: ['Test Bear'] } } });
    const after = cast(only, 'Test Mind Wipe', { targets: [[pl('p3')]] });
    expect(exiled(after)).toEqual([]);
    expect(yard(after, 'p3')).toEqual(['Test Bear']);
  });
});

// ---- Blazing Effigy -----------------------------------------------------------------------------------------------------------------------------------
describe('CR 120.1, 201.2, 603.10a: "When this creature dies, it deals X damage to target creature, where X is 3 plus the amount of damage dealt to this creature this turn by other sources named ~."', () => {
  const EFFIGY = card('Test Ember Idol', 'Creature — Elemental', 'When this creature dies, it deals X damage to target creature, where X is 3 plus the amount of damage dealt to this creature this turn by other sources named Test Ember Idol.', { pt: ['2', '3'] });
  const ZAP = card('Test Zap', 'Instant', 'Test Zap deals 2 damage to target creature.');
  const IDOL_ZAP = card('Test Ember Idol Zap', 'Instant', 'Test Ember Idol Zap deals 1 damage to target creature.');
  const D = [EFFIGY, ZAP, IDOL_ZAP, ...ALL];
  it('is full', () => expect(full(EFFIGY), JSON.stringify(EFFIGY.automation)).toBe(true));
  it('no damage from a same-named source: 3 damage to the target creature (the damage from a source with another name does not count)', () => {
    const s0 = mpScenario({ defs: D, zones: { p1: { hand: ['Test Zap'], battlefield: ['Test Ember Idol'] }, p2: { battlefield: ['Test Big Wall'] } } });
    const idol = onField(s0, 'Test Ember Idol')[0]!;
    const wall = onField(s0, 'Test Big Wall')[0]!;
    // 3 toughness: the 2 damage from a differently named source does not kill it; 2 more from another idol would. Here the idol is dealt 2 and then destroyed by hand.
    let s = cast(s0, 'Test Zap', { targets: [[ob(idol)]] });
    expect(s.objects[idol]!.damage).toBe(2);
    s = tweak(s, (x) => { x.objects[idol]!.damage = 3; });
    s = settle(act(s, { type: 'pass', player: s.pending!.player }), { targets: [[ob(wall)]] });
    expect(onField(s, 'Test Ember Idol')).toEqual([]);
    expect(s.objects[wall]!.damage).toBe(3);
  });
  it('the damage another creature with the same name dealt to it this turn is added: 2 from the other idol makes it 5 damage', () => {
    const BITE = card('Test Bite', 'Instant', 'Target creature you control deals damage equal to its power to another target creature.');
    const s0 = mpScenario({ defs: [...D, BITE], zones: { p1: { hand: ['Test Bite', 'Test Zap'], battlefield: ['Test Ember Idol', 'Test Ember Idol'] }, p2: { battlefield: ['Test Big Wall'] } } });
    const [a, b] = onField(s0, 'Test Ember Idol') as [ObjectId, ObjectId];
    const wall = onField(s0, 'Test Big Wall')[0]!;
    let s = cast(s0, 'Test Bite', { targets: [[ob(b)], [ob(a)]] });
    expect(s.objects[a]!.damage).toBe(2); // dealt by the other idol (a source named like it)
    s = cast(s, 'Test Zap', { targets: [[ob(a)], [ob(wall)]] }); // dealt 2 more by a differently named spell: 4 damage kills the 3-toughness idol; its trigger targets the Wall
    expect(onField(s, 'Test Ember Idol')).toHaveLength(1);
    expect(s.objects[wall]!.damage).toBe(5); // 3 plus the 2 the other idol dealt; the Zap's 2 do not count
  });
  it('negative: no other idol dealt damage this turn, so only the 3 counts even though the idol was dealt 2 by a differently named source', () => {
    const s0 = mpScenario({ defs: D, zones: { p1: { hand: ['Test Zap'], battlefield: ['Test Ember Idol'] }, p2: { battlefield: ['Test Big Wall'] } } });
    const idol = onField(s0, 'Test Ember Idol')[0]!;
    const wall = onField(s0, 'Test Big Wall')[0]!;
    const s = cast(s0, 'Test Zap', { targets: [[ob(idol)]] });
    const dead = settle(tweak(s, (x) => { x.objects[idol]!.damage = 3; }).pending ? tweak(s, (x) => { x.objects[idol]!.damage = 3; }) : s);
    const s2 = settle(act(dead, { type: 'pass', player: dead.pending!.player }), { targets: [[ob(wall)]] });
    expect(s2.objects[wall]?.damage ?? 0).toBe(3);
  });
});

// ---- Consuming Ferocity -------------------------------------------------------------------------------------------------------------------------------
describe('CR 701.8a, 701.19c, 608.2c: "At the beginning of your upkeep, put a +1/+0 counter on enchanted creature. If that creature has three or more +1/+0 counters on it, it deals damage equal to its power to its controller, then destroy that creature and it can\'t be regenerated."', () => {
  const CURSE = card('Test Burning Fury', 'Enchantment — Aura', "Enchant creature\nEnchanted creature gets +1/+0.\nAt the beginning of your upkeep, put a +1/+0 counter on enchanted creature. If that creature has three or more +1/+0 counters on it, it deals damage equal to its power to its controller, then destroy that creature and it can't be regenerated.");
  const start = (counters: number): GameState => mpScenario({ defs: [CURSE, ...ALL], zones: { p1: { battlefield: ['Test Burning Fury'] }, p3: { battlefield: [{ name: 'Test Bear', counters: counters > 0 ? { '+1/+0': counters } : {} }] } },
    setup: (x) => { const aura = x.zones.battlefield.find((id) => x.defs[x.objects[id]!.defId]!.name === 'Test Burning Fury')!; x.objects[aura]!.attachedTo = x.zones.battlefield.find((id) => x.objects[id]!.controller === 'p3' && x.defs[x.objects[id]!.defId]!.name === 'Test Bear'); } });
  const toUpkeep = (s0: GameState): GameState => {
    let s = s0;
    for (let guard = 0; guard < 600 && !(s.turn.step === 'upkeep' && s.turn.activePlayer === 'p1' && s.turn.number > 1 && s.zones.stack.length > 0); guard++) {
      const p = s.pending;
      if (p === null) break;
      if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (p.kind === 'priority') s = act(s, { type: 'pass', player: p.player });
      else s = drive(s);
    }
    return settle(s);
  };
  it('is full', () => expect(full(CURSE), JSON.stringify(CURSE.automation)).toBe(true));
  it('with two counters the third is put on and then it deals damage equal to its power (2 base + 3 counters + 1 from the Aura... as counted) to its controller and is destroyed', () => {
    const s0 = start(2);
    const bear = onField(s0, 'Test Bear')[0]!;
    const s = toUpkeep(s0);
    expect(onField(s, 'Test Bear')).toEqual([]);
    expect(yard(s, 'p3')).toContain('Test Bear');
    expect(s.objects[bear] === undefined || s.objects[bear]!.zone !== 'battlefield').toBe(true);
    expect(lifeOf(s, 'p3')).toBe(14); // power 2 + three +1/+0 counters + 1 from the Aura = 6 damage to its controller
  });
  it('negative: with no counters only one is put on; the creature lives and its controller loses no life', () => {
    const s = toUpkeep(start(0));
    expect(onField(s, 'Test Bear', 'p3')).toHaveLength(1);
    expect(counters(s, onField(s, 'Test Bear', 'p3')[0]!, '+1/+0')).toBe(1);
    expect(lifeOf(s, 'p3')).toBe(20);
  });
});
