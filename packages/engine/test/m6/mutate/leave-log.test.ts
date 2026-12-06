/**
 * CR 731.3: the log names every card and token of a merged permanent that left the battlefield, and the zone each was put into (the player sees where the
 * cards under the picture went, not only the topmost one).
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { DOOM, ELVES, BEARS, GEMRAZER, LEYLINE, OVER, UNDER, act, drive, find, mutate, resolveTop, table, target, tokenOf } from './support';

const ANTHEM = 'Glorious Anthem';
const anthem = (s: GameState) => (s.zones.battlefield.some((x) => s.objects[x]!.defId === ANTHEM) ? [target(find(s, ANTHEM, 'battlefield', 'p2'))] : []);
function kill(s: GameState, id: string): GameState {
  let t = s;
  while (t.zones.stack.length > 0) t = resolveTop(t);
  const card = t.zones.hand.p1!.find((x) => t.objects[x]!.defId === 'Test Doom')!;
  return resolveTop(drive(act(t, { type: 'cast', player: 'p1', card }), [target(id)]));
}
const leaveLine = (s: GameState): string => s.log.find((l) => l.text.startsWith('The merged permanent leaves the battlefield'))!.text;

describe('CR 731.3: the log says where each card of a merged permanent went', () => {
  it('Gemrazer on top of Llanowar Elves, destroyed: both names and the graveyard', () => {
    let s = table([ELVES], { hand: ['Test Doom'], defs: [DOOM] });
    const id = find(s, ELVES, 'battlefield');
    s = kill(resolveTop(mutate(s, id), [OVER]), id);
    expect(leaveLine(s)).toBe("The merged permanent leaves the battlefield as one permanent: Gemrazer and Llanowar Elves are put into their owners' graveyards.");
  });
  it('Gemrazer under a Grizzly Bears token, with Leyline of the Void: the card is exiled, the token goes to the graveyard', () => {
    let s = table([], { hand: ['Test Doom'], theirs: [LEYLINE, ANTHEM], more: [BEARS], defs: [DOOM] });
    const tok = tokenOf(s, BEARS);
    s = kill(resolveTop(mutate(tok.s, tok.id), [UNDER, ...anthem(tok.s)]), tok.id);
    expect(leaveLine(s)).toBe("The merged permanent leaves the battlefield as one permanent: Grizzly Bears is put into its owner's graveyard; Gemrazer is put into exile.");
    expect(s.zones.exile.some((x) => s.objects[x]!.defId === GEMRAZER)).toBe(true);
  });
});
