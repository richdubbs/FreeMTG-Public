/**
 * edh-j-161 (Commander group B/D, replacement worker, round edh-j-161): the round's readings played through the engine with synthetic cards (invented names, design 6.10).
 * CR cites from memory (unverified).
 *
 *   CR 404.1, 601.3, 614.1a  "{3}, {T}: Until end of turn, you may cast instant and sorcery spells from the top of your graveyard. If a spell cast this way would be put into a
 *                            graveyard, exile it instead." (Bosium Strip): only the card put into the graveyard last, whichever card that is at the moment
 */
import { describe, expect, it } from 'vitest';
import { legalActions, type GameState } from '../../../src/index';
import { act, card, cast, drive, find, full, obj, passBoth, resolveAll, scenario } from '../r3-cost/support';
import { getChars } from '../../../src/rules/characteristics';

const nameOf = (s: GameState, id: string): string => getChars(s, id).name;
const gy = (s: GameState, p: 'p1' | 'p2' = 'p1'): string[] => s.zones.graveyard[p]!.map((id) => nameOf(s, id));
const exileNames = (s: GameState): string[] => s.zones.exile.map((id) => nameOf(s, id)).sort();

describe('"{3}, {T}: Until end of turn, you may cast instant and sorcery spells from the top of your graveyard. If a spell cast this way would be put into a graveyard, exile it instead."', () => {
  const STRIP = card('Test Top Strip', 'Artifact', '{3}, {T}: Until end of turn, you may cast instant and sorcery spells from the top of your graveyard. If a spell cast this way would be put into a graveyard, exile it instead.', '{3}');
  const GAIN1 = card('Test Spark', 'Instant', 'You gain 1 life.', '{0}');
  const GAIN2 = card('Test Chant', 'Sorcery', 'You gain 2 life.', '{0}');
  const GAIN3 = card('Test Hymn', 'Instant', 'You gain 3 life.', '{0}');
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const THEIRS = card('Test Their Bolt', 'Instant', 'You gain 5 life.', '{0}');
  const defs = [STRIP, GAIN1, GAIN2, GAIN3, BEAR, THEIRS];
  const board = (p1gy: string[], p2gy: string[] = []): GameState => scenario(['Mountain'], {
    defs, p1: { battlefield: ['Test Top Strip', 'Mountain', 'Mountain', 'Mountain'], graveyard: p1gy }, p2: { graveyard: p2gy },
  });
  const activate = (s: GameState): GameState => {
    const a = legalActions(s, 'p1').find((x) => x.kind === 'activate' && nameOf(s, x.object!) === 'Test Top Strip' && x.isMana !== true);
    expect(a).toBeDefined();
    return passBoth(drive(act(s, a!.action as never)));
  };
  const castable = (s: GameState, name: string, from: 'p1' | 'p2' = 'p1'): boolean =>
    legalActions(s, 'p1').some((a) => a.kind === 'cast' && a.object !== undefined && nameOf(s, a.object) === name && s.zones.graveyard[from]!.includes(a.object));
  const castFromGy = (s: GameState, name: string): GameState => {
    const id = s.zones.graveyard['p1']!.find((x) => nameOf(s, x) === name)!;
    return passBoth(drive(act(s, { type: 'cast', player: 'p1', card: id })));
  };
  it('is fully automated', () => expect(full(STRIP)).toBe(true));
  it('before the ability resolves nothing in the graveyard can be cast', () => {
    const s = board(['Test Chant', 'Test Spark']);
    expect(castable(s, 'Test Spark')).toBe(false);
  });
  it('only the top card (the one put there last) can be cast; the card under it cannot', () => {
    const s = activate(board(['Test Chant', 'Test Spark']));
    expect(castable(s, 'Test Spark')).toBe(true);
    expect(castable(s, 'Test Chant')).toBe(false);
  });
  it('the spell cast this way goes to exile, not the graveyard, and the next card down becomes the top card', () => {
    let s = activate(board(['Test Hymn', 'Test Chant', 'Test Spark']));
    const life0 = s.players.find((p) => p.id === 'p1')!.life;
    s = castFromGy(s, 'Test Spark');
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(life0 + 1);
    expect(exileNames(s)).toEqual(['Test Spark']);
    expect(gy(s)).toEqual(['Test Hymn', 'Test Chant']);
    expect(castable(s, 'Test Chant')).toBe(true);
    expect(castable(s, 'Test Hymn')).toBe(false);
    s = castFromGy(s, 'Test Chant');
    expect(exileNames(s)).toEqual(['Test Chant', 'Test Spark']);
    expect(castable(s, 'Test Hymn')).toBe(true);
  });
  it('a creature card on top is not cast (instant and sorcery spells only), and it hides the card under it', () => {
    const s = activate(board(['Test Spark', 'Test Bear']));
    expect(castable(s, 'Test Bear')).toBe(false);
    expect(castable(s, 'Test Spark')).toBe(false);
  });
  it('an opponent\'s graveyard is not reached, and its top card is not castable', () => {
    const s = activate(board(['Test Spark'], ['Test Their Bolt']));
    expect(castable(s, 'Test Spark')).toBe(true);
    expect(castable(s, 'Test Their Bolt', 'p2')).toBe(false);
  });
  it('a card that arrives on top later is the one that can be cast (the top card is judged when casting)', () => {
    let s = activate(board(['Test Spark', 'Test Chant']));
    expect(castable(s, 'Test Chant')).toBe(true);
    s = castFromGy(s, 'Test Chant');
    expect(castable(s, 'Test Spark')).toBe(true);
    expect(find(s, 'Test Chant', 'exile')).toBeDefined();
  });
  it('the permission ends with the turn', () => {
    let s = activate(board(['Test Spark']));
    for (let i = 0; i < 60 && !(s.turn.activePlayer === 'p1' && s.turn.number >= 3 && s.turn.step === 'main1' && s.pending?.kind === 'priority' && s.zones.stack.length === 0); i++) s = passBoth(s);
    expect(castable(s, 'Test Spark')).toBe(false);
  });
});

describe('"~ deals X damage to any target. You gain life equal to the damage dealt, but not more life than the player\'s life total before the damage was dealt, the planeswalker\'s loyalty before the damage was dealt, or the creature\'s toughness." (CR 120.3, 608.2c; Drain Life)', () => {
  const DRAIN = card('Test Drain', 'Sorcery', 'Spend only black mana on X.\n~ deals X damage to any target. You gain life equal to the damage dealt, but not more life than the player\'s life total before the damage was dealt, the planeswalker\'s loyalty before the damage was dealt, or the creature\'s toughness.', '{X}{B}');
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const defs = [DRAIN, BEAR];
  const lands = ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp'];
  const board = (life?: number): GameState => scenario(['Swamp'], { defs, ...(life !== undefined ? { life } : {}), p1: { hand: ['Test Drain'], battlefield: lands }, p2: { battlefield: ['Test Bear'] } });
  it('is fully automated', () => expect(full(DRAIN)).toBe(true));
  it('damage to a player with a big life total: the whole damage is gained', () => {
    let s = board();
    const l0 = s.players.find((p) => p.id === 'p1')!.life;
    s = resolveAll(cast(s, 'Test Drain', { x: [3], targets: [[{ kind: 'player', id: 'p2' }]] }));
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(20 - 3);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(l0 + 3);
  });
  it('damage to a player at a low life total: no more life than they had before the damage', () => {
    let s = board(3);
    s = resolveAll(cast(s, 'Test Drain', { x: [5], targets: [[{ kind: 'player', id: 'p2' }]] }));
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(-2);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(3 + 3);
  });
  it('damage to a creature: no more life than its toughness', () => {
    let s = board();
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    s = resolveAll(cast(s, 'Test Drain', { x: [5], targets: [[obj(bear)]] }));
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(20 + 2);
  });
  it('damage to a creature that is smaller than its toughness: only the damage dealt', () => {
    let s = board();
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    s = resolveAll(cast(s, 'Test Drain', { x: [1], targets: [[obj(bear)]] }));
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(20 + 1);
  });
  it('X is paid with black mana only (a card of this cost is not castable with Mountains alone)', () => {
    const s = scenario(['Mountain'], { defs, p1: { hand: ['Test Drain'], battlefield: ['Mountain', 'Mountain', 'Mountain'] }, p2: {} });
    expect(legalActions(s, 'p1').some((a) => a.kind === 'cast' && nameOf(s, a.object!) === 'Test Drain')).toBe(false);
  });
});

describe('"Until end of turn, you may cast instant spells from your graveyard. If a spell cast this way would be put into a graveyard, exile it instead." (CR 614.1a, 601.3; the rider after a permission from your own graveyard)', () => {
  const GRANT = card('Test Rite', 'Sorcery', 'Until end of turn, you may cast instant spells from your graveyard. If a spell cast this way would be put into a graveyard, exile it instead.', '{0}');
  const SPARK = card('Test Spark', 'Instant', 'You gain 1 life.', '{0}');
  const defs = [GRANT, SPARK];
  it('is fully automated, and the spell cast from the graveyard goes to exile', () => {
    expect(full(GRANT)).toBe(true);
    let s = scenario([], { defs, p1: { hand: ['Test Rite'], graveyard: ['Test Spark'] }, p2: {} });
    s = resolveAll(cast(s, 'Test Rite'));
    const id = s.zones.graveyard['p1']!.find((x) => nameOf(s, x) === 'Test Spark')!;
    s = passBoth(drive(act(s, { type: 'cast', player: 'p1', card: id })));
    expect(exileNames(s)).toEqual(['Test Spark']);
    expect(gy(s)).toEqual(['Test Rite']);
  });
});
