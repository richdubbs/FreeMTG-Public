/**
 * The counts a card's number depends on, drawn as a marker on a permanent and on a card in its owner's hand, so the player does not have to count:
 * devotion (CR 700.5), ascend's permanents toward the city's blessing (CR 702.131a), the party (CR 700.8), "X is the number of creatures you control" and
 * "the greatest power among creatures you control", affinity's discount on a card in hand (CR 702.41a), and the current power and toughness of a card in
 * hand whose printed ones are a "*" (CR 604.3: a characteristic-defining ability works in every zone).
 *
 * "You" is the permanent's controller, or the card's owner off the battlefield (CR 109.5). Only public facts are read (the battlefield, graveyards); a card
 * in an opponent's hand has no object in the viewer's view, so it gets nothing.
 */
import type { Color, GameObject, GameView, ObjectId, PlayerId } from '@openmtg/engine';
import { castCostChange, castCostSources, partyCreatureOf, partySize, ptNumbers } from '@openmtg/engine';
import type { Marker } from './Markers';
import { charsOf, defOf, shownFace, stateOfView } from './model';

const COLOR_WORDS: Record<string, Color> = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

function yours(view: GameView, you: PlayerId): ObjectId[] {
  return view.zones.battlefield.filter((id) => {
    const o = view.objects[id];
    return o !== undefined && o.controller === you && !o.phasedOut;
  });
}
const charsAt = (view: GameView, id: ObjectId) => {
  const o = view.objects[id];
  return o ? charsOf(view, o) : null;
};
const isCreature = (view: GameView, id: ObjectId): boolean => (charsAt(view, id)?.types as string[] | undefined)?.includes('Creature') ?? false;

/** CR 700.5: the mana symbols of the colors among the mana costs of your permanents (a hybrid symbol of both counts once). */
export function devotion(view: GameView, you: PlayerId, to: readonly Color[]): number {
  let n = 0;
  for (const id of yours(view, you)) {
    for (const sym of charsAt(view, id)?.manaCost ?? []) {
      if ((sym.kind === 'colored' || sym.kind === 'phyrexian' || sym.kind === 'monoHybrid' || sym.kind === 'colorlessHybrid') && to.includes(sym.color)) n++;
      else if ((sym.kind === 'hybrid' || sym.kind === 'hybridPhyrexian') && sym.colors.some((x) => to.includes(x))) n++;
    }
  }
  return n;
}

const marker = (key: string, text: string, rule: string, icon = '#'): Marker => ({ key: `count:${key}`, kind: 'layout', icon, text, rule });

/** The count markers of a permanent or of a card in hand. */
export function countMarkers(view: GameView, o: GameObject): Marker[] {
  if (o.zone !== 'battlefield' && o.zone !== 'hand') return [];
  const def = defOf(view, o);
  if (!def) return [];
  const face = def.faces[shownFace(def, o)];
  const text = face?.oracleText ?? '';
  const you = o.zone === 'battlefield' ? o.controller : o.owner;
  const out: Marker[] = [];
  try {
    out.push(...textCounts(view, text, you));
    if (o.zone === 'hand') {
      // affinity: the discount on the card's cost now
      const aff = /^Affinity for (\w+)/m.exec(text);
      if (aff && !['outlaws', 'historic'].includes(aff[1]!.toLowerCase())) {
        const word = aff[1]!.toLowerCase().replace(/s$/, '');
        const n = yours(view, you).filter((id) => {
          const c = charsAt(view, id);
          return [...((c?.types as string[] | undefined) ?? []), ...((c?.subtypes as string[] | undefined) ?? [])].some((t) => t.toLowerCase() === word);
        }).length;
        out.push(marker('affinity', `Affinity: costs {${n}} less now (${plural(n, aff[1]!.replace(/s$/, ''), aff[1]!)} you control)`, 'Affinity: the spell costs {1} less to cast for each such permanent you control'));
      }
      // another permanent's cost change for this card now (Ruby Medallion: "costs {1} less"; Thalia: "costs {1} more"), with the permanents named
      const cut = othersCostChange(view, o, you);
      if (cut) out.push(cut);
      // a "*" power or toughness: what it is now
      if (/\*/.test(`${face?.power ?? ''}${face?.toughness ?? ''}`)) {
        const c = charsOf(view, o);
        const pt = c ? ptNumbers(c) : null;
        if (pt && pt.power !== null && pt.toughness !== null) out.push(marker('pt', `Now ${pt.power}/${pt.toughness}`, 'Its power and toughness are set by its own ability in every zone'));
      }
    }
  } catch {
    return out;
  }
  return out;
}

/**
 * The count markers of a spell or an ability on the stack, from its text, for its controller: the count is read as it resolves (CR 608.2h), so the
 * players deciding whether to respond (destroy a land, kill a creature) see what it would be now.
 */
export function stackCountMarkers(view: GameView, text: string, controller: PlayerId): Marker[] {
  try {
    return textCounts(view, text, controller);
  } catch {
    return [];
  }
}

/** The counts that read only the battlefield: devotion, ascend, the party, the number of creatures you control, the greatest power among them. */
function textCounts(view: GameView, text: string, you: PlayerId): Marker[] {
  // the words for that player as the viewer reads them: "you" on the viewer's own cards, the player's name on another player's
  const own = view.viewer === you;
  const name = view.players.find((p) => p.id === you)?.name ?? 'its controller';
  const youControl = own ? 'you control' : `${name} controls`;
  const out: Marker[] = [];
  // devotion to one color or to two ("your devotion to white and black")
  const dev = /your devotion to (white|blue|black|red|green)(?: and (white|blue|black|red|green))?/.exec(text);
  if (dev) {
    const colors = [dev[1]!, dev[2]].filter((w): w is string => w !== undefined);
    const n = devotion(view, you, colors.map((w) => COLOR_WORDS[w]!));
    out.push(marker('devotion', `Devotion to ${colors.join(' and ')}: ${n}`, 'Devotion: the mana symbols of that color in the mana costs of permanents you control'));
  }
  // ascend: the permanents you control toward ten, until you have the city's blessing
  if (/^Ascend\b/m.test(text)) {
    const has = view.designations.citysBlessing?.includes(you) ?? false;
    const n = yours(view, you).length;
    out.push(has
      ? marker('ascend', `Ascend: ${own ? 'you have' : `${name} has`} the city's blessing`, "City's blessing: kept for the rest of the game", '✓')
      : marker('ascend', `Ascend: ${n} of 10 permanents ${youControl}`, "Ascend: with ten or more permanents you get the city's blessing", n >= 10 ? '✓' : '✗'));
  }
  // the party: up to one each of Cleric, Rogue, Warrior and Wizard among your creatures
  if (/\bparty\b/.test(text)) {
    const mine = yours(view, you).filter((id) => isCreature(view, id)).map((id) => partyCreatureOf(charsAt(view, id)!));
    out.push(marker('party', `Party: ${partySize(mine)} of 4 (Cleric, Rogue, Warrior, Wizard)`, 'Your party: up to one each of Cleric, Rogue, Warrior and Wizard among creatures you control'));
  }
  // "where X is the number of creatures you control" (Craterhoof Behemoth) and "the greatest power among creatures you control" (Overwhelming Stampede)
  if (/X is the number of creatures you control/.test(text)) {
    const n = yours(view, you).filter((id) => isCreature(view, id)).length;
    out.push(marker('creatures', `X = ${n} (${plural(n, 'creature')} ${youControl})`, 'X is counted when the ability resolves'));
  }
  if (/X is the greatest power among creatures you control/.test(text)) {
    const n = Math.max(0, ...yours(view, you).filter((id) => isCreature(view, id)).map((id) => ptNumbers(charsAt(view, id)!).power ?? 0));
    out.push(marker('power', `X = ${n} (greatest power among creatures ${youControl})`, 'X is counted when the spell resolves'));
  }
  return out;
}

/** CR 601.2f: the generic mana other permanents' cost changes add to or take from casting this card in its owner's hand now, and which permanents. */
function othersCostChange(view: GameView, o: GameObject, you: PlayerId): Marker | null {
  const st = stateOfView(view);
  const names = castCostSources(st, you, o.id);
  if (names.length === 0) return null;
  const n = castCostChange(st, you, o.id);
  if (n === 0) return null;
  const by = names.join(', ');
  return marker('costchange', `Costs {${Math.abs(n)}} ${n < 0 ? 'less' : 'more'} now (${by})`, `The cost to cast it is changed by ${by}`);
}
