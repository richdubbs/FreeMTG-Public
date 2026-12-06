/**
 * edh-j-667 (CR 702.158 and 704.5 from memory, unverified; Space Beleren, rulings 2022-10-07): while a permanent with space sculptor is on the battlefield, every creature in no sector is
 * assigned to one (alpha, beta or gamma) by its controller as a state-based action, the players who control no such permanent first, in turn order from the active player, then those who do;
 * as soon as no permanent with space sculptor is on the battlefield, every sector assignment is lost. A sector is kept in `GameObject.chosen.sector` (statics/sectors.ts).
 */
import { charsOfObject, getChars, hasKeyword, readingStable } from '../rules/characteristics';
import { SECTORS, SPACE_SCULPTOR } from '../statics/sectors';
import type { PlayerId } from '../types/ids';
import type { Game } from './game';

/** The players who control a permanent with space sculptor now. */
export function sculptorControllers(g: Game): PlayerId[] {
  const out = new Set<PlayerId>();
  readingStable(g.s, () => { // pure reads: one check of the characteristics caches for the whole battlefield
    for (const id of g.s.zones.battlefield) {
      const o = g.s.objects[id];
      if (o !== undefined && hasKeyword(charsOfObject(g.s, o), SPACE_SCULPTOR)) out.add(o.controller);
    }
  });
  return [...out];
}

/** Put every creature that is in no sector into one, its controller choosing; true when any was assigned. `sculptors`: the players who control a space sculptor permanent (they assign last). */
export function assignMissingSectors(g: Game, sculptors: readonly PlayerId[], log: (text: string) => void): boolean {
  const order = g.turnOrderFrom(g.s.turn.activePlayer);
  const players = [...order.filter((p) => !sculptors.includes(p)), ...order.filter((p) => sculptors.includes(p))];
  let any = false;
  for (const p of players) {
    const mine = g.s.zones.battlefield.filter((id) => {
      const o = g.s.objects[id];
      return o !== undefined && o.controller === p && o.phasedOut !== true && o.chosen?.['sector'] === undefined && getChars(g.s, id)?.types.includes('Creature') === true;
    });
    for (const id of mine) {
      const o = g.s.objects[id];
      if (o === undefined || o.chosen?.['sector'] !== undefined) continue;
      const pick = g.choose({
        kind: 'chooseOption', player: p, prompt: `Assign ${g.nameOf(id)} to a sector`, min: 1, max: 1,
        options: SECTORS.map((label, i) => ({ id: String(i), label })), rules: ['CR 702.158'],
      }).ids[0]!;
      const sector = SECTORS[Number(pick)]!;
      o.chosen = { ...o.chosen, sector };
      any = true;
      log(`${g.player(p).name} assigns ${g.nameOf(id)} to the ${sector} sector.`);
    }
  }
  return any;
}

/** The state-based action: sectors exist only while a space sculptor permanent does. True when anything changed. */
export function sectorSba(g: Game): boolean {
  const sculptors = sculptorControllers(g);
  if (sculptors.length === 0) {
    let any = false;
    for (const id of g.s.zones.battlefield) {
      const o = g.s.objects[id];
      if (o?.chosen?.['sector'] === undefined) continue;
      const { sector: _gone, ...rest } = o.chosen;
      if (Object.keys(rest).length > 0) o.chosen = rest; else delete o.chosen;
      any = true;
    }
    return any;
  }
  return assignMissingSectors(g, sculptors, (text) => g.log(text, { rules: ['CR 702.158'], level: 'action' }));
}
