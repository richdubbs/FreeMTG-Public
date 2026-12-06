/**
 * edh-k-37 (CR 611.2a, 611.2b, 401.2, 401.5, 118.9, 305.1, 601.3, 400.7; Temporal Aperture, eff.edhk37.untilEot.whileOnTop.revealTopAndPlayFree): "Until end of turn, for as long as that card
 * remains on top of your library, play with the top card of your library revealed and you may play that card without paying its mana cost.": one resolved lasting effect, lasting while the card an
 * earlier instruction revealed (one card) is still on top of your library and until end of turn, of two permissions of you: to play with the top card of your library revealed (`revealTop`) and to
 * play that card for no mana cost. Null for any other shape (the general renderers then say it or refuse).
 */
import type { EffectStep } from '../types/ability';
import type { RenderState } from './state';

type LastingStep = Extract<EffectStep, { op: 'effect' }>;

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

export function revealTopPlayFreeWhileOnTop(s: LastingStep, st: RenderState): string | null {
  const d = s.duration;
  if (d.d !== 'whileObject' || d.as !== 'onTop' || d.thisTurn !== true || d.object.ref !== 'bound' || Object.keys(d).length !== 4 || s.guard !== undefined || s.as !== undefined || s.effects.length !== 2) return null;
  const name = d.object.name;
  const [reveal, play] = s.effects;
  if (!same(reveal, { s: 'permit', who: { ref: 'you' }, action: 'revealTop' })) return null;
  if (!same(play, { s: 'permit', who: { ref: 'you' }, action: 'play', of: { is: { ref: 'bound', name } }, costChange: { kind: 'set', cost: {} } })) return null;
  const info = st.info.get(`b:${name}`);
  if (info?.revealedTop !== true || info.plural !== false || info.ownTopByYou !== true) return null; // the one card you revealed from the top of your own library (an opponent's card is never on top of "your library")
  return 'until end of turn, for as long as that card remains on top of your library, play with the top card of your library revealed and you may play that card without paying its mana cost';
}
