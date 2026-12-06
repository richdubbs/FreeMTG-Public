/**
 * edh-j-327: op handlers in a table of their own (design 5.2: `op:<op>` is a capability because it has a handler here AND a renderer).
 * Ops: orderedPump (CR 608.2d, 611.2a, 611.2c; Starlight Spectacular).
 */
import type { EffectStep } from '../../types/ability';
import type { OpHandlers } from '../api';
import { resolveObjs, resolvePlayers } from '../refs';
import { LASTING_HANDLERS } from './lasting';
import { NOTHING } from './zones-util';

export const EDH_J327_HANDLERS: OpHandlers = {
  /**
   * "Choose creatures you control one at a time until each creature you control has been chosen. Each of those creatures gets +P/+T until <duration> for each creature chosen before it."
   * (CR 608.2d): `who` puts every object `among` describes into an order (the first one chosen is chosen with nothing before it); the object chosen k-th (counting from 0) gets +k*P/+k*T.
   * The group is fixed as the effect is created (CR 611.2c); an object that is no longer there when the order is made is not chosen. Nothing is chosen when no object matches; the first
   * object chosen gets nothing, so a group of one changes nothing.
   */
  orderedPump: (cx, st) => {
    const g = cx.g;
    const [who] = resolvePlayers(cx, st.who);
    if (who === undefined) return NOTHING;
    const group = resolveObjs(cx, st.among);
    if (group.length === 0) return NOTHING;
    const byId = new Map(group.map((h) => [h.id, h]));
    const ids = group.length === 1 ? [group[0]!.id] : g.choose({
      kind: 'order', player: who, prompt: `${g.nameOf(cx.source.id)}: choose these one at a time; each gets +${st.power}/+${st.toughness} for each one chosen before it.`,
      items: group.map((h) => ({ id: h.id, label: g.nameOf(h.id) })), rules: ['CR 608.2d'],
    }).ids;
    const seen = new Set<string>();
    const ordered = ids.flatMap((id) => { const h = byId.get(id); if (h === undefined || seen.has(id)) return []; seen.add(id); return [h]; });
    for (const h of group) if (!seen.has(h.id)) ordered.push(h); // an answer that left some out: the rest follow in their old order (every object is chosen, CR 608.2d)
    const effects = ordered.flatMap((h, rank) => rank === 0 ? [] : [{
      s: 'continuous' as const, affects: { ref: 'fixed' as const, objects: [{ id: h.id, zone: h.zone }] },
      mods: [{ layer: '7c' as const, power: st.power * rank, toughness: st.toughness * rank }],
    }]);
    g.log(`${g.player(who).name} chooses ${ordered.map((h) => g.nameOf(h.id)).join(', then ')} one at a time (${g.nameOf(cx.source.id)}).`, { rules: ['CR 608.2d'], level: 'action' });
    if (effects.length === 0) return { performed: true, count: ordered.length };
    const step = { op: 'effect', duration: st.duration, effects } as unknown as EffectStep;
    LASTING_HANDLERS['effect']!(cx, step as never);
    return { performed: true, count: ordered.length };
  },
};
