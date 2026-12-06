/**
 * Round edh-j-385 (code edhj385): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * Each test is named after the rule it checks, with its negative case. CR cites are from memory: unverified.
 *
 *   CR 608.2e, 701.21a, 101.4, 701.23a   "Each player who controls six or more lands chooses five lands they control and sacrifices the rest. Each player who controls four or fewer
 *                                         lands may search their library for up to X basic land cards ... where X is five minus the number of lands they control." (Natural Balance)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, PlayerId } from '../../../src/index';
import { answer, card, cast, find, full, passBoth, scenario } from '../r4-cost/support';

const NB = card('Test Land Equalizer', 'Sorcery', 'Each player who controls six or more lands chooses five lands they control and sacrifices the rest. Each player who controls four or fewer lands may search their library for up to X basic land cards and put them onto the battlefield, where X is five minus the number of lands they control. Then each player who searched their library this way shuffles.');
const SWAMP = card('Test Murk', 'Land', '');
const lands = (s: GameState, p: PlayerId): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && s.objects[id]!.defId.length > 0).map((id) => s.objects[id]!.defId);
/** Resolve the stack; a search that may find nothing finds as many cards as it can, every other choice takes the first cards offered (or the `keep` ids). */
function resolveTaking(s0: GameState, keep: string[][] = [], yes = true): GameState {
  let s = s0;
  const q = [...keep];
  for (let i = 0; i < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); i++) {
    const p = s.pending;
    if (p?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: q.shift() ?? p.options.slice(0, p.max) });
    else if (p?.kind === 'priority') s = passBoth(s);
    else if (p?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes });
    else if (p?.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else throw new Error(`unexpected decision ${p?.kind}`);
  }
  return s;
}
const run = (p1: number, p2: number, yes = true): GameState =>
  resolveTaking(cast(scenario([], { defs: [NB, SWAMP], p1: { hand: ['Test Land Equalizer'], battlefield: Array(p1).fill('Test Murk') }, p2: { battlefield: Array(p2).fill('Test Murk') } }), 'Test Land Equalizer'), [], yes);

describe('CR 608.2e, 701.21a, 701.23a: the lands balance toward five', () => {
  it('is automated', () => expect(full(NB)).toBe(true));
  it('a player with seven lands keeps five and sacrifices two; a player with three fetches two basic lands onto the battlefield', () => {
    const s = run(7, 3);
    expect(lands(s, 'p1').filter((n) => n === 'Test Murk')).toHaveLength(5);
    expect(lands(s, 'p1')).toHaveLength(5);
    expect(lands(s, 'p2').filter((n) => n === 'Plains')).toHaveLength(2);
    expect(lands(s, 'p2')).toHaveLength(5);
  });
  it('the player chooses which five lands to keep', () => {
    const s0 = scenario([], { defs: [NB, SWAMP], p1: { hand: ['Test Land Equalizer'], battlefield: ['Plains', 'Plains', 'Test Murk', 'Test Murk', 'Test Murk', 'Test Murk'] }, p2: { battlefield: Array(5).fill('Test Murk') } });
    const plains = s0.zones.battlefield.filter((id) => s0.objects[id]!.defId === 'Plains' && s0.objects[id]!.controller === 'p1');
    const s = resolveTaking(cast(s0, 'Test Land Equalizer'), [[plains[0]!, ...s0.zones.battlefield.filter((id) => s0.objects[id]!.defId === 'Test Murk' && s0.objects[id]!.controller === 'p1')]]);
    expect(lands(s, 'p1').sort()).toEqual(['Plains', 'Test Murk', 'Test Murk', 'Test Murk', 'Test Murk']);
  });
  it('negative: a player with exactly five lands keeps all of them and fetches nothing', () => {
    const s = run(5, 5);
    expect(lands(s, 'p1')).toHaveLength(5);
    expect(lands(s, 'p2')).toHaveLength(5);
    expect(lands(s, 'p2').filter((n) => n === 'Plains')).toHaveLength(0);
  });
  it('a player with four lands fetches one; the player with six sacrifices one', () => {
    const s = run(6, 4);
    expect(lands(s, 'p1')).toHaveLength(5);
    expect(lands(s, 'p2')).toHaveLength(5);
    expect(lands(s, 'p2').filter((n) => n === 'Plains')).toHaveLength(1);
  });
  it('each player who searched shuffles (both searched here), and the spell goes to the graveyard', () => {
    const s = run(2, 0);
    expect(lands(s, 'p1')).toHaveLength(5);
    expect(lands(s, 'p2')).toHaveLength(5);
    expect(find(s, 'Test Land Equalizer', 'graveyard', 'p1')).toBeDefined();
    const shuffles = s.log.filter((e) => /shuffles their library/.test(String((e as { text?: string }).text ?? ''))).length;
    expect(shuffles).toBeGreaterThanOrEqual(2);
  });
  it('negative: a player who is not under the cap keeps shuffling out of it (nobody fetched, nobody shuffles)', () => {
    const s = run(5, 8);
    const shuffles = s.log.filter((e) => /shuffles their library/.test(String((e as { text?: string }).text ?? ''))).length;
    expect(shuffles).toBe(0);
  });
  it('negative (CR 608.2d, "may"): a player with few lands who declines does not search, gets no land and is not shuffled', () => {
    const s = run(5, 2, false);
    expect(lands(s, 'p2')).toHaveLength(2);
    expect(lands(s, 'p2').filter((n) => n === 'Plains')).toHaveLength(0);
    expect(s.log.filter((e) => /shuffles their library/.test(String((e as { text?: string }).text ?? ''))).length).toBe(0);
  });
});
