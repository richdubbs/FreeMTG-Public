/**
 * edh-j-107 (Commander worker 107): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10), in four-player games. Each test is named after the rule it checks, with its negative cases. CR cites are from memory: unverified.
 *
 *   CR 705.1, 118.12, 608.2c  "{4}, {T}: Flip a coin. If you win the flip, destroy target creature an opponent controls. If you lose the flip, destroy target creature you control unless you pay {3} and repeat this process."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { mpScenario, namesOn } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
// ---- Crooked Scales -------------------------------------------------------------------------------------------------------------------------------------------------

const SCALES = card('Test Scales', 'Artifact', '{T}: Flip a coin. If you win the flip, destroy target creature an opponent controls. If you lose the flip, destroy target creature you control unless you pay {3} and repeat this process.');
const BEAR = compileCard({ name: 'Test Bear', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Bear', oracle_text: '', colors: [], keywords: [], power: '2', toughness: '2' } as never);
const SEEDS = Array.from({ length: 24 }, (_, i) => `scales-${i}`);

interface Run { s: GameState; flips: ('heads' | 'tails')[]; paid: number; asked: number }
/** Activate the Scales (targets: p2's bear, p1's bear) with `pay` deciding every offer to pay {3} (the mana: `lands` Plains). */
function run(seed: string, pay: boolean, lands: number): Run {
  let s = mpScenario({ seed, defs: [SCALES, BEAR], zones: { p1: { battlefield: ['Test Scales', 'Test Bear', ...Array(lands).fill('Plains')] }, p2: { battlefield: ['Test Bear'] } } });
  const mine = find(s, 'Test Bear', 'battlefield', 'p1'), theirs = find(s, 'Test Bear', 'battlefield', 'p2');
  s = act(s, { type: 'activate', player: 'p1', source: find(s, 'Test Scales', 'battlefield', 'p1'), ability: 'p:0:0' } as never);
  let asked = 0, chosen = 0;
  for (let g = 0; g < 200 && s.pending; g++) {
    const p = s.pending as { kind: string; player: PlayerId; options?: unknown[] };
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: chosen++ === 0 ? theirs : mine } as TargetChoice] });
    else if (p.kind === 'payCost') { if (s.zones.stack.length > 0) s = answer(s, { kind: 'payCost', auto: true }); }
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: ['heads'] }); // the call: heads, so a heads result is a won flip
    else if (p.kind === 'yesNo') { asked++; s = answer(s, { kind: 'yesNo', yes: pay }); }
    else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = act(s, { type: 'pass', player: p.player }); }
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  const flips = s.log.map((l) => /and flips (heads|tails)/.exec(l.text)?.[1]).filter((x): x is 'heads' | 'tails' => x !== undefined);
  return { s, flips, paid: asked, asked };
}
const alive = (s: GameState, p: PlayerId): boolean => namesOn(s, p).includes('Test Bear');

describe('CR 705.1, 118.12, 608.2c: "Flip a coin. If you win the flip, destroy target creature an opponent controls. If you lose the flip, destroy target creature you control unless you pay {3} and repeat this process."', () => {
  it('is automated', () => expect(full(SCALES)).toBe(true));
  it('declining to pay: a won first flip destroys their creature and keeps yours; a lost one destroys yours and keeps theirs; one flip only', () => {
    const seen = new Set<string>();
    for (const seed of SEEDS) {
      const r = run(seed, false, 6);
      seen.add(r.flips[0]!);
      expect(r.flips.length, seed).toBe(1);
      if (r.flips[0] === 'heads') expect([alive(r.s, 'p1'), alive(r.s, 'p2')], seed).toEqual([true, false]);
      else expect([alive(r.s, 'p1'), alive(r.s, 'p2')], seed).toEqual([false, true]);
    }
    expect([...seen].sort()).toEqual(['heads', 'tails']); // both results happen over the seeds
  });
  it('paying {3} after every loss repeats the flip with the same two targets, until a win destroys their creature: yours is never destroyed', () => {
    let repeated = false;
    for (const seed of SEEDS) {
      const r = run(seed, true, 30);
      expect(r.flips.at(-1), seed).toBe('heads'); // it ends only on a win
      expect(r.flips.slice(0, -1).every((f) => f === 'tails'), seed).toBe(true);
      expect(r.asked, seed).toBe(r.flips.length - 1); // one offer after each lost flip
      expect([alive(r.s, 'p1'), alive(r.s, 'p2')], seed).toEqual([true, false]);
      if (r.flips.length > 1) repeated = true;
    }
    expect(repeated).toBe(true);
  });
  it('negative: with no mana to pay {3} a lost flip cannot be repeated: your creature is destroyed', () => {
    for (const seed of SEEDS) {
      const r = run(seed, true, 0);
      expect(r.flips.length, seed).toBe(1);
      if (r.flips[0] === 'tails') expect([alive(r.s, 'p1'), alive(r.s, 'p2')], seed).toEqual([false, true]);
    }
  });
});
