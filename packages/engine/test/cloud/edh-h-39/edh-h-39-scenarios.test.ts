/**
 * edh-h-39 (Commander group F, round edh-h-39): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (cited from memory: unverified).
 *
 *   CR 608.2d, 701.8a, 701.19c, 119.3     "Destroy all green creatures or all white creatures. They can't be regenerated. You lose 2 life for each creature that died this way." (Reign of Terror)
 *   CR 701.13a, 608.2c, 400.7             "At the beginning of your upkeep, exile ~, all creatures and planeswalkers with mana value less than or equal to the number of void counters on it, and all creature
 *                                          and planeswalker cards in graveyards with mana value less than or equal to the number of void counters on it." (Sphere of Annihilation)
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { declareAttackers, declareBlockers, passUntil, toDeclareAttackers, toDeclareBlockers, tweak } from '../../m4/helpers';
import { card, full } from '../cmd3/helpers';

const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const field = (s: GameState): string[] => s.zones.battlefield.map((id) => defOf(s, id)).sort();
const yard = (s: GameState, p: string): string[] => s.zones.graveyard[p]!.map((id) => defOf(s, id)).sort();
const exile = (s: GameState): string[] => s.zones.exile.map((id) => defOf(s, id)).sort();
const colored = (name: string, type: string, colors: string[], p: [string, string], cost = '{0}'): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: '', colors, keywords: [], power: p[0], toughness: p[1] } as OracleCard);
const settle = (s0: GameState, on: (s: GameState) => GameState | undefined = () => undefined): GameState => {
  let s = s0;
  for (let i = 0; i < 80 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const t = on(s);
    if (t !== undefined) { s = t; continue; }
    const p = s.pending;
    if (p.kind === 'priority') s = pass(s);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
};

describe('Reign of Terror (CR 608.2d, 701.8a, 701.19c, 119.3): one of two groups is destroyed, no regeneration, 2 life for each creature that died', () => {
  const REIGN = card('Test Reign', 'Sorcery', "Destroy all green creatures or all white creatures. They can't be regenerated. You lose 2 life for each creature that died this way.");
  const G1 = colored('Test Green One', 'Creature — Bear', ['G'], ['2', '2']);
  const G2 = colored('Test Green Two', 'Creature — Bear', ['G'], ['1', '1']);
  const W1 = colored('Test White One', 'Creature — Soldier', ['W'], ['2', '2']);
  const TROLL = compileCard({ name: 'Test Green Troll', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Troll', oracle_text: '{0}: Regenerate ~.', colors: ['G'], keywords: [], power: '3', toughness: '1' } as OracleCard);
  const board = (): GameState => scenario([], { defs: [REIGN, G1, G2, W1, TROLL], p1: { hand: ['Test Reign'], battlefield: ['Test Green One'] }, p2: { battlefield: ['Test Green Two', 'Test White One', 'Test Green Troll'] } });
  const cast = (s: GameState, option: number): GameState => settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Reign', 'hand', 'p1') }), (g) => (g.pending?.kind === 'chooseOption' ? answer(g, { kind: 'chooseOption', ids: [String(option)] }) : undefined));
  it('is full', () => expect(full(REIGN)).toBe(true));
  it('choosing the green creatures: all three green creatures of both players die (a regeneration shield does not help), the white one stays, you lose 6 life', () => {
    const s = cast(board(), 0);
    expect(yard(s, 'p1')).toContain('Test Green One');
    expect(yard(s, 'p2')).toEqual(['Test Green Troll', 'Test Green Two']);
    expect(field(s)).toEqual(['Test White One']);
    expect(life(s, 'p1')).toBe(20 - 6);
  });
  it('choosing the white creatures: only the white one dies, you lose 2 life, the green ones stay', () => {
    const s = cast(board(), 1);
    expect(yard(s, 'p2')).toEqual(['Test White One']);
    expect(field(s)).toEqual(['Test Green One', 'Test Green Troll', 'Test Green Two']);
    expect(life(s, 'p1')).toBe(20 - 2);
  });
  it('CR 701.19c: a regeneration shield made first does not save a creature of the chosen group', () => {
    const s0 = scenario([], { defs: [REIGN, TROLL], p1: { hand: ['Test Reign'], battlefield: ['Test Green Troll'] } });
    const troll = find(s0, 'Test Green Troll', 'battlefield', 'p1');
    const s1 = settle(act(s0, { type: 'activate', player: 'p1', source: troll, ability: activatedAbilities(s0, s0.objects[troll]!)[0]!.key }));
    const s = cast(s1, 0);
    expect(yard(s, 'p1')).toEqual(['Test Green Troll', 'Test Reign']);
    expect(life(s, 'p1')).toBe(18);
  });
  it('negative: no creature of the chosen color, no life is lost', () => {
    const s0 = scenario([], { defs: [REIGN, G1], p1: { hand: ['Test Reign'], battlefield: ['Test Green One'] } });
    const s = cast(s0, 1);
    expect(life(s, 'p1')).toBe(20);
    expect(field(s)).toEqual(['Test Green One']);
  });
});

describe('Sphere of Annihilation (CR 701.13a, 608.2c, 400.7): everything up to its mana value is exiled together, itself included', () => {
  const SPHERE = card('Test Sphere', 'Artifact', 'At the beginning of your upkeep, exile this artifact, all creatures and planeswalkers with mana value less than or equal to the number of void counters on it, and all creature and planeswalker cards in graveyards with mana value less than or equal to the number of void counters on it.');
  const low = card('Test Low', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
  const high = card('Test High', 'Creature — Giant', '', ['5', '5'], '{4}{G}{G}');
  const art = card('Test Idol', 'Artifact', '', undefined, '{1}');
  const board = (counters: number): GameState => scenario([], { defs: [SPHERE, low, high, art], p1: { battlefield: [{ name: 'Test Sphere', counters: { void: counters } }, 'Test Low'], graveyard: ['Test Low', 'Test High', 'Test Idol'] }, p2: { battlefield: ['Test High', 'Test Low'], graveyard: ['Test Low'] } });
  /** Pass through the turns (no attacks, no blocks) to the beginning of p1's next upkeep and let its trigger resolve. */
  const upkeep = (s0: GameState): GameState => {
    let s = s0;
    for (let i = 0; i < 600 && !(s.turn.activePlayer === 'p1' && s.turn.number > s0.turn.number && s.turn.step === 'upkeep' && s.pending?.kind === 'priority'); i++) {
      const p = s.pending!;
      if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] } as never);
      else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] } as never);
      else s = pass(s);
    }
    return settle(s);
  };
  it('is full', () => expect(full(SPHERE)).toBe(true));
  it('with 3 void counters: itself, creatures of value 3 or less of both players and creature cards of value 3 or less in every graveyard are exiled; value 6 and the artifact card stay', () => {
    const s = upkeep(board(3));
    expect(exile(s)).toEqual(['Test Low', 'Test Low', 'Test Low', 'Test Low', 'Test Sphere']);
    expect(field(s)).toEqual(['Test High']);
    expect(yard(s, 'p1')).toEqual(['Test High', 'Test Idol']);
    expect(yard(s, 'p2')).toEqual([]);
  });
  it('negative: with 0 void counters only itself is exiled (nothing has mana value 0 and less)', () => {
    const s = upkeep(board(0));
    expect(exile(s)).toEqual(['Test Sphere']);
    expect(field(s)).toEqual(['Test High', 'Test Low', 'Test Low'].sort());
  });
  it('with 6 void counters everything that can be is exiled at once', () => {
    const s = upkeep(board(6));
    expect(field(s)).toEqual([]);
    expect(exile(s)).toContain('Test Sphere');
    expect(yard(s, 'p1')).toEqual(['Test Idol']);
  });
});
