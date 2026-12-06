import { castDenial, type GameView, type LegalAction, type ObjectId, type PlayerId } from '@openmtg/engine';
import { stateOfView } from '../board/model';

/**
 * A split card or an adventurer card in `player`'s own hand when one half is offered and the other is not (CR 709.3, 715.3: each half is cast on its own): why
 * the other half can't be cast right now, from the engine's own check ("Heartflame Slash: You can't pay {2}{R} ..."). Empty when both halves or neither are
 * offered (`castHint` explains a card with no cast at all), and for any other card.
 * A modal double-faced card whose land face is offered but whose spell face is not (CR 712.12, 712.11b: Kazandu Mammoth // Kazandu Valley with no green
 * mana) says why the spell face can't be cast, so its click opens the menu instead of playing the land at once and spending the card's spell side.
 */
export function halfHints(view: GameView, player: PlayerId, id: ObjectId, actions: readonly LegalAction[]): string[] {
  const o = view.objects[id];
  const def = o && view.defs[o.defId];
  if (!o || !def || o.zone !== 'hand' || o.owner !== player || view.viewer !== player) return [];
  if (def.layout === 'modal_dfc') return mdfcHints(view, player, id, actions);
  if ((def.layout !== 'split' && def.layout !== 'adventure') || def.faces.length !== 2) return [];
  const casts = actions.flatMap((a) => (a.action.type === 'cast' ? [a.action] : []));
  if (casts.length === 0) return [];
  const isFused = (c: { method?: string }) => c.method === 'fuse' || (c.method ?? '').startsWith('fuse:');
  const offered = new Set(casts.filter((c) => !isFused(c)).map((c) => c.face ?? 0));
  const state = stateOfView(view);
  const why = (d: { message: string; rules: readonly string[] }) => `${d.message.replace(/\.$/, '')}.`;
  const out = def.faces.flatMap((f, i) => {
    if (offered.has(i)) return [];
    const d = castDenial(state, player, id, i);
    return d ? [`You can't cast ${f.name} right now: ${why(d)}`] : [];
  });
  if (def.layout === 'split' && def.faces.every((f) => f.abilities.some((a) => a.kind === 'keyword' && a.keyword === 'fuse')) && !casts.some(isFused)) {
    const d = castDenial(state, player, id, undefined, 'fuse');
    if (d) out.push(`You can't cast both halves together (fuse) right now: ${why(d)}`);
  }
  return out;
}

/** CR 712.12, 712.11b: the spell faces of a modal double-faced card in the hand that can't be cast now, when only its land face is offered. */
function mdfcHints(view: GameView, player: PlayerId, id: ObjectId, actions: readonly LegalAction[]): string[] {
  const def = view.defs[view.objects[id]!.defId]!;
  if (def.faces.length !== 2 || actions.some((a) => a.action.type === 'cast') || !actions.some((a) => a.action.type === 'playLand')) return [];
  const state = stateOfView(view);
  return def.faces.flatMap((f, i) => {
    if (f.types.includes('Land')) return [];
    const d = castDenial(state, player, id, i);
    return d ? [`You can't cast ${f.name} right now: ${d.message.replace(/\.$/, '')}.`] : [];
  });
}
