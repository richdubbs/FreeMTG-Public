/**
 * Round edh-e-71 (Commander group E, less-played cards): the behaviour it added, played through the engine with synthetic cards (invented names), compiled by the
 * game's default compiler.
 *
 *   CR 701.13a, 118.3, 602.2b  "{0}, Exile the top three cards of your library: ..." (Arc-Slogger, Whirling Catapult, Seasoned Tactician): the top cards go to exile as the cost is paid;
 *                              a library with fewer cards can't pay it
 *   CR 601.2a, 702.34a         "Counter target spell cast from a graveyard." (Laquatus's Disdain): a flashback spell is a legal target, a spell cast from a hand is not
 *   CR 122.1, 608.2d           "Remove up to four charge counters from target noncreature artifact." (Gremlin Mine): up to four, never more than there are
 *   CR 406.1, 702.34a          "Target player exiles all cards with flashback from their graveyard." (Tombfire): only that player's cards that have flashback
 *   CR 701.20a, 701.9a         "Target player reveals their hand and discards all <subtype> cards." (Trapfinder's Trick): only cards of that subtype
 *   CR 122.1, 604.1, 613.4c    "As long as there is exactly N tide counters on ~, all blue creatures get ..." (Tidal Influence): only with exactly that many counters
 *   CR 120.1, 120.3, 122.1     "put a +1/+1 counter on ~ for each 1 damage dealt to you this turn" (Discordant Spirit): one per point of damage dealt to you
 *   CR 118.3, 406.1, 602.2b    "{T}, Exile two cards from your graveyard and this creature: ..." (Zombie Assassin): both parts are paid or the ability can't be activated
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, advanceTo, answer, find, findAll, life, pass, reject, scenario, zoneNames } from '../../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; colors?: string[] } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}),
  } as OracleCard);
}
function settle(s0: GameState, target: { kind: 'player' | 'object'; id: string } = { kind: 'player', id: 'p2' }): GameState {
  let s = s0;
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 60; guard++) {
    const p = s.pending as unknown as { kind: string; options: string[]; min: number };
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: (p as unknown as { max: number }).max } as never);
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [target] } as never);
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
const resolveAll = (s0: GameState, target?: { kind: 'player' | 'object'; id: string }): GameState => {
  let s = settle(s0, target);
  for (let guard = 0; s.zones.stack.length > 0 && guard < 40; guard++) s = settle(s.pending?.kind === 'priority' ? pass(s) : s, target);
  return s;
};
const activate = (s: GameState, name: string, player: 'p1' | 'p2' = 'p1', ability = 'p:0:0') => ({ type: 'activate', player, source: find(s, name, 'battlefield', player), ability }) as never;
const exileNames = (s: GameState): string[] => s.zones.exile.map((id) => s.defs[s.objects[id]!.defId]!.name);
const names = (s: GameState, zone: 'hand' | 'graveyard' | 'library', p: 'p1' | 'p2'): string[] => zoneNames(s, zone, p);
const stats = (s: GameState, id: ObjectId): [number, number] => { const c = getChars(s, id)!; return [Number(c.power), Number(c.toughness)]; };
/** The library holds the named cards on top of the deck the scenario adds; `short` cuts the library down to exactly those cards. */
const shortLibrary = (s: GameState, n: number): GameState => { const t = structuredClone(s); t.zones.library['p1'] = t.zones.library['p1']!.slice(0, n); return t; };

const A = ['Test Card A', 'Test Card B', 'Test Card C', 'Test Card D', 'Test Card E'];
const PLAIN = A.map((n) => card(n, 'Artifact', ''));
const EXILER = card('Test Exiler', 'Artifact', '{0}, Exile the top three cards of your library: You gain 2 life.');
const DISDAIN = card('Test Disdain', 'Instant', 'Counter target spell cast from a graveyard.\nDraw a card.');
const FLASH = card('Test Flash Gain', 'Instant', 'Flashback {0}\nYou gain 3 life.');
const HANDGAIN = card('Test Hand Gain', 'Instant', 'You gain 4 life.');
const MINE = card('Test Mine', 'Artifact', '{0}, {T}, Sacrifice this artifact: Remove up to four charge counters from target noncreature artifact.');
const BATTERY = card('Test Battery', 'Artifact', '');
const TOMB = card('Test Pyre', 'Sorcery', 'Target player exiles all cards with flashback from their graveyard.');
const TRICK = card('Test Peek', 'Sorcery', 'Target player reveals their hand and discards all Trap cards.');
const TRAPCARD = card('Test Snare', 'Instant — Trap', 'You gain 1 life.');
const OTHERCARD = card('Test Plain Spell', 'Instant', 'You gain 1 life.');
const TIDE = card('Test Tide', 'Enchantment', 'As long as there are exactly two tide counters on this enchantment, all blue creatures get -2/-0.\nAs long as there is exactly one tide counter on this enchantment, all blue creatures get +3/+0.');
const BLUE = card('Test Blue Bear', 'Creature — Bear', '', { pt: ['2', '2'], colors: ['U'], cost: '{U}' });
const RED = card('Test Red Bear', 'Creature — Bear', '', { pt: ['2', '2'], colors: ['R'], cost: '{R}' });
const SPIRIT = card('Test Grudge', 'Creature — Spirit', "At the beginning of each end step, if it's an opponent's turn, put a +1/+1 counter on this creature for each 1 damage dealt to you this turn.", { pt: ['1', '1'] });
const ASSASSIN = card('Test Reaper', 'Creature — Zombie', '{T}, Exile two cards from your graveyard and this creature: You gain 5 life.', { pt: ['1', '1'] });
const DEFS = [...PLAIN, EXILER, DISDAIN, FLASH, HANDGAIN, MINE, BATTERY, TOMB, TRICK, TRAPCARD, OTHERCARD, TIDE, BLUE, RED, SPIRIT, ASSASSIN];

describe('edh-e-71: the cards are fully automated', () => {
  it('compile as full', () => { for (const c of [EXILER, DISDAIN, MINE, TOMB, TRICK, TIDE, SPIRIT, ASSASSIN]) expect(c.automation.level, c.name).toBe('full'); });
});

describe('CR 701.13a, 118.3, 602.2b: "Exile the top three cards of your library" as a cost', () => {
  it('exiles exactly the top three cards, face up, as the cost is paid; then the effect resolves', () => {
    let s = scenario([], { defs: DEFS, p1: { battlefield: ['Test Exiler'], library: A } });
    const before = life(s, 'p1');
    const size = s.zones.library['p1']!.length;
    s = resolveAll(act(s, activate(s, 'Test Exiler')));
    expect(s.zones.library['p1']!.length).toBe(size - 3);
    expect(names(s, 'library', 'p1').slice(0, 2)).toEqual(['Test Card D', 'Test Card E']);
    expect(exileNames(s)).toEqual(['Test Card A', 'Test Card B', 'Test Card C']);
    expect(life(s, 'p1')).toBe(before + 2);
  });
  it('negative: with fewer than three cards in the library the ability can not be activated, and nothing is exiled', () => {
    const s = shortLibrary(scenario([], { defs: DEFS, p1: { battlefield: ['Test Exiler'], library: ['Test Card A', 'Test Card B'] } }), 2);
    reject(s, activate(s, 'Test Exiler'));
    expect(names(s, 'library', 'p1')).toEqual(['Test Card A', 'Test Card B']);
  });
});

describe('CR 601.2a, 702.34a: "Counter target spell cast from a graveyard"', () => {
  const start = (): GameState => scenario([], { defs: DEFS, p1: { hand: ['Test Disdain', 'Test Hand Gain'], graveyard: ['Test Flash Gain'] }, p2: {} });
  it('counters a spell cast with flashback (a spell cast from a graveyard), then you draw a card', () => {
    let s = start();
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Flash Gain', 'graveyard', 'p1'), method: 'flashback' } as never);
    s = settle(s);
    const spell = s.zones.stack[0]!;
    const lifeBefore = life(s, 'p1');
    const handBefore = names(s, 'hand', 'p1').length;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Disdain', 'hand', 'p1') });
    s = resolveAll(s, { kind: 'object', id: spell });
    expect(life(s, 'p1')).toBe(lifeBefore); // the flashback spell was countered: no 3 life
    expect(names(s, 'hand', 'p1').length).toBe(handBefore - 1 + 1); // Test Disdain cast, one card drawn
    expect(exileNames(s)).toContain('Test Flash Gain'); // a flashback spell that leaves the stack is exiled
  });
  it('negative: a spell cast from a hand is not a legal target', () => {
    let s = start();
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Hand Gain', 'hand', 'p1') });
    s = settle(s);
    reject(s, { type: 'cast', player: 'p1', card: find(s, 'Test Disdain', 'hand', 'p1') });
  });
});

describe('CR 122.1, 608.2d: "Remove up to four charge counters from target noncreature artifact"', () => {
  const play = (charges: number): GameState => {
    let s = scenario([], { defs: DEFS, p1: { battlefield: ['Test Mine', { name: 'Test Battery', counters: { charge: charges } }] } });
    const battery = find(s, 'Test Battery', 'battlefield', 'p1');
    s = resolveAll(act(s, activate(s, 'Test Mine')), { kind: 'object', id: battery });
    return s;
  };
  it('removes four of six charge counters', () => { const s = play(6); expect(s.objects[find(s, 'Test Battery', 'battlefield', 'p1')]!.counters['charge']).toBe(2); });
  it('removes all of two (never more than there are)', () => { const s = play(2); expect(s.objects[find(s, 'Test Battery', 'battlefield', 'p1')]!.counters['charge'] ?? 0).toBe(0); });
});

describe('CR 406.1, 702.34a: "Target player exiles all cards with flashback from their graveyard"', () => {
  it('exiles only the target player\'s cards that have flashback; their other cards and your own graveyard stay', () => {
    let s = scenario([], { defs: DEFS, p1: { hand: ['Test Pyre'], graveyard: ['Test Flash Gain'] }, p2: { graveyard: ['Test Flash Gain', 'Test Plain Spell'] } });
    s = resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Pyre', 'hand', 'p1') }), { kind: 'player', id: 'p2' });
    expect(names(s, 'graveyard', 'p2')).toEqual(['Test Plain Spell']);
    expect(exileNames(s)).toEqual(['Test Flash Gain']);
    expect(names(s, 'graveyard', 'p1')).toContain('Test Flash Gain');
  });
});

describe('CR 701.20a, 701.9a: "Target player reveals their hand and discards all Trap cards"', () => {
  it('discards only the Trap cards of the target player\'s hand', () => {
    let s = scenario([], { defs: DEFS, p1: { hand: ['Test Peek'] }, p2: { hand: ['Test Snare', 'Test Plain Spell', 'Test Snare'] } });
    s = resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Peek', 'hand', 'p1') }), { kind: 'player', id: 'p2' });
    expect(names(s, 'hand', 'p2')).toEqual(['Test Plain Spell']);
    expect(names(s, 'graveyard', 'p2').sort()).toEqual(['Test Snare', 'Test Snare']);
  });
});

describe('CR 122.1, 604.1, 613.4c: "As long as there is exactly N tide counters on ~, all blue creatures get ..."', () => {
  const play = (n: number): GameState => scenario([], { defs: DEFS, p1: { battlefield: [{ name: 'Test Tide', counters: { tide: n } }, 'Test Blue Bear', 'Test Red Bear'] } });
  it('exactly one tide counter: +3/+0 to blue creatures only; exactly two: -2/-0; any other number: nothing', () => {
    for (const [n, blue] of [[1, [5, 2]], [2, [0, 2]], [3, [2, 2]], [0, [2, 2]]] as const) {
      const s = play(n);
      expect(stats(s, find(s, 'Test Blue Bear', 'battlefield', 'p1')), `${n} counters`).toEqual(blue);
      expect(stats(s, find(s, 'Test Red Bear', 'battlefield', 'p1')), `${n} counters, red`).toEqual([2, 2]);
    }
  });
});

describe('CR 120.1, 120.3, 122.1: "put a +1/+1 counter on ~ for each 1 damage dealt to you this turn"', () => {
  const burn = card('Test Burn', 'Instant', 'Test Burn deals 3 damage to target player.');
  const play = (damage: boolean, ownTurn = false): number => {
    let s = scenario([], { defs: [...DEFS, burn], p1: { battlefield: ['Test Grudge'], hand: ownTurn && damage ? ['Test Burn'] : [] }, p2: { hand: !ownTurn && damage ? ['Test Burn'] : [] } });
    const spirit = find(s, 'Test Grudge', 'battlefield', 'p1');
    const turn = ownTurn ? 1 : 2;
    s = advanceTo(s, turn, 'main1');
    if (damage) s = resolveAll(act(s, { type: 'cast', player: ownTurn ? 'p1' : 'p2', card: find(s, 'Test Burn', 'hand', ownTurn ? 'p1' : 'p2') }), { kind: 'player', id: ownTurn ? 'p1' : 'p1' });
    s = advanceTo(s, turn, 'end');
    s = resolveAll(s);
    return s.objects[spirit]!.counters['+1/+1'] ?? 0;
  };
  it('at an opponent\'s end step: one counter per point of damage dealt to you', () => { expect(play(true)).toBe(3); });
  it('negative: no damage dealt to you, no counters; damage on your own turn gives none either (the trigger needs an opponent\'s turn)', () => {
    expect(play(false)).toBe(0);
    expect(play(true, true)).toBe(0);
  });
});

describe('CR 118.3, 406.1, 602.2b: "Exile two cards from your graveyard and this creature"', () => {
  it('pays both parts: two graveyard cards and the creature itself; then the effect resolves', () => {
    let s = scenario([], { defs: DEFS, p1: { battlefield: ['Test Reaper'], graveyard: ['Test Card A', 'Test Card B', 'Test Card C'] } });
    const before = life(s, 'p1');
    s = resolveAll(act(s, activate(s, 'Test Reaper')));
    expect(life(s, 'p1')).toBe(before + 5);
    expect(exileNames(s).length).toBe(3);
    expect(exileNames(s)).toContain('Test Reaper');
    expect(names(s, 'graveyard', 'p1').length).toBe(1);
    expect(findAll(s, 'Test Reaper', 'battlefield').length).toBe(0);
  });
  it('negative: with one card in the graveyard the ability can not be activated', () => {
    const s = scenario([], { defs: DEFS, p1: { battlefield: ['Test Reaper'], graveyard: ['Test Card A'] } });
    reject(s, activate(s, 'Test Reaper'));
  });
});
