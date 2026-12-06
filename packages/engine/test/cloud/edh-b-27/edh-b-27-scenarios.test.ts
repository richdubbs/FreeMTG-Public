/**
 * edh-b-27 (Commander group B, round 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the cards' wordings, design 6.10). Scryfall rulings read 2026-11-10 are named at each test; CR cites checked against the 2026-09-25 text.
 *
 *   CR 118.3, 121.1, 602.2b       "{2}, {T}, Discard the last card you drew this turn: Draw a card." (Jandor's Ring)
 *   CR 702.18a, 115.1, 609.4      "Until end of turn, ~ can be the target of spells and abilities controlled by target player as though it didn't have shroud." (Autumn Willow)
 *   CR 107.3c, 602.2b, 402.1      "{X}, {T}: Draw a card. X is the number of cards in an opponent's hand." (Bargaining Table)
 *   CR 702.82a, 702.82b, 205.3m   "When ~ enters, it deals damage to any target equal to twice the number of Goblins it devoured." (Voracious Dragon)
 *   CR 701.8a, 608.2c, 118.12a     "Destroy all Plains. For each land destroyed this way, ~ deals 1 damage to that land's controller unless they pay {2}." (Stench of Evil)
 *   CR 120.10, 603.4, 107.14      "Whenever ~ deals combat damage to a creature, if that creature was dealt excess damage this turn, you get X {E}, where X is that excess damage." (Overclocked Electromancer)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { lifeOf, mpScenario } from '../../m12/rules/helpers';
import { getChars } from '../../../src/rules/characteristics';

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
/** Everyone passes (no attacks, no blocks) until `done`; other decisions are answered with `how`. */
function until(s0: GameState, done: (s: GameState) => boolean, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null = () => null): GameState {
  let s = s0;
  for (let i = 0; i < 600; i++) {
    if (done(s)) return s;
    const d = s.pending;
    if (!d || s.result) throw new Error('the game ended');
    if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (d.kind === 'priority') s = pass(s);
    else s = settle(s, how);
  }
  throw new Error('never reached the state asked for');
}
const target = (kind: 'object' | 'player', id: string): DecisionAnswer => ({ kind: 'chooseTargets', targets: [{ kind, id }] } as DecisionAnswer);
const cast = (s: GameState, name: string, player: PlayerId, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null): GameState =>
  settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), how);

// ---- Voracious Dragon -------------------------------------------------------------------------------------------------------------------------------------------------

const DRAGON = compileCard({ name: 'Test Glutton', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Dragon', oracle_text: 'Flying\nDevour 1\nWhen ~ enters, it deals damage to any target equal to twice the number of Goblins it devoured.', colors: [], keywords: ['Flying', 'Devour'], power: '4', toughness: '4' } as unknown as OracleCard);
const GOBLIN = card('Test Goblin', 'Creature — Goblin', '', { pt: ['1', '1'] });
const GOBLIN_BEAR = card('Test Goblin Bear', 'Creature — Goblin Bear', '', { pt: ['2', '2'] });

describe('CR 702.82a, 702.82b, 205.3m: "When ~ enters, it deals damage to any target equal to twice the number of Goblins it devoured."', () => {
  /** p1 casts the Dragon and devours the creatures named; the trigger targets p2. */
  const play = (eat: string[]): GameState => {
    const s0 = mpScenario({ players: 3, defs: [DRAGON, GOBLIN, GOBLIN_BEAR, BEAR], zones: { p1: { hand: ['Test Glutton'], battlefield: ['Test Goblin', 'Test Goblin Bear', 'Test Bear'] } } });
    let s = cast(s0, 'Test Glutton', 'p1', () => null);
    return resolveAll(s, (d) => {
      if (d.kind === 'chooseObjects') return { kind: 'chooseObjects', ids: eat.map((n) => on(s0, n, 'p1')[0]!) };
      if (d.kind === 'chooseTargets') return target('player', 'p2');
      return null;
    });
  };
  const counters = (s: GameState): number => s.objects[on(s, 'Test Glutton', 'p1')[0]!]!.counters['+1/+1'] ?? 0;
  it('is automated: twice the number of the devoured permanents that were Goblins', () => {
    expect(full(DRAGON)).toBe(true);
    expect(JSON.stringify(DRAGON.faces[0]!.abilities[2])).toContain('"amount":{"q":"math","op":"*","args":[2,{"q":"chosenNumber","link":"devoured","subtype":"Goblin"}]}');
  });
  it('it devours a Goblin, a Goblin Bear and a Bear: three counters, and 4 damage (two Goblins)', () => {
    const s = play(['Test Goblin', 'Test Goblin Bear', 'Test Bear']);
    expect(counters(s)).toBe(3);
    expect(lifeOf(s, 'p2')).toBe(16);
  });
  it('it devours one Goblin: 2 damage', () => {
    const s = play(['Test Goblin']);
    expect(counters(s)).toBe(1);
    expect(lifeOf(s, 'p2')).toBe(18);
  });
  it('the negative cases: it devours only a Bear, or nothing: no damage (the Goblins still on the battlefield do not count)', () => {
    const a = play(['Test Bear']);
    expect(counters(a)).toBe(1);
    expect(lifeOf(a, 'p2')).toBe(20);
    expect(lifeOf(play([]), 'p2')).toBe(20);
  });
});

// ---- Jandor's Ring ----------------------------------------------------------------------------------------------------------------------------------------------------

const RING = card('Test Ring', 'Artifact', '{2}, {T}, Discard the last card you drew this turn: Draw a card.');

describe('CR 118.3, 121.1, 602.2b: "{2}, {T}, Discard the last card you drew this turn: Draw a card."', () => {
  const start = (): GameState => mpScenario({ players: 3, defs: [RING, BEAR], zones: { p1: { hand: ['Test Bear'], battlefield: ['Test Ring', 'Plains', 'Plains'] }, p2: { hand: ['Test Bear'], battlefield: ['Test Ring', 'Plains', 'Plains'] } } });
  const canActivate = (s: GameState, who: PlayerId): boolean => legalActions(s, who).some((a) => a.kind === 'activate' && a.label.includes('Discard the last card'));
  it('is automated: the cost discards the one card that was drawn last this turn', () => {
    expect(full(RING)).toBe(true);
    expect(JSON.stringify(RING.faces[0]!.abilities[0])).toContain('{"kind":"discard","count":1,"filter":{"lastDrawnThisTurn":true}}');
  });
  it('the negative case, Scryfall ruling 2004-10-04: a player who drew no card this turn (p2 during p1\'s turn) cannot pay the cost; the player who drew can', () => {
    const s = pass(start());
    expect(s.pending?.player).toBe('p2');
    expect(s.turn.number).toBe(1);
    expect(canActivate(s, 'p2')).toBe(false);
    expect(canActivate(start(), 'p1')).toBe(true);
  });
  it('after the draw of the turn: the card drawn is discarded (not the other card in hand) and a card is drawn', () => {
    let s = until(start(), (x) => x.turn.number === 2 && x.turn.step === 'main1' && x.pending?.kind === 'priority' && x.pending.player === 'p2');
    expect(canActivate(s, 'p2')).toBe(true);
    const drawn = s.players.find((p) => p.id === 'p2')!.turnStats.drawn!;
    expect(drawn.length).toBe(1);
    s = resolveAll(act(s, { type: 'activate', player: 'p2', source: on(s, 'Test Ring', 'p2')[0]!, ability: 'p:0:0' }), (d) => (d.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: d.options.slice(0, d.min) } : null));
    expect(findAll(s, 'Plains', 'graveyard', 'p2').length).toBe(1);
    expect(findAll(s, 'Test Bear', 'hand', 'p2').length).toBe(1);
    expect(s.zones.hand['p2']!.length).toBe(2);
    expect(s.zones.hand['p2']!.includes(drawn[0]!)).toBe(false);
  });
});

// ---- Autumn Willow ----------------------------------------------------------------------------------------------------------------------------------------------------

const WILLOW = compileCard({ name: 'Test Willow', layout: 'normal', mana_cost: '{0}', type_line: 'Legendary Creature — Avatar', oracle_text: "Shroud\n{0}: Until end of turn, ~ can be the target of spells and abilities controlled by target player as though it didn't have shroud.", colors: [], keywords: ['Shroud'], power: '4', toughness: '4' } as unknown as OracleCard);
const ZAP = card('Test Zap', 'Instant', '~ deals 2 damage to target creature.');

describe('CR 702.18a, 115.1, 609.4: "Until end of turn, ~ can be the target of spells and abilities controlled by target player as though it didn\'t have shroud."', () => {
  const start = (): GameState => mpScenario({ players: 3, defs: [WILLOW, ZAP, BEAR], zones: { p1: { hand: ['Test Zap'], battlefield: ['Test Willow', 'Test Bear'] }, p2: { hand: ['Test Zap'] }, p3: { hand: ['Test Zap'] } } });
  /** The objects `who` may target with the Zap, when `who` has priority. */
  const targetsOf = (s: GameState, who: PlayerId): string[] => {
    const t = act(s, { type: 'cast', player: who, card: find(s, 'Test Zap', 'hand', who) });
    if (t.pending?.kind !== 'chooseTargets') throw new Error(dbg(t));
    return [...t.pending.objects];
  };
  /** p1 activates the ability for `forWhom` and it resolves; then priority is passed until `next` holds it (the stack is empty). */
  const opened = (forWhom: PlayerId, next: PlayerId): GameState => {
    const s0 = start();
    let s = act(s0, { type: 'activate', player: 'p1', source: on(s0, 'Test Willow', 'p1')[0]!, ability: 'p:0:1' });
    s = resolveAll(s, (d) => (d.kind === 'chooseTargets' ? target('player', forWhom) : null));
    for (let i = 0; i < 4 && s.pending?.player !== next; i++) s = pass(s);
    expect(s.pending?.player).toBe(next);
    expect(s.turn.number).toBe(1);
    return s;
  };
  it('is automated: a rule effect until end of turn for the object itself and the spells and abilities of the target player', () => {
    expect(full(WILLOW)).toBe(true);
    expect(JSON.stringify(WILLOW.faces[0]!.abilities[1])).toContain('"effects":[{"s":"rule","rule":"targetableThroughShroud","of":{"is":{"ref":"self"}},"player":{"ref":"target","id":"t0"}}]');
  });
  it('before the ability: nobody can target it (shroud), its own controller included', () => {
    const s = start();
    const willow = on(s, 'Test Willow', 'p1')[0]!;
    expect(targetsOf(s, 'p1')).not.toContain(willow);
    expect(targetsOf(s, 'p1')).toContain(on(s, 'Test Bear', 'p1')[0]!);
  });
  it('after the ability for p2: p2 can target it this turn', () => {
    const s = opened('p2', 'p2');
    expect(targetsOf(s, 'p2')).toContain(on(s, 'Test Willow', 'p1')[0]!);
  });
  it('the negative cases: another player (p3, and its controller p1) still cannot target it', () => {
    expect(targetsOf(opened('p2', 'p3'), 'p3')).not.toContain(on(start(), 'Test Willow', 'p1')[0]!);
    const s = opened('p2', 'p1');
    expect(targetsOf(s, 'p1')).not.toContain(on(s, 'Test Willow', 'p1')[0]!);
  });
  it('CR 113.8, 608.2b: p2\'s ability that targets it stays legal when p2 loses control of the ability\'s source in response (the ability is still controlled by p2)', () => {
    const PINGER = card('Test Pinger', 'Creature — Human', '{0}: ~ deals 1 damage to target creature.', { pt: ['1', '1'] });
    const STEAL = card('Test Steal', 'Instant', 'Gain control of target creature until end of turn.');
    const s0 = mpScenario({ players: 3, defs: [WILLOW, PINGER, STEAL], zones: { p1: { hand: ['Test Steal'], battlefield: ['Test Willow'] }, p2: { battlefield: ['Test Pinger'] } } });
    const willow = on(s0, 'Test Willow', 'p1')[0]!;
    const pinger = on(s0, 'Test Pinger', 'p2')[0]!;
    let s = resolveAll(act(s0, { type: 'activate', player: 'p1', source: willow, ability: 'p:0:1' }), (d) => (d.kind === 'chooseTargets' ? target('player', 'p2') : null));
    for (let i = 0; i < 4 && s.pending?.player !== 'p2'; i++) s = pass(s);
    s = settle(act(s, { type: 'activate', player: 'p2', source: pinger, ability: 'p:0:0' }), (d) => (d.kind === 'chooseTargets' ? target('object', willow) : null));
    for (let i = 0; i < 4 && s.pending?.player !== 'p1'; i++) s = pass(s);
    expect(s.zones.stack.length).toBe(1);
    s = resolveAll(cast(s, 'Test Steal', 'p1', (d) => (d.kind === 'chooseTargets' ? target('object', pinger) : null)));
    expect(s.objects[pinger]!.controller).toBe('p1');
    expect(s.objects[willow]!.damage).toBe(1);
  });
  it('the effect ends with the turn: in the next turn p2 cannot target it', () => {
    let s = opened('p2', 'p2');
    s = until(s, (x) => x.turn.number === 2 && x.turn.step === 'main1' && x.pending?.kind === 'priority' && x.pending.player === 'p2');
    expect(targetsOf(s, 'p2')).not.toContain(on(s, 'Test Willow', 'p1')[0]!);
  });
});

// ---- Bargaining Table -------------------------------------------------------------------------------------------------------------------------------------------------

const TABLE = card('Test Table', 'Artifact', "{X}, {T}: Draw a card. X is the number of cards in an opponent's hand.");

describe('CR 107.3c, 602.2b, 402.1: "{X}, {T}: Draw a card. X is the number of cards in an opponent\'s hand."', () => {
  /** p1 controls the artifact and `lands` Plains; p2 holds one card, p3 three. */
  const start = (lands: number, p2hand = 1): GameState => mpScenario({
    players: 3, defs: [TABLE, BEAR],
    zones: { p1: { battlefield: ['Test Table', ...(Array(lands).fill('Plains') as string[])] }, p2: { hand: Array(p2hand).fill('Test Bear') as string[] }, p3: { hand: ['Test Bear', 'Test Bear', 'Test Bear'] } },
  });
  const canActivate = (s: GameState): boolean => legalActions(s, 'p1').some((a) => a.kind === 'activate' && a.label.includes('Draw a card'));
  /** p1 activates; the opponent asked for (if a choice is offered) is `pick`. Returns the state after it resolved and whether a choice was offered. */
  const activate = (s0: GameState, pick?: PlayerId): { s: GameState; asked: string[] } => {
    let asked: string[] = [];
    const s = resolveAll(act(s0, { type: 'activate', player: 'p1', source: on(s0, 'Test Table', 'p1')[0]!, ability: 'p:0:0' }), (d) => {
      if (d.kind !== 'chooseOption') return null;
      asked = d.options.map((o) => o.id);
      return { kind: 'chooseOption', ids: [pick!] };
    });
    return { s, asked };
  };
  const tappedLands = (s: GameState): number => on(s, 'Plains', 'p1').filter((id) => s.objects[id]!.tapped).length;
  it('is automated: the X of the cost is defined by the text, the hand of an opponent chosen on activation', () => {
    expect(full(TABLE)).toBe(true);
    expect(JSON.stringify(TABLE.faces[0]!.abilities[0])).toContain('"xIs":{"q":"handSize","of":"anOpponent"}');
  });
  it('Scryfall ruling 2004-10-04: an opponent is chosen on announcement (no target); the player with three cards: {3} is paid and a card is drawn', () => {
    const s0 = start(4);
    const before = s0.zones.hand['p1']!.length;
    const { s, asked } = activate(s0, 'p3');
    expect(asked.sort()).toEqual(['p2', 'p3']);
    expect(tappedLands(s)).toBe(3);
    expect(s.zones.hand['p1']!.length).toBe(before + 1);
  });
  it('the player with one card is chosen: {1} is paid', () => {
    expect(tappedLands(activate(start(4), 'p2').s)).toBe(1);
  });
  it('only one opponent\'s hand can be paid for (one land): that opponent, with no choice offered', () => {
    const { s, asked } = activate(start(1));
    expect(asked).toEqual([]);
    expect(tappedLands(s)).toBe(1);
  });
  it('an opponent with no cards in hand: X is 0', () => {
    const s0 = start(0, 0);
    expect(canActivate(s0)).toBe(true);
    const before = s0.zones.hand['p1']!.length;
    expect(activate(s0, 'p2').s.zones.hand['p1']!.length).toBe(before + 1);
  });
  it('the negative case: no land, every opponent holds a card: the ability cannot be activated', () => {
    expect(canActivate(start(0))).toBe(false);
  });
});

// ---- Stench of Evil ---------------------------------------------------------------------------------------------------------------------------------------------------

const STENCH = card('Test Stench', 'Sorcery', "Destroy all Plains. For each land destroyed this way, Test Stench deals 1 damage to that land's controller unless they pay {2}.", { colors: ['B'] });
const HARD_PLAINS = card('Test Hard Plains', 'Land — Plains', 'Indestructible');

describe('CR 701.8a, 608.2c, 118.12a, 120.3: "Destroy all Plains. For each land destroyed this way, ~ deals 1 damage to that land\'s controller unless they pay {2}."', () => {
  const start = (): GameState => mpScenario({
    players: 3, defs: [STENCH, HARD_PLAINS, BEAR], cards: ['Plains', 'Swamp', 'Island'],
    zones: {
      p1: { hand: ['Test Stench'], battlefield: ['Plains', 'Swamp'] },
      p2: { battlefield: ['Plains', 'Plains', 'Test Hard Plains', 'Island', 'Island', 'Test Bear'] },
      p3: { battlefield: ['Swamp', 'Swamp'] },
    },
  });
  /** p1 casts it; each "pay {2}?" is answered by `pays` (asked of the land's controller; `n` counts that player's questions from 1); returns the state and who was asked, in order. */
  const play = (pays: (n: number, who: PlayerId) => boolean): { s: GameState; asked: PlayerId[] } => {
    const s0 = start();
    const asked: PlayerId[] = [];
    const s = resolveAll(cast(s0, 'Test Stench', 'p1', () => null), (d) => {
      if (d.kind !== 'yesNo') return null;
      asked.push(d.player);
      return { kind: 'yesNo', yes: pays(asked.filter((p) => p === d.player).length, d.player) };
    });
    return { s, asked };
  };
  it('is automated: the Plains are destroyed, then one payment or damage for each land among them, by and to the controller it had', () => {
    expect(full(STENCH)).toBe(true);
    const a = JSON.stringify(STENCH.faces[0]!.abilities[0]);
    expect(a).toContain('{"op":"destroy","what":{"ref":"each","filter":{"subtypes":["Plains"]}},"as":"destroyed"}');
    expect(a).toContain('"over":{"ref":"each","filter":{"is":{"ref":"bound","name":"destroyed"},"types":["Land"],"zone":"any"}}');
    expect(a).toContain('"op":"pay","who":{"ref":"controllerOf","object":{"ref":"bound","name":"destroyedLand"}}');
  });
  it('nobody pays: every Plains is destroyed; 1 damage to its controller for each of them (p1 one, p2 two); the indestructible Plains was not destroyed and does not count (the negative case)', () => {
    const { s, asked } = play(() => false);
    expect(on(s, 'Plains').length).toBe(0);
    expect(on(s, 'Test Hard Plains', 'p2').length).toBe(1);
    expect(on(s, 'Swamp').length).toBe(3);
    expect(lifeOf(s, 'p1')).toBe(19);
    expect(lifeOf(s, 'p2')).toBe(18);
    expect(lifeOf(s, 'p3')).toBe(20); // the negative case: a player who controlled no Plains
    expect(asked.filter((p) => p === 'p3').length).toBe(0);
    expect(asked.filter((p) => p === 'p2').length).toBe(2); // once for each land, CR 608.2c
  });
  it('the controller pays {2} for one land and not for the other: 1 damage only (each land is its own payment, CR 118.12a)', () => {
    const { s } = play((n, who) => who === 'p2' && n === 1);
    expect(lifeOf(s, 'p2')).toBe(19);
    expect(on(s, 'Island', 'p2').filter((id) => s.objects[id]!.tapped).length).toBe(2);
  });
  it('a controller who cannot pay {2} (p1: one Swamp left) is dealt the damage', () => {
    const { s } = play(() => true);
    expect(lifeOf(s, 'p1')).toBe(19);
    expect(lifeOf(s, 'p2')).toBe(19); // p2 has {2} once (two Islands, the third land is indestructible Plains: three mana in all, one payment of {2})
  });
});

// ---- Overclocked Electromancer ----------------------------------------------------------------------------------------------------------------------------------------

const SPARK = card('Test Sparker', 'Creature — Lizard Wizard', 'Haste\nWhenever this creature deals combat damage to a creature, if that creature was dealt excess damage this turn, you get X {E}, where X is that excess damage.', { pt: ['4', '4'], colors: ['R'] });
const CUB = card('Test Cub', 'Creature — Bear', '', { pt: ['1', '1'] });
const ROCK = card('Test Rock', 'Creature — Golem', 'Indestructible', { pt: ['1', '2'] });
const energyOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.counters.energy ?? 0;

describe('CR 120.10, 603.4, 107.14: "Whenever ~ deals combat damage to a creature, if that creature was dealt excess damage this turn, you get X {E}, where X is that excess damage."', () => {
  /** p1 attacks p2 with the creature; p2 blocks with `blocker` (or not at all); the game runs to p1's end step. */
  const fight = (blocker: string | null): GameState => {
    let s = mpScenario({ players: 3, defs: [SPARK, CUB, ROCK, BEAR], zones: { p1: { battlefield: ['Test Sparker'] }, p2: { battlefield: ['Test Cub', 'Test Bear', 'Test Rock'] } } });
    const attacker = on(s, 'Test Sparker', 'p1')[0]!;
    for (let i = 0; i < 300 && s.turn.step !== 'end'; i++) {
      const d = s.pending;
      if (!d || s.result) throw new Error('the game ended');
      if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker, defender: 'p2' }] } as DecisionAnswer);
      else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: blocker === null ? [] : [{ blocker: on(s, blocker, 'p2')[0]!, attacker }] } as DecisionAnswer);
      else if (d.kind === 'priority') s = pass(s);
      else s = settle(s, () => null);
    }
    return s;
  };
  it('is automated: the amount is the excess part of the damage the trigger saw', () => {
    expect(full(SPARK)).toBe(true);
    const a = JSON.stringify(SPARK.faces[0]!.abilities);
    expect(a).toContain('"interveningIf":{"cond":"matches","object":{"ref":"event","role":"object"},"filter":{"dealtExcessDamageThisTurn":true}}');
    expect(a).toContain('{"q":"eventExcess"}');
  });
  it('4 combat damage to a 1/1: 3 of it is excess; the creature has died as the ability resolves, the condition is still true of it as it last was: 3 {E}', () => {
    const s = fight('Test Cub');
    expect(on(s, 'Test Cub', 'p2').length).toBe(0);
    expect(energyOf(s, 'p1')).toBe(3);
  });
  it('the negative case: exactly lethal damage (4 to a 2/4) is no excess damage: no {E}', () => {
    const s = fight('Test Bear');
    expect(on(s, 'Test Bear', 'p2').length).toBe(0);
    expect(energyOf(s, 'p1')).toBe(0);
  });
  it('an indestructible 1/2 is dealt 4: 2 excess, 2 {E}; it stays', () => {
    const s = fight('Test Rock');
    expect(on(s, 'Test Rock', 'p2').length).toBe(1);
    expect(energyOf(s, 'p1')).toBe(2);
  });
  it('the negative case: combat damage to a player: no {E}', () => {
    const s = fight(null);
    expect(lifeOf(s, 'p2')).toBe(16);
    expect(energyOf(s, 'p1')).toBe(0);
  });
  it('the negative case, lint: "that excess damage" in a trigger with no excess condition and no excess event stays manual', () => {
    expect(full(card('Test Dud', 'Creature — Lizard', 'Whenever this creature deals combat damage to a creature, you get X {E}, where X is that excess damage.', { pt: ['4', '4'] }))).toBe(false);
    expect(full(card('Test Dud Two', 'Creature — Lizard', 'Whenever this creature attacks, if it was dealt excess damage this turn, you get X {E}, where X is that excess damage.', { pt: ['4', '4'] }))).toBe(false);
  });
});
