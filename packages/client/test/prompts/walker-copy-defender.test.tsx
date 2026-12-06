/**
 * An attack on one of two planeswalkers of one name, the card and its Spark Double copy (CR 508.1b, 707.2): the attack menu and the blockers' list say which
 * one ("Jace Beleren (card: Spark Double, Alice's)"), as the target choices already do, instead of "#1, loyalty 5" / "#2, loyalty 5". Driven with the real engine.
 */
import type { DecisionAnswer, GameState } from '@openmtg/engine';
import { viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { defenderLabels, defenderName } from '../../src/prompts/names';
import { answer, castAuto, pass, scenario } from '../../../engine/test/m3/scenario';

function jaceAndCopy(): { s: GameState; jace: string; copy: string } {
  let s = scenario(['Jace Beleren', 'Spark Double', 'Island'], { p1: { battlefield: [{ name: 'Jace Beleren', counters: { loyalty: 4 } }, 'Island', 'Island', 'Island', 'Island'], hand: ['Spark Double'] } });
  s = pass(pass(castAuto(s, 'Spark Double')));
  const jace = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Jace Beleren')!;
  expect(s.pending?.kind).toBe('chooseObjects');
  s = answer(s, { kind: 'chooseObjects', ids: [jace] } as DecisionAnswer);
  const copy = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Spark Double')!;
  expect(s.objects[copy]!.counters['loyalty']).toBe(4); // 3 printed + 1 (Spark Double's exception)
  return { s, jace, copy };
}

describe('attacking one of two planeswalkers of one name', () => {
  it('names the copy by its card for the attacker and on the blockers\' list', () => {
    const { s, jace, copy } = jaceAndCopy();
    const view = viewFor(s, 'p2');
    expect(defenderName(view, jace)).toBe("Jace Beleren (Alice's)");
    expect(defenderName(view, copy)).toBe("Jace Beleren (card: Spark Double, Alice's)");
    const labels = defenderLabels(view, ['p1', jace, copy]);
    expect(labels[jace]).toBe("Jace Beleren (Alice's)");
    expect(labels[copy]).toBe("Jace Beleren (card: Spark Double, Alice's)");
  });
});
