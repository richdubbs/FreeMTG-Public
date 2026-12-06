/**
 * CR 707.8, 712.8d, 712.8f: a modal double-faced permanent that becomes a copy of another double-faced card (Valki, God of Lies copying the Toralf, God of
 * Fury it exiled) has only the copied face's characteristics, but the card that represents it is still its own card: its other face is its own back face
 * (Tibalt, Cosmic Impostor), never the copied card's (Toralf's Hammer). The "Front face up (back: ...)" line names the object's own back face.
 */
import { act, answer, find, scenario } from '../../../engine/test/m3/scenario';
import { getChars, legalActions, viewFor, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { statusLines } from '../../src/cards/objectStatus';

const VALKI = 'Valki, God of Lies // Tibalt, Cosmic Impostor';
const TORALF = "Toralf, God of Fury // Toralf's Hammer";

/** Pass and answer until the stack is empty: X is `x`, every other choice its first option, "you may" yes. */
function settle(s: GameState, x: number): GameState {
  let t = s;
  for (let i = 0; i < 80 && (t.zones.stack.length > 0 || t.pending?.kind !== 'priority'); i++) {
    const d = t.pending!;
    if (d.kind === 'priority') t = act(t, { type: 'pass', player: d.player });
    else if (d.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseNumber') t = answer(t, { kind: 'chooseNumber', n: x });
    else if (d.kind === 'chooseObjects') t = answer(t, { kind: 'chooseObjects', ids: d.options.slice(0, Math.max(1, d.min)) });
    else if (d.kind === 'yesNo') t = answer(t, { kind: 'yesNo', yes: true });
    else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
  }
  return t;
}

describe('CR 707.8: a double-faced copy names its own other face', () => {
  it("Valki as a copy of Toralf: back face Tibalt, Cosmic Impostor, not Toralf's Hammer", () => {
    let s = scenario([VALKI, TORALF, 'Swamp'], { p1: { hand: [VALKI], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp'] }, p2: { hand: [TORALF] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, VALKI, 'hand') });
    s = settle(s, 0);
    const valki = find(s, VALKI, 'battlefield');
    expect(s.objects[find(s, TORALF, 'exile')]).toBeDefined();
    const ability = legalActions(s, 'p1').find((a) => a.action.type === 'activate' && a.action.source === valki)!;
    s = settle(act(s, ability.action), 4); // CR 202.3: Toralf's mana value is 4
    expect(getChars(s, valki).name).toBe('Toralf, God of Fury');
    const view = viewFor(s, 'p1');
    const lines = statusLines(view, view.objects[valki]!).map((l) => l.text);
    expect(lines).toContain('Front face up (back: Tibalt, Cosmic Impostor)');
    expect(lines.join(' ')).not.toContain("Toralf's Hammer");
  });
});
