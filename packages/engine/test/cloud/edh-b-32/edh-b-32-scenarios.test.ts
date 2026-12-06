/**
 * edh-b-32 (Commander group B, round 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the cards' wordings, design 6.10). Scryfall rulings read 2026-11-10 are named at each test; CR cites checked against the 2026-09-25 text.
 *
 *   CR 120.10, 603.4, 120.1, 400.7   "Whenever a creature or planeswalker an opponent controls is dealt excess damage, if a Giant, Wizard, or spell you controlled dealt damage to it
 *                                     this turn, draw a card." (Aegar, the Freezing Flame)
 *   CR 119.3, 608.2c, 118.12a        "Whenever you lose life, for each 1 life you lost, sacrifice a permanent other than ~ unless you discard a card." (Oath of Lim-Dul)
 *   CR 705.1, 109.4, 115.1           "If you lose the flip, ~ deals damage to you equal to the number of creatures that opponent or that planeswalker's controller controls." (Goblin Lyre)
 *   CR 603.8, 108.3, 701.21a         "When a player other than ~'s owner controls it, that player sacrifices it. If the player does, ~ deals 7 damage to the player." (Bronze Bombshell)
 *   CR 118.3, 112.1, 400.7          "Exile an instant or sorcery spell you control: Put two +1/+1 counters on ~." (Nivmagus Elemental)
 *   CR 120.1, 603.4, 104.3e          "Whenever ~ deals damage to a player, if it has dealt 10 or more damage to that player this turn, they lose the game." (Vessel of the All-Consuming)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { lifeOf, mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; colors?: string[]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [...(/^Enchant /.test(text) ? ['Enchant'] : []), ...(/^Soulbond/.test(text) ? ['Soulbond'] : [])], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who?: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => who === undefined || s.objects[id]!.controller === who);
const dbg = (s: GameState): string => JSON.stringify(s.pending).slice(0, 700);

const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '4'] });

/** Answer every decision that is not a priority with `how` (costs are paid automatically, an order is kept) until a priority decision or the end of the answers. */
function settle(s0: GameState, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null): GameState {
  let s = s0;
  for (let i = 0; i < 40 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
    if (d.kind === 'order') { s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) }); continue; }
    const a = how(d, s);
    if (a === null) throw new Error(`unexpected decision: ${dbg(s)}`);
    s = answer(s, a);
  }
  return s;
}
/** Everyone passes until the stack is empty; decisions on the way are answered with `how`. */
function resolveAll(s0: GameState, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null = () => null): GameState {
  let s = settle(s0, how);
  for (let i = 0; i < 60 && s.zones.stack.length > 0 && !s.result; i++) s = settle(pass(s), how);
  return s;
}
const target = (kind: 'object' | 'player', id: string): DecisionAnswer => ({ kind: 'chooseTargets', targets: [{ kind, id }] } as DecisionAnswer);
const cast = (s: GameState, name: string, player: PlayerId, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null): GameState =>
  settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), how);

// ---- Aegar, the Freezing Flame ----------------------------------------------------------------------------------------------------------------------------------------

const FLAME = card('Test Flame', 'Legendary Creature — Giant Wizard', 'Whenever a creature or planeswalker an opponent controls is dealt excess damage, if a Giant, Wizard, or spell you controlled dealt damage to it this turn, draw a card.', { pt: ['3', '3'], colors: ['U', 'R'] });
const ZAP3 = card('Test Zap', 'Instant', 'Test Zap deals 3 damage to target creature.', { colors: ['R'] });
const ZAP2 = card('Test Spark', 'Instant', 'Test Spark deals 2 damage to target creature.', { colors: ['R'] });
const GIANT_PINGER = card('Test Hurler', 'Creature — Giant', '{T}: This creature deals 3 damage to target creature.', { pt: ['1', '5'] });
const ELF_PINGER = card('Test Archer', 'Creature — Elf', '{T}: This creature deals 3 damage to target creature.', { pt: ['1', '5'] });
const OX = card('Test Ox', 'Creature — Ox', '', { pt: ['4', '4'] });
const handOf = (s: GameState, p: PlayerId): number => s.zones.hand[p]!.length;

describe('CR 120.10, 603.4, 120.1, 400.7: "Whenever a creature or planeswalker an opponent controls is dealt excess damage, if a Giant, Wizard, or spell you controlled dealt damage to it this turn, draw a card."', () => {
  const start = (): GameState => mpScenario({
    players: 3, defs: [FLAME, ZAP3, ZAP2, GIANT_PINGER, ELF_PINGER, OX, BEAR],
    zones: {
      p1: { hand: ['Test Zap', 'Test Spark'], battlefield: ['Test Flame', 'Test Hurler', 'Test Archer', 'Test Bear'], library: ['Test Bear', 'Test Bear', 'Test Bear'] },
      p2: { hand: ['Test Zap'], battlefield: ['Test Bear', 'Test Ox'], library: ['Test Bear', 'Test Bear'] },
      p3: { hand: ['Test Zap'], battlefield: ['Test Bear'], library: ['Test Bear', 'Test Bear'] },
    },
  });
  const at = (s0: GameState, name: string, who: PlayerId) => (d: NonNullable<GameState['pending']>): DecisionAnswer | null => (d.kind === 'chooseTargets' ? target('object', on(s0, name, who)[0]!) : null);
  it('is automated: a trigger on excess damage with the history of the damaged permanent as its condition', () => {
    expect(full(FLAME)).toBe(true);
    const a = JSON.stringify(FLAME.faces[0]!.abilities[0]);
    expect(a).toContain('"on":[{"ev":"damage","recipient":{"object":{"types":["Creature","Planeswalker"],"controller":"opponent"}},"excess":true}]');
    expect(a).toContain('"interveningIf":{"cond":"matches","object":{"ref":"event","role":"object"},"filter":{"dealtDamageThisTurnBy":{"anyOf":[{"subtypes":["Giant","Wizard"]},{"stackKind":"spell"}],"controller":"you"}}}');
  });
  it('your spell deals 3 damage to an opponent\'s 2/4: nothing is excess, no card (the negative case); your second spell deals 2 more: 1 excess, one card', () => {
    const s0 = start();
    let s = resolveAll(cast(s0, 'Test Zap', 'p1', at(s0, 'Test Bear', 'p2')));
    expect(handOf(s, 'p1')).toBe(handOf(s0, 'p1') - 1); // 3 damage to a 2/4: no excess damage, no card (the spell left the hand)
    s = resolveAll(cast(s, 'Test Spark', 'p1', at(s0, 'Test Bear', 'p2')));
    expect(on(s, 'Test Bear', 'p2').length).toBe(0);
    expect(handOf(s, 'p1')).toBe(handOf(s0, 'p1') - 1); // 2 more damage with 3 marked: 1 excess; the second spell left the hand and a card was drawn
  });
  it('Scryfall ruling 2021-02-05: a Giant you control deals 3 damage to a 4/4, then a creature that is no Giant deals the excess damage: one card', () => {
    const s0 = start();
    let s = resolveAll(act(s0, { type: 'activate', player: 'p1', source: on(s0, 'Test Hurler', 'p1')[0]!, ability: 'p:0:0' }), at(s0, 'Test Ox', 'p2'));
    expect(handOf(s, 'p1')).toBe(handOf(s0, 'p1')); // 3 damage to a 4/4: no excess
    s = resolveAll(act(s, { type: 'activate', player: 'p1', source: on(s0, 'Test Archer', 'p1')[0]!, ability: 'p:0:0' }), at(s0, 'Test Ox', 'p2'));
    // Scryfall ruling 2021-02-05: it does not matter which source deals the excess damage: the Elf does (3 more, 2 excess), the Giant dealt damage to it earlier this turn
    expect(on(s, 'Test Ox', 'p2').length).toBe(0);
    expect(handOf(s, 'p1')).toBe(handOf(s0, 'p1') + 1);
  });
  it('the negative case: excess damage from a creature you control that is no Giant or Wizard, with no other damage this turn: no card', () => {
    const s0 = start();
    const s = resolveAll(act(s0, { type: 'activate', player: 'p1', source: on(s0, 'Test Archer', 'p1')[0]!, ability: 'p:0:0' }), at(s0, 'Test Bear', 'p3'));
    expect(on(s, 'Test Bear', 'p3').length).toBe(1); // 3 damage to a 2/4
    expect(handOf(s, 'p1')).toBe(handOf(s0, 'p1'));
  });
  it('the negative case: excess damage to a creature you control: no card', () => {
    const s0 = start();
    let s = resolveAll(cast(s0, 'Test Zap', 'p1', at(s0, 'Test Bear', 'p1')));
    s = resolveAll(cast(s, 'Test Spark', 'p1', at(s0, 'Test Bear', 'p1')));
    expect(on(s, 'Test Bear', 'p1').length).toBe(0);
    expect(handOf(s, 'p1')).toBe(handOf(s0, 'p1') - 2);
  });
});

// ---- Hidetsugu Consumes All // Vessel of the All-Consuming ------------------------------------------------------------------------------------------------------------

const VESSEL = card('Test Vessel', 'Creature — Ogre Shaman', '{0}: This creature deals 5 damage to target player.\nWhenever this creature deals damage to a player, if it has dealt 10 or more damage to that player this turn, they lose the game.', { pt: ['3', '3'] });
const OTHER5 = card('Test Other', 'Creature — Ogre', '{0}: This creature deals 5 damage to target player.', { pt: ['3', '3'] });
const lost = (s: GameState, p: PlayerId): boolean => s.players.find((x) => x.id === p)!.hasLost;

describe('CR 120.1, 603.4, 104.3e: "Whenever ~ deals damage to a player, if it has dealt 10 or more damage to that player this turn, they lose the game."', () => {
  const start = (): GameState => mpScenario({ players: 3, defs: [VESSEL, OTHER5], zones: { p1: { battlefield: ['Test Vessel', 'Test Other'] } } });
  const hit = (s: GameState, source: string, who: PlayerId): GameState =>
    resolveAll(act(s, { type: 'activate', player: 'p1', source: on(s, source, 'p1')[0]!, ability: 'p:0:0' }), (d) => (d.kind === 'chooseTargets' ? target('player', who) : null));
  it('is automated: the damage this turn from the source of the event to the player of the event, added up, at least 10', () => {
    expect(full(VESSEL)).toBe(true);
    expect(JSON.stringify(VESSEL.faces[0]!.abilities[1])).toContain('"interveningIf":{"cond":"compare","left":{"q":"happenedCount","event":{"ev":"damage","source":{"is":{"ref":"event","role":"source"}},"recipient":{"player":{"ref":"event","role":"recipient"}}},"scope":"turn","sum":"amount"},"op":">=","right":10}');
  });
  it('5 damage: nothing; 5 more to the same player: that player loses the game (at 10 life)', () => {
    let s = hit(start(), 'Test Vessel', 'p2');
    expect(lifeOf(s, 'p2')).toBe(15);
    expect(lost(s, 'p2')).toBe(false);
    s = hit(s, 'Test Vessel', 'p2');
    expect(lost(s, 'p2')).toBe(true);
    expect(lost(s, 'p3')).toBe(false);
  });
  it('the negative case: 5 damage to each of two players: neither was dealt 10 by it', () => {
    let s = hit(start(), 'Test Vessel', 'p2');
    s = hit(s, 'Test Vessel', 'p3');
    expect(lost(s, 'p2')).toBe(false);
    expect(lost(s, 'p3')).toBe(false);
  });
  it('the negative case: 5 damage from another source and 5 from it: it has dealt only 5', () => {
    let s = hit(start(), 'Test Other', 'p2');
    s = hit(s, 'Test Vessel', 'p2');
    expect(lifeOf(s, 'p2')).toBe(10);
    expect(lost(s, 'p2')).toBe(false);
  });
});

// ---- Oath of Lim-Dul --------------------------------------------------------------------------------------------------------------------------------------------------

const OATH = card('Test Oath', 'Enchantment', 'Whenever you lose life, for each 1 life you lost, sacrifice a permanent other than this enchantment unless you discard a card.');
const DRAIN = card('Test Drain', 'Instant', 'Target player loses 2 life.');

describe('CR 119.3, 608.2c, 118.12a: "Whenever you lose life, for each 1 life you lost, sacrifice a permanent other than ~ unless you discard a card."', () => {
  const start = (hand: string[]): GameState => mpScenario({ players: 3, defs: [OATH, DRAIN, BEAR], zones: { p1: { battlefield: ['Test Oath', 'Test Bear', 'Test Bear'] , hand }, p2: { hand: ['Test Drain'], battlefield: ['Test Bear'] } } });
  const drain = (s0: GameState, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null): GameState => {
    let s = s0;
    for (let i = 0; i < 4 && s.pending?.player !== 'p2'; i++) s = pass(s);
    return resolveAll(cast(s, 'Test Drain', 'p2', (d) => (d.kind === 'chooseTargets' ? target('player', 'p1') : how(d, s))), how);
  };
  /** p2 makes p1 lose 2 life; each "discard a card?" is answered from `pays` in order; every choice of objects takes the first one offered. */
  const play = (hand: string[], pays: boolean[]): { s: GameState; asked: number } => {
    let asked = 0;
    const s = drain(start(hand), (d) => {
      if (d.kind === 'yesNo') { asked++; return { kind: 'yesNo', yes: pays.shift() ?? false }; }
      if (d.kind === 'chooseObjects') return { kind: 'chooseObjects', ids: d.options.slice(0, d.min) } as DecisionAnswer;
      return null;
    });
    return { s, asked };
  };
  const permanents = (s: GameState): number => on(s, 'Test Bear', 'p1').length + on(s, 'Test Oath', 'p1').length;
  it('is automated: the instruction once for each 1 life lost, each with its own choice', () => {
    expect(full(OATH)).toBe(true);
    expect(JSON.stringify(OATH.faces[0]!.abilities[0])).toContain('"steps":[{"op":"repeat","times":{"q":"eventAmount"},"do":[{"op":"pay","who":{"ref":"you"},"cost":{"other":[{"kind":"discard","count":1}]},"else":[{"op":"sacrificeChoice","who":{"ref":"you"},"filter":{"other":true},"count":1}]}]}]');
  });
  it('2 life lost, a card discarded for each: two cards discarded, nothing sacrificed', () => {
    const s0 = start(['Test Bear', 'Test Bear']);
    const { s, asked } = play(['Test Bear', 'Test Bear'], [true, true]);
    expect(asked).toBe(2);
    expect(lifeOf(s, 'p1')).toBe(18);
    expect(s.zones.hand.p1!.length).toBe(s0.zones.hand.p1!.length - 2);
    expect(permanents(s)).toBe(3);
  });
  it('a card discarded for the first life and not for the second: one card discarded, one permanent sacrificed (never the enchantment itself)', () => {
    const s0 = start(['Test Bear', 'Test Bear']);
    const { s } = play(['Test Bear', 'Test Bear'], [true, false]);
    expect(s.zones.hand.p1!.length).toBe(s0.zones.hand.p1!.length - 1);
    expect(on(s, 'Test Bear', 'p1').length).toBe(1);
    expect(on(s, 'Test Oath', 'p1').length).toBe(1);
  });
  it('no card discarded: two permanents sacrificed; with only the enchantment left nothing more can be sacrificed', () => {
    const { s } = play(['Test Bear', 'Test Bear'], [false, false]);
    expect(on(s, 'Test Bear', 'p1').length).toBe(0);
    expect(on(s, 'Test Oath', 'p1').length).toBe(1);
  });
  it('the negative case: another player loses life: nothing happens to you', () => {
    const s0 = start(['Test Bear']);
    let s = s0;
    for (let i = 0; i < 4 && s.pending?.player !== 'p2'; i++) s = pass(s);
    s = resolveAll(cast(s, 'Test Drain', 'p2', (d) => (d.kind === 'chooseTargets' ? target('player', 'p3') : null)));
    expect(lifeOf(s, 'p3')).toBe(18);
    expect(permanents(s)).toBe(3);
    expect(s.zones.hand.p1!.length).toBe(s0.zones.hand.p1!.length);
  });
});

// ---- Goblin Lyre ------------------------------------------------------------------------------------------------------------------------------------------------------

const LYRE = card('Test Lyre', 'Artifact', "Sacrifice this artifact: Flip a coin. If you win the flip, this artifact deals damage to target opponent or planeswalker equal to the number of creatures you control. If you lose the flip, this artifact deals damage to you equal to the number of creatures that opponent or that planeswalker's controller controls.");
const WALKER = compileCard({ name: 'Test Walker', layout: 'normal', mana_cost: '{0}', type_line: 'Legendary Planeswalker — Tester', oracle_text: '+1: You gain 1 life.', colors: [], keywords: [], loyalty: '5' } as unknown as OracleCard);

describe('CR 705.1, 109.4, 115.1: "If you lose the flip, ~ deals damage to you equal to the number of creatures that opponent or that planeswalker\'s controller controls."', () => {
  const start = (): GameState => mpScenario({
    players: 3, defs: [LYRE, WALKER, BEAR],
    zones: { p1: { battlefield: ['Test Lyre', 'Test Bear', 'Test Bear', 'Test Bear'] }, p2: { battlefield: ['Test Walker', 'Test Bear', 'Test Bear'] }, p3: { battlefield: ['Test Bear'] } },
    setup: (st) => { st.objects[st.zones.battlefield.find((id) => st.objects[id]!.defId === 'Test Walker')!]!.counters['loyalty'] = 5; },
  });
  /** p1 sacrifices the artifact with `t` as the target and calls the flip `call` (0 or 1: the two sides); the game after the ability resolved. */
  const flip = (t: DecisionAnswer, call: number): GameState => {
    const s0 = start();
    const how = (d: NonNullable<GameState['pending']>): DecisionAnswer | null =>
      d.kind === 'chooseTargets' ? t : d.kind === 'chooseOption' ? { kind: 'chooseOption', ids: [d.options[call]!.id] } : null;
    return resolveAll(act(s0, { type: 'activate', player: 'p1', source: on(s0, 'Test Lyre', 'p1')[0]!, ability: 'p:0:0' }), how);
  };
  it('is automated: the creatures of the target player, or of the controller of the target planeswalker', () => {
    expect(full(LYRE)).toBe(true);
    expect(JSON.stringify(LYRE.faces[0]!.abilities[0])).toContain('"anyOf":[{"controller":{"ref":"target","id":"t0"}},{"controller":{"ref":"controllerOf","object":{"ref":"target","id":"t0"}}}]');
  });
  it('the target is an opponent (two creatures; you control three): one call wins (3 damage to that opponent), the other loses (2 damage to you)', () => {
    const outcomes = [0, 1].map((c) => { const s = flip(target('player', 'p2'), c); return `${lifeOf(s, 'p1')}/${lifeOf(s, 'p2')}`; }).sort();
    expect(outcomes).toEqual(['18/20', '20/17']);
  });
  it('the target is a planeswalker: a win deals 3 damage to it; a loss deals you damage equal to the creatures of its controller (two, not the one of the third player)', () => {
    const s0 = start();
    const walker = on(s0, 'Test Walker', 'p2')[0]!;
    const outcomes = [0, 1].map((c) => { const s = flip(target('object', walker), c); return `${lifeOf(s, 'p1')}/${lifeOf(s, 'p2')}/${s.objects[walker]?.counters?.loyalty ?? '-'}`; }).sort();
    expect(outcomes).toEqual(['18/20/5', '20/20/2']);
  });
  it('the negative case: you cannot target yourself or a creature', () => {
    const s0 = start();
    const s = act(s0, { type: 'activate', player: 'p1', source: on(s0, 'Test Lyre', 'p1')[0]!, ability: 'p:0:0' });
    if (s.pending?.kind !== 'chooseTargets') throw new Error(dbg(s));
    expect(s.pending.players).toEqual(['p2', 'p3']);
    expect(s.pending.objects).toEqual([on(s0, 'Test Walker', 'p2')[0]!]);
  });
});

// ---- Bronze Bombshell -------------------------------------------------------------------------------------------------------------------------------------------------

const BOMB = card('Test Bomb', 'Artifact Creature — Construct', "When a player other than this creature's owner controls it, that player sacrifices it. If the player does, this creature deals 7 damage to the player.", { pt: ['4', '1'] });
const STEAL = card('Test Steal', 'Instant', 'Gain control of target creature.');

describe('CR 603.8, 108.3, 701.21a: "When a player other than ~\'s owner controls it, that player sacrifices it. If the player does, ~ deals 7 damage to the player."', () => {
  const start = (): GameState => mpScenario({ players: 3, defs: [BOMB, STEAL, BEAR], zones: { p1: { battlefield: ['Test Bomb'] }, p2: { hand: ['Test Steal'] }, p3: { hand: ['Test Steal'] } } });
  const toPriorityOf = (s0: GameState, who: PlayerId): GameState => { let s = s0; for (let i = 0; i < 4 && s.pending?.player !== who; i++) s = pass(s); expect(s.pending?.player).toBe(who); return s; };
  const steal = (s: GameState, who: PlayerId, bomb: ObjectId): GameState => settle(act(s, { type: 'cast', player: who, card: find(s, 'Test Steal', 'hand', who) }), (d) => (d.kind === 'chooseTargets' ? target('object', bomb) : null));
  it('is automated: a state trigger; "that player" is the player who controlled it as the ability triggered', () => {
    expect(full(BOMB)).toBe(true);
    const a = JSON.stringify(BOMB.faces[0]!.abilities[0]);
    expect(a).toContain('"trigger":{"on":[{"ev":"state","cond":{"cond":"matches","object":{"ref":"self"},"filter":{"not":{"owner":"you"}}}}]}');
    expect(a).toContain('{"op":"sacrificeChoice","who":{"ref":"event","role":"player"},"filter":{"is":{"ref":"self"}},"count":1,"as":"did"}');
  });
  it('the negative case: its owner controls it: nothing triggers', () => {
    const s = toPriorityOf(start(), 'p2');
    expect(s.zones.stack.length).toBe(0);
    expect(on(s, 'Test Bomb', 'p1').length).toBe(1);
  });
  it('another player gains control of it: that player sacrifices it and is dealt 7 damage; it goes to its owner\'s graveyard', () => {
    const s0 = start();
    const bomb = on(s0, 'Test Bomb', 'p1')[0]!;
    const s = resolveAll(steal(toPriorityOf(s0, 'p2'), 'p2', bomb));
    expect(findAll(s, 'Test Bomb', 'battlefield').length).toBe(0);
    expect(findAll(s, 'Test Bomb', 'graveyard').length).toBe(1);
    expect(lifeOf(s, 'p2')).toBe(13);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('Scryfall rulings 2006-05-01: it changes controllers before the ability resolves: the first player cannot sacrifice it and is dealt no damage; the ability triggers again for the new controller', () => {
    const s0 = start();
    const bomb = on(s0, 'Test Bomb', 'p1')[0]!;
    let s = steal(toPriorityOf(s0, 'p2'), 'p2', bomb);
    // p2's spell resolves; the state trigger (controlled by p2) goes on the stack
    for (let i = 0; i < 6 && s.objects[bomb]!.controller !== 'p2'; i++) s = settle(pass(s), () => null);
    s = toPriorityOf(s, 'p3');
    expect(s.zones.stack.length).toBe(1);
    s = resolveAll(steal(s, 'p3', bomb));
    expect(findAll(s, 'Test Bomb', 'graveyard').length).toBe(1);
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(lifeOf(s, 'p3')).toBe(13);
  });
});

// ---- Nivmagus Elemental -----------------------------------------------------------------------------------------------------------------------------------------------

const NIV = card('Test Eater', 'Creature — Elemental', 'Exile an instant or sorcery spell you control: Put two +1/+1 counters on this creature.', { pt: ['1', '2'] });

describe('CR 118.3, 112.1, 400.7: "Exile an instant or sorcery spell you control: Put two +1/+1 counters on ~."', () => {
  const start = (): GameState => mpScenario({ players: 3, defs: [NIV, ZAP3, BEAR], zones: { p1: { hand: ['Test Zap', 'Test Bear'], battlefield: ['Test Eater'] }, p2: { hand: ['Test Zap'], battlefield: ['Test Bear'] } } });
  const canActivate = (s: GameState): boolean => { try { act(s, { type: 'activate', player: 'p1', source: on(s, 'Test Eater', 'p1')[0]!, ability: 'p:0:0' }); return true; } catch { return false; } };
  const zapBear = (s: GameState, who: PlayerId): GameState => cast(s, 'Test Zap', who, (d) => (d.kind === 'chooseTargets' ? target('object', on(s, 'Test Bear', 'p2')[0]!) : null));
  it('is automated: the cost exiles one spell of the description on the stack that you control', () => {
    expect(full(NIV)).toBe(true);
    expect(JSON.stringify(NIV.faces[0]!.abilities[0])).toContain('"cost":{"other":[{"kind":"exileFrom","zone":"stack","count":1,"filter":{"types":["Instant","Sorcery"],"controller":"you","stackKind":"spell"}}]}');
  });
  it('the negative case: with no spell on the stack the cost cannot be paid', () => {
    expect(canActivate(start())).toBe(false);
  });
  it('Scryfall ruling 2012-10-01: your instant on the stack is exiled from the stack; it does not resolve (the creature it targeted takes no damage); two +1/+1 counters', () => {
    const s0 = start();
    let s = zapBear(s0, 'p1');
    expect(s.zones.stack.length).toBe(1);
    expect(canActivate(s)).toBe(true);
    s = resolveAll(act(s, { type: 'activate', player: 'p1', source: on(s, 'Test Eater', 'p1')[0]!, ability: 'p:0:0' }), (d) => (d.kind === 'chooseObjects' ? ({ kind: 'chooseObjects', ids: d.options.slice(0, 1) } as DecisionAnswer) : null));
    expect(s.zones.stack.length).toBe(0);
    expect(findAll(s, 'Test Zap', 'exile').length).toBe(1);
    expect(findAll(s, 'Test Zap', 'graveyard').length).toBe(0);
    expect(s.objects[on(s, 'Test Bear', 'p2')[0]!]!.damage ?? 0).toBe(0);
    expect(s.objects[on(s, 'Test Eater', 'p1')[0]!]!.counters['+1/+1']).toBe(2);
  });
  it('the negative cases: a spell an opponent controls, and your creature spell, cannot pay the cost', () => {
    let s = start();
    for (let i = 0; i < 4 && s.pending?.player !== 'p2'; i++) s = pass(s);
    s = zapBear(s, 'p2');
    for (let i = 0; i < 4 && s.pending?.player !== 'p1'; i++) s = pass(s);
    expect(s.zones.stack.length).toBe(1);
    expect(canActivate(s)).toBe(false);
    const t = cast(start(), 'Test Bear', 'p1', () => null);
    expect(t.zones.stack.length).toBe(1);
    expect(canActivate(t)).toBe(false);
  });
});
