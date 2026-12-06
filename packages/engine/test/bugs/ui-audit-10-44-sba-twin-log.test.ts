/**
 * A state-based death says which one died when its controller has another permanent of the same name (rules/whose.ts), as the "is destroyed" line does:
 * a Clone that copies Grizzly Bears and is given -4/-4 dies as "Grizzly Bears (copy)", not as a bare "Grizzly Bears" that reads like the card that stays
 * (CR 704.5f, 707.2). Without a twin the line stays plain.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, castAuto, find, pass, passBoth, scenario } from '../m3/scenario';

const GRASP: CardDef = compileCard({ name: 'Grasp of Darkness', layout: 'normal', mana_cost: '{B}{B}', type_line: 'Instant', oracle_text: 'Target creature gets -4/-4 until end of turn.', colors: ['B'], keywords: [] } as OracleCard);
const resolve = (s: GameState): GameState => { for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = pass(s); return s; };
const lines = (s: GameState, from = 0): string[] => s.log.slice(from).map((l) => l.text);

function graspThe(target: 'clone' | 'card'): string[] {
  let s = scenario(['Grizzly Bears', 'Clone', 'Island', 'Swamp'], { defs: [GRASP], p1: { hand: ['Clone', 'Grasp of Darkness'], battlefield: ['Grizzly Bears', 'Island', 'Island', 'Island', 'Island', 'Swamp', 'Swamp'] } });
  const bears = find(s, 'Grizzly Bears', 'battlefield');
  s = castAuto(s, 'Clone');
  s = passBoth(s);
  for (let guard = 0; guard < 5 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const d = s.pending as { kind: string };
    if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [bears] });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  const clone = find(s, 'Clone', 'battlefield');
  const n = s.log.length;
  s = castAuto(s, 'Grasp of Darkness', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: target === 'clone' ? clone : bears }] }] });
  s = resolve(s);
  return lines(s, n);
}

describe('CR 704.5f: a state-based death names which of two of the same name', () => {
  it('the Clone copying Grizzly Bears dies as "Grizzly Bears (copy)"', () => {
    expect(graspThe('clone')).toContain("Grizzly Bears (copy) is put into its owner's graveyard (toughness 0 or less from Grasp of Darkness).");
  });
  it('the card itself dies as plain "Grizzly Bears" beside its copy', () => {
    const l = graspThe('card');
    expect(l.some((x) => /^Grizzly Bears( \([^)]*\))? is put into its owner's graveyard/.test(x))).toBe(true);
    expect(l.join('\n')).not.toContain('Grizzly Bears (copy) is put into');
  });
});
