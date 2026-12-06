/**
 * Turning a face-down conspiracy face up, the special action of hidden agenda and double agenda (CR 702.106a-c, 116.2; unverified).
 *
 * A conspiracy with hidden agenda or double agenda begins the game face down in the command zone (core/create.ts#setUpConspiracies) and its owner secretly
 * chooses the card name(s) (core/pregame.ts#conspiracyNameChoices: the link `cardName` is secret to its owner). Face down it has no characteristics, so its
 * abilities do not function (rules/base-parts/face-down.ts). Any time its controller has priority they may turn it face up and reveal the name(s): it is face
 * up, the link is no longer secret, and its abilities function from then on.
 *
 * `quiet`: a conspiracy that can be turned face up at every priority does not stop auto-pass (core/legal.ts).
 */
import type { ObjectId, PlayerId } from '../../types/ids';
import type { GameObject, GameState } from '../../types/state';
import { IllegalAction, type Game } from '../game';
import type { SpecialActionHandler } from '../registries';

/** Does this definition have hidden agenda or double agenda (on its first face, where a conspiracy's keyword is)? */
export function hasAgenda(s: GameState, o: GameObject): boolean {
  return (s.defs[o.defId]?.faces[0]?.abilities ?? []).some((a) => a.kind === 'keyword' && (a.keyword === 'hidden agenda' || a.keyword === 'double agenda'));
}

function faceDownConspiracies(s: GameState, player: PlayerId): ObjectId[] {
  return s.zones.command.filter((id) => {
    const o = s.objects[id];
    return o !== undefined && o.faceDown && o.controller === player && o.kind === 'card' && hasAgenda(s, o);
  });
}

const namesOf = (o: GameObject): string[] => (o.links?.['cardName']?.values ?? []).map(String);

function listed(g: Game, player: PlayerId): { object: ObjectId; label: string; cost: null }[] {
  return faceDownConspiracies(g.s, player).map((id) => {
    const o = g.s.objects[id]!;
    const names = namesOf(o);
    const name = g.s.defs[o.defId]?.name ?? 'your conspiracy';
    return { object: id, label: names.length > 0 ? `Turn ${name} face up and reveal ${names.join(' and ')}` : `Turn ${name} face up`, cost: null };
  });
}

export const CONSPIRACY_HANDLERS: readonly SpecialActionHandler[] = [
  {
    kind: 'turnConspiracyFaceUp',
    quiet: true,
    list: (g, player) => listed(g, player),
    perform: (g, action) => {
      if (action.object === undefined || !faceDownConspiracies(g.s, action.player).includes(action.object)) {
        throw new IllegalAction('You have no face-down conspiracy like that to turn face up.', ['CR 116.2', 'CR 702.106a']);
      }
      const o = g.s.objects[action.object]!;
      const names = namesOf(o);
      o.faceDown = false;
      o.timestamp = g.s.counters.timestamp++; // its abilities begin to function now
      const link = o.links?.['cardName'];
      if (link?.secret !== undefined) {
        const { secret: _secret, ...open } = link;
        o.links!['cardName'] = open;
      }
      const name = g.s.defs[o.defId]?.name ?? 'a conspiracy';
      g.log(`${g.player(action.player).name} turns ${name} face up${names.length > 0 ? ` and reveals ${names.join(' and ')}` : ''}.`, { rules: ['CR 702.106a'], level: 'action' });
    },
  },
];
