/**
 * A row of toggle buttons for objects or players: the prompt's own list of choices (the board shows the same ids as clickable cards). Objects are grouped by
 * who controls them ("Yours", "Bob's") when more than one player's objects are listed, and pointing at a card's button (or focusing it) shows that card large
 * in the board's zoom, so a list of names can be read as cards.
 */
import { useContext, type FocusEvent, type MouseEvent } from 'react';
import { HIDDEN_DEF, type GameView } from '@openmtg/engine';
import { BoardContext } from '../board/context';
import { TOKEN_STACK_THRESHOLD } from '../board/model';
import { distinctLabels, isPlayer, objectName, playerName } from './names';
import { spokenSymbols } from './spoken';

export interface ChipsProps {
  view: GameView;
  ids: readonly string[];
  selected?: readonly string[];
  /** Text after the label, e.g. the order number "1" or "attacking Bob". */
  marks?: Readonly<Record<string, string>>;
  /** `byKeyboard`: the press came from Enter or Space (a click event with no pointer, `detail` 0). */
  onClick: (id: string, byKeyboard: boolean) => void;
  disabled?: boolean;
  /** Accessible name of the group. */
  label: string;
}

/** The ids in groups by controller, the viewer's first, then the other players in seat order; players and unknown ids in a group of their own (key ''). */
export function chipGroups(view: GameView, ids: readonly string[]): { key: string; title: string; ids: string[] }[] {
  const byKey = new Map<string, string[]>();
  for (const id of ids) {
    const o = isPlayer(view, id) ? undefined : (view.objects[id] ?? view.lki[id]?.object);
    const key = o ? o.controller : '';
    byKey.set(key, [...(byKey.get(key) ?? []), id]);
  }
  const order = ['', ...(view.viewer !== null ? [view.viewer] : []), ...view.players.map((p) => p.id).filter((p) => p !== view.viewer)];
  return order
    .filter((k) => byKey.has(k))
    .map((k) => ({ key: k, title: k === '' ? 'Players' : k === view.viewer ? 'Yours' : `${playerName(view, k)}'s`, ids: byKey.get(k)! }));
}

export function Chips({ view, ids, selected = [], marks = {}, onClick, disabled = false, label }: ChipsProps) {
  const board = useContext(BoardContext);
  const labels = distinctLabels(view, ids);
  const groups = chipGroups(view, ids);
  const zoomable = (id: string) => {
    const o = view.objects[id];
    return board !== null && o !== undefined && o.defId !== HIDDEN_DEF;
  };
  const zoom = (id: string, e: MouseEvent | FocusEvent) => {
    if (zoomable(id)) board!.setZoom(id, e.currentTarget);
  };
  const unzoom = (id: string) => {
    if (zoomable(id)) board!.setZoom(null);
  };
  const selectedSet = new Set(selected);
  const collapseIds = (list: readonly string[]): { id: string; count: number; baseName: string }[] => {
    const keyOf = (id: string): string | null => {
      const o = view.objects[id];
      if (!o || o.kind !== 'token' || o.defId === HIDDEN_DEF) return null;
      const counters = Object.entries(o.counters ?? {}).filter(([, n]) => n > 0).sort(([a], [b]) => a.localeCompare(b));
      return JSON.stringify([o.controller, o.defId, objectName(view, id), !!o.tapped, o.damage ?? 0, counters, selectedSet.has(id), marks[id] ?? '']);
    };
    const grouped = new Map<string, string[]>();
    const order: ({ kind: 'single'; id: string } | { kind: 'tokenKey'; key: string })[] = [];
    for (const id of list) {
      const k = keyOf(id);
      if (k === null) {
        order.push({ kind: 'single', id });
        continue;
      }
      const arr = grouped.get(k);
      if (arr) arr.push(id);
      else {
        grouped.set(k, [id]);
        order.push({ kind: 'tokenKey', key: k });
      }
    }
    const out: { id: string; count: number; baseName: string }[] = [];
    for (const item of order) {
      if (item.kind === 'single') {
        out.push({ id: item.id, count: 1, baseName: labels[item.id] ?? '' });
      } else {
        const arr = grouped.get(item.key)!;
        if (arr.length > TOKEN_STACK_THRESHOLD) {
          out.push({ id: arr[0]!, count: arr.length, baseName: objectName(view, arr[0]!) });
        } else {
          for (const id of arr) out.push({ id, count: 1, baseName: labels[id] ?? '' });
        }
      }
    }
    return out;
  };
  const chip = (entry: { id: string; count: number; baseName: string }) => {
    const { id, count, baseName } = entry;
    const on = selectedSet.has(id);
    const mark = marks[id];
    const title = count > 1 ? `${baseName} \u00d7${count}` : (labels[id] ?? '');
    const written = `${title}${mark ? ` · ${mark}` : ''}`;
    const said = spokenSymbols(written);
    return (
      <button
        key={id}
        type="button"
        className={on ? 'prompt-chip is-selected' : 'prompt-chip'}
        aria-pressed={on}
        aria-label={said !== written ? said : undefined}
        disabled={disabled}
        data-id={id}
        data-stack-count={count > 1 ? count : undefined}
        onClick={(e) => onClick(id, e.detail === 0)}
        onMouseEnter={(e) => zoom(id, e)}
        onMouseLeave={() => unzoom(id)}
        onFocus={(e) => zoom(id, e)}
        onBlur={() => unzoom(id)}
      >
        {title}
        {mark ? <span className="prompt-chip-mark"> · {mark}</span> : null}
      </button>
    );
  };
  if (groups.length < 2) {
    return (
      <div className="prompt-chips" role="group" aria-label={label}>
        {collapseIds(ids).map(chip)}
      </div>
    );
  }
  return (
    <div className="prompt-chips prompt-chip-groups" role="group" aria-label={label}>
      {groups.map((g) => (
        <div key={g.key || 'players'} className="prompt-chip-group" role="group" aria-label={`${label}: ${g.title}`}>
          <span className="prompt-chip-group-title" aria-hidden="true">
            {g.title}
          </span>
          {collapseIds(g.ids).map(chip)}
        </div>
      ))}
    </div>
  );
}

/** Rules citations are hidden in game prompts and errors. */
export function Rules(_props: { rules?: readonly string[] | undefined }) {
  return null;
}
