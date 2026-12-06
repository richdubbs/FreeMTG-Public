/**
 * edh-j-397 (CR 701.20a, 608.2d, 701.14a, 400.7; cites from memory, unverified): the fold of its templates eff.edhj397.* (parser/templates/zz-cloud/edh-j-397.json), called from
 * render/fold.ts#foldAt.
 *
 * "Target opponent reveals the top three cards of their library, may put a creature card from among them onto the battlefield, then puts the rest into their graveyard. You do the
 * same with the top three cards of your library. If two creatures are put onto the battlefield this way, those creatures fight each other." (Guild Feud): the nine steps of those
 * three sentences, said as the Oracle says them. Anything else is not said here (null).
 */
import type { EffectStep, PlayerRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

const OPP = { ref: 'target', id: 't0' }; // the one target of the trigger (target opponent), announced by the lowering
const YOU = { ref: 'you' };
const creatures = (name: string): unknown => ({ ref: 'each', filter: { anyOf: [{ types: ['Creature'] }], is: { ref: 'bound', name }, zone: 'library' } });
const rest = (all: string, pick: string): unknown => ({ ref: 'each', filter: { is: { ref: 'bound', name: all }, not: { is: { ref: 'bound', name: pick } }, zone: 'library' } });

/** The nine steps of one player's dig: reveal the top three, choose up to one creature, put it onto the battlefield, the rest into the graveyard. */
function digSteps(who: unknown, all: string, pick: string): unknown[] {
  return [
    { op: 'reveal', who, what: { ref: 'topCards', player: who, count: 3 }, as: all },
    { op: 'chooseObjects', who, from: creatures(all), min: 0, max: 1, as: pick },
    { op: 'move', what: { ref: 'bound', name: pick }, to: { zone: 'battlefield', controller: who } },
    { op: 'move', what: rest(all, pick), to: { zone: 'graveyard' } },
  ];
}

export function foldEdhJ397(list: EffectStep[], i: number, st: RenderState): Folded | null {
  if (list.length < i + 9) return null;
  const want = [
    ...digSteps(OPP, 'theirs', 'theirPick'),
    ...digSteps(YOU, 'mine', 'myPick'),
    {
      op: 'if',
      cond: { cond: 'all', of: [{ cond: 'did', step: 'theirPick', to: 'battlefield' }, { cond: 'did', step: 'myPick', to: 'battlefield' }] },
      then: [{ op: 'fight', a: { ref: 'bound', name: 'theirPick' }, b: { ref: 'bound', name: 'myPick' } }],
    },
  ];
  if (!same(list.slice(i, i + 9), want)) return null;
  return {
    clauses: [
      plain(`${K.player(OPP as PlayerRef, st, 'subject').text} reveals the top three cards of their library, may put a creature card from among them onto the battlefield, then puts the rest into their graveyard`, { standalone: true }),
      plain('you do the same with the top three cards of your library', { standalone: true }),
      plain('if two creatures are put onto the battlefield this way, those creatures fight each other', { standalone: true }),
    ],
    consumed: 9,
  };
}
