/**
 * Commander cards, round edh-j-730: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default
 * compiler. CR cites are from the Comprehensive Rules as remembered (unverified).
 *
 *   CR 105.1, 603.8, 607.2d, 613.4c   "White creatures get +2/+1 as long as the chosen player controls a nontoken permanent of the chosen color. When the chosen player controls no nontoken permanents of the chosen color, sacrifice this enchantment."
 *   CR 105.4, 118.12, 601.2i, 603.2, 701.6a   "Whenever an opponent casts a creature spell that doesn't share a color with a creature you control, counter that spell unless that player pays {X}, where X is its mana value."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { advanceTo, answer, castAuto, passBoth, scenario as scn, zoneNames } from '../../m3/scenario';
import { card, cast, full, pt, resolveAll, settle } from '../cmd3/helpers';

const colored = (name: string, type: string, cost: string, colors: string[]): CardDef => compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: '', colors, power: '1', toughness: '1' } as OracleCard);

describe('CR 105.4, 118.12, 603.2: "Whenever an opponent casts a creature spell that doesn\'t share a color with a creature you control, counter that spell unless that player pays {X}, where X is its mana value."', () => {
  const WARD = card('Test Hue Warden', 'Enchantment', "Whenever an opponent casts a creature spell that doesn't share a color with a creature you control, counter that spell unless that player pays {X}, where X is its mana value.");
  const GREEN = colored('Test Moss Guard', 'Creature — Elf', '{G}', ['G']);
  const RED = colored('Test Ember Imp', 'Creature — Imp', '{R}', ['R']);
  const GRAY = colored('Test Plain Golem', 'Artifact Creature — Golem', '{1}', []);
  const game = (guard: boolean): GameState => scn(['Mountain', 'Forest'], {
    defs: [WARD, GREEN, RED, GRAY],
    p1: { battlefield: ['Test Hue Warden', ...(guard ? ['Test Moss Guard'] : [])] },
    p2: { hand: ['Test Ember Imp', 'Test Moss Guard', 'Test Plain Golem'], battlefield: ['Mountain', 'Forest', 'Forest'] },
  });
  const play = (s0: GameState, name: string): GameState => {
    const s = advanceTo(s0, 2, 'main1');
    return resolveAll(castAuto(s, name, { player: 'p2' }), { yes: false });
  };
  it('is full', () => expect(full(WARD)).toBe(true));
  it('a red creature spell with a green creature on the other side is countered when the caster cannot pay its mana value', () => {
    const s = play(game(true), 'Test Ember Imp');
    expect(zoneNames(s, 'graveyard', 'p2')).toContain('Test Ember Imp');
  });
  it('negative: a green creature spell shares a color with the green creature, so it resolves', () => {
    const s = play(game(true), 'Test Moss Guard');
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Moss Guard' && s.objects[id]!.controller === 'p2')).toBe(true);
  });
  it('a colorless creature spell shares no color with anything, so it is countered', () => {
    const s = play(game(true), 'Test Plain Golem');
    expect(zoneNames(s, 'graveyard', 'p2')).toContain('Test Plain Golem');
  });
  it('with no creature on the other side every creature spell is countered', () => {
    const s = play(game(false), 'Test Moss Guard');
    expect(zoneNames(s, 'graveyard', 'p2')).toContain('Test Moss Guard');
  });
});

describe('CR 105.1, 603.8, 607.2d, 613.4c: Jihad-style "choose a color and an opponent" with the pump and the state sacrifice', () => {
  const JIHAD = card('Test Zeal', 'Enchantment', 'As this enchantment enters, choose a color and an opponent.\nWhite creatures get +2/+1 as long as the chosen player controls a nontoken permanent of the chosen color.\nWhen the chosen player controls no nontoken permanents of the chosen color, sacrifice this enchantment.');
  const KNIGHT = colored('Test Knight', 'Creature — Knight', '{W}', ['W']);
  const IMP = colored('Test Imp', 'Creature — Imp', '{R}', ['R']);
  const BOLT = card('Test Zap', 'Instant', 'Destroy target creature.');
  const open = (color: 'R' | 'U', opp: Partial<{ battlefield: string[] }>): GameState => {
    let s = castAuto(scn(['Plains'], { defs: [JIHAD, KNIGHT, IMP, BOLT, colored('Test Dummy', 'Creature — Imp', '{U}', ['U'])], p1: { hand: ['Test Zeal', 'Test Zap'], battlefield: ['Test Knight', 'Plains'] }, p2: opp }), 'Test Zeal');
    s = passBoth(s);
    for (let i = 0; i < 4 && s.pending && s.pending.kind !== 'priority'; i++) s = s.pending.kind === 'chooseColor' ? answer(s, { kind: 'chooseColor', color }) : settle(s, { option: 'p2', objects: [], yes: true } as never);
    return resolveAll(s);
  };
  const knight = (s: GameState): string => pt(s, s.zones.battlefield.find((i) => s.objects[i]!.defId === 'Test Knight')!);
  const zeal = (s: GameState): boolean => s.zones.battlefield.some((i) => s.objects[i]!.defId === 'Test Zeal');
  it('is full', () => expect(full(JIHAD)).toBe(true));
  it('white creatures get +2/+1 while the chosen opponent controls a nontoken permanent of the chosen color', () => {
    const s = open('R', { battlefield: ['Test Imp'] });
    expect(zeal(s)).toBe(true);
    expect(knight(s)).toBe('3/2'); // 1/1 base
  });
  it('negative: the chosen opponent has nothing of the chosen color: no bonus, and the enchantment is sacrificed', () => {
    const s = open('U', { battlefield: ['Test Imp'] });
    expect(zeal(s)).toBe(false);
    expect(knight(s)).toBe('1/1');
  });
  it('the chosen opponent\'s last permanent of the chosen color dies: the enchantment is sacrificed and the bonus ends', () => {
    const s0 = open('R', { battlefield: ['Test Imp'] });
    expect(zeal(s0)).toBe(true);
    const imp = s0.zones.battlefield.find((i) => s0.objects[i]!.defId === 'Test Imp')!;
    const s = resolveAll(cast(s0, 'Test Zap', { targets: [{ kind: 'object', id: imp }] }));
    expect(s.zones.battlefield.includes(imp)).toBe(false);
    expect(zeal(s)).toBe(false);
    expect(knight(s)).toBe('1/1');
  });
});
