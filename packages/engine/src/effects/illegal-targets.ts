/**
 * CR 608.2b: why a chosen target is illegal as its spell or ability resolves, in words every player may read: it left its zone (CR 400.7), it phased out
 * (CR 702.26b), it can't be targeted now (hexproof, shroud, protection: CR 115.1, 702.11b, 702.18a, 702.16b), its player left the game (CR 800.4a), or it no
 * longer fits what the target asked for (a changed controller, type or color). A face-down object is never named by its hidden name (CR 708.2a).
 */
import type { Game } from '../core/game';
import { charsOfObject } from '../rules/characteristics';
import { gameOf, hookpoints } from '../rules/hookpoints';
import type { TargetSpec } from '../types/ability';
import type { ObjectId, PlayerId } from '../types/ids';
import type { ZoneKind } from '../types/state';
import type { ExecCtx } from './api';

const LEFT: Record<ZoneKind, string> = {
  battlefield: 'left the battlefield',
  stack: 'left the stack',
  graveyard: 'left the graveyard',
  exile: 'left exile',
  hand: 'left the hand it was in',
  library: 'left the library',
  command: 'left the command zone',
};

function faceDownName(zone: ZoneKind): string {
  return zone === 'stack' ? 'a face-down spell' : 'a face-down creature';
}

/** A target object that no longer exists, named from its last known information: "Grizzly Bears, which left the battlefield"; with none, "a target that is gone". */
export function goneTargetWords(g: Game, id: ObjectId): string {
  const l = g.s.lki[id];
  if (!l) return 'a target that is gone';
  const name = l.object.faceDown === true ? faceDownName(l.leftZone) : g.nameOf(id);
  return `${name}, which ${LEFT[l.leftZone]}`;
}

/** The words for one illegal target: "Grizzly Bears left the battlefield", "Grizzly Bears can't be targeted (it has hexproof)". */
export function illegalTargetClause(g: Game, target: { kind: 'object' | 'player'; id: string }, spec: TargetSpec | undefined, sourceId: ObjectId, controller: PlayerId): string {
  const s = g.s;
  if (target.kind === 'player') {
    const p = s.players.find((x) => x.id === target.id);
    if (!p) return 'a player who is no longer in the game';
    if (p.hasLost) return `${p.name} has left the game`;
    const d = hookpoints.canBeTargeted(gameOf(s), p.id, sourceId, controller);
    if (d) return `${p.name} can't be targeted (${whyOf(d.message)})`;
    return spec?.text ? `${p.name} is no longer "${spec.text}"` : `${p.name} is no longer a legal target`;
  }
  const o = s.objects[target.id];
  if (!o) {
    const l = s.lki[target.id];
    if (!l) return 'a target that is gone';
    const name = l.object.faceDown === true ? faceDownName(l.leftZone) : g.nameOf(target.id);
    return `${name} ${LEFT[l.leftZone]}`;
  }
  const name = o.faceDown === true ? faceDownName(o.zone) : charsOfObject(s, o).name || g.nameOf(o.id);
  if (o.zone === 'battlefield' && o.phasedOut) return `${name} phased out`;
  const d = hookpoints.canBeTargeted(gameOf(s), o.id, sourceId, controller);
  if (d) return `${name} can't be targeted (${whyOf(d.message)})`;
  return spec?.text ? `${name} is no longer "${spec.text}"` : `${name} is no longer a legal target`;
}

/** The reason inside a targeting denial ("... can't be the target of that spell or ability (it has hexproof)."), else the whole message. */
function whyOf(message: string): string {
  const m = /\(([^()]+)\)\.?$/.exec(message);
  return m ? m[1]! : message.replace(/\.$/, '');
}

/** The clauses for every target the CR 608.2b check found illegal in a resolution, in the order the targets were chosen. */
export function illegalTargetClauses(cx: ExecCtx): string[] {
  const specs = new Map(cx.program.targets.map((spec) => [spec.id, spec]));
  const sourceId = cx.stack?.sourceId ?? cx.stackId ?? cx.source.id;
  const out: string[] = [];
  for (const [id, slots] of cx.targets) {
    for (const t of slots) {
      if (t.legal) continue;
      const target = t.player !== undefined ? { kind: 'player' as const, id: t.player } : t.handle ? { kind: 'object' as const, id: t.handle.id } : null;
      out.push(target ? illegalTargetClause(cx.g, target, specs.get(id), sourceId, cx.controller) : 'a target that is gone');
    }
  }
  return out;
}

/** "A and B" / "A, B and C". */
export function joinClauses(xs: readonly string[]): string {
  return xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
}
