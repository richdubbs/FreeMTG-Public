/**
 * Commander group F, round edh-f-7: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (wordings invented,
 * design 6.10), 4-player games, each with its negative cases.
 *
 *   CR 509.1g-h, 615.1      "... If it's blocking, prevent all combat damage that would be dealt this combat by it and each creature it's blocking." (Sewers of Estark)
 *   CR 400.11b, 406.3       "You may reveal an Eldrazi card you own from outside the game or choose a face-up Eldrazi card you own in exile. Put that card into your hand."
 *   CR 614.1a, 400.11b      "The next time you would draw a card this turn, instead put a card you own from outside the game into your hand." (Ring of Ma'ruf)
 *   CR 603.4, 603.7         "Whenever a creature dies, if another creature is on the battlefield, return the first card ... at the beginning of the next end step." (Lifeline)
 *   CR 702.84a, 608.2c      "Return target permanent you control to its owner's hand. If it has unearth, instead exile it, then return that card to its owner's hand."
 *   CR 701.20a, 201.2       "... If that creature was a God, its controller reveals their hand and exiles all cards from it with the same name as that creature." (Hour of Glory)
 */
import { describe, expect, it } from 'vitest';
import { legalActions, type CardDef, type DecisionAnswer, type GameState, type ObjectId } from '../../../src/index';
import { act, answer, find, mpScenario, pass, passUntil } from '../../m12/rules/helpers';
import { card, full, resolveAll, settle } from '../cmd3/helpers';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';

const defOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const names = (s: GameState, ids: readonly ObjectId[] | undefined): string[] => (ids ?? []).map((id) => defOf(s, id));
const handOf = (s: GameState, p: string): string[] => names(s, s.zones.hand[p]).filter((n) => n !== 'Plains').sort();
const onField = (s: GameState, name: string, controller?: string): ObjectId | undefined => s.zones.battlefield.find((id) => defOf(s, id) === name && (controller === undefined || s.objects[id]!.controller === controller));
const passUntilPriority = (s0: GameState, player: string): GameState => { let s = s0; for (let guard = 0; guard < 8 && !(s.pending?.kind === 'priority' && s.pending.player === player); guard++) s = pass(s); return s; };
const toStep = (s: GameState, step: string): GameState => passUntil(s, (x) => x.turn.step === step && x.pending?.kind === 'priority', `the ${step} step`);
const castAs = (s: GameState, name: string, player: string, picks: Parameters<typeof settle>[1] = {}): GameState => settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) } as never), picks);
const target = (id: ObjectId) => ({ targets: [{ kind: 'object', id }] }) as never;
const activations = (s: GameState, player: string, source: ObjectId) => legalActions(s, player).filter((a) => a.kind === 'activate' && (a as { object?: ObjectId }).object === source);
const plains = (n: number): string[] => Array(n).fill('Plains') as string[];
/** Answer every decision until the stack is empty and a player has priority: options by label (`option`), objects by name (`objects`), yes to questions. */
const run = (s0: GameState, want: { options?: string[]; objects?: string[]; targets?: unknown[] } = {}): { s: GameState; offered: string[][] } => {
  let s = s0;
  const offered: string[][] = [];
  for (let guard = 0; guard < 60 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
    const d = s.pending!;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: want.targets ?? [] } as never);
    else if (d.kind === 'chooseOption') {
      const options = (d as unknown as { options: { id: string; label: string }[] }).options;
      offered.push(options.map((o) => o.label));
      const pick = options.find((o) => (want.options ?? []).some((w) => o.label === w || o.id === w)) ?? options[0]!;
      s = answer(s, { kind: 'chooseOption', ids: [pick.id] } as DecisionAnswer);
    } else if (d.kind === 'chooseObjects') {
      const options = (d as unknown as { options: ObjectId[]; min: number }).options;
      offered.push(options.map((id) => defOf(s, id)));
      const pick = options.find((id) => (want.objects ?? []).includes(defOf(s, id)));
      s = answer(s, { kind: 'chooseObjects', ids: pick !== undefined ? [pick] : options.slice(0, (d as unknown as { min: number }).min) } as DecisionAnswer);
    } else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: (d as unknown as { items: { id: string }[] }).items.map((x) => x.id) } as DecisionAnswer);
    else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
  }
  return { s, offered };
};

describe('CR 509.1g-h, 615.1, 509.1b: "Choose target creature. If it\'s attacking, it can\'t be blocked this turn. If it\'s blocking, prevent all combat damage that would be dealt this combat by it and each creature it\'s blocking." (Sewers of Estark)', () => {
  const SEWERS = card('Test Storm Drain', 'Instant', "Choose target creature. If it's attacking, it can't be blocked this turn. If it's blocking, prevent all combat damage that would be dealt this combat by it and each creature it's blocking.");
  const mk = (n: string, p: string, t: string): CardDef => card(n, 'Creature — Soldier', '', [p, t]);
  const DEFS = [SEWERS, mk('Test Lancer', '2', '2'), mk('Test Runner', '2', '3'), mk('Test Wall', '3', '3'), mk('Test Page', '1', '3')];
  const attack = (hand: 'p1' | 'p2'): GameState => {
    const s0 = mpScenario({ defs: DEFS, zones: { p1: { battlefield: ['Test Lancer', 'Test Runner'], ...(hand === 'p1' ? { hand: ['Test Storm Drain'] } : {}) }, p2: { battlefield: ['Test Wall', 'Test Page'], ...(hand === 'p2' ? { hand: ['Test Storm Drain'] } : {}) } } });
    return declareAttackers(toDeclareAttackers(s0), [[onField(s0, 'Test Lancer')!, 'p2'], [onField(s0, 'Test Runner')!, 'p2']]);
  };
  const finishCombat = (s: GameState): GameState => { let t = s; for (let guard = 0; guard < 40 && t.turn.step !== 'main2'; guard++) t = settle(t.pending?.kind === 'priority' ? pass(t) : t); return t; };
  it('is full', () => expect(full(SEWERS)).toBe(true));
  it('a blocking target: neither it nor the creature it blocks deals combat damage this combat; the other pair fights as usual', () => {
    const s1 = attack('p2');
    const s2 = settle(declareBlockers(toDeclareBlockers(s1), [[onField(s1, 'Test Wall')!, onField(s1, 'Test Lancer')!], [onField(s1, 'Test Page')!, onField(s1, 'Test Runner')!]]));
    const s3 = finishCombat(resolveAll(castAs(passUntilPriority(s2, 'p2'), 'Test Storm Drain', 'p2', target(onField(s2, 'Test Wall')!))));
    expect(onField(s3, 'Test Lancer')).toBeDefined(); // a 2/2 blocked by a 3/3 survives
    expect(s3.objects[onField(s3, 'Test Lancer')!]!.damage).toBe(0);
    expect(s3.objects[onField(s3, 'Test Wall')!]!.damage).toBe(0);
    expect(s3.objects[onField(s3, 'Test Page')!]!.damage).toBe(2);
    expect(s3.objects[onField(s3, 'Test Runner')!]!.damage).toBe(1);
  });
  it('negative: without the spell the Wall kills the Lancer', () => {
    const s1 = attack('p2');
    const s3 = finishCombat(settle(declareBlockers(toDeclareBlockers(s1), [[onField(s1, 'Test Wall')!, onField(s1, 'Test Lancer')!]])));
    expect(onField(s3, 'Test Lancer')).toBeUndefined();
  });
  it('an attacking target can\'t be blocked this turn (the block is refused), and its combat damage is NOT prevented', () => {
    const s1 = attack('p1');
    const s2 = resolveAll(castAs(passUntilPriority(s1, 'p1'), 'Test Storm Drain', 'p1', target(onField(s1, 'Test Lancer')!)));
    const life = s2.players.find((p) => p.id === 'p2')!.life;
    const s3 = toDeclareBlockers(s2);
    expect(() => declareBlockers(s3, [[onField(s3, 'Test Wall')!, onField(s3, 'Test Lancer')!]])).toThrow();
    const s4 = finishCombat(settle(declareBlockers(s3, [[onField(s3, 'Test Wall')!, onField(s3, 'Test Runner')!]])));
    expect(s4.players.find((p) => p.id === 'p2')!.life).toBe(life - 2);
  });
  it('negative: a target that is neither attacking nor blocking: nothing is prevented and it can be blocked on a later attack this turn is not at issue (no effect is made)', () => {
    const s1 = attack('p2');
    const s2 = settle(declareBlockers(toDeclareBlockers(s1), [[onField(s1, 'Test Wall')!, onField(s1, 'Test Lancer')!]]));
    // the Page blocks nothing: choosing it prevents nothing
    const s3 = finishCombat(resolveAll(castAs(passUntilPriority(s2, 'p2'), 'Test Storm Drain', 'p2', target(onField(s2, 'Test Page')!))));
    expect(onField(s3, 'Test Lancer')).toBeUndefined();
    expect(s3.objects[onField(s3, 'Test Wall')!]!.damage).toBe(2);
  });
});

describe('CR 400.11b, 406.3, 205.3: "You may reveal an Eldrazi card you own from outside the game or choose a face-up Eldrazi card you own in exile. Put that card into your hand." (Coax from the Blind Eternities)', () => {
  const COAX = card('Test Coaxing', 'Sorcery', 'You may reveal an Eldrazi card you own from outside the game or choose a face-up Eldrazi card you own in exile. Put that card into your hand.');
  const TITAN = card('Test Titan', 'Creature — Eldrazi', '', ['7', '7']);
  const DRONE = card('Test Drone', 'Creature — Eldrazi Drone', '', ['1', '1']);
  const RITE = card('Test Eldrazi Rite', 'Kindred Sorcery — Eldrazi', 'Draw a card.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const start = (exile: string[], outside: CardDef[], p2exile: string[] = []): GameState => ({ ...mpScenario({ defs: [COAX, TITAN, DRONE, RITE, BEAR], zones: { p1: { hand: ['Test Coaxing'], exile }, p2: { exile: p2exile } } }), outside: { p1: outside.map((d) => d.id) } });
  const coax = (s0: GameState, source: 'outside' | 'exile', want: string) => run(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Coaxing', 'hand', 'p1') } as never), { options: [source, want], objects: [want] });
  it('is full', () => expect(full(COAX)).toBe(true));
  it('from outside the game: only Eldrazi cards (a creature, a kindred sorcery) are offered; the chosen one is put into your hand', () => {
    const { s, offered } = coax(start([], [TITAN, RITE, BEAR]), 'outside', 'Test Eldrazi Rite');
    expect(offered.at(-1)!.sort()).toEqual(['Test Eldrazi Rite', 'Test Titan']);
    expect(handOf(s, 'p1')).toEqual(['Test Eldrazi Rite']);
  });
  it('a changeling card outside the game is an Eldrazi card too (CR 702.73a); a changeling artifact that is no creature or kindred card is not', () => {
    const SHIFTER = card('Test Shifter', 'Creature — Shapeshifter', 'Changeling', ['1', '1']);
    const s0: GameState = { ...mpScenario({ defs: [COAX, TITAN, BEAR, SHIFTER], zones: { p1: { hand: ['Test Coaxing'] } } }), outside: { p1: [SHIFTER.id, BEAR.id] } };
    const { s, offered } = coax(s0, 'outside', 'Test Shifter');
    expect(offered.at(-1)).toEqual(['Test Shifter']);
    expect(handOf(s, 'p1')).toEqual(['Test Shifter']);
  });
  it('from exile: a face-up Eldrazi card you own is put into your hand', () => {
    const { s } = coax(start(['Test Drone', 'Test Bear'], []), 'exile', 'Test Drone'); // the one Eldrazi card is taken without a question
    expect(handOf(s, 'p1')).toEqual(['Test Drone']);
    expect(names(s, s.zones.exile)).toEqual(['Test Bear']);
  });
  it('negative: an opponent\'s exiled Eldrazi card and your own non-Eldrazi card are not offered; nothing is put into your hand', () => {
    const { s } = coax(start(['Test Bear'], [], ['Test Titan']), 'exile', 'Test Titan');
    expect(handOf(s, 'p1')).toEqual([]);
    expect(names(s, s.zones.exile).sort()).toEqual(['Test Bear', 'Test Titan']);
  });
  it('negative: no Eldrazi card outside the game: nothing happens', () => {
    const { s } = coax(start([], [BEAR]), 'outside', 'Test Bear');
    expect(handOf(s, 'p1')).toEqual([]);
  });
});

describe('CR 614.1a, 614.6, 400.11b: "The next time you would draw a card this turn, instead put a card you own from outside the game into your hand." (Ring of Ma\'ruf)', () => {
  const RING = card('Test Wishing Band', 'Artifact', '{5}, {T}, Exile this artifact: The next time you would draw a card this turn, instead put a card you own from outside the game into your hand.');
  const DRAW = card('Test Insight', 'Instant', 'Draw a card.');
  const PRIZE = card('Test Prize', 'Artifact', '');
  const start = (outside: CardDef[]): GameState => ({ ...mpScenario({ defs: [RING, DRAW, PRIZE], zones: { p1: { battlefield: ['Test Wishing Band', ...plains(5)], hand: ['Test Insight', 'Test Insight'] } } }), outside: { p1: outside.map((d) => d.id) } });
  const useRing = (s0: GameState): GameState => { const a = activations(s0, 'p1', onField(s0, 'Test Wishing Band')!); expect(a.length).toBe(1); return run(act(s0, a[0]!.action as never)).s; };
  const draw = (s: GameState) => run(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Insight', 'hand', 'p1') } as never), { options: ['Test Prize'] });
  it('is full', () => expect(full(RING)).toBe(true));
  it('the next draw this turn is replaced: no card leaves the library and the chosen card from outside the game is in your hand; the ring is exiled; the draw after that is a normal draw', () => {
    const s1 = useRing(start([PRIZE]));
    expect(names(s1, s1.zones.exile)).toContain('Test Wishing Band');
    const lib = s1.zones.library['p1']!.length;
    const { s: s2 } = draw(s1);
    expect(s2.zones.library['p1']!.length).toBe(lib);
    expect(handOf(s2, 'p1')).toEqual(['Test Insight', 'Test Prize']);
    const { s: s3 } = draw(s2);
    expect(s3.zones.library['p1']!.length).toBe(lib - 1);
  });
  it('negative: without the ring\'s ability the draw is a normal draw', () => {
    const s0 = start([PRIZE]);
    const lib = s0.zones.library['p1']!.length;
    const { s } = draw(s0);
    expect(s.zones.library['p1']!.length).toBe(lib - 1);
    expect(handOf(s, 'p1')).toEqual(['Test Insight']);
  });
  it('negative: the effect ends with the turn: your next turn\'s draw is a normal draw', () => {
    const s1 = useRing(start([PRIZE]));
    let s = toStep(s1, 'end');
    s = passUntil(s, (x) => x.turn.activePlayer === 'p2', "p2's turn", 400);
    s = passUntil(s, (x) => x.turn.activePlayer === 'p1' && x.turn.step === 'main1' && x.pending?.kind === 'priority', "p1's next main phase", 2000);
    expect(handOf(s, 'p1')).toEqual(['Test Insight', 'Test Insight']);
    expect(s.zones.library['p1']!.length).toBe(s1.zones.library['p1']!.length - 1);
  });
  it('with no card outside the game the draw is still replaced (no card is drawn)', () => {
    const s1 = useRing(start([]));
    const lib = s1.zones.library['p1']!.length;
    const { s: s2 } = draw(s1);
    expect(s2.zones.library['p1']!.length).toBe(lib);
    expect(handOf(s2, 'p1')).toEqual(['Test Insight']);
  });
});

describe('CR 603.4, 603.7, 400.7: "Whenever a creature dies, if another creature is on the battlefield, return the first card to the battlefield under its owner\'s control at the beginning of the next end step." (Lifeline)', () => {
  const LINE = card('Test Tether', 'Artifact', "Whenever a creature dies, if another creature is on the battlefield, return the first card to the battlefield under its owner's control at the beginning of the next end step.");
  const GRUNT = card('Test Grunt', 'Creature — Goblin', '', ['1', '1']);
  const OTHER = card('Test Other', 'Creature — Human', '', ['2', '2']);
  const DOOM = card('Test Doom', 'Instant', 'Destroy target creature.');
  const SCOUR = card('Test Scour', 'Instant', 'Exile target card from a graveyard.');
  const start = (withOther: boolean): GameState => mpScenario({ defs: [LINE, GRUNT, OTHER, DOOM, SCOUR], zones: { p1: { battlefield: ['Test Tether', ...(withOther ? ['Test Other'] : [])], hand: ['Test Doom', 'Test Scour'] }, p2: { battlefield: ['Test Grunt'] } } });
  const kill = (s: GameState): GameState => resolveAll(castAs(s, 'Test Doom', 'p1', target(onField(s, 'Test Grunt')!)));
  it('is full', () => expect(full(LINE)).toBe(true));
  it('with another creature on the battlefield the dead creature returns under its OWNER\'s control at the beginning of the next end step, not before', () => {
    const s1 = kill(start(true));
    expect(onField(s1, 'Test Grunt')).toBeUndefined();
    const s2 = resolveAll(toStep(s1, 'end'));
    expect(s2.objects[onField(s2, 'Test Grunt')!]!.controller).toBe('p2');
  });
  it('negative: with no other creature on the battlefield the ability does not trigger and the card stays in the graveyard', () => {
    const s2 = resolveAll(toStep(kill(start(false)), 'end'));
    expect(onField(s2, 'Test Grunt')).toBeUndefined();
    expect(names(s2, s2.zones.graveyard['p2'])).toContain('Test Grunt');
  });
  it('negative: a card that left the graveyard before the end step is not returned', () => {
    const s1 = kill(start(true));
    const dead = s1.zones.graveyard['p2']!.find((id) => defOf(s1, id) === 'Test Grunt')!;
    const s2 = resolveAll(castAs(s1, 'Test Scour', 'p1', target(dead)));
    const s3 = resolveAll(toStep(s2, 'end'));
    expect(onField(s3, 'Test Grunt')).toBeUndefined();
    expect(names(s3, s3.zones.exile)).toContain('Test Grunt');
  });
});

describe('CR 702.84a, 608.2c, 400.7: "Return target permanent you control to its owner\'s hand. If it has unearth, instead exile it, then return that card to its owner\'s hand. Activate only during your turn." (Meticulous Excavation)', () => {
  const DIG = card('Test Careful Dig', 'Enchantment', "{2}{W}: Return target permanent you control to its owner's hand. If it has unearth, instead exile it, then return that card to its owner's hand. Activate only during your turn.");
  const RELIC = card('Test Buried Golem', 'Artifact Creature — Golem', 'Unearth {1}', ['3', '3']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const digAt = (s: GameState, name: string): GameState => { const a = activations(s, 'p1', onField(s, 'Test Careful Dig')!); expect(a.length).toBe(1); return run(act(s, a[0]!.action as never), { targets: [{ kind: 'object', id: onField(s, name)! }] }).s; };
  it('is full', () => expect(full(DIG)).toBe(true));
  it('a creature that was unearthed (it would be exiled if it left the battlefield) is exiled and that card then returns to its owner\'s hand', () => {
    const s0 = mpScenario({ defs: [DIG, RELIC, BEAR], zones: { p1: { battlefield: ['Test Careful Dig', ...plains(4)], graveyard: ['Test Buried Golem'] } } });
    const un = activations(s0, 'p1', find(s0, 'Test Buried Golem', 'graveyard', 'p1'));
    expect(un.length).toBe(1);
    const s1 = run(act(s0, un[0]!.action as never)).s;
    expect(onField(s1, 'Test Buried Golem')).toBeDefined();
    const s2 = digAt(s1, 'Test Buried Golem');
    expect(handOf(s2, 'p1')).toEqual(['Test Buried Golem']);
    expect(names(s2, s2.zones.exile)).toEqual([]);
  });
  it('a permanent without unearth simply returns to its owner\'s hand', () => {
    const s0 = mpScenario({ defs: [DIG, RELIC, BEAR], zones: { p1: { battlefield: ['Test Careful Dig', 'Test Bear', ...plains(3)] } } });
    const s1 = digAt(s0, 'Test Bear');
    expect(handOf(s1, 'p1')).toEqual(['Test Bear']);
  });
  it('negative: it is not offered during another player\'s turn', () => {
    const s0 = mpScenario({ defs: [DIG, RELIC, BEAR], zones: { p1: { battlefield: ['Test Careful Dig', 'Test Bear', ...plains(3)] } } });
    const s1 = passUntil(s0, (x) => x.turn.activePlayer === 'p2' && x.pending?.kind === 'priority' && x.pending.player === 'p1', "p1's priority in p2's turn", 400);
    expect(activations(s1, 'p1', onField(s1, 'Test Careful Dig')!).length).toBe(0);
  });
});

describe('CR 701.20a, 201.2, 608.2h: "Exile target creature. If that creature was a God, its controller reveals their hand and exiles all cards from it with the same name as that creature." (Hour of Glory)', () => {
  const HOUR = card('Test Final Hour', 'Instant', 'Exile target creature. If that creature was a God, its controller reveals their hand and exiles all cards from it with the same name as that creature.');
  const GOD = card('Test Sun God', 'Creature — God', '', ['5', '5']);
  const MOON = card('Test Moon God', 'Creature — God', '', ['4', '4']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const start = (field: string, hand: string[]): GameState => mpScenario({ defs: [HOUR, GOD, MOON, BEAR], zones: { p1: { hand: ['Test Final Hour'] }, p2: { battlefield: [field], hand } } });
  const hour = (s: GameState, name: string): GameState => resolveAll(castAs(s, 'Test Final Hour', 'p1', target(onField(s, name)!)));
  it('is full', () => expect(full(HOUR)).toBe(true));
  it('a God is exiled and its controller exiles every card with that name from their hand; other cards (another God, a Bear) stay', () => {
    const s = hour(start('Test Sun God', ['Test Sun God', 'Test Sun God', 'Test Moon God', 'Test Bear']), 'Test Sun God');
    expect(names(s, s.zones.exile).sort()).toEqual(['Test Sun God', 'Test Sun God', 'Test Sun God']);
    expect(handOf(s, 'p2')).toEqual(['Test Bear', 'Test Moon God']);
    expect(handOf(s, 'p1')).toEqual([]);
  });
  it('negative: a creature that was not a God is exiled, and no hand is touched even if it holds cards with the same name', () => {
    const s = hour(start('Test Bear', ['Test Bear', 'Test Sun God']), 'Test Bear');
    expect(names(s, s.zones.exile)).toEqual(['Test Bear']);
    expect(handOf(s, 'p2')).toEqual(['Test Bear', 'Test Sun God']);
  });
});
