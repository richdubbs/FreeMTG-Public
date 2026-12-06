/**
 * edh-e-87 (group E, EDHREC leftover of edh-e-64): the folds of its templates, called from render/fold.ts#foldAt.
 *
 * `revealPutAllChosenName` (CR 701.20a, 608.2c, 201.3, 607.2d; eff.edhe87.reveal.top.putAll.chosenName.hand; Wood Sage): "Reveal the top four cards of your library and put all of them
 * with that name into your hand.": your reveal of the top cards of your library, then every one of those cards whose name is the one an earlier choice chose goes into your hand (the
 * others stay where they are for a later "the rest"). Only that exact pair of steps (the plain wording, "Reveal the top four cards of your library. Put all cards with the chosen name
 * revealed this way into your hand.", stays a reading; family reveal-put-all-with-that-name).
 */
import type { EffectStep } from '../types/ability';
import type { RenderState } from './state';
import { K } from './kernel';
import type { Folded } from './fold';
import { alt } from './text';
import { acting, plain } from './clause';

export function foldEdhE87(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return revealPutAllChosenName(list, i, st) ?? eachPermanentTypeReturn(list, i) ?? chooseMvThenReturn(list, i) ?? gainGreatestPowerPutInGraveyard(list, i) ?? revealChooseTwoGraveyardRestTop(list, i, st);
}

function revealPutAllChosenName(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const r = list[i];
  const m = list[i + 1];
  const g = list[i + 2];
  if (r?.op !== 'reveal' || m?.op !== 'move' || r.guard !== undefined || m.guard !== undefined || r.as === undefined || m.as !== undefined || m.until !== undefined) return null;
  if (r.who.ref !== 'you' || r.what.ref !== 'topCards' || r.what.player.ref !== 'you' || m.what.ref !== 'each') return null;
  const f = m.what.filter;
  const keys = Object.keys(f).filter((k) => (f as Record<string, unknown>)[k] !== undefined).sort().join(',');
  if (keys !== 'chosen,is,zone' || f.zone !== 'library' || f.is?.ref !== 'bound' || f.is.name !== r.as || f.chosen?.quality !== 'cardName') return null;
  if (JSON.stringify(m.to) !== JSON.stringify({ zone: 'hand' })) return null;
  // the rest of the revealed cards go into your graveyard (the next instruction, "Put the rest into your graveyard.")
  // (edh-h-2, CR 406.1; Desperate Research: or into exile, "Exile the rest.", eff.edhh2.dig.rest.exile; the same alt site, the last sentence is the destination's own wording)
  const restTo = g?.op === 'move' ? JSON.stringify(g.to) : '';
  const restWords = restTo === JSON.stringify({ zone: 'graveyard' }) ? 'Put the rest into your graveyard' : restTo === JSON.stringify({ zone: 'exile' }) ? 'Exile the rest' : undefined;
  const rest = g?.op === 'move' && g.guard === undefined && g.as === undefined && g.until === undefined && restWords !== undefined
    && JSON.stringify(g.what) === JSON.stringify({ ref: 'each', filter: { is: { ref: 'bound', name: r.as }, zone: 'library' } });
  const first = K.clause(r, st);
  const second = K.clause(m, st);
  const cap = (x: string): string => `${x.charAt(0).toUpperCase()}${x.slice(1)}`;
  if (rest) {
    const third = K.clause(g, st);
    const text = alt(`${first.imp}. ${cap(second.imp)}. ${cap(third.imp)}`, `${first.imp} and put all of them with that name into your hand. ${restWords}`);
    return { clauses: [plain(text, { standalone: true })], consumed: 3 };
  }
  const text = alt(`${first.imp}. ${cap(second.imp)}`, `${first.imp} and put all of them with that name into your hand`);
  return { clauses: [plain(text, { standalone: true })], consumed: 2 };
}

const PERMANENT_TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Land', 'Planeswalker'];

/**
 * `eachPermanentTypeReturn` (CR 205.2a, 608.2d, 400.7; eff.edhe87.eachPermanentType.return.graveyard.battlefield; Revival Experiment): "For each permanent type, return up to one card of
 * that type from your graveyard to the battlefield.": for each permanent type in turn you may choose one permanent card of that type from your graveyard (`eachCardType`), then they
 * all return to the battlefield under your control. Only that exact trio of steps with the second sentence ("You lose 3 life for each card returned this way."); the generic wording ("put any number of permanent
 * cards ...") would drop the one-of-each-type limit, so this is the only wording (no alternative).
 */
function eachPermanentTypeReturn(list: EffectStep[], i: number): Folded | null {
  const c = list[i];
  const m = list[i + 1];
  if (c?.op !== 'chooseObjects' || m?.op !== 'move' || c.eachCardType !== true || c.as === undefined || c.guard !== undefined || m.guard !== undefined || m.until !== undefined) return null;
  if (c.who.ref !== 'you' || c.min !== 0 || c.max !== 'any' || c.from.ref !== 'each') return null;
  const f = c.from.filter;
  const keys = Object.keys(f).filter((k) => (f as Record<string, unknown>)[k] !== undefined).sort().join(',');
  if (keys !== 'isCard,owner,types,zone' || f.zone !== 'graveyard' || JSON.stringify(f.owner) !== JSON.stringify({ ref: 'you' }) || f.isCard !== true || JSON.stringify([...(f.types ?? [])].sort()) !== JSON.stringify(PERMANENT_TYPES)) return null;
  if (Object.keys(c).filter((k) => (c as unknown as Record<string, unknown>)[k] !== undefined).sort().join(',') !== 'as,eachCardType,from,max,min,op,permanentTypesOnly,who') return null;
  if (JSON.stringify(m.what) !== JSON.stringify({ ref: 'bound', name: c.as }) || JSON.stringify(m.to) !== JSON.stringify({ zone: 'battlefield', controller: { ref: 'you' } })) return null;
  const base = 'for each permanent type, return up to one card of that type from your graveyard to the battlefield';
  // the second sentence of Revival Experiment: "You lose 3 life for each card returned this way." (loses 3 life per card the move returned; join-edhe87.ts)
  const lose = list[i + 2];
  if (m.as !== undefined && lose?.op === 'loseLife' && lose.guard === undefined && lose.as === undefined && JSON.stringify(lose.who) === JSON.stringify({ ref: 'you' })
    && JSON.stringify(lose.amount) === JSON.stringify({ q: 'math', op: '*', args: [3, { q: 'resultCount', step: m.as }] })) {
    return { clauses: [plain(`${base}. You lose 3 life for each card returned this way`, { standalone: true })], consumed: 3 };
  }
  return null;
}

/**
 * `chooseMvThenReturn` (CR 608.2d, 202.3, 400.7; eff.edhe87.choose.creatureMv1.then2and3.returnThose; Gruesome Menagerie): "Choose a creature card with mana value 1 in your graveyard, then do the same
 * for creature cards with mana value 2 and 3. Return those cards to the battlefield.": three choices of one creature card of your graveyard each (mana value 1, 2, 3), then the three
 * return to the battlefield under your control. Only that exact shape; the only wording (no alternative).
 */
function chooseMvThenReturn(list: EffectStep[], i: number): Folded | null {
  const picks = [list[i], list[i + 1], list[i + 2]];
  const m = list[i + 3];
  if (m?.op !== 'move' || m.guard !== undefined || m.as !== undefined || m.until !== undefined) return null;
  const names: string[] = [];
  for (const [k, c] of picks.entries()) {
    if (c?.op !== 'chooseObjects' || c.guard !== undefined || c.as === undefined || c.who.ref !== 'you' || c.min !== 1 || c.max !== 1 || c.from.ref !== 'each') return null;
    if (Object.keys(c).filter((x) => (c as unknown as Record<string, unknown>)[x] !== undefined).sort().join(',') !== 'as,from,max,min,op,who') return null;
    if (JSON.stringify(c.from.filter) !== JSON.stringify({ types: ['Creature'], manaValue: { op: '==', value: k + 1 }, zone: 'graveyard', owner: { ref: 'you' }, isCard: true })) return null;
    names.push(c.as);
  }
  if (JSON.stringify(m.what) !== JSON.stringify({ ref: 'union', of: names.map((name) => ({ ref: 'bound', name })) }) || JSON.stringify(m.to) !== JSON.stringify({ zone: 'battlefield', controller: { ref: 'you' } })) return null;
  return { clauses: [plain('choose a creature card with mana value 1 in your graveyard, then do the same for creature cards with mana value 2 and 3. Return those cards to the battlefield', { standalone: true })], consumed: 4 };
}

/**
 * `gainGreatestPowerPutInGraveyard` (CR 608.2c, 608.2h, 208.1, 119.3; eff.edhe87.look.putOneHand.restGraveyard.gainGreatestPower; Discerning Taste): "You gain life equal to the greatest power among
 * creature cards put into your graveyard this way." after the instruction that put the rest of the cards looked at into your graveyard: the cards of that group that are creature cards now in
 * your graveyard, the greatest power among them. Only that exact step (the move right before it puts the rest of the same group into the graveyard); the only wording (no alternative).
 */
function gainGreatestPowerPutInGraveyard(list: EffectStep[], i: number): Folded | null {
  const g = list[i];
  const rest = list[i - 1];
  if (g?.op !== 'gainLife' || g.guard !== undefined || g.as !== undefined || g.who.ref !== 'you' || rest?.op !== 'move' || rest.guard !== undefined || rest.what.ref !== 'each') return null;
  if (JSON.stringify(rest.to) !== JSON.stringify({ zone: 'graveyard' })) return null;
  const group = rest.what.filter.is;
  if (group?.ref !== 'bound') return null;
  const amount = g.amount as unknown as Record<string, unknown>;
  const want = { q: 'stat', stat: 'power', of: { ref: 'each', filter: { types: ['Creature'], is: group, zone: 'graveyard', owner: { ref: 'you' }, isCard: true } }, agg: 'max' };
  if (JSON.stringify(amount) !== JSON.stringify(want)) return null;
  const text = 'gain life equal to the greatest power among creature cards put into your graveyard this way';
  return { clauses: [acting('you', text, `you ${text}`)], consumed: 1 };
}

/**
 * `revealChooseTwoGraveyardRestTop` (CR 701.20a, 701.20e, 608.2d, 401.4, 404.1; eff.edhe87.player.reveals.youChooseTwoGraveyard.restTop; Bamboozle): "Target player reveals the top four cards of
 * their library. You choose two of those cards and put them into that player's graveyard. Put the rest on top of their library in any order.": a player reveals the top cards of their library; you
 * choose exactly two of them, which go to their owner's graveyard, and the rest go back on top of that library in the order you choose. Only that exact shape; the only wording (no alternative).
 */
function revealChooseTwoGraveyardRestTop(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const r = list[i];
  const c = list[i + 1];
  const m = list[i + 2];
  const rest = list[i + 3];
  if (r?.op !== 'reveal' || c?.op !== 'chooseObjects' || m?.op !== 'move' || rest?.op !== 'move' || r.as === undefined || c.as === undefined) return null;
  if ([r, c, m, rest].some((x) => x.guard !== undefined) || m.as !== undefined || rest.as !== undefined || m.until !== undefined || rest.until !== undefined) return null;
  if (r.what.ref !== 'topCards' || JSON.stringify(r.what.player) !== JSON.stringify(r.who) || r.what.count === undefined || c.who.ref !== 'you' || c.min !== 2 || c.max !== 2 || c.from.ref !== 'each') return null;
  if (Object.keys(c).filter((x) => (c as unknown as Record<string, unknown>)[x] !== undefined).sort().join(',') !== 'as,from,max,min,op,who') return null;
  const group = { ref: 'bound', name: r.as };
  if (JSON.stringify(c.from.filter) !== JSON.stringify({ is: group, zone: 'library' })) return null;
  if (JSON.stringify(m.what) !== JSON.stringify({ ref: 'bound', name: c.as }) || JSON.stringify(m.to) !== JSON.stringify({ zone: 'graveyard' })) return null;
  if (JSON.stringify(rest.what) !== JSON.stringify({ ref: 'each', filter: { is: group, not: { is: { ref: 'bound', name: c.as } }, zone: 'library' } })) return null;
  if (JSON.stringify(rest.to) !== JSON.stringify({ zone: 'library', position: 'top', order: 'chosen', arrangedBy: { ref: 'you' } })) return null;
  const first = K.clause(r, st);
  const text = `${first.sub}. You choose two of those cards and put them into that player's graveyard. Put the rest on top of their library in any order`;
  return { clauses: [plain(text, { standalone: true })], consumed: 4 };
}
