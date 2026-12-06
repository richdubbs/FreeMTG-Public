/**
 * CR 117.3c, 601.2i (cites from memory, unverified): after a player casts a spell they receive priority; with Full control on the game never passes it
 * for them, so they can respond to their own spell (Twincast on their own Torch the Tower).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, DEFAULT_STOPS, legalActions, type GameState, type OracleCard } from '../../src/index';
import { act, answer, scenario } from '../m3/scenario';

const TORCH = compileCard({
  name: 'Torch the Tower', layout: 'normal', mana_cost: '{R}', type_line: 'Instant', colors: ['R'], keywords: ['Bargain', 'Scry'],
  oracle_text: 'Bargain (You may sacrifice an artifact, enchantment, or token as you cast this spell.)\nTorch the Tower deals 2 damage to target creature or planeswalker. If this spell was bargained, instead it deals 3 damage to that permanent and you scry 1.\nIf a permanent dealt damage by Torch the Tower would die this turn, exile it instead.',
} as OracleCard);
const LIONS = compileCard({ name: 'Savannah Lions', layout: 'normal', mana_cost: '{W}', type_line: 'Creature — Cat', oracle_text: '', colors: ['W'], keywords: [], power: '2', toughness: '1' } as OracleCard);

/** Answer every question of the cast with a simple choice (the first option; bargain yes / no; Sol Ring sacrificed), until a priority decision. */
function finishCast(s0: GameState, bargain: boolean): GameState {
  let s = s0;
  for (let g = 0; g < 20 && s.pending && s.pending.kind !== 'priority'; g++) {
    const lions = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Savannah Lions')!;
    const ring = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Sol Ring');
    const tries: unknown[] = [
      { kind: 'chooseTargets', targets: [{ kind: 'object', id: lions }] },
      { kind: 'yesNo', yes: bargain },
      { kind: 'chooseObjects', chosen: bargain && ring ? [ring] : [] },
      { kind: 'payCost', auto: true },
      { kind: 'chooseOption', index: bargain ? 0 : 1 },
    ];
    let next: GameState | null = null;
    for (const a of tries) {
      try { next = answer(s, a as never); break; } catch { /* another shape */ }
    }
    if (!next) throw new Error(`cannot answer ${JSON.stringify(s.pending)}`);
    s = next;
  }
  return s;
}

describe('Full control: the caster gets priority after casting their own instant', () => {
  for (const bargain of [false, true]) {
    it(`Torch the Tower${bargain ? ' bargained (Sol Ring sacrificed)' : ''}: Player 1 is asked with it on the stack`, () => {
      let s = scenario(['Mountain', 'Sol Ring', 'Twincast', 'Island'], {
        defs: [TORCH, LIONS],
        p1: { hand: ['Torch the Tower', 'Twincast'], battlefield: ['Mountain', 'Island', 'Island', 'Sol Ring'] },
        p2: { battlefield: ['Savannah Lions'] },
      });
      s.players[0]!.stops = { ...DEFAULT_STOPS, fullControl: true };
      s.players[1]!.stops = { ...DEFAULT_STOPS };
      const cast = legalActions(s, 'p1').find((a) => a.label.startsWith('Cast Torch the Tower'))!;
      s = finishCast(act(s, cast.action), bargain);
      expect(s.zones.stack.map((id) => s.objects[id]!.defId)).toEqual(['Torch the Tower']);
      expect(s.pending).toMatchObject({ kind: 'priority', player: 'p1' });
      expect(legalActions(s, 'p1').some((a) => a.label.startsWith('Cast Twincast'))).toBe(true);
    });
  }
});
