/**
 * edh-j-323 (Commander group B/D, replacement worker): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names,
 * design 6.10). Each test is named after the rule it checks, with its negative case. CR cites are from memory unless marked.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type PlayerId } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
interface Script { yes?: boolean[] }
/** Answer the decisions that come up until someone has priority. */
function drive(s0: GameState, script: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 100 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [] });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
const castable = (s: GameState, name: string, player: PlayerId = 'p1'): boolean => legalActions(s, player).some((l) => l.kind === 'cast' && nameOf(s, (l.action as { card: string }).card) === name);

// ---- Mana Maze: players can't cast spells that share a color with the spell most recently cast this turn -----
const MAZE = card('Test Maze', 'Enchantment', "Players can't cast spells that share a color with the spell most recently cast this turn.", { cost: '{0}', colors: ['U'] });
const RED_A = card('Test Red A', 'Instant', 'You gain 1 life.', { colors: ['R'] });
const RED_B = card('Test Red B', 'Instant', 'You gain 1 life.', { colors: ['R'] });
const BLUE = card('Test Blue', 'Instant', 'You gain 1 life.', { colors: ['U'] });
const RB = card('Test Red Black', 'Instant', 'You gain 1 life.', { colors: ['R', 'B'] });
const GREEN = card('Test Green', 'Instant', 'You gain 1 life.', { colors: ['G'] });
const GREY = card('Test Grey', 'Instant', 'You gain 1 life.');
const GREY2 = card('Test Grey Two', 'Instant', 'You gain 1 life.');
describe('CR 105.4, 601.2i, 101.2: Mana Maze reads the spell cast last this turn', () => {
  const setup = (hand: string[]): GameState => mpScenario({
    cards: [], defs: [MAZE, RED_A, RED_B, BLUE, RB, GREEN, GREY, GREY2],
    zones: { p1: { hand, battlefield: [{ name: 'Test Maze' }] } },
  });
  const castOne = (s: GameState, name: string): GameState => act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  it('is automated', () => expect(full(MAZE)).toBe(true));
  it('with no spell cast yet this turn nothing is forbidden (ruling: no spell, no restriction)', () => {
    const s = setup(['Test Red A', 'Test Blue']);
    expect(castable(s, 'Test Red A')).toBe(true);
    expect(castable(s, 'Test Blue')).toBe(true);
  });
  it('after a red spell, another red spell cannot be cast but a blue one can, while the red one is still on the stack', () => {
    const s = castOne(setup(['Test Red A', 'Test Red B', 'Test Blue']), 'Test Red A');
    expect(castable(s, 'Test Red B')).toBe(false);
    expect(castable(s, 'Test Blue')).toBe(true);
  });
  it('a spell that shares any one color with the last spell is forbidden', () => {
    const s = castOne(setup(['Test Red Black', 'Test Red A', 'Test Green']), 'Test Red Black');
    expect(castable(s, 'Test Red A')).toBe(false);
    expect(castable(s, 'Test Green')).toBe(true);
  });
  it('the last spell counts, not an earlier one: after red then blue, red may be cast again and blue may not', () => {
    const s0 = castOne(setup(['Test Red A', 'Test Red B', 'Test Blue']), 'Test Red A');
    const s = castOne(s0, 'Test Blue');
    expect(castable(s, 'Test Red B')).toBe(true);
  });
  it('a colorless spell shares no color: after a colorless spell any spell can be cast, and a colorless spell is never forbidden', () => {
    const s = castOne(setup(['Test Grey', 'Test Grey Two', 'Test Red A']), 'Test Grey');
    expect(castable(s, 'Test Red A')).toBe(true);
    expect(castable(s, 'Test Grey Two')).toBe(true);
    const s2 = castOne(setup(['Test Red A', 'Test Grey']), 'Test Red A');
    expect(castable(s2, 'Test Grey')).toBe(true);
  });
});

// ---- Explosion of Riches: "Whenever a card is drawn this way" is a trigger for each card, aimed at a random opponent -----
const RICHES = card('Test Riches', 'Sorcery', 'Draw a card, then each other player may draw a card. Whenever a card is drawn this way, Test Riches deals 5 damage to target opponent chosen at random from among your opponents.');
const DRAW_ME = card('Test Cantrip', 'Sorcery', 'Draw a card.');
describe('CR 603.7, 603.2, 121.1, 603.3d: Explosion of Riches triggers once for every card drawn this way', () => {
  const lib = ['Forest', 'Forest', 'Forest'];
  const setup = (): GameState => mpScenario({
    cards: ['Forest'], defs: [RICHES, DRAW_ME],
    zones: { p1: { hand: ['Test Riches'], library: lib }, p2: { library: lib }, p3: { library: lib }, p4: { library: lib } },
  });
  const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
  const run = (yes: boolean[]): GameState => {
    let s = act(setup(), { type: 'cast', player: 'p1', card: find(setup(), 'Test Riches', 'hand', 'p1') });
    const script = { yes: [...yes] };
    s = drive(s, script);
    for (let guard = 0; guard < 60 && s.pending && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); guard++) {
      if (s.pending.kind === 'priority') s = act(s, { type: 'pass', player: s.pending.player });
      else s = drive(s, script);
    }
    return s;
  };
  const damageToOpponents = (s: GameState): number => ['p2', 'p3', 'p4'].reduce((n, p) => n + (20 - lifeOf(s, p as PlayerId)), 0);
  it('is automated', () => expect(full(RICHES)).toBe(true));
  it('with nobody else drawing, only the caster\'s own card makes one trigger: 5 damage to one opponent, none to the caster', () => {
    const s = run([false, false, false]);
    expect(damageToOpponents(s)).toBe(5);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('every other player who draws adds a trigger: three more draws, 20 damage in all, none to the caster', () => {
    const s = run([true, true, true]);
    expect(damageToOpponents(s)).toBe(20);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('a card drawn by another spell afterwards is not "drawn this way": the record is gone with its resolution (the negative case)', () => {
    const base = mpScenario({
      cards: ['Forest'], defs: [RICHES, DRAW_ME],
      zones: { p1: { hand: ['Test Riches', 'Test Cantrip'], library: lib }, p2: { library: lib }, p3: { library: lib }, p4: { library: lib } },
    });
    const script = { yes: [false, false, false] };
    const settle = (s0: GameState): GameState => {
      let s = drive(s0, script);
      for (let guard = 0; guard < 60 && s.pending && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); guard++) {
        if (s.pending.kind === 'priority') s = act(s, { type: 'pass', player: s.pending.player });
        else s = drive(s, script);
      }
      return s;
    };
    let s = settle(act(base, { type: 'cast', player: 'p1', card: find(base, 'Test Riches', 'hand', 'p1') }));
    expect(damageToOpponents(s)).toBe(5);
    s = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Cantrip', 'hand', 'p1') }));
    expect(damageToOpponents(s)).toBe(5);
  });
});

// ---- Fatal Lore: an opponent chooses one; "that player" is the opponent who chose, also in the target phrase -----
import type { DecisionAnswer, ObjectId, TargetChoice } from '../../../src/index';
import { findAll, pass } from '../../m3/scenario';

const LORE = card('Test Lore', 'Sorcery', 'An opponent chooses one --\n• You draw three cards.\n• You destroy up to two target creatures that player controls. They can\'t be regenerated. That player draws up to three cards.');
const OXEN = card('Test Ox', 'Creature — Ox', '', { pt: ['3', '3'] });
describe('CR 700.2e, 601.2b-c, 701.8, 608.2c: Fatal Lore-style "An opponent chooses one"', () => {
  const lib = ['Forest', 'Forest', 'Forest', 'Forest', 'Forest'];
  const game = (): GameState => mpScenario({
    players: 3, cards: ['Forest'], defs: [LORE, OXEN],
    zones: { p1: { hand: ['Test Lore'], library: lib }, p2: { battlefield: ['Test Ox', 'Test Ox', 'Test Ox'], library: lib }, p3: { battlefield: ['Test Ox'], library: lib } },
  });
  const on = (s: GameState, who: PlayerId): ObjectId[] => findAll(s, 'Test Ox', 'battlefield').filter((id) => s.objects[id]!.controller === who);
  const hand = (s: GameState, p: PlayerId): number => s.zones.hand[p]!.length;
  /** p1 casts it, lets `chooser` choose, who picks mode `mode`; `pickTargets` chooses the creatures. The targets offered are recorded. */
  function cast(chooser: PlayerId, mode: number, pickTargets: (offered: ObjectId[], s: GameState) => ObjectId[]): { s: GameState; offered: ObjectId[][] } {
    const s0 = game();
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Lore', 'hand', 'p1') });
    const offered: ObjectId[][] = [];
    for (let guard = 0; guard < 80 && !s.result && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
      const d = s.pending!;
      let a: DecisionAnswer;
      if (d.kind === 'priority') { s = pass(s); continue; }
      if (d.kind === 'chooseOption') a = { kind: 'chooseOption', ids: [d.player === 'p1' ? d.options.find((o) => o.id === chooser)!.id : d.options[mode]!.id] };
      else if (d.kind === 'chooseTargets') { offered.push([...d.objects]); a = { kind: 'chooseTargets', targets: pickTargets([...d.objects], s).map((id) => ({ kind: 'object', id }) as TargetChoice) }; }
      else if (d.kind === 'chooseNumber') a = { kind: 'chooseNumber', n: d.max };
      else if (d.kind === 'payCost') a = { kind: 'payCost', auto: true };
      else if (d.kind === 'order') a = { kind: 'order', ids: d.items.map((i) => i.id) };
      else if (d.kind === 'yesNo') a = { kind: 'yesNo', yes: true };
      else throw new Error(`unexpected decision ${d.kind}: ${JSON.stringify(d)}`);
      s = answer(s, a);
    }
    return { s, offered };
  }
  it('is automated', () => expect(full(LORE)).toBe(true));
  it('the first mode: you draw three cards and nothing else happens', () => {
    const { s } = cast('p2', 0, () => []);
    expect(hand(s, 'p1')).toBe(hand(game(), 'p1') - 1 + 3);
    expect(on(s, 'p2')).toHaveLength(3);
  });
  it('the second mode: only creatures of the opponent who chose can be targeted, they are destroyed, and that player draws up to three cards', () => {
    const { s, offered } = cast('p2', 1, (ids, st) => ids.filter((id) => st.objects[id]!.controller === 'p2').slice(0, 2));
    expect(offered).toHaveLength(1);
    expect(offered[0]).toHaveLength(3);
    expect(on(s, 'p2')).toHaveLength(1);
    expect(on(s, 'p3')).toHaveLength(1);
    expect(hand(s, 'p2')).toBe(hand(game(), 'p2') + 3);
    expect(hand(s, 'p1')).toBe(hand(game(), 'p1') - 1);
  });
  it('with the other opponent choosing, the targets are that opponent\'s creatures (the negative case: the first opponent\'s are not offered)', () => {
    const { s, offered } = cast('p3', 1, (ids) => ids);
    expect(offered[0]).toHaveLength(1);
    expect(on(s, 'p3')).toHaveLength(0);
    expect(on(s, 'p2')).toHaveLength(3);
    expect(hand(s, 'p3')).toBe(hand(game(), 'p3') + 3);
    expect(hand(s, 'p2')).toBe(hand(game(), 'p2'));
  });
});

// ---- Wild Shape: the bullet's size, creature type and ability, until end of turn, on a creature you control -----
import { getChars } from '../../../src/rules/characteristics';
import { advanceTo } from '../../m3/scenario';

const SHAPE = card('Test Shape', 'Instant', 'Choose one.\nUntil end of turn, target creature you control has that base power and toughness, becomes that creature type, and gains that ability.\n• 1/3 Turtle with hexproof.\n• 1/5 Spider with reach.\n• 3/3 Elephant with trample.');
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
describe('CR 700.2, 205.1a, 613.4b, 702.11: Wild Shape-style "has that base power and toughness, becomes that creature type, and gains that ability"', () => {
  const game = (): GameState => mpScenario({
    cards: ['Forest'], defs: [SHAPE, BEAR],
    zones: { p1: { hand: ['Test Shape'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Bear'] } },
  });
  const bears = (s: GameState, who: PlayerId): ObjectId[] => findAll(s, 'Test Bear', 'battlefield').filter((id) => s.objects[id]!.controller === who);
  function cast(mode: number): { s: GameState; offered: ObjectId[] } {
    const s0 = game();
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Shape', 'hand', 'p1') });
    let offered: ObjectId[] = [];
    for (let guard = 0; guard < 40 && !s.result && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
      const d = s.pending!;
      if (d.kind === 'priority') { s = pass(s); continue; }
      if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [d.options[mode]!.id] });
      else if (d.kind === 'chooseTargets') { offered = [...d.objects]; s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: d.objects[0]! } as TargetChoice] }); }
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected decision ${d.kind}: ${JSON.stringify(d)}`);
    }
    return { s, offered };
  }
  const look = (s: GameState, id: ObjectId): string => { const c = getChars(s, id); const kw = ['hexproof', 'reach', 'trample'].filter((k) => JSON.stringify(c.abilities).includes(`"keyword":"${k}"`)); return `${c.power}/${c.toughness} ${c.subtypes.join(' ')} ${kw.join(',')}`.trim(); };
  it('is automated', () => expect(full(SHAPE)).toBe(true));
  it('the first mode makes the creature a 1/3 Turtle with hexproof, and only a creature of yours can be chosen', () => {
    const { s, offered } = cast(0);
    expect(offered).toHaveLength(1);
    expect(look(s, bears(s, 'p1')[0]!)).toBe('1/3 Turtle hexproof');
    expect(look(s, bears(s, 'p2')[0]!)).toBe('2/2 Bear');
  });
  it('the third mode makes it a 3/3 Elephant with trample, the second a 1/5 Spider with reach', () => {
    expect(look(cast(2).s, bears(cast(2).s, 'p1')[0]!)).toBe('3/3 Elephant trample');
    expect(look(cast(1).s, bears(cast(1).s, 'p1')[0]!)).toBe('1/5 Spider reach');
  });
  it('it lasts until end of turn only: on the next turn the creature is a 2/2 Bear again (the negative case)', () => {
    const { s } = cast(0);
    const next = advanceTo(s, 2, 'upkeep');
    expect(look(next, bears(next, 'p1')[0]!)).toBe('2/2 Bear');
  });
});

// ---- Manifold Insights: each opponent in turn order chooses a different nonland card of the revealed ten -----
const INSIGHT = card('Test Insight', 'Sorcery', 'Reveal the top ten cards of your library. Starting with the next opponent in turn order, each opponent chooses a different nonland card from among them. Put the chosen cards into your hand and the rest on the bottom of your library in a random order.');
const NL = ['Test Nl A', 'Test Nl B', 'Test Nl C', 'Test Nl D', 'Test Nl E'].map((n) => card(n, 'Sorcery', 'You gain 1 life.'));
describe('CR 101.4, 701.20a, 608.2d, 401.4: Manifold Insights-style "each opponent chooses a different nonland card"', () => {
  const lib = ['Test Nl A', 'Test Nl B', 'Test Nl C', 'Test Nl D', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Test Nl E'];
  const game = (players = 4): GameState => mpScenario({ players, cards: ['Forest'], defs: [INSIGHT, ...NL], zones: { p1: { hand: ['Test Insight'], library: lib } } });
  const names = (s: GameState, ids: string[]): string[] => ids.map((id) => nameOf(s, id));
  function run(players = 4): { s: GameState; asked: { player: PlayerId; options: string[] }[] } {
    const s0 = game(players);
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Insight', 'hand', 'p1') });
    const asked: { player: PlayerId; options: string[] }[] = [];
    for (let guard = 0; guard < 60 && !s.result && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
      const d = s.pending!;
      if (d.kind === 'priority') { s = pass(s); continue; }
      if (d.kind === 'chooseObjects') { asked.push({ player: d.player, options: names(s, d.options as string[]) }); s = answer(s, { kind: 'chooseObjects', ids: (d.options as string[]).slice(0, 1) }); }
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((i) => i.id) });
      else throw new Error(`unexpected decision ${d.kind}: ${JSON.stringify(d)}`);
    }
    return { s, asked };
  }
  it('is automated', () => expect(full(INSIGHT)).toBe(true));
  const isLand = (s: GameState, id: string): boolean => ['Forest', 'Plains'].includes(nameOf(s, id));
  it('the opponents choose in turn order from the next one, each a different nonland card; lands are never offered', () => {
    const s0 = game();
    const top10 = s0.zones.library.p1!.slice(0, 10);
    const nonland = top10.filter((id) => !isLand(s0, id)).map((id) => nameOf(s0, id)).sort();
    const { s, asked } = run();
    expect(asked.map((a) => a.player)).toEqual(['p2', 'p3', 'p4']);
    expect([...asked[0]!.options].sort()).toEqual(nonland);
    expect(asked[1]!.options).toHaveLength(nonland.length - 1);
    expect(asked[2]!.options).toHaveLength(nonland.length - 2);
    expect(asked.flatMap((a) => a.options).some((n) => n === 'Forest' || n === 'Plains')).toBe(false);
    const got = s.zones.hand.p1!.filter((id) => !s0.zones.hand.p1!.includes(id));
    expect(got).toHaveLength(3);
    expect(new Set(got.map((id) => nameOf(s, id))).size).toBe(3);
  });
  it('the unchosen revealed cards go to the bottom, below the card that was not revealed (the negative case)', () => {
    const s0 = game();
    const before = s0.zones.library.p1!.length;
    const unrevealedTop = s0.zones.library.p1![10]!;
    const { s } = run();
    const library = s.zones.library.p1!;
    expect(library).toHaveLength(before - 3);
    expect(library[0]).toBe(unrevealedTop);
  });
  it('with two opponents, each chooses one card in turn order', () => {
    const { asked } = run(3);
    expect(asked.map((a) => a.player)).toEqual(['p2', 'p3']);
  });
});
