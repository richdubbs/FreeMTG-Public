/**
 * The cards in exile an effect lets the viewer play or cast (an impulse draw: "exile a card ... You may play that card this turn", CR 611.2c, 601.2a, 305.1),
 * named above the prompt so the card is not lost in the exile pile. A card that can be played now is a button that plays it, as a click on the card does; one
 * that has to wait says so (a land or a sorcery-speed card waits for a main phase of the viewer's turn with an empty stack, CR 305.2, 307.1) and opens the
 * exile pile. The words follow the permission (engine `exiledPermitTerms`): "cast" when a land can't be played with it, how long it lasts ("this turn", "until the
 * end of your next turn", or for as long as the card stays exiled, as a warped card, CR 702.185a), and "without paying its mana cost". Read only from the view
 * (engine `exiledPermittedFor`).
 */
import { exiledPermittedFor, exiledPermitTerms, type ExiledPermitTerms } from '@openmtg/engine';
import { useContext } from 'react';
import type { GameView } from './types';
import { BoardContext } from './context';
import { objectName } from './model';

const UNTIL: Record<NonNullable<ExiledPermitTerms['until']>, string> = {
  turn: ' this turn',
  nextTurn: ' until the end of your next turn',
  untilNextTurn: ' until your next turn',
  exiled: ' for as long as it stays there',
};

/**
 * The words under a card in the exile viewer that an effect lets the viewer play or cast from there: "You may play it this turn." (the same terms as the
 * notice above the prompt, which the open viewer covers). Null for a card no such permission names, and for a land a cast-only permission can't play (CR 305.1).
 */
export function exilePermitLines(view: GameView, viewer: string | null): Map<string, string> {
  const out = new Map<string, string>();
  if (viewer === null || view.result) return out;
  let ids: string[];
  try {
    ids = exiledPermittedFor(view, viewer);
  } catch {
    return out;
  }
  for (const id of ids) {
    let terms: ExiledPermitTerms;
    try {
      terms = exiledPermitTerms(view, viewer, id);
    } catch {
      terms = { verb: 'play', until: 'turn', free: false };
    }
    const o = view.objects[id];
    const def = o ? view.defs[o.defId] : undefined;
    const types: readonly string[] = o?.faceDown === true ? (def?.faces[0]?.types ?? []) : (view.chars?.[id]?.types ?? []);
    if (types.includes('Land') && (def?.faces.length ?? 1) === 1 && terms.verb === 'cast') continue;
    out.set(id, `You may ${terms.verb === 'cast' ? 'cast' : 'play'} it${terms.free ? ' without paying its mana cost' : ''}${terms.until ? UNTIL[terms.until] : ''}.`);
  }
  return out;
}

export function ExilePlayNotice() {
  // drawn in the prompt slot, which a board slot other than GameBoard may render without the board's context: then there is nothing to name
  const board = useContext(BoardContext);
  if (!board) return null;
  const { view, playable, interaction, setOpenZone, setZoom } = board;
  const viewer = view.viewer;
  if (viewer === null || view.result) return null;
  const termsOf = (id: string): ExiledPermitTerms => {
    try {
      return exiledPermitTerms(view, viewer, id);
    } catch {
      return { verb: 'play', until: 'turn', free: false };
    }
  };
  /** A card that is only a land, under permissions that only say "cast": it can't be played with them (CR 305.1), so it is not offered. */
  const castLand = (id: string): boolean =>
    (view.chars?.[id]?.types ?? []).includes('Land') && (view.defs[view.objects[id]?.defId ?? '']?.faces.length ?? 1) === 1 && termsOf(id).verb === 'cast';
  let ids: string[];
  try {
    ids = exiledPermittedFor(view, viewer).filter((id) => !castLand(id));
  } catch {
    return null;
  }
  if (ids.length === 0) return null;
  // Cards under the same words share one line ("You may play Mountain, Mountain and Shock from exile this turn ..."): the words are said once, each name is
  // still its own button.
  const groups = new Map<string, { verb: string; tail: string; now: boolean; waits: string; ids: string[] }>();
  for (const id of ids) {
    const now = playable.has(id) && view.pending?.kind === 'priority' && interaction.onObjectClick !== undefined;
    // a face-down card the viewer may look at and cast (Gonti, Lord of Luxury; CR 406.3) has no characteristics while exiled: its own face says what it is
    const o = view.objects[id];
    const def = o?.faceDown === true ? view.defs[o.defId] : undefined;
    const types: readonly string[] = def ? (def.faces[0]?.types ?? []) : (view.chars?.[id]?.types ?? []);
    const terms = termsOf(id);
    const verb = terms.verb === 'cast' ? 'cast' : 'play';
    const tail = `${terms.free ? ' without paying its mana cost' : ''}${terms.until ? UNTIL[terms.until] : ''}`;
    const waits = now ? '' : types.includes('Land') ? ' (a land: play it in your main phase, with nothing on the stack)' : types.includes('Instant') ? '' : ' (if it has no flash: cast it in your main phase, with nothing on the stack)';
    const key = `${verb}|${tail}|${now}|${waits}`;
    const g = groups.get(key);
    if (g) g.ids.push(id);
    else groups.set(key, { verb, tail, now, waits, ids: [id] });
  }
  const nameButton = (id: string, now: boolean) => {
    const owner = view.objects[id]?.owner ?? viewer;
    return (
      <button
        type="button"
        className="link-button"
        onClick={() => (now ? interaction.onObjectClick?.(id) : setOpenZone(`${owner}:exile`))}
        onMouseEnter={(e) => setZoom(id, e.currentTarget)}
        onMouseLeave={() => setZoom(null)}
        onFocus={(e) => setZoom(id, e.currentTarget)}
        onBlur={() => setZoom(null)}
      >
        {objectName(view, id)}
      </button>
    );
  };
  return (
    <div className="game-reveal game-exile-play" role="status" aria-label="Cards you may play from exile">
      {[...groups.values()].map(({ verb, tail, now, waits, ids: group }) => (
        <p key={group[0]} className="game-reveal-line">
          You may {verb}{' '}
          {group.map((id, i) => (
            <span key={id}>
              {i === 0 ? '' : i === group.length - 1 ? ' and ' : ', '}
              {nameButton(id, now)}
            </span>
          ))}{' '}
          from exile{tail}
          {now ? `: click ${group.length > 1 ? 'one' : 'it'} to ${verb} it now.` : `${waits}.`}
        </p>
      ))}
    </div>
  );
}
