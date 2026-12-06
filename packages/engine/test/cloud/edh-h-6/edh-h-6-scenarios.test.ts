/**
 * Round edh-h-6 (group F): the behaviour of the cards it made full, played through the engine with synthetic cards compiled by the game's default compiler (wordings invented,
 * design 6.10), each with its negative case. CR cites are from memory: unverified.
 *
 *   CR 508.1c, 509.1b, 604.1        "~ can't attack or block if an enchantment is on the battlefield." (Wirecat)
 *   CR 614.15, 115.1, 120.3         "~ deals 2 damage to each of up to three targets. ~ deals 4 damage to each of those permanents and/or players instead if ..." (Shower of Coals)
 *   CR 608.2d, 205.3i, 702.14a      "choose a land type. ~ gains landwalk of the chosen type until end of turn." (Illusionary Presence)
 *   CR 303.4, 301.5, 122.1, 604.1   "As long as ~ is enchanted, equipped, and has a counter on it, ~ has "Whenever ~ deals combat damage to an opponent, ..."" (Kosei, Penitent Warlord)
 *   CR 701.20a, 120.3, 701.23a      "Target player reveals their hand. ~ deals 3 damage to that player for each card with the chosen name revealed this way. Search ..." (Thought Hemorrhage)
 *   CR 702.50a, 701.23a             Neverending Torment (the search of edh-e-153 with Epic)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find, pass, reject } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { run } from '../edh-e-156/helpers';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const noManual = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const hand = (s: GameState, p: PlayerId): number => s.zones.hand[p]!.length;
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const inZone = (s: GameState, zone: 'graveyard' | 'hand' | 'library', p: PlayerId, name: string): number => s.zones[zone][p]!.filter((id) => nameOf(s, id) === name).length;
const exiled = (s: GameState, name: string): number => s.zones.exile.filter((id) => nameOf(s, id) === name).length;
const damageOn = (s: GameState, id: ObjectId): number => s.objects[id]!.damage ?? 0;

interface Picks { targets?: (ObjectId | PlayerId)[][]; yes?: boolean; name?: string; objects?: (options: ObjectId[]) => ObjectId[] }
const targetOf = (id: string) => (/^p\d+$/.test(id) ? { kind: 'player' as const, id } : { kind: 'object' as const, id });
/** Answer the decisions that come up until a player has priority (payments automatic; other choices the first allowed, or what `o` says). */
function drive(s0: GameState, o: Picks = {}): GameState {
  let s = s0;
  const targets = [...(o.targets ?? [])];
  for (let guard = 0; guard < 60 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending as { kind: string; options?: unknown[]; min?: number; max?: number; items?: { id: string }[] };
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: (targets.shift() ?? []).map(targetOf) } as never);
    else if (p.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: o.name ?? 'Plains' } as never);
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: (p.options as { id: string }[]).slice(0, p.min ?? 1).map((x) => x.id) });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: o.objects ? o.objects(p.options as ObjectId[]) : (p.options as ObjectId[]) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.min ?? 0 });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: o.yes ?? true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items!.map((x) => x.id) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
function resolveAll(s0: GameState, o: Picks = {}): GameState {
  let s = drive(s0, o);
  for (let i = 0; i < 24 && s.zones.stack.length > 0; i++) s = drive(pass(s), o);
  return s;
}
const cast = (s: GameState, name: string, o: Picks = {}, player: PlayerId = 'p1'): GameState => resolveAll(drive(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) } as never), o), o);
const activate = (s: GameState, source: ObjectId, o: Picks = {}, ability = 'p:0:0'): GameState => resolveAll(drive(act(s, { type: 'activate', player: 'p1', source, ability } as never), o), o);
function toDecision(s0: GameState, kind: 'declareAttackers' | 'declareBlockers'): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending?.kind !== kind; i++) {
    if (s.result) throw new Error('The game ended');
    if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else s = s.pending?.kind === 'priority' ? pass(s) : drive(s);
  }
  expect(s.pending?.kind).toBe(kind);
  return s;
}
const attackAction = (s: GameState, attacks: [ObjectId, PlayerId][]) => ({ type: 'answer' as const, player: s.pending!.player, decisionId: s.pending!.id, answer: { kind: 'declareAttackers' as const, attacks: attacks.map(([attacker, defender]) => ({ attacker, defender })) } });
const blockAction = (s: GameState, blocks: [ObjectId, ObjectId][]) => ({ type: 'answer' as const, player: s.pending!.player, decisionId: s.pending!.id, answer: { kind: 'declareBlockers' as const, blocks: blocks.map(([blocker, attacker]) => ({ blocker, attacker })) } });
/** Pass until `done`, declaring no blocks and no attackers when asked. */
function runUntil(s0: GameState, done: (s: GameState) => boolean, what: string, o: Picks = {}, max = 400): GameState {
  let s = s0;
  for (let i = 0; i < max; i++) {
    if (done(s)) return s;
    if (s.result) throw new Error(`The game ended while waiting for ${what}`);
    if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else s = s.pending?.kind === 'priority' ? pass(s) : drive(s, o);
  }
  throw new Error(`Never reached ${what}`);
}

const BEAR = card('Test Plain Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const OX = card('Test Sturdy Ox', 'Creature — Ox', '', { pt: ['3', '6'] });
const GLOW = card('Test Glow', 'Enchantment', '');
const WIRE = card('Test Wire Hound', 'Artifact Creature — Dog', "This creature can't attack or block if an enchantment is on the battlefield.", { pt: ['4', '3'] });
const COALS = card('Test Coals', 'Sorcery', 'Test Coals deals 2 damage to each of up to three targets.\nThreshold — Test Coals deals 4 damage to each of those permanents and/or players instead if there are seven or more cards in your graveyard.');
const WALKER = card('Test Mirage', 'Creature — Illusion', '{0}: Choose a land type. This creature gains landwalk of the chosen type until end of turn.', { pt: ['2', '2'] });
const UPKEEP_WALKER = card('Test Presence', 'Creature — Illusion', 'At the beginning of your upkeep, choose a land type. This creature gains landwalk of the chosen type until end of turn.', { pt: ['2', '2'] });
const WARLORD = card('Tesk, Test Warlord', 'Legendary Creature — Ogre Samurai', 'As long as Tesk is enchanted, equipped, and has a counter on it, Tesk has "Whenever Tesk deals combat damage to an opponent, you draw that many cards and Tesk deals that much damage to each other opponent."', { pt: ['3', '4'] });
const AURA = card('Test Plain Aura', 'Enchantment — Aura', 'Enchant creature');
const BLADE = card('Test Plain Blade', 'Artifact — Equipment', 'Equip {1}');
const BLEED = card('Test Bleed', 'Sorcery', "Choose a nonland card name. Target player reveals their hand. Test Bleed deals 3 damage to that player for each card with the chosen name revealed this way. Search that player's graveyard, hand, and library for all cards with that name and exile them. Then that player shuffles.");
const TRINKET = card('Test Trinket', 'Artifact', '');
const BAUBLE = card('Test Bauble', 'Artifact', '');

describe('the cards of the round are automated', () => {
  it('every synthetic card plays fully', () => {
    for (const d of [WIRE, COALS, WALKER, UPKEEP_WALKER, WARLORD, BLEED]) expect(noManual(d), `${d.name}: ${JSON.stringify(d.automation)}`).toBe(true);
  });
  it('every real card of the round plays fully', async () => {
    const { compiledDefs } = await import('../../fixtures');
    for (const d of compiledDefs(['Wirecat', 'Shower of Coals', 'Illusionary Presence', 'Kosei, Penitent Warlord', 'Thought Hemorrhage', 'Neverending Torment'])) {
      expect(d.automation.level, `${d.name}: ${JSON.stringify(d.automation)}`).toBe('full');
      expect(noManual(d), d.name).toBe(true);
    }
  });
});

describe('CR 508.1c, 509.1b, 604.1: "~ can\'t attack or block if an enchantment is on the battlefield." (Wirecat)', () => {
  it("with an enchantment on the battlefield, whoever controls it, the attack is refused", () => {
    const s0 = mpScenario({ players: 3, defs: [WIRE, GLOW, BEAR], zones: { p1: { battlefield: [{ name: 'Test Wire Hound', since: -1 }, { name: 'Test Plain Bear', since: -1 }] }, p3: { battlefield: ['Test Glow'] } } });
    const s = toDecision(s0, 'declareAttackers');
    reject(s, attackAction(s, [[find(s0, 'Test Wire Hound', 'battlefield'), 'p2']]) as never);
    const hound = (s.pending as { candidates?: { id: ObjectId }[] }).candidates?.some((c) => c.id === find(s0, 'Test Wire Hound', 'battlefield'));
    expect(hound).not.toBe(true); // it is not offered as an attacker
  });
  it('negative: with no enchantment on the battlefield it attacks (an enchantment card in a graveyard or a hand does not count)', () => {
    const s0 = mpScenario({ players: 3, defs: [WIRE, GLOW], zones: { p1: { battlefield: [{ name: 'Test Wire Hound', since: -1 }], graveyard: ['Test Glow'] }, p2: { hand: ['Test Glow'] } } });
    let s = toDecision(s0, 'declareAttackers');
    s = act(s, attackAction(s, [[find(s0, 'Test Wire Hound', 'battlefield'), 'p2']]) as never);
    s = runUntil(s, (x) => x.turn.step === 'main2' || x.turn.step === 'end', 'the end of combat');
    expect(life(s, 'p2')).toBe(16);
  });
  it('with an enchantment on the battlefield the block is refused; without one it blocks', () => {
    const zones = (glow: boolean) => ({ p1: { battlefield: [{ name: 'Test Plain Bear', since: -1 }, ...(glow ? ['Test Glow'] : [])] }, p2: { battlefield: ['Test Wire Hound', 'Test Sturdy Ox'] } });
    const attack = (glow: boolean): { s: GameState; bear: ObjectId; hound: ObjectId } => {
      const s0 = mpScenario({ players: 3, defs: [WIRE, GLOW, BEAR, OX], zones: zones(glow) });
      const bear = find(s0, 'Test Plain Bear', 'battlefield');
      let s = toDecision(s0, 'declareAttackers');
      s = act(s, attackAction(s, [[bear, 'p2']]) as never);
      return { s: toDecision(s, 'declareBlockers'), bear, hound: find(s0, 'Test Wire Hound', 'battlefield') };
    };
    const banned = attack(true);
    reject(banned.s, blockAction(banned.s, [[banned.hound, banned.bear]]) as never);
    const free = attack(false);
    let s = act(free.s, blockAction(free.s, [[free.hound, free.bear]]) as never);
    s = runUntil(s, (x) => x.turn.step === 'main2' || x.turn.step === 'end', 'the end of combat');
    expect(life(s, 'p2')).toBe(20);
    expect(s.zones.battlefield.includes(free.bear)).toBe(false); // the bear died to the blocker
  });
});

describe('CR 614.15, 115.1, 120.3: "~ deals 2 damage to each of up to three targets. ~ deals 4 damage to each of those permanents and/or players instead if there are seven or more cards in your graveyard." (Shower of Coals)', () => {
  const start = (yard: number): GameState => mpScenario({ players: 3, defs: [COALS, OX, TRINKET], zones: { p1: { hand: ['Test Coals'], graveyard: Array(yard).fill('Test Trinket') as string[] }, p2: { battlefield: ['Test Sturdy Ox'] } } });
  it('with fewer than seven cards in the graveyard as it resolves (the spell itself is still on the stack), each target is dealt 2', () => {
    const s0 = start(6);
    const ox = find(s0, 'Test Sturdy Ox', 'battlefield');
    const s = cast(s0, 'Test Coals', { targets: [[ox, 'p2', 'p3']] });
    expect(damageOn(s, ox)).toBe(2);
    expect(life(s, 'p2')).toBe(18);
    expect(life(s, 'p3')).toBe(18);
    expect(life(s, 'p1')).toBe(20);
  });
  it('with seven cards in the graveyard, each of the same targets is dealt 4 instead (not 2 and then 4)', () => {
    const s0 = start(7);
    const ox = find(s0, 'Test Sturdy Ox', 'battlefield');
    const s = cast(s0, 'Test Coals', { targets: [[ox, 'p2', 'p3']] });
    expect(damageOn(s, ox)).toBe(4);
    expect(life(s, 'p2')).toBe(16);
    expect(life(s, 'p3')).toBe(16);
  });
  it('negative: "up to three": with one target only that target is dealt damage, with none nothing is', () => {
    const one = cast(start(7), 'Test Coals', { targets: [['p3']] });
    expect(life(one, 'p3')).toBe(16);
    expect(life(one, 'p2')).toBe(20);
    const none = cast(start(7), 'Test Coals', { targets: [[]] });
    expect([life(none, 'p1'), life(none, 'p2'), life(none, 'p3')]).toEqual([20, 20, 20]);
  });
});

describe('CR 608.2d, 205.3i, 702.14a: "choose a land type. ~ gains landwalk of the chosen type until end of turn." (Illusionary Presence)', () => {
  const walks = (s: GameState, id: ObjectId): string[] => getChars(s, id)!.keywords.filter((k) => k.keyword === 'landwalk').map((k) => JSON.stringify(k));
  it('any land type may be chosen, not only a basic one: choosing Desert gives desertwalk until end of turn', () => {
    const s0 = mpScenario({ players: 3, defs: [WALKER], zones: { p1: { battlefield: ['Test Mirage'] } } });
    const id = find(s0, 'Test Mirage', 'battlefield');
    expect(walks(s0, id)).toHaveLength(0);
    let s = activate(s0, id, { name: 'Desert' });
    expect(walks(s, id)).toHaveLength(1);
    expect(walks(s, id)[0]).toMatch(/"quality":"desert"/);
    s = runUntil(s, (x) => x.turn.number === 2, 'the next turn');
    expect(walks(s, id)).toHaveLength(0);
  });
  it('negative: a word that is not a land type is not accepted as the choice', () => {
    const s0 = mpScenario({ players: 3, defs: [WALKER], zones: { p1: { battlefield: ['Test Mirage'] } } });
    const id = find(s0, 'Test Mirage', 'battlefield');
    let s = act(s0, { type: 'activate', player: 'p1', source: id, ability: 'p:0:0' } as never);
    for (let i = 0; i < 10 && s.pending?.kind !== 'chooseName'; i++) s = s.pending?.kind === 'priority' ? pass(s) : drive(s);
    expect(s.pending?.kind).toBe('chooseName');
    reject(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'chooseName', name: 'Goblin' } } as never);
  });
  it('the upkeep trigger asks once in your upkeep and the landwalk ends with that turn', () => {
    const s0 = mpScenario({ players: 3, defs: [UPKEEP_WALKER], zones: { p1: { battlefield: ['Test Presence'] } } });
    const id = find(s0, 'Test Presence', 'battlefield');
    let s = s0;
    let asked = 0;
    for (let guard = 0; guard < 400 && !(s.turn.number === 4 && s.turn.step === 'draw'); guard++) {
      const p = s.pending!;
      if (p.kind === 'chooseName') { asked++; expect(s.turn.number).toBe(4); expect(s.turn.step).toBe('upkeep'); s = answer(s, { kind: 'chooseName', name: 'Swamp' } as never); }
      else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else s = p.kind === 'priority' ? pass(s) : drive(s);
    }
    expect(asked).toBe(1);
    expect(walks(s, id)[0]).toMatch(/"quality":"swamp"/);
    s = runUntil(s, (x) => x.turn.number === 5, 'the next turn');
    expect(walks(s, id)).toHaveLength(0);
  });
});

describe('CR 303.4, 301.5, 122.1, 604.1: "As long as ~ is enchanted, equipped, and has a counter on it, ~ has "Whenever ~ deals combat damage to an opponent, you draw that many cards and ~ deals that much damage to each other opponent."" (Kosei, Penitent Warlord)', () => {
  const game = (o: { aura?: boolean; blade?: boolean; counter?: boolean }): { s: GameState; lord: ObjectId } => {
    const s = mpScenario({
      players: 4, defs: [WARLORD, AURA, BLADE],
      zones: { p1: { battlefield: [{ name: 'Tesk, Test Warlord', since: -1, ...(o.counter === false ? {} : { counters: { '+1/+1': 1 } }) }, ...(o.aura === false ? [] : ['Test Plain Aura']), ...(o.blade === false ? [] : ['Test Plain Blade'])] } },
      setup: (g: GameState) => {
        const lord = g.zones.battlefield.find((id) => g.defs[g.objects[id]!.defId]!.name === 'Tesk, Test Warlord')!;
        for (const id of g.zones.battlefield) if (['Test Plain Aura', 'Test Plain Blade'].includes(g.defs[g.objects[id]!.defId]!.name)) g.objects[id]!.attachedTo = lord;
      },
    } as never);
    return { s, lord: find(s, 'Tesk, Test Warlord', 'battlefield') };
  };
  const hit = (o: Parameters<typeof game>[0]): { s0: GameState; s: GameState } => {
    const { s: s0, lord } = game(o);
    let s = toDecision(s0, 'declareAttackers');
    s = act(s, attackAction(s, [[lord, 'p2']]) as never);
    return { s0, s: runUntil(s, (x) => x.turn.step === 'main2' || x.turn.step === 'end', 'the end of combat') };
  };
  it('enchanted, equipped and with a counter: its combat damage to one opponent draws that many cards and deals that much damage to each OTHER opponent', () => {
    const { s0, s } = hit({});
    expect(life(s, 'p2')).toBe(16); // 3 power + the +1/+1 counter; the damaged opponent is not dealt the extra damage
    expect(life(s, 'p3')).toBe(16);
    expect(life(s, 'p4')).toBe(16);
    expect(life(s, 'p1')).toBe(20);
    expect(hand(s, 'p1')).toBe(hand(s0, 'p1') + 4);
  });
  it('negative: any one of the three missing and it has no such ability', () => {
    for (const o of [{ aura: false }, { blade: false }, { counter: false }]) {
      const { s0, s } = hit(o);
      expect(life(s, 'p2'), JSON.stringify(o)).toBe(o.counter === false ? 17 : 16);
      expect([life(s, 'p3'), life(s, 'p4')], JSON.stringify(o)).toEqual([20, 20]);
      expect(hand(s, 'p1'), JSON.stringify(o)).toBe(hand(s0, 'p1'));
    }
  });
});

describe('CR 701.20a, 120.3, 701.23a, 201.4: "Target player reveals their hand. ~ deals 3 damage to that player for each card with the chosen name revealed this way. Search that player\'s graveyard, hand, and library for all cards with that name and exile them. Then that player shuffles." (Thought Hemorrhage)', () => {
  const start = (p2hand: string[]): GameState => mpScenario({
    players: 3, defs: [BLEED, TRINKET, BAUBLE],
    zones: { p1: { hand: ['Test Bleed'] }, p2: { hand: p2hand, graveyard: ['Test Trinket', 'Test Bauble'], library: ['Test Trinket'] }, p3: { hand: ['Test Trinket'], graveyard: ['Test Trinket'] } },
  });
  it('3 damage for each card with the chosen name in the revealed hand, as one amount; every card with that name leaves that player\'s graveyard, hand and library for exile', () => {
    const s0 = start(['Test Trinket', 'Test Trinket', 'Test Bauble']);
    const s = cast(s0, 'Test Bleed', { targets: [['p2']], name: 'Test Trinket' });
    expect(life(s, 'p2')).toBe(14);
    expect(exiled(s, 'Test Trinket')).toBe(4);
    expect([inZone(s, 'hand', 'p2', 'Test Trinket'), inZone(s, 'graveyard', 'p2', 'Test Trinket'), inZone(s, 'library', 'p2', 'Test Trinket')]).toEqual([0, 0, 0]);
    // the other name stays where it was, and so does another player's card with the chosen name
    expect([inZone(s, 'hand', 'p2', 'Test Bauble'), inZone(s, 'graveyard', 'p2', 'Test Bauble')]).toEqual([1, 1]);
    expect([inZone(s, 'hand', 'p3', 'Test Trinket'), inZone(s, 'graveyard', 'p3', 'Test Trinket')]).toEqual([1, 1]);
    expect([life(s, 'p1'), life(s, 'p3')]).toEqual([20, 20]);
  });
  it('negative: with no card of that name in the hand no damage is dealt (cards in the graveyard and the library are not "revealed this way"), and they are exiled all the same', () => {
    const s0 = start(['Test Bauble']);
    const s = cast(s0, 'Test Bleed', { targets: [['p2']], name: 'Test Trinket' });
    expect(life(s, 'p2')).toBe(20);
    expect(exiled(s, 'Test Trinket')).toBe(2);
    expect(inZone(s, 'hand', 'p2', 'Test Bauble')).toBe(1);
  });
});

describe('CR 702.14a, 702.14c: the landwalk of the chosen type stops blocks only by a player who controls a land of that type (Illusionary Presence; review)', () => {
  const walker = card('Test Dune Mirage', 'Creature — Illusion', '{0}: Choose a land type. This creature gains landwalk of the chosen type until end of turn.', { pt: ['2', '2'] });
  const DUNE = card('Test Dune', 'Land — Desert', '{T}: Add {C}.');
  const attack = (type: string, defender: PlayerId): { s: GameState; id: ObjectId } => {
    const s0 = mpScenario({ players: 3, defs: [walker, BEAR, DUNE], zones: { p1: { battlefield: [{ name: 'Test Dune Mirage', since: -1 }] }, p2: { battlefield: ['Test Dune', 'Test Plain Bear'] }, p3: { battlefield: ['Test Plain Bear'] } } });
    const id = find(s0, 'Test Dune Mirage', 'battlefield');
    let s = activate(s0, id, { name: type });
    s = toDecision(s, 'declareAttackers');
    s = act(s, attackAction(s, [[id, defender]]) as never);
    for (let i = 0; i < 60 && s.pending?.kind === 'priority' && s.turn.step !== 'combatDamage' && s.turn.step !== 'main2'; i++) s = pass(s);
    return { s, id };
  };
  const bearOf = (s: GameState, p: PlayerId): ObjectId => s.zones.battlefield.find((b) => s.objects[b]!.controller === p && nameOf(s, b) === 'Test Plain Bear')!;
  it('desertwalk: the player with a Desert cannot block it (no block is offered, or the block is refused)', () => {
    const { s, id } = attack('Desert', 'p2');
    if (s.pending?.kind === 'declareBlockers') reject(s, blockAction(s, [[bearOf(s, 'p2'), id]]) as never);
    const end = runUntil(s, (x) => x.turn.step === 'main2' || x.turn.step === 'end', 'the end of combat');
    expect(life(end, 'p2')).toBe(18);
  });
  it('negative: a player without a Desert blocks it, and so does the Desert player when another type was chosen', () => {
    for (const [type, defender] of [['Desert', 'p3'], ['Swamp', 'p2']] as const) {
      const { s, id } = attack(type, defender);
      expect(s.pending?.kind, `${type} against ${defender}`).toBe('declareBlockers');
      const end = runUntil(act(s, blockAction(s, [[bearOf(s, defender), id]]) as never), (x) => x.turn.step === 'main2' || x.turn.step === 'end', 'the end of combat');
      expect(life(end, defender), `${type} against ${defender}`).toBe(20);
    }
  });
});

describe('CR 702.50a, 701.23a, 107.3: Neverending Torment with Epic (the search of edh-e-153; review)', () => {
  const REMINDER = "(For the rest of the game, you can't cast spells. At the beginning of each of your upkeeps, copy this spell except for its epic ability. You may choose a new target for the copy.)";
  const TORMENT = compileCard({ name: 'Test Long Torment', layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', oracle_text: `Search target player's library for X cards, where X is the number of cards in your hand, and exile them. Then that player shuffles.\nEpic ${REMINDER}`, colors: [], keywords: ['Epic'] } as OracleCard);
  const exact = (o: ObjectId[], prompt: string, st: GameState): ObjectId[] => o.slice(0, Number(/\((\d+)\)/.exec(prompt)?.[1] ?? (st.pending as { min?: number }).min ?? 0));
  const exiledFrom = (s: GameState, p: PlayerId): number => s.zones.exile.filter((id) => s.objects[id]!.owner === p).length;
  it('is full; X is the hand as the spell resolves; no spell can be cast afterwards; each of your upkeeps one copy reads the hand again and may take a new target', () => {
    expect(noManual(TORMENT), JSON.stringify(TORMENT.automation)).toBe(true);
    const s0 = mpScenario({ players: 4, defs: [TORMENT, BEAR], zones: { p1: { hand: ['Test Long Torment', 'Test Plain Bear', 'Test Plain Bear', 'Test Plain Bear'] } } });
    let s = run(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Long Torment', 'hand', 'p1') } as never), { targets: ['p2'], objects: exact } as never);
    const held = hand(s, 'p1'); // the three other cards and the card drawn this turn (CR 103.8c: with more than two players the first player draws)
    expect(held).toBe(4);
    expect(exiledFrom(s, 'p2')).toBe(held);
    reject(s, { type: 'cast', player: 'p1', card: find(s, 'Test Plain Bear', 'hand', 'p1') } as never);
    // your next turn (turn 5 of four players): one copy at the upkeep, before the draw, for the hand of that moment, on another player
    s = run(s, { until: (x: GameState) => x.turn.activePlayer === 'p1' && x.turn.number >= 5 && x.turn.step === 'main1', targets: ['p3'], objects: exact } as never);
    expect(exiledFrom(s, 'p3')).toBe(held); // counted at the upkeep, before that turn's draw
    expect(hand(s, 'p1')).toBe(held + 1);
    expect(exiledFrom(s, 'p2')).toBe(held);
    expect(exiledFrom(s, 'p4')).toBe(0);
    reject(s, { type: 'cast', player: 'p1', card: find(s, 'Test Plain Bear', 'hand', 'p1') } as never);
    // negative: no copy is made in the other players' upkeeps (nothing more left p3's or p2's library until your next upkeep)
    s = run(s, { until: (x: GameState) => x.turn.activePlayer === 'p4' && x.turn.step === 'main1', objects: exact } as never);
    expect([exiledFrom(s, 'p2'), exiledFrom(s, 'p3'), exiledFrom(s, 'p4')]).toEqual([held, held, 0]);
  });
});
