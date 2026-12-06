/**
 * edh-j-309 (CR 115.1, 601.2c, 608.2f, 701.20a, 120.3, 202.3, 401.4; Kaboom!): the program "Choose any number of target players or planeswalkers. For each of them, reveal cards from the
 * top of your library until you reveal a nonland card, ~ deals damage equal to that card's mana value to that player or planeswalker, then you put the revealed cards on the bottom of
 * your library in any order.": one target of players and planeswalkers (any number) and a loop over it that reveals until a nonland card, deals damage equal to its mana value to the one
 * the loop is on and puts the revealed cards on the bottom of the library. Null for any other program (only that exact shape).
 */
import type { EffectProgram } from '../types/ability';
import { K } from './kernel';
import { cloneState, type RenderState } from './state';

const canon = (v: unknown): string => JSON.stringify(v);

export function chosenEachRevealDamage(p: EffectProgram, st: RenderState): string | null {
  const [t] = p.targets;
  if (p.targets.length !== 1 || t === undefined || p.steps.length !== 1) return null;
  if (canon(t) !== canon({ id: t.id, kind: 'objectOrPlayer', min: 0, max: 'any', text: t.text, filter: { types: ['Planeswalker'] }, players: { who: 'any' } })) return null;
  const [loop] = p.steps;
  if (loop?.op !== 'forEach' || loop.gather !== undefined || loop.inDirection !== undefined || loop.guard !== undefined || canon(loop.over) !== canon({ ref: 'target', id: t.id }) || loop.do.length !== 3) return null;
  const [rev, dmg, bottom] = loop.do;
  if (rev?.op !== 'revealUntil' || canon(rev) !== canon({ op: 'revealUntil', who: { ref: 'you' }, filter: { notTypes: ['Land'] }, as: rev.as, revealed: rev.revealed }) || typeof rev.as !== 'string' || typeof rev.revealed !== 'string') return null;
  if (dmg?.op !== 'damage' || dmg.source === undefined || Object.keys(dmg).length !== 4 || canon(dmg.to) !== canon({ ref: 'bound', name: loop.as }) || canon(dmg.amount) !== canon({ q: 'stat', stat: 'manaValue', of: { ref: 'bound', name: rev.as } })) return null;
  if (canon(bottom) !== canon({ op: 'move', what: { ref: 'each', filter: { is: { ref: 'bound', name: rev.revealed }, zone: 'library' } }, to: { zone: 'library', position: 'bottom', order: 'chosen' } })) return null;
  const v = cloneState(st);
  const src = K.obj(dmg.source, v, 'subject').text;
  return `choose any number of target players or planeswalkers. for each of them, reveal cards from the top of your library until you reveal a nonland card, ${src} deals damage equal to that card's mana value to that player or planeswalker, then you put the revealed cards on the bottom of your library in any order`;
}
