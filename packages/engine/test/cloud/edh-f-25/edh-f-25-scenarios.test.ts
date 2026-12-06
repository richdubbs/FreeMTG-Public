/**
 * Group F, round edh-f-25: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler, in
 * 4-player games (Alice, p1, is the active player of turn 1). Each group has its negative cases. CR cites are from memory (unverified).
 *
 *   CR 603.12, 608.2d, 205.3m   "you may exile another creature card from your graveyard. When you do, put a +1/+1 counter on each creature you control other than this creature
 *                               that shares a creature type with the exiled card." (Resplendent Marshal)
 *   CR 603.12, 608.2d, 101.4    "each player exiles a card from their graveyard. When one or more nonland cards are exiled this way, put that many +1/+1 counters on target
 *                               attacking creature." (Augusta, Order Returned)
 *   CR 110.2, 608.2c, 701.15a   "Target opponent whose turn it is puts target nonlegendary creature card from your graveyard onto the battlefield under their control. It gains
 *                               haste. Goad it. At the beginning of the next end step, exile it." (The Beamtown Bullies)
 */
import { describe, expect, it } from 'vitest';
import { card, find, full } from '../r4-cost/support';
import type { GameState } from '../../../src/index';
import { act as mpAct, answer, mpScenario } from '../../m12/rules/helpers';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';
import { advanceTo } from '../../m3/scenario';
import { getChars } from '../../../src/index';

interface Drive { yes?: boolean; pick?: (s: GameState, options: string[]) => string[]; targets?: { kind: 'object' | 'player'; id: string }[][] }
/** Resolve a four-player stack: yes/no takes `yes` (default yes); a choice of objects takes what `pick` says (the first option otherwise); targets are taken in order. */
function resolve(s0: GameState, d: Drive = {}): GameState {
  let s = s0;
  const targets = [...(d.targets ?? [])];
  for (let i = 0; i < 300 && (s.zones.stack.length > 0 || (s.pending != null && s.pending.kind !== 'priority')); i++) {
    const p = s.pending!;
    if (p.kind === 'priority') { s = mpAct(s, { type: 'pass', player: p.player }); continue; }
    if (p.kind === 'yesNo') { s = answer(s, { kind: 'yesNo', yes: d.yes ?? true }); continue; }
    if (p.kind === 'chooseObjects') { s = answer(s, { kind: 'chooseObjects', ids: d.pick !== undefined ? d.pick(s, p.options) : p.options.slice(0, Math.max(p.min, 1)) }); continue; }
    if (p.kind === 'chooseTargets') { s = answer(s, { kind: 'chooseTargets', targets: (targets.shift() ?? []) as never }); continue; }
    throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const plus = (s: GameState, name: string, p = 'p1'): number[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name && s.objects[id]!.controller === p).map((id) => s.objects[id]!.counters['+1/+1'] ?? 0);
const zoneOf = (s: GameState, name: string): string[] => Object.values(s.objects).filter((o) => o.defId === name).map((o) => o.zone).sort();

describe('CR 603.12, 608.2d, 205.3m: "you may exile another creature card from your graveyard. When you do, put a +1/+1 counter on each creature you control other than this creature that shares a creature type with the exiled card." (Resplendent Marshal)', () => {
  const MARSHAL = card('Test Marshal', 'Creature — Elf Angel', 'When this creature enters or dies, you may exile another creature card from your graveyard. When you do, put a +1/+1 counter on each creature you control other than this creature that shares a creature type with the exiled card.', '{0}', ['3', '3']);
  const SCOUT = card('Test Scout', 'Creature — Elf Scout', '', '{1}', ['1', '1']);
  const DRUID = card('Test Druid', 'Creature — Elf Druid', '', '{1}', ['1', '1']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{1}', ['2', '2']);
  const SMITE = card('Test Smite', 'Instant', 'Destroy target creature.', '{0}');
  const defs = [MARSHAL, SCOUT, DRUID, BEAR, SMITE];
  const enter = (zones: NonNullable<Parameters<typeof mpScenario>[0]>['zones'], d: Drive = {}): GameState => {
    const s0 = mpScenario({ defs, zones });
    return resolve(mpAct(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Marshal', 'hand', 'p1') }), d);
  };
  it('is full: an optional exile of one chosen card and a reflexive trigger that reads it', () => {
    expect(full(MARSHAL)).toBe(true);
    expect(JSON.stringify(MARSHAL.faces)).toContain('"sharesWith":{"with":{"ref":"bound","name":"mustered"},"quality":"creatureType"}');
  });
  it('exiling an Elf card: each other creature you control that is an Elf gets a counter; the Marshal (an Elf itself), a Bear and an opponent\'s Elf get none', () => {
    const s = enter({ p1: { hand: ['Test Marshal'], graveyard: ['Test Scout'], battlefield: ['Test Druid', 'Test Bear'] }, p2: { battlefield: ['Test Druid'] } });
    expect(zoneOf(s, 'Test Scout')).toEqual(['exile']);
    expect([plus(s, 'Test Druid'), plus(s, 'Test Bear'), plus(s, 'Test Marshal'), plus(s, 'Test Druid', 'p2')]).toEqual([[1], [0], [0], [0]]);
  });
  it('negative: you decline, or your graveyard has no creature card: nothing is exiled and no counter is put', () => {
    const no = enter({ p1: { hand: ['Test Marshal'], graveyard: ['Test Scout'], battlefield: ['Test Druid'] } }, { yes: false });
    expect([zoneOf(no, 'Test Scout'), plus(no, 'Test Druid')]).toEqual([['graveyard'], [0]]);
    const none = enter({ p1: { hand: ['Test Marshal'], graveyard: ['Test Smite'], battlefield: ['Test Druid'] } });
    expect([zoneOf(none, 'Test Smite'), plus(none, 'Test Druid')]).toEqual([['graveyard'], [0]]);
  });
  it('the exiled card shares no creature type with your creatures: it is exiled, no counter', () => {
    const s = enter({ p1: { hand: ['Test Marshal'], graveyard: ['Test Bear'], battlefield: ['Test Druid'] } });
    expect([zoneOf(s, 'Test Bear'), plus(s, 'Test Druid')]).toEqual([['exile'], [0]]);
  });
  it('when it dies, "another" leaves out its own card: with only the Marshal in your graveyard nothing is exiled; with an Elf card there too, that card is and the Druid gets a counter', () => {
    const die = (graveyard: string[]): GameState => {
      const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Smite'], graveyard, battlefield: ['Test Marshal', 'Test Druid'] } } });
      const marshal = s0.zones.battlefield.find((id) => s0.objects[id]!.defId === 'Test Marshal')!;
      return resolve(mpAct(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Smite', 'hand', 'p1') }), { targets: [[{ kind: 'object', id: marshal }]] });
    };
    const alone = die([]);
    expect([zoneOf(alone, 'Test Marshal'), plus(alone, 'Test Druid')]).toEqual([['graveyard'], [0]]);
    const withScout = die(['Test Scout']);
    expect([zoneOf(withScout, 'Test Marshal'), zoneOf(withScout, 'Test Scout'), plus(withScout, 'Test Druid')]).toEqual([['graveyard'], ['exile'], [1]]);
  });
});

describe('CR 603.12, 608.2d, 101.4: "each player exiles a card from their graveyard. When one or more nonland cards are exiled this way, put that many +1/+1 counters on target attacking creature." (Augusta, Order Returned)', () => {
  const DEAN = card('Test Dean', 'Creature — Human Cleric', 'Whenever this creature attacks, each player exiles a card from their graveyard. When one or more nonland cards are exiled this way, put that many +1/+1 counters on target attacking creature.', '{0}', ['2', '2']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{1}', ['2', '2']);
  const FIELD = card('Test Field', 'Land', '', '');
  const TRINKET = card('Test Trinket', 'Artifact', '', '{1}');
  const attack = (zones: NonNullable<Parameters<typeof mpScenario>[0]>['zones'], pick?: (s: GameState, o: string[]) => string[]): { s: GameState; offered: string[][] } => {
    const s0 = mpScenario({ defs: [DEAN, BEAR, FIELD, TRINKET], zones });
    const dean = s0.zones.battlefield.find((id) => s0.objects[id]!.defId === 'Test Dean')!;
    const offered: string[][] = [];
    const s = resolve(declareAttackers(toDeclareAttackers(s0), [[dean, 'p2']]), { pick: (t, o) => { offered.push([...new Set(o.map((id) => t.objects[id]!.owner))]); return pick !== undefined ? pick(t, o) : o.slice(0, 1); }, targets: [[{ kind: 'object', id: dean }]] });
    return { s, offered };
  };
  it('is full: a choice for each player among their own cards, then a reflexive trigger counting the nonland cards exiled', () => {
    expect(full(DEAN)).toBe(true);
    expect(JSON.stringify(DEAN.faces)).toContain('"when":{"did":"tithedOut","if":{"cond":"compare","left":{"q":"count","of":{"ref":"each","filter":{"is":{"ref":"bound","name":"tithedOut"},"notTypes":["Land"],"zone":"exile"}}},"op":">=","right":1}}');
  });
  it('three players exile a nonland card and one a land card: three counters on the target attacking creature; each player chose among their own cards only', () => {
    const { s, offered } = attack({ p1: { battlefield: ['Test Dean'], graveyard: ['Test Bear'] }, p2: { graveyard: ['Test Trinket'] }, p3: { graveyard: ['Test Field'] }, p4: { graveyard: ['Test Bear'] } });
    expect(plus(s, 'Test Dean')).toEqual([3]);
    expect(offered.every((owners) => owners.length === 1)).toBe(true);
    expect(Object.values(s.objects).filter((o) => o.zone === 'exile').length).toBe(4);
  });
  it('a player with a land and a nonland card chooses which to exile: with the land chosen it counts nothing', () => {
    const land = (t: GameState, o: string[]): string[] => [o.find((id) => t.objects[id]!.defId === 'Test Field') ?? o[0]!];
    const { s } = attack({ p1: { battlefield: ['Test Dean'], graveyard: ['Test Field', 'Test Bear'] }, p2: { graveyard: ['Test Trinket'] } }, land);
    expect(plus(s, 'Test Dean')).toEqual([1]);
  });
  it('negative: only land cards are exiled, or no graveyard has a card: no reflexive trigger, no counter', () => {
    expect(plus(attack({ p1: { battlefield: ['Test Dean'], graveyard: ['Test Field'] }, p2: { graveyard: ['Test Field'] } }).s, 'Test Dean')).toEqual([0]);
    expect(plus(attack({ p1: { battlefield: ['Test Dean'] } }).s, 'Test Dean')).toEqual([0]);
  });
});

describe('CR 110.2, 608.2c, 701.15a: "Target opponent whose turn it is puts target nonlegendary creature card from your graveyard onto the battlefield under their control. It gains haste. Goad it. At the beginning of the next end step, exile it." (The Beamtown Bullies)', () => {
  const BULLIES = card('Test Bullies', 'Creature — Ogre', '{T}: Target opponent whose turn it is puts target nonlegendary creature card from your graveyard onto the battlefield under their control. It gains haste. Goad it. At the beginning of the next end step, exile it.', '{0}', ['4', '4']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{1}', ['2', '2']);
  const board = (): GameState => mpScenario({ defs: [BULLIES, BEAR], zones: { p1: { battlefield: ['Test Bullies'], graveyard: ['Test Bear'] } } });
  const ids = (s: GameState): { bullies: string; bear: string } => ({ bullies: s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Bullies')!, bear: s.zones.graveyard['p1']!.find((id) => s.objects[id]!.defId === 'Test Bear')! });
  /** Bob's (p2's) first main phase, with priority passed to Alice (p1). */
  const onBobsTurn = (): GameState => { let s = advanceTo(board(), 2, 'main1'); while (s.pending?.kind === 'priority' && s.pending.player !== 'p1') s = mpAct(s, { type: 'pass', player: s.pending.player }); return s; };
  it('is full: the card goes under the control of the targeted player', () => {
    expect(full(BULLIES)).toBe(true);
    expect(JSON.stringify(BULLIES.faces)).toContain('"op":"move","what":{"ref":"target","id":"t1"},"to":{"zone":"battlefield","controller":{"ref":"target","id":"t0"}}');
  });
  it("on an opponent's turn: the card enters under that opponent's control with haste, goaded; it is exiled at the beginning of the next end step", () => {
    const s0 = onBobsTurn();
    expect(s0.turn.activePlayer).toBe('p2');
    const { bullies, bear } = ids(s0);
    let s = resolve(mpAct(s0, { type: 'activate', player: 'p1', source: bullies, ability: 'p:0:0' } as never), { targets: [[{ kind: 'player', id: 'p2' }], [{ kind: 'object', id: bear }]] });
    const entered = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Bear')!;
    expect(s.objects[entered]!.controller).toBe('p2');
    expect(s.objects[entered]!.owner).toBe('p1');
    expect(getChars(s, entered)!.keywords.some((k) => k.keyword === 'haste')).toBe(true);
    expect((s.objects[entered]!.goaded ?? []).map((g) => g.by), 'goaded by you, the controller of the ability').toEqual(['p1']);
    // goaded and with haste, it must attack this turn, and a player other than Alice (CR 701.15b): declaring no attackers is refused
    const atAttack = toDeclareAttackers(s);
    expect(() => answer(atAttack, { kind: 'declareAttackers', attacks: [] })).toThrow();
    s = declareAttackers(atAttack, [[entered, 'p3']]);
    s = advanceTo(s, 2, 'end');
    s = resolve(s);
    expect(zoneOf(s, 'Test Bear')).toEqual(['exile']);
  });
  it('negative: on your own turn no opponent is "whose turn it is": the ability cannot be activated; on Bob\'s turn Carol is no legal target', () => {
    const s0 = board();
    const a = ids(s0);
    expect(() => resolve(mpAct(s0, { type: 'activate', player: 'p1', source: a.bullies, ability: 'p:0:0' } as never), { targets: [[{ kind: 'player', id: 'p2' }], [{ kind: 'object', id: a.bear }]] })).toThrow();
    const s1 = onBobsTurn();
    const b = ids(s1);
    expect(() => resolve(mpAct(s1, { type: 'activate', player: 'p1', source: b.bullies, ability: 'p:0:0' } as never), { targets: [[{ kind: 'player', id: 'p3' }], [{ kind: 'object', id: b.bear }]] })).toThrow();
    // the same activation with Bob as the target is legal (so the refusals above are about the player, not about the test's way of answering)
    expect(() => resolve(mpAct(s1, { type: 'activate', player: 'p1', source: b.bullies, ability: 'p:0:0' } as never), { targets: [[{ kind: 'player', id: 'p2' }], [{ kind: 'object', id: b.bear }]] })).not.toThrow();
  });
});
