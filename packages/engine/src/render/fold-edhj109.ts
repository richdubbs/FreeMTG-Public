/**
 * edh-j-109: the fold of its template (parser/templates/zz-cloud/edh-j-109.json), called from render/fold.ts#foldAt.
 *
 * `attacksSelfNextTurn` (CR 508.1d, 306.2, 611.2a, 500.1; Kytheon, Hero of Akros // Gideon, Battle-Forged; eff.edhj109.obj.attacksSelf.duringItsControllersNextTurn): "Up to one target creature an
 * opponent controls attacks ~ during its controller's next turn if able.": one lasting requirement for the creature to attack the source planeswalker, through its controller's next turn.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function attacksSelfNextTurn(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'effect' || s.guard !== undefined || s.as !== undefined || s.effects.length !== 1 || s.duration?.d !== 'duringNextTurn' || s.duration.turn !== undefined || s.duration.whose === undefined) return null;
  const e = s.effects[0]!;
  if (e.s !== 'restrict' || e.mode !== 'mustIfAble' || e.action !== 'attack' || !same(e.other, { self: true }) || !Object.keys(e).every((k) => ['s', 'subject', 'mode', 'action', 'other'].includes(k))) return null;
  const sub = e.subject;
  if (sub.ref !== 'target' || !same(s.duration.whose, { ref: 'controllerOf', object: sub })) return null;
  const subject = K.obj(sub, st, 'subject');
  if (subject.plural) return null;
  return { clauses: [plain(`${subject.text} attacks ~ during its controller's next turn if able`, { standalone: true })], consumed: 1 };
}


/**
 * `chooseTwoPlayersAttackEachOther` (CR 508.1d, 115.1, 611.2a, 500.1; The Brothers' War; eff.edhj109.chooseTwoPlayers.untilYourNextTurn.theirCreaturesAttackTheOther): "Choose two target players.
 * Until your next turn, each creature they control attacks the other chosen player each combat if able.": for each of the two players, a lasting requirement of the creatures they
 * control to attack the other one.
 */
function chooseTwoPlayersAttackEachOther(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'forEach' || s.guard !== undefined || s.over.ref !== 'target' || s.do.length !== 1) return null;
  const over = s.over;
  const expected = { op: 'effect', duration: { d: 'untilNextTurn', whose: { ref: 'you' } }, effects: [{ s: 'restrict', subject: { ref: 'each', filter: { types: ['Creature'], controller: { ref: 'bound', name: s.as } } }, mode: 'mustIfAble', action: 'attack', otherPlayer: { ref: 'otherOf', of: over, than: { ref: 'bound', name: s.as } } }] };
  if (!same(s.do[0], expected) || Object.keys(s).some((k) => !['op', 'over', 'as', 'do', 'span'].includes(k))) return null;
  const players = K.player(over, st, 'object');
  if (!/^two target /.test(players.text)) return null;
  return { clauses: [plain(`choose ${players.text}`, { standalone: true }), plain('until your next turn, each creature they control attacks the other chosen player each combat if able', { standalone: true })], consumed: 1 };
}

/** The folds of edh-j-109 (render/fold.ts#foldAt). */
export function foldEdhJ109(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return attacksSelfNextTurn(list, i, st) ?? chooseTwoPlayersAttackEachOther(list, i, st);
}
