/**
 * edh-j-609 (Commander round edh-j-609): the fold of its template (parser/templates/zz-cloud/edh-j-609.json), called from render/fold.ts#foldAtPlain. The fold compares
 * the whole step JSON, so the card's words are printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import { alt } from './text';
import { K } from './kernel';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * `mayHavePlayerReturnTarget` (CR 608.2d, 400.3, 404.1, 115.1; Neyam Shai Murad, eff.edhj609.may.thatPlayer.returnTarget.theirHand): you may have a player return a target card from
 * that player's own graveyard to their hand. The card's owner (the graveyard it is in) is the player who returns it; any other pairing is left to the text.
 */
function mayHavePlayerReturnTarget(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i] as { op?: string; who?: unknown; do?: { op?: string; what?: { ref?: string; id?: string }; to?: { zone?: string; owner?: unknown } }[] } | undefined;
  if (s?.op !== 'may' || !same(s.who, { ref: 'you' }) || s.do?.length !== 1) return null;
  const m = s.do[0]!;
  if (m.op !== 'move' || m.what?.ref !== 'target' || typeof m.what.id !== 'string' || m.to?.zone !== 'hand' || m.to.owner === undefined) return null;
  if (!same(Object.keys(m).sort(), ['op', 'to', 'what']) || !same(Object.keys(m.to).sort(), ['owner', 'zone'])) return null;
  const spec = st.specs.get(m.what.id);
  const filter = spec?.filter as { zone?: string; owner?: unknown; isCard?: boolean } | undefined;
  if (spec === undefined || spec.kind !== 'object' || spec.min !== 1 || spec.max !== 1 || filter?.zone !== 'graveyard' || filter.isCard !== true) return null;
  if (!same(filter.owner, m.to.owner) || !same(m.to.owner, { ref: 'event', role: 'recipient' })) return null;
  const phrase = K.specPhrase(spec, st); // zone and owner were checked above from the filter; the phrase says them
  st.used.add(m.what.id);
  st.mentioned.add(`t:${m.what.id}`);
  return { clauses: [plain(`you may have that player return ${phrase} to their hand`, { standalone: true })], consumed: 1 };
}

const onlyKeys = (e: object, keys: string[]): boolean => Object.keys(e).every((k) => keys.includes(k));

/**
 * `chooseThenYouPutIt` (CR 608.2d, 608.2c, 400.3, 110.2a; Neyam Shai Murad, eff.edhj609.player.chooses.cardInYourGraveyard.thenYouPutIt.battlefield): "<player> chooses a <description> card in
 * your graveyard, then you put it onto the battlefield under your control": the player's choice among the cards of your graveyard, and the move of that card by you. Exactly the two steps.
 */
function chooseThenYouPutIt(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (a?.op !== 'chooseObjects' || b?.op !== 'move' || a.as === undefined) return null;
  if (!onlyKeys(a, ['op', 'who', 'from', 'min', 'max', 'as']) || a.min !== 1 || a.max !== 1 || a.from.ref !== 'each') return null;
  const { isCard, owner, zone, ...rest } = a.from.filter as Record<string, unknown>;
  if (isCard !== true || owner !== 'you' || zone !== 'graveyard' || Object.keys(rest).length === 0) return null;
  if (a.who.ref === 'you' || !onlyKeys(b, ['op', 'what', 'to']) || !same(b.what, { ref: 'bound', name: a.as })) return null;
  if (!same(b.to, { zone: 'battlefield', controller: { ref: 'you' } })) return null;
  const who = a.who.ref === 'defending' ? 'defending player' : K.player(a.who, st, 'subject').text;
  const desc = K.np(rest as never, st, { det: 'a' });
  K.clause(a, st);
  K.clause(b, st);
  // the same two steps are also "<player> chooses a <description> card in your graveyard. Return that card to the battlefield." (the parser's eff.edhd91.player.chooses.cardInYourGraveyard
  // with eff.return.bf): the card is returned by the ability's controller, so it enters under that player's control (CR 110.2a)
  return { clauses: [plain(alt(`${who} chooses ${desc} card in your graveyard, then you put it onto the battlefield under your control`, `${who} chooses ${desc} card in your graveyard. return that card to the battlefield`), { standalone: true })], consumed: 2 };
}

export function foldEdhJ609(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return mayHavePlayerReturnTarget(list, i, st) ?? chooseThenYouPutIt(list, i, st);
}
