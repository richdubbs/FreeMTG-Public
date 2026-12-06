/**
 * edh-j-9 (Commander worker H, lane G; CR 123.1, 123.3, 603.4): readings of the `Cond` hole (parser/holes/cond.ts#atoms).
 *  - "it's an art sticker" (Goblin Airbrusher, Wee Champion: "Whenever you place a sticker, ... If it's an art sticker, instead ..."): after a trigger on a sticker being put on a permanent, the kind of
 *    that sticker (`eventSticker`; this build has every kind of sticker, so every other kind reads false). Only the pronoun "it" and a kind word.
 */
import type { Condition } from '../../types/ability';
import { P, anyPhraseAt, numberAt, phraseAt, type Alt, type HoleCtx } from './core';

const KINDS: readonly [readonly string[], 'name' | 'art' | 'ability' | 'powerToughness'][] = [
  [P('art sticker'), 'art'], [P('name sticker'), 'name'], [P('ability sticker'), 'ability'], [P('power and toughness sticker'), 'powerToughness'],
];

export function edhj9CondAt(ctx: HoleCtx, pos: number): Alt[] {
  const it = anyPhraseAt(ctx, pos, [P("it's a"), P("it's an"), P('it is a'), P('it is an')]);
  if (it < 0) return [];
  const out: Alt[] = [];
  for (const [ws, kind] of KINDS) {
    const end = anyPhraseAt(ctx, it, [ws]);
    if (end >= 0) out.push({ end, value: { cond: 'eventSticker', kind } satisfies Condition });
  }
  return out;
}

/** "it" in "for each name sticker on it" is the source only when the sentence is about the source itself ("~ gets ..."): never a target, an attached or a grouped object. */
function sentenceIsAboutSelf(ctx: HoleCtx, pos: number): boolean {
  let self = false;
  for (let i = pos - 3; i >= 0; i--) {
    const t = ctx.toks[i]!;
    if (t.kind === 'PUNCT' && (t.norm === '.' || t.norm === ':')) break;
    if (t.kind === 'SELF') self = true;
    if (['target', 'another', 'other', 'equipped', 'enchanted', 'each', 'all', 'that', 'those', 'they', 'them'].includes(t.norm)) return false;
  }
  return self;
}
const KIND_WORDS = [['name', 'name'], ['art', 'art'], ['ability', 'ability'], ['power and toughness', 'powerToughness']] as const;
const W_NUMBER_VOWELS = P('the number of unique vowels on that sticker');
const W_EACH_VOWEL = P('unique vowel on that sticker');

/**
 * `Qty` readings (CR 123.6e; _____ Bird Gets the Worm, _____-o-saurus, Wizards of the _____): "the number of unique vowels on that sticker" and, after "for each", "unique vowel on that sticker": the
 * different vowels of the name sticker the same resolution put (`{q:'stickerVowels'}`, effects/handlers/edh-next-147.ts#putSticker; 0 when no sticker was put).
 */
export function edhj9QtyAt(ctx: HoleCtx, pos: number): Alt[] {
  const out: Alt[] = [];
  const n = phraseAt(ctx, pos, W_NUMBER_VOWELS);
  if (n >= 0) out.push({ end: n, value: { q: 'stickerVowels' } as never });
  if (ctx.toks[pos - 2]?.norm === 'for' && ctx.toks[pos - 1]?.norm === 'each') {
    const e = phraseAt(ctx, pos, W_EACH_VOWEL);
    if (e >= 0) out.push({ end: e, value: { q: 'stickerVowels' } as never });
  }
  // edh-j-355 (CR 123.1; _____ _____ _____ Trespasser): "for each name sticker on it" / "the number of name stickers on ~": the stickers of a kind on the source itself
  const forEach = ctx.toks[pos - 2]?.norm === 'for' && ctx.toks[pos - 1]?.norm === 'each';
  for (const [kindWords, kind] of KIND_WORDS) {
    if (forEach && sentenceIsAboutSelf(ctx, pos)) {
      const e = phraseAt(ctx, pos, P(`${kindWords} sticker on it`));
      if (e >= 0) out.push({ end: e, value: { q: 'stickerCount', of: { ref: 'self' }, kind } as never });
    }
    const m = phraseAt(ctx, pos, P(`the number of ${kindWords} stickers on`));
    if (m >= 0 && ctx.toks[m]?.kind === 'SELF') out.push({ end: m + 1, value: { q: 'stickerCount', of: { ref: 'self' }, kind } as never });
  }
  // edh-j-661 (CR 123.6; Fight the _____ Fight, Last Voyage of the _____): "for each name sticker on this Aura with eight or more letters": the name stickers on the source whose words have that many letters
  const lenHead = forEach ? phraseAt(ctx, pos, P('name sticker on')) : phraseAt(ctx, pos, P('the number of name stickers on'));
  if (lenHead >= 0 && ctx.toks[lenHead]?.kind === 'SELF' && phraseAt(ctx, lenHead + 1, P('with')) >= 0) {
    const n = numberAt(ctx, lenHead + 2);
    const e = n === undefined ? -1 : anyPhraseAt(ctx, lenHead + 3, [P('or more letters'), P('or fewer letters')]);
    if (n !== undefined && e >= 0) {
      const more = phraseAt(ctx, lenHead + 3, P('or more letters')) >= 0;
      out.push({ end: e, value: { q: 'stickerCount', of: { ref: 'self' }, kind: 'name', ...(more ? { minLetters: n } : { maxLetters: n }) } as never });
    }
  }
  out.push(...edhj9LettersAt(ctx, pos));
  return out;
}

const W_NUMBER_OF = P('the number of');
const W_LETTERS_IN = P("'s in name stickers on");
/**
 * `Qty` reading (CR 123.6; Make a _____ Splash, _____ Balls of Fire): "the number of u's in name stickers on ~": the times a letter is written in the name stickers on the card itself.
 */
export function edhj9LettersAt(ctx: HoleCtx, pos: number): Alt[] {
  const n = phraseAt(ctx, pos, W_NUMBER_OF);
  if (n < 0) return [];
  const t = ctx.toks[n];
  if (t === undefined || t.kind !== 'WORD' || !/^[a-z]$/.test(t.norm)) return [];
  const e = phraseAt(ctx, n + 1, W_LETTERS_IN);
  if (e < 0 || ctx.toks[e]?.kind !== 'SELF') return [];
  return [{ end: e + 1, value: { q: 'stickerLetters', letter: t.norm, of: { ref: 'self' } } as never }];
}
