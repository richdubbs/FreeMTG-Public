/**
 * edhk31 (Commander group E, part K=1): the fold of its template eff.edhk31.secretNumberGuess (parser/templates/zz-cloud/edh-k-31.json), called from render/fold.ts#foldAt.
 *
 * `secretNumberGuess` (CR 607.2d, 608.2d, 119.3, 701.21a; The Toymaker's Trap): "Secretly choose a number between 1 and 5 that hasn't been chosen. If you do, an opponent guesses which number you
 * chose, then you reveal the number you chose. If they guessed wrong, they lose life equal to the number they guessed and you draw a card. If they guessed right, sacrifice this enchantment."
 * Exactly the steps the template builds, as the whole list.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

const YOU = { ref: 'you' };
const STEPS = [
  { op: 'chooseValue', who: YOU, what: 'number', min: 1, max: 5, secret: true, keepEarlier: true, link: 'toymakerNumber', as: 'secretNumber' },
  { op: 'if', cond: { cond: 'did', step: 'secretNumber' }, then: [
    { op: 'chooseValue', who: YOU, what: 'opponent', as: 'guesser' },
    { op: 'chooseValue', who: { ref: 'bound', name: 'guesser' }, what: 'number', min: 1, max: 5, link: 'toymakerGuess', as: 'guess' },
    { op: 'revealChoice', link: 'toymakerNumber' },
    { op: 'if', cond: { cond: 'compare', left: { q: 'chosenNumber', link: 'toymakerGuess' }, op: '==', right: { q: 'chosenNumber', link: 'toymakerNumber' } },
      then: [{ op: 'sacrifice', what: { ref: 'self' } }],
      else: [{ op: 'loseLife', who: { ref: 'bound', name: 'guesser' }, amount: { q: 'chosenNumber', link: 'toymakerGuess' } }, { op: 'draw', who: YOU, count: 1 }] }] },
];

export function foldEdhK31(list: EffectStep[], i: number, st: RenderState): Folded | null {
  if (i !== 0 || list.length !== STEPS.length || !same(list, STEPS)) return null;
  const self = K.obj({ ref: 'self' }, st, 'object').text;
  const text = `secretly choose a number between 1 and 5 that hasn't been chosen. if you do, an opponent guesses which number you chose, then you reveal the number you chose. if they guessed wrong, they lose life equal to the number they guessed and you draw a card. if they guessed right, sacrifice ${self}`;
  return { clauses: [plain(text, { standalone: true })], consumed: STEPS.length };
}
