/**
 * edh-j-507: played through applyAction with synthetic cards compiled by the default compiler (invented names, design 6.10).
 * "At the beginning of each upkeep, count the number of permanents. If the number is odd, until end of turn, red creatures get +1/+1 and whenever a player taps a Mountain for mana,
 * that player adds an additional {R}. If the number is even, until end of turn, red creatures get -1/-1 and if a player taps a Mountain for mana, that Mountain produces colorless
 * mana instead of any other type." (CR 608.2c, 107.1, 611.2a, 613.4c, 603.7, 106.12, 614.1a)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { activatedAbilities, getChars, type ObjectId } from '../../../src/index';
import { act, advanceTo, find, pool, scenario } from '../../m3/scenario';
import { compileCard, type CardDef, type OracleCard } from '../../../src/index';
import { card, full, settle } from '../cmd3/helpers';

const colored = (name: string, color: string, cost: string): CardDef => compileCard({ name, layout: 'normal', mana_cost: cost, type_line: 'Creature — Bear', oracle_text: '', colors: [color], power: '2', toughness: '2' } as OracleCard);

const TEXT = 'Count the number of permanents. If the number is odd, until end of turn, red creatures get +1/+1 and whenever a player taps a Mountain for mana, that player adds an additional {R}. If the number is even, until end of turn, red creatures get -1/-1 and if a player taps a Mountain for mana, that Mountain produces colorless mana instead of any other type.';
const SPELL = card('Test Parity Surge', 'Instant', TEXT);
const MOON = card('Test Parity Moon', 'Enchantment', `At the beginning of each upkeep, ${TEXT.charAt(0).toLowerCase()}${TEXT.slice(1)}`);
const REDBEAR = colored('Test Red Bear', 'R', '{R}');
const BLUEBEAR = colored('Test Blue Bear', 'U', '{U}');
const MOUNTAIN = card('Test Peak', 'Basic Land — Mountain', '{T}: Add {R}.');
const FOREST = card('Test Grove', 'Basic Land — Forest', '{T}: Add {G}.');
const pt = (s: GameState, id: ObjectId): string => { const c = getChars(s, id)!; return `${c.power}/${c.toughness}`; };
const tap = (s: GameState, name: string, who = 'p1'): GameState => {
  const src: ObjectId = find(s, name, 'battlefield', who);
  return settle(act(s, { type: 'activate', player: who, source: src, ability: activatedAbilities(s, s.objects[src]!)[0]!.key } as never));
};
const FILLER = card('Test Filler Gain', 'Instant', 'You gain 1 life.');
const DEFS = [FILLER, SPELL, MOON, REDBEAR, BLUEBEAR, MOUNTAIN, FOREST];
/** Cast the spell with `others` permanents besides the red bear, a Mountain and (for p2) a Blue bear; returns the state after it resolved. */
const cast = (extra: string[]): GameState => {
  const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Parity Surge', 'Test Filler Gain'], battlefield: ['Test Red Bear', 'Test Peak', ...extra] }, p2: { battlefield: ['Test Peak', 'Test Red Bear'] } });
  let s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Parity Surge', 'hand') }));
  for (let i = 0; i < 6 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; i++) s = act(s, { type: 'pass', player: s.pending.player });
  return s;
};
/** p1 casts the filler and passes, so Bob has priority and can tap his land. */
const bobHas = (s0: GameState): GameState => {
  let s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Filler Gain', 'hand') }));
  s = act(s, { type: 'pass', player: 'p1' });
  expect(s.pending?.player).toBe('p2');
  return s;
};

describe('edh-j-507: Chaos Moon (CR 608.2c, 107.1, 611.2a, 613.4c, 603.7, 106.12, 614.1a)', () => {
  it('the cards are fully automated', () => {
    expect(full(SPELL), JSON.stringify(SPELL.automation)).toBe(true);
    expect(full(MOON), JSON.stringify(MOON.automation)).toBe(true);
  });
  it('an odd number of permanents: every red creature (any player\'s) gets +1/+1 and a Mountain tapped for mana adds an extra {R}', () => {
    // red bear + Peak (p1), Peak + red bear (p2) = 4, plus the Grove = 5 (the spell itself has left the stack)
    const s = cast(['Test Grove']);
    expect(pt(s, find(s, 'Test Red Bear', 'battlefield', 'p1'))).toBe('3/3');
    expect(pt(s, find(s, 'Test Red Bear', 'battlefield', 'p2'))).toBe('3/3');
    expect(pool(tap(s, 'Test Peak'), 'p1')).toBe('RR');
    expect(pool(tap(bobHas(s), 'Test Peak', 'p2'), 'p2')).toBe('RR');
    expect(pool(tap(s, 'Test Grove'), 'p1')).toBe('G');
  });
  it('an even number of permanents: red creatures get -1/-1 and a Mountain tapped for mana makes colorless mana; a Forest is unchanged', () => {
    const s = cast([]); // 4 permanents
    expect(pt(s, find(s, 'Test Red Bear', 'battlefield', 'p1'))).toBe('1/1');
    expect(pt(s, find(s, 'Test Red Bear', 'battlefield', 'p2'))).toBe('1/1');
    expect(pool(tap(s, 'Test Peak'), 'p1')).toBe('C');
    expect(pool(tap(bobHas(s), 'Test Peak', 'p2'), 'p2')).toBe('C');
  });
  it('negative: a creature that is not red is unchanged, in both cases', () => {
    const odd = cast(['Test Grove', 'Test Blue Bear']); // 6: even
    expect(pt(odd, find(odd, 'Test Blue Bear', 'battlefield', 'p1'))).toBe('2/2');
    const even = cast(['Test Blue Bear']); // 5: odd
    expect(pt(even, find(even, 'Test Blue Bear', 'battlefield', 'p1'))).toBe('2/2');
    expect(pt(even, find(even, 'Test Red Bear', 'battlefield', 'p1'))).toBe('3/3');
  });
  it('negative: everything ends with the turn', () => {
    const s = advanceTo(cast(['Test Grove']), 3, 'main1');
    expect(pt(s, find(s, 'Test Red Bear', 'battlefield', 'p1'))).toBe('2/2');
    expect(pool(tap(s, 'Test Peak'), 'p1')).toBe('R');
    const t = advanceTo(cast([]), 3, 'main1');
    expect(pool(tap(t, 'Test Peak'), 'p1')).toBe('R');
  });
  it('the enchantment counts at the beginning of each upkeep (the next turn\'s here): its own permanent counts too', () => {
    // Moon + red bear (p1), red bear + Peak (p2): 4 permanents at the upkeep, even
    const s0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Parity Moon', 'Test Red Bear'] }, p2: { battlefield: ['Test Red Bear', 'Test Peak'] } });
    let s = advanceTo(s0, 2, 'upkeep');
    for (let i = 0; i < 6 && s.pending?.kind === 'priority' && (s.zones.stack.length > 0); i++) s = act(s, { type: 'pass', player: s.pending.player });
    expect(pt(s, find(s, 'Test Red Bear', 'battlefield', 'p1'))).toBe('1/1');
    expect(pool(tap(s, 'Test Peak', 'p2'), 'p2')).toBe('C');
  });
});

// ---- Research // Development (CR 400.11b, 701.24a, 608.2d, 101.4, 121.1) -------------------------------------------------------------------------------------------------------

import { answer } from '../../m3/scenario';

const RESEARCH = card('Test Wish Shuffle', 'Instant', 'Shuffle up to four cards you own from outside the game into your library.');
const DEVELOP = card('Test Wish Elementals', 'Instant', 'Create a 3/1 red Elemental creature token unless any opponent has you draw a card. Repeat this process two more times.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const GIANT = card('Test Giant', 'Creature — Giant', '', ['4', '4']);
const SPRITE = card('Test Sprite', 'Creature — Faerie', '', ['1', '1']);
const LIB = ['Test Bear', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Bear'];
const BASE = scenario([], { defs: [BEAR], p1: { library: LIB } }).zones.library['p1']!.length; // the library of every scenario here before anything happens
const zoneNamesOf = (s: GameState, zone: 'hand' | 'library' | 'graveyard', p: string): string[] => (s.zones[zone][p] ?? []).map((id) => s.objects[id]!.defId);

/** Answer the decisions of a resolution: `options` are the card names picked in order (then none), `yes` the yes/no answers in order (then no). */
const drive = (s0: GameState, script: { options?: string[]; yes?: boolean[] }): GameState => {
  let s = s0;
  const options = [...(script.options ?? [])];
  const yes = [...(script.yes ?? [])];
  for (let guard = 0; guard < 60 && s.pending; guard++) {
    const d = s.pending as { kind: string; player: string; options?: { id: string; label: string }[] };
    if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = act(s, { type: 'pass', player: d.player }); continue; }
    if (d.kind === 'chooseOption') {
      const want = options.shift();
      const pick = want === undefined ? undefined : d.options!.find((o) => o.label === want);
      s = answer(s, { kind: 'chooseOption', ids: pick === undefined ? [] : [pick.id] });
    } else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: yes.shift() ?? false });
    else break;
  }
  return s;
};

describe('edh-j-507: Research // Development', () => {
  it('the cards are fully automated', () => {
    expect(full(RESEARCH), JSON.stringify(RESEARCH.automation)).toBe(true);
    expect(full(DEVELOP), JSON.stringify(DEVELOP.automation)).toBe(true);
  });
  const research = (outside: string[], script: { options?: string[] }): GameState => {
    const s0 = { ...scenario([], { defs: [RESEARCH, BEAR, GIANT, SPRITE], p1: { hand: ['Test Wish Shuffle'], library: LIB } }), outside: { p1: outside } } as GameState;
    return drive(settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Wish Shuffle', 'hand') })), script);
  };
  it('Research: the cards picked (up to four, one at a time) leave the sideboard and go into the library, which gains exactly them', () => {
    const s = research(['Test Giant', 'Test Sprite', 'Test Bear'], { options: ['Test Giant', 'Test Sprite'] });
    expect(s.outside?.['p1']).toEqual(['Test Bear']);
    const lib = zoneNamesOf(s, 'library', 'p1');
    expect(lib.length).toBe(BASE + 2);
    expect(lib).toContain('Test Giant');
    expect(lib).toContain('Test Sprite');
  });
  it('Research: it takes no more than four, and the player may stop early', () => {
    const five = research(['Test Giant', 'Test Giant', 'Test Giant', 'Test Giant', 'Test Giant'], { options: ['Test Giant', 'Test Giant', 'Test Giant', 'Test Giant', 'Test Giant'] });
    expect(five.outside?.['p1']).toEqual(['Test Giant']);
    expect(zoneNamesOf(five, 'library', 'p1').length).toBe(BASE + 4);
    const none = research(['Test Giant'], { options: [] });
    expect(none.outside?.['p1']).toEqual(['Test Giant']);
    expect(zoneNamesOf(none, 'library', 'p1').length).toBe(BASE);
  });
  it('negative: with nothing outside the game nothing happens', () => {
    const s = research([], {});
    expect(zoneNamesOf(s, 'library', 'p1').length).toBe(BASE);
  });
  const develop = (yes: boolean[]): GameState => {
    const s0 = scenario([], { defs: [DEVELOP, BEAR], p1: { hand: ['Test Wish Elementals'], library: LIB } });
    return drive(settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Wish Elementals', 'hand') })), { yes });
  };
  const elementals = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === 'p1').length;
  it('Development: when the opponent never has you draw, you get three Elementals and draw nothing', () => {
    const s = develop([false, false, false]);
    expect(elementals(s)).toBe(3);
    expect(zoneNamesOf(s, 'library', 'p1').length).toBe(BASE);
  });
  it('Development: the choice to have you draw counts even when the library is empty (no token is made)', () => {
    const s0 = scenario([], { defs: [DEVELOP, BEAR], p1: { hand: ['Test Wish Elementals'] } });
    const empty = { ...s0, zones: { ...s0.zones, library: { ...s0.zones.library, p1: [] } } } as GameState;
    const s = drive(settle(act(empty, { type: 'cast', player: 'p1', card: find(empty, 'Test Wish Elementals', 'hand') })), { yes: [true, true, true] });
    expect(elementals(s)).toBe(0);
  });
  it('Development: each time the opponent has you draw, you draw one card and get no token for that round', () => {
    const s = develop([true, false, true]);
    expect(elementals(s)).toBe(1);
    expect(zoneNamesOf(s, 'library', 'p1').length).toBe(BASE - 2);
    expect(zoneNamesOf(s, 'hand', 'p1').length).toBe(2);
    const all = develop([true, true, true]);
    expect(elementals(all)).toBe(0);
    expect(zoneNamesOf(all, 'library', 'p1').length).toBe(BASE - 3);
  });
});
