/**
 * The printed cost beside a cast button of a card with two ways to be cast from one card: a split card's half or both halves fused (CR 709.3, 702.102c), an
 * adventurer card's creature or its Adventure (CR 715.3), a Room's door (CR 709.5), an omen card's halves, and a prototype card cast for its prototype
 * (CR 719.3b, with the smaller power and toughness), and the face of a modal double-faced card cast (CR 712.11b). The menu label names the half; this says what it costs, so the player can compare the halves before
 * choosing. Null when the action already carries a price (an alternative cost or a cost note) or the card has only one way.
 */
import { formatManaCost, type GameView, type LegalAction } from '@openmtg/engine';

export function halfCostText(view: GameView, a: LegalAction): string | null {
  if (a.kind !== 'cast' || a.action.type !== 'cast' || a.cost !== undefined || a.costNote !== undefined) return null;
  const o = view.objects[a.action.card];
  const def = o && view.defs[o.defId];
  if (!def) return null;
  const method = a.action.method;
  if (method === 'prototype') {
    const p = def.faces[0]?.prototype;
    return p ? `${formatManaCost(p.manaCost)}, ${p.power}/${p.toughness}` : null;
  }
  if (def.layout === 'prototype' && method === undefined) {
    const f = def.faces[0];
    return f && f.manaCost !== null ? `${formatManaCost(f.manaCost)}${f.power !== undefined ? `, ${f.power}/${f.toughness}` : ''}` : null;
  }
  if (def.layout === 'modal_dfc' && def.faces.length === 2 && method === undefined) {
    const f = def.faces[a.action.face ?? 0]; // CR 712.11b: the face cast; a land face is played, never cast
    return f && f.manaCost !== null ? formatManaCost(f.manaCost) : null;
  }
  if ((def.layout !== 'split' && def.layout !== 'adventure') || def.faces.length !== 2) return null;
  if (method === 'fuse') {
    const [x, y] = def.faces;
    return x?.manaCost && y?.manaCost ? `${formatManaCost(x.manaCost)} + ${formatManaCost(y.manaCost)}` : null;
  }
  if (method !== undefined) return null;
  const f = def.faces[a.action.face ?? 0];
  return f && f.manaCost !== null ? formatManaCost(f.manaCost) : null;
}
