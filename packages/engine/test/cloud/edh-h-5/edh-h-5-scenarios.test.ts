/**
 * edh-h-5 (Commander group F, third wave, round edh-h-5): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names and wordings, design 6.10). Alice (p1) controls the card under test unless a test says otherwise. Each group has its negative cases. CR cites: Comprehensive
 * Rules of 2026-09-25, cited from memory: unverified. Scryfall rulings could not be fetched (no network to Scryfall): none is cited.
 *
 *   CR 118.9, 601.2b, 614.1c, 122.6    "You may cast ~ from your graveyard by paying {1}{W} rather than paying its mana cost. If you do, it enters with two +1/+1 counters on
 *                                       it." (Worldheart Phoenix)
 *   CR 702.33d, 601.2i, 603.2          "Whenever you cast a kicked spell, you may have ~ deal damage to any target equal to the number of times that spell was kicked."
 *                                       (Rumbling Aftershocks)
 *   CR 603.8, 603.4                    "When a player has no cards in hand, if ~ is an enchantment, it becomes a 4/4 Crocodile creature." (Veiled Crocodile); "When an opponent
 *                                       has 10 or less life, ..." (Lurking Jackals)
 *   CR 611.3a, 613.1f, 604.2           "~ has flying as long as you control a Bird, ..., and "{G}: Regenerate ~" as long as you control a Troll." (Tribal Golem)
 *   CR 109.4, 603.4, 613.1b            "At the beginning of your upkeep, if a player controls more creatures than each other player, the player who controls the most creatures
 *                                       gains control of ~." (Wild Mammoth)
 *   CR 701.26a, 701.3d, 608.2b         "Choose two target creatures. Tap those creatures, then unattach all Equipment from them." (Fulgent Distraction)
 */
import { describe, expect, it } from 'vitest';
import { getChars, hasKeyword, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act, advanceTo, card, drive, find, full, legal, lifeOf, obj, resolveAll, scenario } from '../r3-cost/support';
import { mpScenario } from '../../m12/rules/helpers';
import { answer, pass } from '../../m3/scenario';

const nameOf = (s: GameState, id: string): string => s.objects[id]!.defId;
const on = (s: GameState, name: string): ObjectId | undefined => s.zones.battlefield.find((id) => nameOf(s, id) === name);
const counters = (s: GameState, name: string, kind = '+1/+1'): number => s.objects[on(s, name)!]!.counters[kind] ?? 0;
const types = (s: GameState, name: string): string[] => [...getChars(s, on(s, name)!).types].sort();
const controllerOf = (s: GameState, name: string): PlayerId => s.objects[on(s, name)!]!.controller;

const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{0}', ['4', '4']);

describe('CR 118.9, 614.1c: "You may cast ~ from your graveyard by paying {1}{W} rather than paying its mana cost. If you do, it enters with two +1/+1 counters on it."', () => {
  const BIRD = card('Test Emberbird', 'Creature — Phoenix', 'Flying\nYou may cast Test Emberbird from your graveyard by paying {1}{W} rather than paying its mana cost. If you do, it enters with two +1/+1 counters on it.', '{W}', ['2', '2']);
  const board = (zone: 'graveyard' | 'hand', lands: number): GameState => scenario([], { defs: [BIRD], p1: { [zone]: ['Test Emberbird'], battlefield: Array(lands).fill('Plains') as string[] }, p2: {} });
  const casts = (s: GameState, zone: 'graveyard' | 'hand') => legal(s, 'p1', 'cast').filter((a) => a.object === find(s, 'Test Emberbird', zone, 'p1'));
  it('is full; the rider is part of the alternative cost', () => {
    expect(full(BIRD)).toBe(true);
    expect(JSON.stringify(BIRD.faces[0]!.abilities)).toContain('"s":"alternativeCost","cost":{"mana":[{"kind":"generic","amount":1},{"kind":"colored","color":"W"}]},"from":"graveyard","name":"alternative","entersWith":[{"kind":"+1/+1","count":2}]');
  });
  it('cast from the graveyard for {1}{W}: it enters with two +1/+1 counters', () => {
    const s0 = board('graveyard', 2);
    const a = casts(s0, 'graveyard');
    expect(a.length).toBe(1);
    const s = resolveAll(drive(act(s0, (a[0] as unknown as { action: Parameters<typeof act>[1] }).action)));
    expect(on(s, 'Test Emberbird')).toBeDefined();
    expect(counters(s, 'Test Emberbird')).toBe(2);
    expect(s.zones.graveyard['p1']!.length).toBe(0);
  });
  it('negative: cast from the hand for its mana cost it enters with no counter', () => {
    const s0 = board('hand', 2);
    const s = resolveAll(drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Emberbird', 'hand', 'p1') })));
    expect(on(s, 'Test Emberbird')).toBeDefined();
    expect(counters(s, 'Test Emberbird')).toBe(0);
  });
  it('negative: from the graveyard the mana cost {W} is not enough (one land), and the alternative cost is not offered for a card in the hand', () => {
    expect(casts(board('graveyard', 1), 'graveyard').length).toBe(0);
    expect(casts(board('hand', 2), 'hand').every((a) => (a as unknown as { action: { method?: string } }).action.method === undefined)).toBe(true);
  });
});

describe('CR 702.33d, 601.2i: "Whenever you cast a kicked spell, you may have ~ deal damage to any target equal to the number of times that spell was kicked."', () => {
  const QUAKE = card('Test Quake', 'Enchantment', 'Whenever you cast a kicked spell, you may have Test Quake deal damage to any target equal to the number of times that spell was kicked.');
  const CUB = card('Test Kicked Cub', 'Creature — Bear', 'Flash\nMultikicker {1}', '{0}', ['2', '2']);
  /** p1 casts the Cub kicked `kicks` times (the answers to "pay the kicker again?"), then the trigger (if any) is answered: yes, target p2. */
  const play = (kicks: number, who: PlayerId = 'p1', useIt = true): GameState => {
    const s0 = scenario([], { defs: [QUAKE, CUB], p1: { battlefield: ['Test Quake', 'Plains', 'Plains', 'Plains'], ...(who === 'p1' ? { hand: ['Test Kicked Cub'] } : {}) }, p2: { battlefield: ['Plains', 'Plains', 'Plains'], ...(who === 'p2' ? { hand: ['Test Kicked Cub'] } : {}) } });
    let s = who === 'p1' ? s0 : pass(s0);
    s = act(s, { type: 'cast', player: who, card: find(s, 'Test Kicked Cub', 'hand', who) });
    let paid = 0;
    for (let i = 0; i < 30 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending;
      if (d.kind === 'yesNo' && d.player === who && s.zones.stack.length <= 1 && !/deal damage/i.test(d.prompt ?? '')) { const yes = paid < kicks; if (yes) paid++; s = answer(s, { kind: 'yesNo', yes }); }
      else if (d.kind === 'chooseNumber') { s = answer(s, { kind: 'chooseNumber', n: kicks }); paid = kicks; }
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) });
      else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
    }
    return resolveAll(s, { yes: [useIt, useIt], targets: [[{ kind: 'player', id: 'p2' }]] });
  };
  it('is full; the amount is the kicks of the cast event\'s spell', () => {
    expect(full(QUAKE)).toBe(true);
    expect(JSON.stringify(QUAKE.faces[0]!.abilities)).toContain('"amount":{"q":"kickCount","of":{"ref":"event","role":"spell"}}');
  });
  it('a spell kicked twice: 2 damage; kicked three times: 3 damage', () => {
    expect(lifeOf(play(2), 'p2')).toBe(18);
    expect(lifeOf(play(3), 'p2')).toBe(17);
  });
  it('negative: a spell that was not kicked does not trigger it; "may": declining deals no damage; an opponent\'s kicked spell does not trigger it', () => {
    expect(lifeOf(play(0), 'p2')).toBe(20);
    expect(lifeOf(play(2, 'p1', false), 'p2')).toBe(20);
    const theirs = play(2, 'p2');
    expect(lifeOf(theirs, 'p2')).toBe(20);
    expect(lifeOf(theirs, 'p1')).toBe(20);
  });
  it('CR 608.2h, 113.7a: the kicked spell is countered while the trigger is on the stack: the trigger still counts its kicks (last known information)', () => {
    const NOPE = card('Test Nope', 'Instant', 'Counter target spell.');
    const s0 = scenario([], { defs: [QUAKE, CUB, NOPE], p1: { battlefield: ['Test Quake', 'Plains', 'Plains', 'Plains'], hand: ['Test Kicked Cub'] }, p2: { hand: ['Test Nope'] } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Kicked Cub', 'hand', 'p1') });
    let paid = 0;
    for (let i = 0; i < 30 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending;
      if (d.kind === 'yesNo') { const yes = paid < 2; if (yes) paid++; s = answer(s, { kind: 'yesNo', yes }); }
      else if (d.kind === 'chooseNumber') { s = answer(s, { kind: 'chooseNumber', n: 2 }); paid = 2; }
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
    }
    expect(s.zones.stack.length).toBe(2); // the Cub and, above it, the trigger
    const cub = s.zones.stack.find((id) => nameOf(s, id) === 'Test Kicked Cub')!;
    s = pass(s); // p1 passes: p2 answers with the counterspell
    s = drive(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Nope', 'hand', 'p2') }), { targets: [[obj(cub)]] });
    s = drive(pass(pass(s))); // the counterspell resolves
    expect(s.zones.graveyard['p1']!.some((id) => nameOf(s, id) === 'Test Kicked Cub')).toBe(true);
    s = resolveAll(s, { yes: [true] });
    expect(lifeOf(s, 'p2')).toBe(18);
  });
  it('negative: "that spell" outside a cast trigger has no reading', () => {
    expect(full(card('Test Aftermath', 'Enchantment', 'When Test Aftermath enters, you may have Test Aftermath deal damage to any target equal to the number of times that spell was kicked.'))).toBe(false);
  });
});

describe('CR 603.8, 603.4: "When a player has no cards in hand, if ~ is an enchantment, it becomes a 4/4 Crocodile creature." / "When an opponent has 10 or less life, ..."', () => {
  const CROC = card('Test Veil', 'Enchantment', 'When a player has no cards in hand, if Test Veil is an enchantment, it becomes a 4/4 Crocodile creature.');
  const JACKAL = card('Test Lurker', 'Enchantment', 'When an opponent has 10 or less life, if Test Lurker is an enchantment, it becomes a 3/2 Jackal creature.');
  const SCROLL = card('Test Scroll', 'Sorcery', 'Draw a card.');
  it('both are full: state triggers with an intervening if', () => {
    expect(full(CROC)).toBe(true);
    expect(full(JACKAL)).toBe(true);
    expect(JSON.stringify(CROC.faces[0]!.abilities)).toContain('"trigger":{"on":[{"ev":"state","cond":{"cond":"compare","left":{"q":"countPlayers","of":{"ref":"each","who":"player"},"sizeIs":{"zone":"hand","op":"<=","n":0}},"op":">=","right":1}}]}');
  });
  it('an opponent with no cards in hand (any player counts): it becomes a 4/4 Crocodile creature and is no longer an enchantment; it does not trigger again', () => {
    const s0 = scenario([], { defs: [CROC, SCROLL], p1: { battlefield: ['Test Veil'], hand: ['Test Scroll', 'Test Scroll'] }, p2: {} });
    const s = resolveAll(drive(pass(s0)));
    expect(types(s, 'Test Veil')).toEqual(['Creature']);
    const c = getChars(s, on(s, 'Test Veil')!);
    expect([Number(c.power), Number(c.toughness), [...c.subtypes]]).toEqual([4, 4, ['Crocodile']]);
    const later = advanceTo(s, 1, 'end');
    expect(later.zones.stack.length).toBe(0);
    expect(types(later, 'Test Veil')).toEqual(['Creature']);
  });
  it('negative: while every player has a card in hand nothing happens', () => {
    const s0 = scenario([], { defs: [CROC, SCROLL], p1: { battlefield: ['Test Veil'], hand: ['Test Scroll'] }, p2: { hand: ['Test Scroll'] } });
    const s = advanceTo(s0, 1, 'end');
    expect(types(s, 'Test Veil')).toEqual(['Enchantment']);
  });
  it('"an opponent has 10 or less life": your own low life does not count, an opponent\'s does', () => {
    const mine = scenario([], { defs: [JACKAL, SCROLL], p1: { battlefield: ['Test Lurker'], hand: ['Test Scroll'] }, p2: { hand: ['Test Scroll'] }, life: 20 });
    mine.players.find((p) => p.id === 'p1')!.life = 5;
    expect(types(advanceTo(resolveAll(drive(pass(mine))), 1, 'end'), 'Test Lurker')).toEqual(['Enchantment']);
    const theirs = scenario([], { defs: [JACKAL, SCROLL], p1: { battlefield: ['Test Lurker'], hand: ['Test Scroll'] }, p2: { hand: ['Test Scroll'] } });
    theirs.players.find((p) => p.id === 'p2')!.life = 10;
    const s = resolveAll(drive(pass(theirs)));
    expect(types(s, 'Test Lurker')).toEqual(['Creature']);
    const c = getChars(s, on(s, 'Test Lurker')!);
    expect([Number(c.power), Number(c.toughness)]).toEqual([3, 2]);
  });
});

describe('CR 611.3a, 613.1f: one static ability, five grants, each as long as its own condition holds', () => {
  const GOLEM = card('Test Totem', 'Artifact Creature — Golem', 'Test Totem has flying as long as you control a Bird, vigilance as long as you control a Knight, reach as long as you control a Spider, menace as long as you control a Rogue, and "{W}: Regenerate Test Totem" as long as you control a Troll.', '{0}', ['4', '4']);
  const of = (sub: string) => card(`Test ${sub}`, `Creature — ${sub}`, '', '{0}', ['1', '1']);
  const defs = [GOLEM, of('Bird'), of('Knight'), of('Spider'), of('Rogue'), of('Troll')];
  const kws = (s: GameState): string[] => ['flying', 'vigilance', 'reach', 'menace'].filter((k) => hasKeyword(getChars(s, on(s, 'Test Totem')!), k));
  const regen = (s: GameState): number => legal(s, 'p1', 'activate').filter((a) => a.object === on(s, 'Test Totem') && a.isMana !== true).length;
  it('is full', () => expect(full(GOLEM)).toBe(true));
  it('each ability follows its own creature type; the quoted ability can be activated only with a Troll', () => {
    const s = scenario([], { defs, p1: { battlefield: ['Test Totem', 'Test Bird', 'Test Spider', 'Plains'] }, p2: {} });
    expect(kws(s)).toEqual(['flying', 'reach']);
    expect(regen(s)).toBe(0);
    const t = scenario([], { defs, p1: { battlefield: ['Test Totem', 'Test Troll', 'Test Rogue', 'Plains'] }, p2: {} });
    expect(kws(t)).toEqual(['menace']);
    expect(regen(t)).toBe(1);
  });
  it('negative: with none of them it has nothing; an opponent\'s Bird does not count', () => {
    const s = scenario([], { defs, p1: { battlefield: ['Test Totem', 'Plains'] }, p2: { battlefield: ['Test Bird', 'Test Troll'] } });
    expect(kws(s)).toEqual([]);
    expect(regen(s)).toBe(0);
  });
});

describe('CR 109.4, 603.4, 613.1b: "At the beginning of your upkeep, if a player controls more creatures than each other player, the player who controls the most creatures gains control of ~."', () => {
  const TUSK = card('Test Tusker', 'Creature — Elephant', 'At the beginning of your upkeep, if a player controls more creatures than each other player, the player who controls the most creatures gains control of Test Tusker.', '{0}', ['3', '4']);
  const defs = [TUSK, BEAR, OGRE];
  /** Four players; p1 controls the Tusker. The game runs to p1's next upkeep (turn 5) and the trigger, if any, resolves. */
  const toUpkeep = (zones: Partial<Record<PlayerId, string[]>>): GameState => {
    const s0 = mpScenario({ defs, zones: { p1: { battlefield: ['Test Tusker', ...(zones['p1'] ?? [])] }, p2: { battlefield: zones['p2'] ?? [] }, p3: { battlefield: zones['p3'] ?? [] }, p4: { battlefield: zones['p4'] ?? [] } } });
    let s = s0;
    for (let i = 0; i < 2000 && !(s.turn.number === 5 && s.turn.step === 'upkeep'); i++) {
      const d = s.pending!;
      if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.min) }); // cleanup discards
      else s = act(s, { type: 'pass', player: d.player });
    }
    expect(s.turn.activePlayer).toBe('p1');
    for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = act(s, { type: 'pass', player: s.pending!.player });
    return s;
  };
  it('is full', () => expect(full(TUSK)).toBe(true));
  it('four players: the one opponent who controls the most creatures gains control of it', () => {
    const s = toUpkeep({ p2: ['Test Bear'], p3: ['Test Bear', 'Test Bear', 'Test Ogre'], p4: ['Test Ogre'] });
    expect(controllerOf(s, 'Test Tusker')).toBe('p3');
  });
  it('you control the most (the Tusker counts): you keep it', () => {
    const s = toUpkeep({ p1: ['Test Bear', 'Test Bear'], p2: ['Test Bear'], p3: ['Test Ogre', 'Test Bear'] });
    expect(controllerOf(s, 'Test Tusker')).toBe('p1');
  });
  it('negative: a tie for the most (no player controls more than each other player): the ability does not trigger and nothing changes', () => {
    const s = toUpkeep({ p2: ['Test Bear', 'Test Bear'], p3: ['Test Ogre', 'Test Bear'] });
    expect(controllerOf(s, 'Test Tusker')).toBe('p1');
    const tied = toUpkeep({ p2: ['Test Bear'] }); // p1: the Tusker, p2: one Bear
    expect(controllerOf(tied, 'Test Tusker')).toBe('p1');
  });
});

describe('CR 701.26a, 701.3d, 608.2b: "Choose two target creatures. Tap those creatures, then unattach all Equipment from them."', () => {
  const FLASH = card('Test Glare', 'Instant', 'Choose two target creatures. Tap those creatures, then unattach all Equipment from them.');
  const BLADE = card('Test Blade', 'Artifact — Equipment', 'Equipped creature gets +1/+1.\nEquip {1}');
  const CHARM = card('Test Charm', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.');
  const defs = [FLASH, BLADE, CHARM, BEAR, OGRE];
  const board = (): GameState => {
    let s = scenario([], { defs, p1: { hand: ['Test Glare', 'Test Charm'], battlefield: ['Test Bear', 'Test Blade'] }, p2: { battlefield: ['Test Ogre', 'Test Blade', 'Test Bear'] } });
    const bear = s.zones.battlefield.find((id) => nameOf(s, id) === 'Test Bear' && s.objects[id]!.controller === 'p1')!;
    s = resolveAll(drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Charm', 'hand', 'p1') }), { targets: [[obj(bear)]] })); // the Aura is cast onto p1's Bear
    const attach = (what: ObjectId, to: ObjectId): void => { s.objects[what]!.attachedTo = to; };
    const mine = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
    const theirs = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2');
    const pick = (ids: ObjectId[], n: string): ObjectId => ids.find((id) => nameOf(s, id) === n)!;
    attach(pick(mine, 'Test Blade'), pick(mine, 'Test Bear'));
    attach(pick(theirs, 'Test Blade'), pick(theirs, 'Test Bear')); // the untargeted Bear keeps its Blade
    return s;
  };
  it('is full', () => expect(full(FLASH)).toBe(true));
  it('both targets are tapped; the Equipment on a target is unattached and stays on the battlefield; an Aura stays attached; Equipment on another creature stays', () => {
    const s0 = board();
    const myBear = s0.zones.battlefield.find((id) => nameOf(s0, id) === 'Test Bear' && s0.objects[id]!.controller === 'p1')!;
    const ogre = on(s0, 'Test Ogre')!;
    const s = resolveAll(drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Glare', 'hand', 'p1') }), { targets: [[obj(myBear), obj(ogre)]] }));
    expect(s.objects[myBear]!.tapped).toBe(true);
    expect(s.objects[ogre]!.tapped).toBe(true);
    const blades = s.zones.battlefield.filter((id) => nameOf(s, id) === 'Test Blade');
    expect(blades.length).toBe(2);
    expect(blades.map((id) => s.objects[id]!.attachedTo === undefined).sort()).toEqual([false, true]);
    expect(s.objects[blades.find((id) => s.objects[id]!.controller === 'p1')!]!.attachedTo).toBeUndefined();
    const charm = on(s, 'Test Charm')!;
    expect(s.objects[charm]!.attachedTo).toBe(myBear);
    const theirBear = s.zones.battlefield.find((id) => nameOf(s, id) === 'Test Bear' && s.objects[id]!.controller === 'p2')!;
    expect(s.objects[theirBear]!.tapped).toBe(false);
  });
  it('negative: one target is not enough (two target creatures)', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Glare'], battlefield: ['Test Bear'] }, p2: {} });
    expect(legal(s0, 'p1', 'cast').length).toBe(0);
  });
});
