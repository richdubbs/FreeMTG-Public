/**
 * Cloud std-dsk (the Duskmourn slice of the Standard backlog): small hole grammars of its templates (parser/templates/zz-cloud/std-dsk.json).
 *
 * `ListedCounterKind`: one counter kind of a list of kinds to choose from, "put a flying, lifelink, or +1/+1 counter on it" (CR 122.1, 122.1b, 608.2d: the
 * controller chooses one kind as the ability resolves): a signed pair ("+1/+1") or a LISTED counter kind or keyword counter of one or two words ("lifelink",
 * "first strike"). Unlike `CounterKind` it needs no "counter" right after it (the kinds of a list share one noun), and it never reads an arbitrary word
 * (guard G2: an unlisted word yields no parse, where `CounterKind` accepts it as a weak kind). Value: the kind (string).
 */
import type { Alt, HoleFn } from './core';
import { isSignedPair } from './tok';

export const listedCounterKind: HoleFn = (ctx, pos) => {
  const t = ctx.toks[pos];
  if (t === undefined) return [];
  const out: Alt[] = [];
  const listed = (w: string): boolean => ctx.vocab.counterKinds.has(w) || ctx.vocab.keywords.has(w);
  if (isSignedPair(t)) out.push({ end: pos + 1, value: t.norm });
  if (t.kind === 'WORD' && listed(t.norm)) out.push({ end: pos + 1, value: t.norm });
  const t2 = ctx.toks[pos + 1];
  if (t.kind === 'WORD' && t2?.kind === 'WORD' && listed(`${t.norm} ${t2.norm}`)) out.push({ end: pos + 2, value: `${t.norm} ${t2.norm}` });
  return out;
};

/**
 * `NotSameNameCard`: the description of a card that "doesn't have the same name as" an object of a described set ("a Room card that doesn't have the same name as a
 * Room you control", CR 201.2), and nothing else: the `Filter` readings whose filter carries that negated name comparison (parser/holes/filter.ts#notSameNameAs).
 * A search template reads it after "for a" without competing with its ordinary "for a <Filter> card" form. Value: the filter.
 */
export const notSameNameCard: HoleFn = (ctx, pos) =>
  ctx.call('Filter', pos)
    .filter((a) => {
      const f = a.value as { not?: { sharesWith?: { with?: { ref?: string }; quality?: string } }; zone?: unknown } | null;
      return f?.not?.sharesWith?.quality === 'name' && f.not.sharesWith.with?.ref === 'each' && f.zone === undefined;
    })
    // the zone of the card is the template's ("search your library for"), so the hole's "no zone stated" note does not apply; every other note stays
    .map((a) => ({ ...a, ...(a.flags ? { flags: a.flags.filter((x) => x !== 'zone-unstated') } : {}) }));

/**
 * edh-c-51 (CR 400.1, 701.9a; Persecute, Tsabo's Decree): `CardsOfTemplateZone`, the description of cards whose zone the template states ("... reveals their hand and
 * discards all <cards>": the cards of the hand): the `Filter` readings of cards of an earlier choice ("of that color", "of that type", "with that name") with no zone of their own and no controller, only the `zone-unstated` note of the hole dropped.
 */
export const cardsOfTemplateZone: HoleFn = (ctx, pos) =>
  ctx.call('Filter', pos)
    .filter((a) => {
      const f = a.value as { zone?: unknown; controller?: unknown; owner?: unknown; chosen?: unknown; sharesWith?: { with?: { ref?: string; $anaphor?: { text?: string } }; quality?: string } } | null;
      // edh-e-9: also a plain description of colorless or multicolored cards ("colorless nonland cards", "multicolored cards"; Shatter Assumptions), not only an earlier choice
      // (never "nonland cards" or a mana value: those are the older edh-c-32 and edh-c-74 templates')
      const plain = f !== null && typeof f === 'object' && ((f as { colorless?: boolean }).colorless === true || (f as { multicolored?: boolean }).multicolored === true);
      // edh-e-133 (CR 105.1, 608.2h; Mind Extraction): "cards of each of the sacrificed creature's colors" (a quality shared with the creature the cost sacrificed)
      const ofSacrificed = f?.sharesWith?.quality === 'color' && /^the sacrificed \w+$/.test(f.sharesWith.with?.$anaphor?.text ?? '');  // (still the anaphor the lowering binds to the cost's sacrifice, or fails closed)
      // edh-f-6 (CR 202.3, 608.2c-d; Void): "nonland cards with mana value equal to the number" (the number an earlier "Choose a number" of the ability chose: an earlier choice too)
      const ofChosenNumber = (f as { manaValue?: { op?: string; value?: { q?: string } } } | null)?.manaValue?.op === '==' && (f as { manaValue?: { value?: { q?: string } } }).manaValue?.value?.q === 'chosenNumber';
      return f !== null && typeof f === 'object' && (f.chosen !== undefined || plain || ofSacrificed || ofChosenNumber) && f.zone === undefined && f.controller === undefined && f.owner === undefined;
    })
    .map((a) => ({ ...a, ...(a.flags ? { flags: a.flags.filter((x) => x !== 'zone-unstated') } : {}) }));
