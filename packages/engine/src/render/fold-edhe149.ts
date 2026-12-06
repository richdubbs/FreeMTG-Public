/**
 * edh-e-149 (Commander group E, round edh-e-149): the folds of its readings, called from render/fold.ts#foldAtPlain.
 *
 * `nameGuessTopCard` (CR 201.2, 701.20a, 608.2c, 401.2, 120.3; Petra Sphinx; templates eff.edhe149.*): "Target player chooses a card name, then reveals the top card of their
 * library. If that card has the chosen name, that player puts it into their hand. If it doesn't, the player puts it into their graveyard.": the player's name choice, the reveal of the top card of their library and the two results read from it. Only that whole sequence.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import { K } from './kernel';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (x: unknown, y: unknown): boolean => JSON.stringify(x) === JSON.stringify(y);

function nameGuessTopCard(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, r, g] = [list[i], list[i + 1], list[i + 2]];
  if (c?.op !== 'chooseValue' || r?.op !== 'reveal' || g?.op !== 'if') return null;
  if (c.guard !== undefined || r.guard !== undefined || g.guard !== undefined || c.what !== 'cardName' || c.as !== 'chosenCardName' || c.link !== 'chosenCardName') return null;
  if (c.who.ref !== 'target' || !same(r.who, c.who) || r.as !== 'picked' || !same(r.what, { ref: 'topCards', player: c.who, count: 1 })) return null;
  if (!same(g.cond, { cond: 'matches', object: { ref: 'bound', name: 'picked' }, filter: { chosen: { link: 'chosenCardName', quality: 'cardName' } } })) return null;
  const move = (s: EffectStep | undefined, zone: string): boolean => s?.op === 'move' && s.guard === undefined && s.as === undefined && s.until === undefined && s.link === undefined && s.remember === undefined && s.by === undefined
    && same(s.what, { ref: 'bound', name: 'picked' }) && same(s.to, { zone });
  if (g.then?.length !== 1 || !move(g.then[0], 'hand') || g.else === undefined) return null;
  const els = g.else;
  const spec = st.specs.get(c.who.id);
  if (spec === undefined || spec.kind !== 'player' || spec.min !== 1 || spec.max !== 1) return null;
  const who = K.specPhrase(spec, st);
  const head = `${who} chooses a card name, then reveals the top card of their library. if that card has the chosen name, that player puts it into their hand.`;
  if (els.length === 1 && move(els[0], 'graveyard')) {
    return { clauses: [plain(`${head} if it doesn't, the player puts it into their graveyard`, { standalone: true })], consumed: 3 };
  }
  // edh-k-1 (CR 608.2c, 120.3; Vexing Arcanix; template eff.edhk1.ifChosenName.thatPlayerHand.otherwiseGraveyardDamage): "Otherwise, they put it into their graveyard and ~ deals N damage to them."
  const dmg = els[1];
  if (els.length === 2 && move(els[0], 'graveyard') && dmg?.op === 'damage' && dmg.guard === undefined && dmg.as === undefined && same(dmg.source, { ref: 'self' })
    && same(dmg.to, { ref: 'ownerOf', object: { ref: 'bound', name: 'picked' } }) && K.isNumber(dmg.amount) && Object.keys(dmg).sort().join() === 'amount,op,source,to') {
    return { clauses: [plain(`${head} otherwise, they put it into their graveyard and ~ deals ${K.qty(dmg.amount, st)} damage to them`, { standalone: true })], consumed: 3 };
  }
  return null;
}

/**
 * `nameRevealUntil` (CR 201.2, 701.20a, 701.24a, 401.4, 608.2c, 400.3; Tunnel Vision; template eff.edhe149.ifItIs.restGraveyard.chosenNameTopLibrary): "Choose a card name. Target player
 * reveals cards from the top of their library until a card with that name is revealed. If it is, that player puts the rest of the revealed cards into their graveyard and puts the card
 * with the chosen name on top of their library. Otherwise, the player shuffles.": the name choice, the reveal until the chosen name, and the two results. Only that whole sequence.
 */
function nameRevealUntil(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, r, g] = [list[i], list[i + 1], list[i + 2]];
  if (c?.op !== 'chooseValue' || r?.op !== 'revealUntil' || g?.op !== 'if') return null;
  if (c.guard !== undefined || r.guard !== undefined || g.guard !== undefined || c.what !== 'cardName' || c.as !== 'chosenCardName' || c.link !== 'chosenCardName' || c.who.ref !== 'you') return null;
  if (r.who.ref !== 'target' || r.as !== 'hit' || r.revealed !== 'revealed' || r.count !== undefined || !same(r.filter, { chosen: { link: 'chosenCardName', quality: 'cardName' } })) return null;
  if (!same(g.cond, { cond: 'compare', left: { q: 'count', of: { ref: 'bound', name: 'hit' } }, op: '>=', right: 1 })) return null;
  if (!same(g.then, [
    { op: 'move', what: { ref: 'each', filter: { is: { ref: 'bound', name: 'revealed' }, not: { is: { ref: 'bound', name: 'hit' } }, zone: 'library' } }, to: { zone: 'graveyard' } },
    { op: 'move', what: { ref: 'bound', name: 'hit' }, to: { zone: 'library', position: 'top' } },
  ])) return null;
  if (!same(g.else, [{ op: 'shuffle', who: r.who }])) return null;
  const spec = st.specs.get(r.who.id);
  if (spec === undefined || spec.kind !== 'player' || spec.min !== 1 || spec.max !== 1) return null;
  const who = K.specPhrase(spec, st);
  const text = `choose a card name. ${who} reveals cards from the top of their library until a card with that name is revealed. if it is, that player puts the rest of the revealed cards into their graveyard and puts the card with the chosen name on top of their library. otherwise, the player shuffles`;
  return { clauses: [plain(text, { standalone: true })], consumed: 3 };
}

export function foldEdhE149(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return nameGuessTopCard(list, i, st) ?? nameRevealUntil(list, i, st);
}
