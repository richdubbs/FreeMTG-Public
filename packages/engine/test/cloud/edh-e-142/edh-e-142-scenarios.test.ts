/**
 * edh-e-142 (Commander group E, round edh-e-142): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test, Bob (p2) is the opponent. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25
 * (cited from memory: unverified).
 *
 *   CR 611.2a, 613.1e, 613.4c, 613.1f   "Until end of turn, target creature becomes black, gets +1/-1, and gains <ability>." (Defiling Tears)
 *   CR 611.2a, 613.1d, 613.1e, 613.1f   "Until end of turn, each creature you control becomes a black Shade and gains <ability>." (Shade's Breath)
 *   CR 608.2c, 400.7                    "If it's a creature card with power less than or equal to ~'s power, put it onto the battlefield." (Grenzo, Dungeon Warden)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId, TargetChoice } from '../../../src/index';
import { activatedAbilities } from '../../../src/index';
import { act, find, pass, answer, scenario } from '../../m3/scenario';
import { card, cast, full, pt, resolveAll, settle } from '../cmd3/helpers';
import { getChars } from '../../../src/rules/characteristics';

const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const onBf = (s: GameState, name: string, p = 'p1'): ObjectId => find(s, name, 'battlefield', p);
const kws = (s: GameState, id: ObjectId): string[] => getChars(s, id)!.keywords.map((k) => (typeof k === 'string' ? k : (k as { keyword: string }).keyword));
const nextTurn = (s0: GameState): GameState => {
  let s = s0;
  for (let i = 0; i < 400 && !(s.turn.activePlayer === 'p2' && s.turn.step === 'upkeep'); i++) {
    s = s.pending?.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : s.pending?.kind === 'declareBlockers' ? answer(s, { kind: 'declareBlockers', blocks: [] }) : pass(s);
  }
  return s;
};

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '5']);
const OTHER = card('Test Other Bear', 'Creature — Bear', '', ['2', '5']);

describe('CR 611.2a, 613.1e, 613.4c, 613.1f: "Until end of turn, target creature becomes black, gets +1/-1, and gains flying."', () => {
  const TEARS = card('Test Tears', 'Instant', 'Until end of turn, target creature becomes black, gets +1/-1, and gains flying.');
  const game = (): GameState => scenario([], { defs: [TEARS, BEAR, OTHER], p1: { battlefield: ['Test Bear'], hand: ['Test Tears'] }, p2: { battlefield: ['Test Other Bear'] } });
  it('is full', () => expect(full(TEARS)).toBe(true));
  it('the target is only black, 3/4 and flies this turn; another creature is unchanged; it all ends with the turn', () => {
    const s0 = game();
    const bear = onBf(s0, 'Test Bear');
    const other = onBf(s0, 'Test Other Bear', 'p2');
    let s = resolveAll(cast(s0, 'Test Tears', { targets: [obj(bear)] }));
    expect(getChars(s, bear)!.colors).toEqual(['B']);
    expect(pt(s, bear)).toBe('3/4');
    expect(kws(s, bear)).toContain('flying');
    expect(getChars(s, other)!.colors).toEqual([]);
    expect(pt(s, other)).toBe('2/5');
    expect(kws(s, other)).not.toContain('flying');
    s = nextTurn(s);
    expect(getChars(s, bear)!.colors).toEqual([]);
    expect(pt(s, bear)).toBe('2/5');
    expect(kws(s, bear)).not.toContain('flying');
  });
});

describe('CR 611.2a, 613.1d, 613.1e, 613.1f: "Until end of turn, each creature you control becomes a black Shade and gains flying."', () => {
  const BREATH = card('Test Breath', 'Instant', 'Until end of turn, each creature you control becomes a black Shade and gains flying.');
  const game = (): GameState => scenario([], { defs: [BREATH, BEAR, OTHER], p1: { battlefield: ['Test Bear'], hand: ['Test Breath'] }, p2: { battlefield: ['Test Other Bear'] } });
  it('is full', () => expect(full(BREATH)).toBe(true));
  it('your creatures are black Shades with flying (no longer Bears) this turn; an opponent\'s creature is unchanged; it ends with the turn', () => {
    const s0 = game();
    const mine = onBf(s0, 'Test Bear');
    const theirs = onBf(s0, 'Test Other Bear', 'p2');
    let s = resolveAll(cast(s0, 'Test Breath'));
    expect(getChars(s, mine)!.colors).toEqual(['B']);
    expect(getChars(s, mine)!.subtypes).toEqual(['Shade']);
    expect(kws(s, mine)).toContain('flying');
    expect(getChars(s, theirs)!.subtypes).toEqual(['Bear']);
    expect(getChars(s, theirs)!.colors).toEqual([]);
    expect(kws(s, theirs)).not.toContain('flying');
    s = nextTurn(s);
    expect(getChars(s, mine)!.subtypes).toEqual(['Bear']);
    expect(getChars(s, mine)!.colors).toEqual([]);
  });
});

describe('CR 608.2c: "Put the bottom card of your library into your graveyard. If it\'s a creature card with power less than or equal to ~\'s power, put it onto the battlefield."', () => {
  const WARDEN = card('Test Warden', 'Creature — Human', '{0}: Put the bottom card of your library into your graveyard. If it\'s a creature card with power less than or equal to ~\'s power, put it onto the battlefield.', ['3', '3']);
  const SMALL = card('Test Small Elf', 'Creature — Elf', '', ['3', '1']);
  const BIG = card('Test Big Ogre', 'Creature — Ogre', '', ['4', '4']);
  const SPELL = card('Test Charm', 'Sorcery', 'Draw a card.');
  const game = (bottom: string): GameState => {
    const s = scenario([], { defs: [WARDEN, SMALL, BIG, SPELL], p1: { battlefield: ['Test Warden'], library: [bottom] } });
    const lib = s.zones.library['p1']!;
    const id = lib.shift()!; // the card the scenario put first goes to the bottom
    lib.push(id);
    return s;
  };
  const run = (s0: GameState): GameState => {
    const src = find(s0, 'Test Warden', 'battlefield', 'p1');
    return resolveAll(settle(act(s0, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s0, s0.objects[src]!)[0]!.key })));
  };
  const inGy = (s: GameState, name: string): boolean => (s.zones.graveyard['p1'] ?? []).some((id) => s.objects[id]!.defId === name);
  const onField = (s: GameState, name: string): boolean => s.zones.battlefield.some((id) => s.objects[id]!.defId === name);
  it('is full', () => expect(full(WARDEN)).toBe(true));
  it('a creature card whose power is equal to the Warden\'s power goes to the battlefield (it was put into the graveyard first)', () => {
    const s = run(game('Test Small Elf'));
    expect(onField(s, 'Test Small Elf')).toBe(true);
    expect(inGy(s, 'Test Small Elf')).toBe(false);
  });
  it('a creature card with more power than the Warden stays in the graveyard', () => {
    const s = run(game('Test Big Ogre'));
    expect(onField(s, 'Test Big Ogre')).toBe(false);
    expect(inGy(s, 'Test Big Ogre')).toBe(true);
  });
  it('a card that is not a creature card stays in the graveyard', () => {
    const s = run(game('Test Charm'));
    expect(onField(s, 'Test Charm')).toBe(false);
    expect(inGy(s, 'Test Charm')).toBe(true);
  });
});
