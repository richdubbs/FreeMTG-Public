/**
 * edh-j-620: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, the cards' own wordings). Alice (p1) activates,
 * Bob (p2) is the opponent. CR cites are from memory (unverified).
 *
 *   CR 612.1, 612.2, 613.1c, 702.24a   "{T}: Change the text of target white enchantment you control that doesn't have cumulative upkeep by replacing all instances of one color word with
 *                                      another. That enchantment gains "Cumulative upkeep {1}."" (Balduvian Shaman: the target filter reads "that doesn't have <keyword>" after the controller)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { activatedAbilities } from '../../../src/rules/abilities';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { card, full, settle } from '../cmd3/helpers';
import { advanceTo, cast, drive, legal, obj, resolveAll, card as card2, full as full2 } from '../r4-cost/support';

const colored = (name: string, type: string, text: string, colors: string[], ptv?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors, ...(ptv ? { power: ptv[0], toughness: ptv[1] } : {}) } as OracleCard);

const SHAMAN = card('Test Hexer', 'Creature — Human Cleric Shaman', "{T}: Change the text of target white enchantment you control that doesn't have cumulative upkeep by replacing all instances of one color word with another. That enchantment gains \"Cumulative upkeep {1}.\"", ['1', '1']);
const FLAG = colored('Test White Flag', 'Enchantment', 'White creatures get +1/+1.', ['W']);
const FLAG2 = colored('Test Aged Flag', 'Enchantment', 'Cumulative upkeep {1}\nWhite creatures get +1/+1.', ['W']);
const BLUE = colored('Test Blue Flag', 'Enchantment', 'Blue creatures get +1/+1.', ['U']);
const KNIGHT = colored('Test White Knight', 'Creature — Knight', '', ['W'], ['1', '1']);
const texts = (s: GameState, id: string): string[] => getChars(s, id)!.abilities.map((a) => a.def.text);
const board = (): GameState => scenario([], { defs: [SHAMAN, FLAG, FLAG2, BLUE, KNIGHT], p1: { battlefield: ['Test Hexer', 'Test White Flag', 'Test Aged Flag', 'Test Blue Flag', 'Test White Knight'] }, p2: {} });
const pt = (s: GameState, id: string): string => { const c = getChars(s, id)!; return `${c.power}/${c.toughness}`; };

describe("CR 612.1, 613.1c: Balduvian Shaman's wording", () => {
  it('is full', () => expect(full(SHAMAN)).toBe(true));
  it('changes the text of the white enchantment and gives it cumulative upkeep; only a white enchantment without cumulative upkeep is a target', () => {
    const s0 = board();
    const hexer = find(s0, 'Test Hexer', 'battlefield', 'p1');
    const flag = find(s0, 'Test White Flag', 'battlefield', 'p1');
    const knight = find(s0, 'Test White Knight', 'battlefield', 'p1');
    expect(pt(s0, knight)).toBe('3/3');
    let s = act(s0, { type: 'activate', player: 'p1', source: hexer, ability: activatedAbilities(s0, s0.objects[hexer]!)[0]!.key } as never);
    expect(s.pending?.kind).toBe('chooseTargets');
    const opts = (s.pending as unknown as { objects?: string[] }).objects;
    if (opts) {
      expect(opts).toContain(flag);
      expect(opts).not.toContain(find(s0, 'Test Aged Flag', 'battlefield', 'p1'));
      expect(opts).not.toContain(find(s0, 'Test Blue Flag', 'battlefield', 'p1'));
    }
    s = settle(s, { targets: [{ kind: 'object', id: flag }] });
    for (let i = 0; i < 40 && s.zones.stack.length > 0; i++) {
      const d = s.pending;
      if (d?.kind === 'chooseColor') s = answer(s, { kind: 'chooseColor', color: (d as unknown as { options: string[] }).options.includes('W') ? 'W' : 'B' } as never);
      else if (d?.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(d as unknown as { options: { id: string }[] }).options[0]!.id] });
      else s = pass(s);
    }
    expect(texts(s, flag)).toContain('Black creatures get +1/+1.');
    expect(texts(s, flag).some((t) => /cumulative upkeep/i.test(t))).toBe(true);
    expect(pt(s, knight)).toBe('2/2');
  });
});

describe('CR 305.7, 611.2b, 607.2a, 603.7: "{2}, {T}: Put a mire counter on target non-Swamp land. That land is a Swamp for as long as it has a mire counter on it. ..." (Cyclopean Tomb)', () => {
  const TOMB = card2('Test Mire Tomb', 'Artifact', "{2}, {T}: Put a mire counter on target non-Swamp land. That land is a Swamp for as long as it has a mire counter on it. Activate only during your upkeep.\nWhen Test Mire Tomb is put into a graveyard from the battlefield, at the beginning of each of your upkeeps for the rest of the game, remove all mire counters from a land that a mire counter was put onto with Test Mire Tomb but that a mire counter has not been removed from with Test Mire Tomb.");
  const SMASH = card2('Test Smash', 'Instant', 'Destroy target artifact.');
  const board = (): GameState => scenario(['Forest', 'Swamp'], { defs: [TOMB, SMASH], p1: { hand: ['Test Smash'], battlefield: ['Test Mire Tomb', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Swamp'] } });
  const forests = (s: GameState): string[] => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Forest' && s.objects[id]!.controller === 'p1');
  const isSwamp = (s: GameState, id: string): boolean => getChars(s, id)!.subtypes.includes('Swamp');
  const mire = (s: GameState, id: string): number => s.objects[id]?.counters['mire'] ?? 0;
  const tombAct = (s: GameState): ReturnType<typeof legal>[number] | undefined => legal(s, 'p1', 'activate').find((x) => x.object === find(s, 'Test Mire Tomb', 'battlefield', 'p1') && x.isMana !== true);
  const putOn = (s0: GameState, land: string): GameState => resolveAll(drive(act(s0, tombAct(s0)!.action), { targets: [[obj(land)]] }));

  it('is full', () => expect(full2(TOMB)).toBe(true));
  it('puts a mire counter on a non-Swamp land, which is a Swamp while it has the counter; only in your upkeep; a Swamp is no target', () => {
    const s0 = board();
    expect(tombAct(s0)).toBeUndefined(); // main phase
    const s1 = advanceTo(s0, 3, 'upkeep');
    const [f1] = forests(s1);
    const s = putOn(s1, f1!);
    expect(mire(s, f1!)).toBe(1);
    expect(isSwamp(s, f1!)).toBe(true);
    const swampLand = s.zones.battlefield.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Swamp' && s.objects[id]!.controller === 'p1')!;
    const s2 = advanceTo(s, 5, 'upkeep');
    const a = tombAct(s2)!;
    const t = act(s2, a.action);
    expect((t.pending as unknown as { objects?: string[] }).objects ?? []).not.toContain(swampLand);
  });
  it('after the Tomb is destroyed, each of your upkeeps clears ONE land it put a counter onto (all its mire counters), and the land stops being a Swamp; a land is chosen once', () => {
    let s = advanceTo(board(), 3, 'upkeep');
    const [f1, f2] = forests(s);
    s = putOn(s, f1!);
    s = advanceTo(s, 5, 'upkeep');
    s = putOn(s, f2!);
    // an outside mire counter on the first land too: removal takes all of them
    s.objects[f1!]!.counters['mire'] = 2;
    const tomb = find(s, 'Test Mire Tomb', 'battlefield', 'p1');
    s = resolveAll(drive(cast(s, 'Test Smash', { targets: [[obj(tomb)]] })));
    expect(s.zones.battlefield.includes(tomb)).toBe(false);
    expect(mire(s, f1!)).toBe(2);
    expect(mire(s, f2!)).toBe(1);
    s = advanceTo(s, 6, 'upkeep'); // opponent's upkeep: nothing
    expect(mire(s, f1!) + mire(s, f2!)).toBe(3);
    s = advanceTo(s, 7, 'upkeep');
    s = resolveAll(drive(s, { objects: [[f1!]] }));
    expect(mire(s, f1!)).toBe(0);
    expect(isSwamp(s, f1!)).toBe(false);
    expect(mire(s, f2!)).toBe(1);
    expect(isSwamp(s, f2!)).toBe(true);
    s = advanceTo(s, 9, 'upkeep');
    s = resolveAll(drive(s));
    expect(mire(s, f2!)).toBe(0);
    expect(isSwamp(s, f2!)).toBe(false);
  });
  it('negative: a land the Tomb never touched is never cleared', () => {
    let s = advanceTo(board(), 3, 'upkeep');
    const [f1, f2] = forests(s);
    s = putOn(s, f1!);
    s.objects[f2!]!.counters['mire'] = 1; // some other source's counter
    const tomb = find(s, 'Test Mire Tomb', 'battlefield', 'p1');
    s = resolveAll(drive(cast(s, 'Test Smash', { targets: [[obj(tomb)]] })));
    s = advanceTo(s, 5, 'upkeep');
    s = resolveAll(drive(s));
    expect(mire(s, f1!)).toBe(0);
    expect(mire(s, f2!)).toBe(1);
  });
});
