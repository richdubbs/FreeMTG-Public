/**
 * A wide board in one line: how many creatures of each kind (name with power/toughness, after every effect) a player controls, for a row of creatures wider
 * than the screen ("14 Spirit Token 3/3 · 11 Warrior Token 2/2 · 2 other"). Only when the player controls eight or more creatures and three or more of them
 * share a kind; a kind of one goes into "other". Names are the board's own labels (objectName), so a face-down creature shows no more than its card does.
 */
import type { GameView, PlayerId } from '@openmtg/engine';
import { battlefieldRows } from './model';

export function creatureKindsLine(view: GameView, player: PlayerId): string | null {
  const { creatures } = battlefieldRows(view, player);
  if (creatures.length < 8) return null;
  const kinds = new Map<string, number>();
  for (const c of creatures) {
    if (!c.isCreature) continue;
    const pt = c.chars?.power !== undefined && c.chars?.toughness !== undefined ? ` ${c.chars.power}/${c.chars.toughness}` : '';
    const key = `${c.name}${pt}`;
    kinds.set(key, (kinds.get(key) ?? 0) + 1);
  }
  const groups = [...kinds].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]);
  if (!groups.some(([, n]) => n >= 3)) return null;
  const other = [...kinds.values()].filter((n) => n === 1).length;
  return [...groups.map(([k, n]) => `${n} ${k}`), ...(other > 0 ? [`${other} other`] : [])].join(' · ');
}
