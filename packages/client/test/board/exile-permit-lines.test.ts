/**
 * An exiled card a player may play because of an impulse draw (Light Up the Stage: "Exile the top two cards of your library. Until the end of your next
 * turn, you may play those cards.", CR 611.2a) says who may play it and until when in the exile pile (cards/objectStatus.ts#exileStatusLines), for the
 * player who cast it and for the opponent, so the other player can tell which of those cards are still usable. A plain exiled card says nothing of it.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type GameState } from '@openmtg/engine';
import { exileStatusLines } from '../../src/cards/objectStatus';
import { castAuto, find, passBoth, scenario } from '../prompts/harness';

const LIGHT_UP = compileCard({
  oracle_id: 'test-light-up-the-stage', name: 'Light Up the Stage', layout: 'normal', mana_cost: '{2}{R}', cmc: 3, type_line: 'Sorcery',
  oracle_text: 'Spectacle {R} (You may cast this spell for its spectacle cost rather than its mana cost if an opponent lost life this turn.)\nExile the top two cards of your library. Until the end of your next turn, you may play those cards.',
  colors: ['R'], color_identity: ['R'], keywords: ['Spectacle'],
} as never);

function cast(): GameState {
  const s0 = scenario(['Mountain', 'Grizzly Bears', 'Hill Giant'], {
    p1: { hand: ['Light Up the Stage'], library: ['Grizzly Bears', 'Mountain'], battlefield: ['Mountain', 'Mountain', 'Mountain'] },
    p2: { exile: ['Hill Giant'] },
    defs: [LIGHT_UP],
  });
  return passBoth(castAuto(s0, 'Light Up the Stage'));
}
const lines = (s: GameState, viewer: 'p1' | 'p2', id: string): string[] => {
  const v = viewFor(s, viewer);
  return exileStatusLines(v, v.objects[id]!).map((l) => l.text);
};

describe('CR 611.2a: who may play an exiled card, and until when', () => {
  it('the caster reads it as theirs, the opponent with the caster named', () => {
    const s = cast();
    const bears = find(s, 'Grizzly Bears', 'exile');
    const mountain = find(s, 'Mountain', 'exile');
    expect(lines(s, 'p1', bears)).toEqual(['You may play it until the end of your next turn']);
    expect(lines(s, 'p2', bears)).toEqual(["Alice may play it until the end of Alice's next turn"]);
    expect(lines(s, 'p2', mountain)).toEqual(["Alice may play it until the end of Alice's next turn"]);
  });
  it('a card exiled with no permission says nothing of it', () => {
    const s = cast();
    const giant = find(s, 'Hill Giant', 'exile');
    expect(lines(s, 'p1', giant)).toEqual([]);
    expect(lines(s, 'p2', giant)).toEqual([]);
  });
});
