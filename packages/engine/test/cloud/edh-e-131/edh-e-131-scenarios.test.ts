/**
 * edh-e-131 (Commander group E, round edh-e-131): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test, Bob (p2) is the opponent. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (cited from memory: unverified).
 *
 *   CR 614.1a, 615.5, 111.1     "If a spell you control would deal damage to an opponent, prevent that damage. Create a 3/1 ... token for each 1 damage prevented this way." (Hostility)
 *   CR 601.2c, 601.2i, 608.2h   "... where X is the number of <permanents> as you cast this spell." (Undercity Upheaval, Reap)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, answer, find, life, scenario, pass } from '../../m3/scenario';
import { activatedAbilities } from '../../../src/index';
import { card, cast, counters, full, named, resolveAll, settle, tokens } from '../cmd3/helpers';

const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const plr = (id: string): TargetChoice => ({ kind: 'player', id });
const dmg = (s: GameState, id: ObjectId): number => s.objects[id]?.damage ?? 0;
const onBf = (s: GameState, name: string, p = 'p1'): ObjectId => find(s, name, 'battlefield', p);
const typed = (name: string, type: string, text: string, colors: string[] = [], ptv?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors, ...(ptv ? { power: ptv[0], toughness: ptv[1] } : {}) } as OracleCard);
/** `settle`, and a division the player answers with `split` (CR 601.2d). */
const activate = (s: GameState, name: string, targets: TargetChoice[] = [], player = 'p1'): GameState => {
  const src = find(s, name, 'battlefield', player);
  return resolveAll(settle(act(s, { type: 'activate', player, source: src, ability: activatedAbilities(s, s.objects[src]!)[0]!.key }), { targets }));
};
const settleDivided = (s0: GameState, p: Parameters<typeof settle>[1], split: number[]): GameState => {
  let s = settle(s0, p);
  for (let i = 0; i < 5 && s.pending?.kind === 'chooseDivision'; i++) s = settle(answer(s, { kind: 'chooseDivision', amounts: split }), p);
  return s;
};

describe('CR 614.1a, 615.5, 111.1: Hostility — a spell you control that would damage an opponent is prevented, a token for each 1 damage', () => {
  const HOST = card('Test Hostility', 'Enchantment', 'If a spell you control would deal damage to an opponent, prevent that damage. Create a 3/1 red Elemental Shaman creature token with haste for each 1 damage prevented this way.');
  const BOLT = card('Test Bolt', 'Instant', 'Test Bolt deals 3 damage to any target.');
  const BOLT2 = card('Test Bolt Two', 'Instant', 'Test Bolt Two deals 2 damage to any target.');
  const BURNER = card('Test Burner', 'Creature — Wizard', '{0}: Test Burner deals 2 damage to target player.', ['1', '4']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '5']);
  const game = (): GameState => scenario([], { defs: [HOST, BOLT, BOLT2, BURNER, BEAR], p1: { battlefield: ['Test Hostility', 'Test Burner'], hand: ['Test Bolt', 'Test Bolt Two'] }, p2: { battlefield: ['Test Bear'] } });
  it('is full', () => expect(full(HOST)).toBe(true));
  it('a 3-damage spell at the opponent deals none and makes three tokens', () => {
    const s = resolveAll(cast(game(), 'Test Bolt', { targets: [plr('p2')] }));
    expect(life(s, 'p2')).toBe(20);
    expect(tokens(s).length).toBe(3);
  });
  it('negatives: a creature ability, a spell at a creature, or a spell at you is not prevented and makes no token', () => {
    const s0 = game();
    let s = activate(s0, 'Test Burner', [plr('p2')]);
    expect(life(s, 'p2')).toBe(18); // a creature's ability is not a spell: not prevented
    expect(tokens(s).length).toBe(0);
    s = resolveAll(cast(s, 'Test Bolt Two', { targets: [obj(onBf(s0, 'Test Bear', 'p2'))] }));
    expect(dmg(s, onBf(s, 'Test Bear', 'p2'))).toBe(2);
    expect(tokens(s).length).toBe(0);
    s = resolveAll(cast(s, 'Test Bolt', { targets: [plr('p1')] }));
    expect(life(s, 'p1')).toBe(17);
    expect(tokens(s).length).toBe(0);
  });
});

describe('CR 601.2c, 601.2i, 608.2h: "where X is the number of <permanents> as you cast this spell"', () => {
  const UPH = card('Test Upheaval', 'Sorcery', 'Distribute X +1/+1 counters among any number of target creatures you control, where X is the number of creature cards in your graveyard as you cast this spell.');
  const REAP = card('Test Reap', 'Sorcery', 'Return up to X target cards from your graveyard to your hand, where X is the number of black permanents target opponent controls as you cast this spell.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '5']);
  const BEAR2 = card('Test Other Bear', 'Creature — Bear', '', ['2', '5']);
  const DEAD = ['Test Dead One', 'Test Dead Two', 'Test Dead Three'].map((n) => card(n, 'Creature — Zombie', '', ['1', '1']));
  const RELIC = card('Test Relic', 'Artifact', '');
    const upGame = (): GameState => scenario([], { defs: [UPH, BEAR, BEAR2, ...DEAD, RELIC], p1: { battlefield: ['Test Bear', 'Test Other Bear'], hand: ['Test Upheaval'], graveyard: ['Test Dead One', 'Test Dead Two', 'Test Relic'] }, p2: { graveyard: ['Test Dead Three'] } });
  it('Upheaval is full', () => expect(full(UPH)).toBe(true));
  it('Upheaval: X is the creature cards in YOUR graveyard (2): one target gets 2 counters; the artifact card and the opponent\'s graveyard are not counted', () => {
    const s0 = upGame();
    const bear = onBf(s0, 'Test Bear');
    const s = resolveAll(settleDivided(cast(s0, 'Test Upheaval', { targets: [obj(bear)] }), {}, [2]));
    expect(counters(s, bear, '+1/+1')).toBe(2);
  });
  it('Upheaval: two targets share the X counters as divided (1 and 1); the total stays X', () => {
    const s0 = upGame();
    const a = onBf(s0, 'Test Bear'); const b = onBf(s0, 'Test Other Bear');
    const s = resolveAll(settleDivided(cast(s0, 'Test Upheaval', { targets: [obj(a), obj(b)] }), {}, [1, 1]));
    expect(counters(s, a, '+1/+1') + counters(s, b, '+1/+1')).toBe(2);
    expect(counters(s, a, '+1/+1')).toBe(1);
  });
  // edh-e-146 (CR 601.2c, 608.2h): the count that names a target is now read once that target is chosen (actions/announce-targets.ts#announceTargets), so Reap is automated; played in cloud/edh-e-146
  it('Reap (edh-e-146): a count that names a target ("black permanents target opponent controls as you cast ~") is automated', () => {
    expect(full(REAP)).toBe(true);
  });
});

void pass;
