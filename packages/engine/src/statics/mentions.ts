/**
 * Could anything in a game give an object a keyword or a cost-modifier kind it does not show now? A definition of the game, a continuous effect record, a
 * "the next spell you cast" rider or a sticker can; nothing else adds one. `gameMentions(s, word)` is false only when none of them names `word` (as a JSON
 * string, e.g. "assist" or "floor"), so a question about that word can be skipped: it would find nothing. Conservative: any mention counts, and any sticker
 * on any object counts. Memoized per definitions map and per effect record (both immutable).
 */
import type { GameState } from '../types/state';

const MEMO = new Map<string, WeakMap<object, boolean>>();

export function gameMentions(s: GameState, word: string): boolean {
  let memo = MEMO.get(word);
  if (memo === undefined) MEMO.set(word, (memo = new WeakMap()));
  const needle = JSON.stringify(word);
  const names = (o: object): boolean => {
    let v = memo!.get(o);
    if (v === undefined) memo!.set(o, (v = JSON.stringify(o).includes(needle)));
    return v;
  };
  if (names(s.defs)) return true;
  for (const e of s.continuousEffects) if (names(e)) return true;
  if ((s.turn.nextSpell ?? []).length > 0 && JSON.stringify(s.turn.nextSpell).includes(needle)) return true;
  for (const id in s.objects) if ((s.objects[id]!.kindStickers?.length ?? 0) > 0) return true;
  return false;
}
