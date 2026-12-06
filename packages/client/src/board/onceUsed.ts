/**
 * Activated abilities of a permanent that are spent: an ability usable only once (exhaust, CR 702.177a, 602.5b) that has been activated since the permanent
 * became this object (a new object has its use back, CR 400.7), and an ability usable once each turn (boast, CR 702.142a; "Activate only once each turn",
 * CR 602.5b) already activated this turn. Drawn as a marker on the permanent, for both players: an activation is public (CR 602.2a).
 * "Exhaust: used ({2}{R})" names the ability by its cost when the permanent has more than one ability with the same limit.
 */
import { activatedAbilities, type GameObject, type GameView } from '@openmtg/engine';
import type { Marker } from './Markers';
import { stateOfView } from './model';

const capital = (w: string): string => w.charAt(0).toUpperCase() + w.slice(1);
/** The cost part of an ability text, without its keyword: "Exhaust -- {2}{R}: Put ..." gives "{2}{R}". */
const costOf = (text: string): string => text.replace(/^[^:{]*?(--|—)\s*/, '').split(':')[0]!.trim();

export function onceUsedMarkers(view: GameView, o: GameObject): Marker[] {
  if (o.zone !== 'battlefield' || o.faceDown) return [];
  let infos;
  try { infos = activatedAbilities(stateOfView(view), o); } catch { return []; }
  const limited = infos.filter((i) => !i.def.isLoyalty && (i.def.limit?.per === 'game' || (i.def.limit?.per === 'turn' && i.def.limit.maxCount === undefined)));
  const out: Marker[] = [];
  for (const i of limited) {
    const limit = i.def.limit!;
    const used = limit.per === 'game' ? Number(o.chosen?.[`limit:${i.key}`] ?? 0) || 0 : view.turnActivations?.[`${o.id}|${i.key}`] ?? 0;
    if (used < limit.max) continue;
    const word = i.def.keyword !== undefined ? capital(i.def.keyword) : limit.per === 'game' ? 'Once-only ability' : 'Once-each-turn ability';
    const same = limited.filter((j) => j.def.keyword === i.def.keyword && j.def.limit?.per === limit.per).length > 1 || i.def.keyword === undefined;
    const which = same ? ` (${costOf(i.def.text ?? '')})` : '';
    const text = `${word}: used${limit.per === 'turn' ? ' this turn' : ''}${which}`;
    const rule = limit.per === 'game'
      ? 'This ability can be activated only once while this permanent stays on the battlefield'
      : 'This ability can be activated only once each turn';
    out.push({ key: `once:${i.key}`, kind: 'layout', icon: '⊘', text, rule });
  }
  return out;
}
