/**
 * edh-j-40 (Commander group B/D, part 20): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, the cards'
 * wordings, design 6.10). CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m5/helpers';
import { card } from '../cmd3/helpers';
import { mpScenario } from '../../m12/rules/helpers';

// ---- Mogg Assassin ---------------------------------------------------------------------------------------------------------------------------------------------------
// CR 601.2c, 601.7a (the opponent chooses the second target), 705.1-705.2 (the coin flip), 608.2c. Scryfall rulings are not repeated here: the text is the whole card.
const HIT = card('Test Coin Hitman', 'Sorcery', 'You choose target creature an opponent controls, and that opponent chooses target creature. Flip a coin. If you win the flip, destroy the creature you chose. If you lose the flip, destroy the creature your opponent chose.');
const MINE = card('Test Mine Ox', 'Creature — Ox', '', ['2', '2']);
const THEIRS = card('Test Their Bear', 'Creature — Bear', '', ['2', '2']);
const DEFS: CardDef[] = [HIT, MINE, THEIRS];

interface Run { s: GameState; choosers: string[] }
function play(seed: string): Run {
  let s = scenario(['Plains'], { p1: { hand: ['Test Coin Hitman'], battlefield: ['Test Mine Ox'] }, p2: { battlefield: ['Test Their Bear'] }, defs: DEFS, seed });
  const mine = find(s, 'Test Mine Ox', 'battlefield', 'p1');
  const theirs = find(s, 'Test Their Bear', 'battlefield', 'p2');
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Coin Hitman', 'hand', 'p1') });
  const choosers: string[] = [];
  let asked = 0;
  for (let guard = 0; guard < 80; guard++) {
    const d = s.pending as unknown as { kind: string; prompt?: string; player?: string } | undefined;
    if (d?.kind === 'chooseTargets') {
      choosers.push(String(d.player));
      s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: asked++ === 0 ? theirs : mine }] } as never); // you pick their Bear; the opponent picks your Ox
    } else if (d?.kind === 'chooseOption' && (d.prompt ?? '').startsWith('Call the coin flip')) s = answer(s, { kind: 'chooseOption', ids: ['heads'] });
    else if (d?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d?.kind === 'priority' && s.zones.stack.length === 0) break;
    else if (d?.kind === 'priority') s = pass(s);
    else throw new Error(`unexpected decision ${JSON.stringify(d)}`);
  }
  return { s, choosers };
}
const alive = (s: GameState, name: string): boolean => s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === name);

describe('CR 601.2c, 601.7a, 705.1: "You choose target creature an opponent controls, and that opponent chooses target creature. Flip a coin. ..."', () => {
  const seeds = ['mog-a', 'mog-b', 'mog-c', 'mog-d', 'mog-e', 'mog-f', 'mog-g', 'mog-h'];
  it('the Assassin text is automated', () => {
    const mogg = card('Test Mogg Taker', 'Creature — Goblin Assassin', '{T}: You choose target creature an opponent controls, and that opponent chooses target creature. Flip a coin. If you win the flip, destroy the creature you chose. If you lose the flip, destroy the creature your opponent chose.', ['1', '1']);
    expect(mogg.automation.level).toBe('full');
    expect(HIT.automation.level).toBe('full');
  });
  it('you choose first, then the OPPONENT (p2) chooses the second target', () => {
    const { choosers } = play('mog-a');
    expect(choosers).toEqual(['p1', 'p2']);
  });
  it('exactly one creature is destroyed, whichever way the flip goes: the one you chose on a win, the one your opponent chose on a loss; both results occur', () => {
    const kinds = new Set<string>();
    for (const seed of seeds) {
      const { s } = play(seed);
      const bear = alive(s, 'Test Their Bear');
      const ox = alive(s, 'Test Mine Ox');
      expect(bear !== ox, seed).toBe(true); // one died, never both and never none
      kinds.add(bear ? 'lost-flip-ox-died' : 'won-flip-bear-died');
    }
    expect([...kinds].sort()).toEqual(['lost-flip-ox-died', 'won-flip-bear-died']);
  });
});

describe('CR 601.7a: "that opponent" is the controller of the first target (four players)', () => {
  it('after you choose the creature of p3, p3 (not p2, not the caster) chooses the second target', () => {
    let s = mpScenario({ players: 4, defs: DEFS, zones: { p1: { hand: ['Test Coin Hitman'], battlefield: ['Test Mine Ox'] }, p2: { battlefield: ['Test Their Bear'] }, p3: { battlefield: ['Test Their Bear'] } } });
    const p3Bear = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p3')[0]!;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Coin Hitman', 'hand', 'p1') });
    const who: string[] = [];
    for (let guard = 0; guard < 20; guard++) {
      const d = s.pending as unknown as { kind: string; player?: string; candidates?: { id?: string }[]; options?: unknown } | undefined;
      if (d?.kind !== 'chooseTargets') break;
      who.push(String(d.player));
      if (who.length === 1) s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: p3Bear }] } as never);
      else break;
    }
    expect(who).toEqual(['p1', 'p3']);
  });
});
