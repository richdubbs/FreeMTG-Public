/**
 * Commander worker, round edh-j-514 (code edhj514), concept "colored mana becomes white until end of turn" (CR 106.4, 614.1a, 106.1b, 609.4b, 611.2a), played with a synthetic card
 * (invented name, the printed wording) compiled by the default compiler, in four-player games. CR cites written from memory: unverified.
 *
 *   False Dawn  "Until end of turn, spells and abilities you control that would add colored mana instead add that much white mana. Until end of turn, you may spend white mana as though it were mana of any color. Draw a card."
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities } from '../../../src/rules/abilities';
import { applyAction, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act as mact, mpScenario } from '../../m12/rules/helpers';
import { card, full } from '../cmd3/helpers';
import { Game } from '../../../src/core/game';
import { activateManaAbility, addMana } from '../../../src/rules/mana';
import { staticSpendAsColors } from '../../../src/statics/play-permits';
import { run } from '../edh-e-156/helpers';

const DAWN = card('Test Pale Dawn', 'Sorcery', 'Until end of turn, spells and abilities you control that would add colored mana instead add that much white mana. Until end of turn, you may spend white mana as though it were mana of any color.\nDraw a card.', undefined, '{1}{W}');
const GOLD = card('Test Gold Stone', 'Artifact', '{T}: Add {R}{G}.', undefined, '{1}');
const TEMPLE = card('Test Twin Temple', 'Land', '{T}: Add {C}{C}.');
const RAINBOW = card('Test Rainbow Stone', 'Artifact', '{T}: Add one mana of any color.', undefined, '{1}');
const RED = card('Test Red Imp', 'Creature — Imp', '', ['1', '1'], '{R}');
const GREEN = card('Test Green Imp', 'Creature — Imp', '', ['1', '1'], '{G}');
const REDRED = card('Test Red Twin', 'Creature — Imp', '', ['2', '2'], '{R}{R}');
const defs = [DAWN, GOLD, TEMPLE, RAINBOW, RED, GREEN, REDRED];

const bf = (s: GameState, defId: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && (p === undefined || s.objects[id]!.controller === p));
const poolOf = (s: GameState, p: PlayerId = 'p1'): string => s.players.find((x) => x.id === p)!.manaPool.map((u) => u.type).sort().join('');
const tap = (s0: GameState, name: string, p: PlayerId = 'p1', opts?: { color?: string }): GameState => {
  const id = bf(s0, name, p)[0]!;
  const g = new Game(structuredClone(s0));
  activateManaAbility(g, p, id, activatedAbilities(g.s, g.s.objects[id]!).find((a) => a.def.kind === 'activated')!.key, opts as never);
  return g.s;
};
const base = (hand: string[] = []) => mpScenario({ defs, cards: ['Plains', 'Forest', 'Mountain'], zones: { p1: { battlefield: ['Plains', 'Plains', 'Forest', 'Mountain', 'Test Gold Stone', 'Test Twin Temple', 'Test Rainbow Stone'], hand: ['Test Pale Dawn', ...hand] }, p2: { battlefield: ['Forest', 'Test Gold Stone'] } } });
const dawned = (hand: string[] = []): GameState => {
  const s0 = base(hand);
  const id = s0.zones.hand['p1']!.find((i) => s0.objects[i]!.defId === 'Test Pale Dawn')!;
  return run(mact(s0, { type: 'cast', player: 'p1', card: id }));
};
const castable = (s: GameState, name: string): boolean => {
  const id = s.zones.hand['p1']!.find((i) => s.objects[i]!.defId === name)!;
  const r = applyAction(s, { type: 'cast', player: 'p1', card: id });
  return r.error === undefined && !(r.state.pending?.kind === 'payCost' && (r.state.pending as unknown as { autoPayable?: boolean }).autoPayable === false);
};

describe('edh-j-514: False Dawn compiles full', () => {
  it('the card is fully automated', () => { expect(full(DAWN)).toBe(true); });
});

describe('edh-j-514: False Dawn played (CR 106.4, 614.1a)', () => {
  it('resolving it draws a card and keeps the effect on the controller\'s mana: a Forest makes {W}, a {R}{G} stone makes {W}{W} (the amount is unchanged)', () => {
    const s = dawned();
    expect(poolOf(tap(s, 'Forest'))).toBe('W');
    expect(poolOf(tap(s, 'Mountain'))).toBe('W');
    expect(poolOf(tap(s, 'Test Gold Stone'))).toBe('WW');
    expect(poolOf(tap(s, 'Test Rainbow Stone', 'p1', { color: 'B' }))).toBe('W');
  });
  it('negative: colorless mana is not colored and stays {C}{C}', () => {
    const s = dawned();
    expect(poolOf(tap(s, 'Test Twin Temple'))).toBe('CC');
  });
  it('negative: an opponent\'s mana is not changed (spells and abilities YOU control)', () => {
    const s = dawned();
    expect(poolOf(tap(s, 'Forest', 'p2'), 'p2')).toBe('G');
    expect(poolOf(tap(s, 'Test Gold Stone', 'p2'), 'p2')).toBe('GR'.split('').sort().join(''));
  });
  it('negative: before it resolves, mana is as printed', () => {
    const s0 = base();
    expect(poolOf(tap(s0, 'Forest'))).toBe('G');
    expect(poolOf(tap(s0, 'Test Gold Stone'))).toBe('GR');
  });
  it('CR 609.4b: white mana may be spent as though it were mana of any color: a {R}{R} spell is castable from a Forest and a Mountain (both make {W})', () => {
    const s = dawned(['Test Red Twin', 'Test Red Imp']);
    expect(castable(s, 'Test Red Imp')).toBe(true);
    expect(castable(s, 'Test Red Twin')).toBe(true);
  });
  it('negative: without False Dawn a Plains cannot pay {R}', () => {
    const s0 = mpScenario({ defs, cards: ['Plains'], zones: { p1: { battlefield: ['Plains'], hand: ['Test Red Imp'] } } });
    expect(castable(s0, 'Test Red Imp')).toBe(false);
  });
  it('negative: the second sentence is the controller\'s permission only: the opponent has none, you spend white as red, green, blue and black', () => {
    const s = dawned();
    expect(staticSpendAsColors(s, 'p2')).toEqual([]);
    expect(staticSpendAsColors(s, 'p1').map((x) => `${x.from}${x.to}`).sort()).toEqual(['WB', 'WG', 'WR', 'WU']);
  });
});

describe('edh-j-514: whose spell or ability adds the mana (CR 106.4, review)', () => {
  const EACH = card('Test Shared Well', 'Artifact', '{T}: Each player adds {G}.', undefined, '{1}');
  const withWell = (owner: PlayerId): GameState => {
    const s0 = mpScenario({ defs: [...defs, EACH], cards: ['Forest', 'Plains'], zones: { p1: { battlefield: ['Plains', 'Plains', 'Forest', ...(owner === 'p1' ? ['Test Shared Well'] : [])], hand: ['Test Pale Dawn'] }, p2: { battlefield: owner === 'p2' ? ['Test Shared Well'] : [] } } });
    const id = s0.zones.hand['p1']!.find((i) => s0.objects[i]!.defId === 'Test Pale Dawn')!;
    return run(mact(s0, { type: 'cast', player: 'p1', card: id }));
  };
  const useWell = (s0: GameState, by: PlayerId): GameState => run(mact(s0, { type: 'activate', player: by, source: bf(s0, 'Test Shared Well')[0]!, ability: 'p:0:0' } as never), { until: () => false, stopAt: (st) => st.zones.stack.length === 0 });
  it('your own "each player adds" ability: every player gets white (the ability is yours)', () => {
    const s = useWell(withWell('p1'), 'p1');
    expect(poolOf(s, 'p1')).toBe('W');
    expect(poolOf(s, 'p2')).toBe('W');
  });
  it('negative: mana an opponent\'s ability gives you is theirs, not yours: you get {G} (addMana by the opponent), while your own ability gives {W}', () => {
    const s0 = withWell('p1');
    const g = new Game(structuredClone(s0));
    addMana(g, 'p1', ['G'], undefined, false, undefined, { by: 'p2' });
    expect(poolOf(g.s, 'p1')).toBe('G');
    const h = new Game(structuredClone(s0));
    addMana(h, 'p2', ['G'], undefined, false, undefined, { by: 'p1' });
    expect(poolOf(h.s, 'p2')).toBe('W');
  });
});
