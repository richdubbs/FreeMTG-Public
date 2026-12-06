/**
 * edh-next-147 (CR 123.6, 123.6a-c, 613.1c; _____ Goblin): the name of an object with name stickers on it. A name sticker's words are added to the object's name (a
 * text-changing effect, layer 3): start from the name the object has after layers 1 and 2 (its copiable values), then put each sticker's words, in timestamp order (the
 * order of `GameObject.nameStickers`), after the number of words that were before it when it was placed (`at`), or at the end when the name now has fewer words. A word
 * is a run of non-space characters; a blank line ("_____") is not a word (CR 123.6a). Name stickers never change or remove the other words; an object with no name gets
 * the sticker's words as its name (CR 123.6b). Pure: it reads only the object's own record.
 */
import type { Chars } from '../rules/characteristics';
import type { GameObject, GameState } from '../types/state';
import type { LiveEffect } from './api';

const isWord = (t: string): boolean => !/^_+$/.test(t);

/** The name `name` with the words `text` put after `at` of its words (at the end when it has fewer; at the beginning for 0). */
export function stickeredName(name: string, text: string, at: number): string {
  const toks = name.split(' ').filter((t) => t.length > 0);
  let index = 0; // the token the sticker's words go before
  if (at > 0) {
    let words = 0;
    index = toks.length;
    for (let i = 0; i < toks.length; i++) {
      if (!isWord(toks[i]!)) continue;
      words++;
      if (words === at) { index = i + 1; break; }
    }
  }
  return [...toks.slice(0, index), ...text.split(' ').filter((t) => t.length > 0), ...toks.slice(index)].join(' ');
}

/** The number of words in a name (CR 123.6a). */
export const nameWords = (name: string): number => name.split(' ').filter((t) => t.length > 0 && isWord(t)).length;

/** CR 123.6e: the number of different vowels (A, E, I, O, U and Y, either case) on a sticker. */
export const uniqueVowels = (text: string): number => new Set([...text.toLowerCase()].filter((ch) => 'aeiouy'.includes(ch))).size;

/** `c` with the name stickers of `o` applied (in place, as the other per-object parts are); unchanged without stickers. */
export function withNameStickers(o: GameObject, c: Chars): Chars {
  const stickers = o.nameStickers;
  if (stickers === undefined || stickers.length === 0) return c;
  let name = c.name;
  for (const st of stickers) name = stickeredName(name, st.text, st.at);
  c.name = name;
  if (c.names.length <= 1) c.names = [name];
  return c;
}

/**
 * edh-j-302 (CR 123.1, 123.7-123.9, 613.1f, 613.4b, 613.7): the ability and power and toughness stickers on objects as continuous effects of the layer system, one per sticker, with the
 * timestamp the sticker was put on with (a sticker is not a copiable value, CR 123.1; a later power and toughness sticker takes precedence, CR 123.8). An ability sticker gives its
 * abilities in layer 6 to the object it is on, on the battlefield and in any other public zone (CR 123.7); a power and toughness sticker sets the power and toughness of that object in
 * layer 7b while it is a creature (CR 123.8; a Vehicle card that is not a creature is left out). An art sticker has no effect (CR 123.9). Pure: reads only the objects.
 */
export function stickerEffects(s: GameState): LiveEffect[] {
  if (!s.players.some((p) => p.stickers?.some((st) => st.kind === 'ability' || st.kind === 'powerToughness'))) return []; // nobody has one to put on anything
  const out: LiveEffect[] = [];
  for (const id in s.objects) {
    const o = s.objects[id]!;
    const placed = o.kindStickers;
    if (placed === undefined || placed.length === 0) continue;
    const source = { id: o.id, zone: o.zone };
    for (const st of placed) {
      if (st.kind === 'ability' && (st.abilities?.length ?? 0) > 0) {
        out.push({ id: `stk:${o.id}:${st.id}`, source, timestamp: st.stamp, controller: o.controller, effect: { s: 'continuous', affects: { ref: 'fixed', objects: [source] }, mods: [{ layer: 6, add: st.abilities! }] } });
      } else if (st.kind === 'powerToughness') {
        out.push({
          id: `stk:${o.id}:${st.id}`, source, timestamp: st.stamp, controller: o.controller,
          effect: { s: 'continuous', affects: { ref: 'each', filter: { self: true, types: ['Creature'], zone: o.zone } }, mods: [{ layer: '7b', power: st.power ?? 0, toughness: st.toughness ?? 0 }] },
        });
      }
    }
  }
  return out;
}

/** Does any player have an ability or power and toughness sticker to put on an object, or does any object have one on it (statics/live.ts#layerSourcesPresent)? Cheap: the players first. */
export function stickerEffectsPresent(s: GameState): boolean {
  if (!s.players.some((p) => p.stickers?.some((st) => st.kind === 'ability' || st.kind === 'powerToughness'))) return false;
  for (const id in s.objects) if ((s.objects[id]!.kindStickers?.length ?? 0) > 0) return true;
  return false;
}

/** edh-j-302 (CR 123.4): is the object stickered, with a sticker of any kind on it (or of the one kind `kind`)? Stickers stay with an object in a public zone (CR 123.5), so no zone matters. */
export function hasSticker(o: GameObject, kind?: 'name' | 'art' | 'ability' | 'powerToughness'): boolean {
  if (kind === undefined) return (o.nameStickers?.length ?? 0) > 0 || (o.kindStickers?.length ?? 0) > 0;
  if (kind === 'name') return (o.nameStickers?.length ?? 0) > 0;
  return o.kindStickers?.some((st) => st.kind === kind) === true;
}

/**
 * edh-j-355 / edh-j-661 (CR 123.1, 123.6): how many stickers of the kind `kind` ('any': every kind) are on the object; with `minLetters` / `maxLetters`, only the name stickers whose words have at least / at most that
 * many letters (letters only, not spaces or punctuation). Read by effects/eval.ts (a step) and statics/match.ts (a static ability).
 */
export function stickerCountOf(o: GameObject, kind: 'any' | 'name' | 'art' | 'ability' | 'powerToughness', minLetters?: number, maxLetters?: number): number {
  const letters = (text: string): number => [...text].filter((ch) => /\p{L}/u.test(ch)).length;
  const names = kind === 'any' || kind === 'name'
    ? (o.nameStickers ?? []).filter((st) => (minLetters === undefined || letters(st.text) >= minLetters) && (maxLetters === undefined || letters(st.text) <= maxLetters)).length : 0;
  const others = kind === 'name' ? 0 : (o.kindStickers ?? []).filter((st) => kind === 'any' || st.kind === kind).length;
  return names + others;
}
