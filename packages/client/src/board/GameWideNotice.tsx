/**
 * Lasting rule-changing effects on a group of objects that is not fixed as the effect begins (CR 611.2c applies only to effects that change characteristics
 * or control): "Creatures without flying can't block this turn" (Falter), "During target opponent's next turn, creatures that player controls attack Gideon
 * Jura if able" (Gideon Jura). Such an effect also covers creatures that arrive later, so it names no object and has no card to sit under; it is listed above
 * the prompt, with its source, its controller and when it ends, until it ends. Every player sees every one (the spell or ability that made it was public).
 * Read only from the view (`continuousEffects`).
 */
import { renderAbility, type ContinuousEffectRec, type GameView, type PlayerId } from '@openmtg/engine';
import { useContext, useMemo } from 'react';
import { BoardContext } from './context';
import { durationWords } from './lasting';
import { playerName } from './model';

type Filter = { types?: string[]; keyword?: string; notKeyword?: string; controller?: unknown; [k: string]: unknown };
type Restrict = { s: string; mode?: string; action?: string; subject?: { ref?: string; filter?: Filter; who?: string } };

/** A restriction on each object a filter matches, from a spell or ability (not a static ability, which is its permanent's own text). */
export function isGameWideRestriction(e: ContinuousEffectRec): boolean {
  const eff = e.effect as Restrict;
  return eff.s === 'restrict' && eff.subject?.ref === 'each' && eff.subject.filter !== undefined && e.duration.d !== 'permanent';
}

const PLURAL: Partial<Record<string, string>> = {
  'cant:attack': "can't attack",
  'cant:block': "can't block",
  'cant:beBlocked': "can't be blocked",
  'cant:untap': "don't untap",
  'cant:activate': "can't have their abilities activated",
  'cant:beRegenerated': "can't be regenerated",
  'cant:dealDamage': "can't deal damage",
  'cant:beDestroyed': "can't be destroyed",
  'mustIfAble:attack': 'attack if able',
  'mustIfAble:block': 'block if able',
};

/** "Creatures without flying", "Creatures Bob controls": the words of a simple filter; null when it says more than these words can. */
function filterWords(view: GameView, f: Filter, controller: PlayerId): string | null {
  const known = new Set(['types', 'keyword', 'notKeyword', 'controller']);
  if (Object.keys(f).some((k) => !known.has(k))) return null;
  const types = f.types ?? [];
  const noun = types.length === 1 ? `${types[0]!.toLowerCase()}s` : types.length === 0 ? 'permanents' : null;
  if (noun === null) return null;
  let words = noun.charAt(0).toUpperCase() + noun.slice(1);
  if (f.keyword) words += ` with ${f.keyword}`;
  if (f.notKeyword) words += ` without ${f.notKeyword}`;
  const c = f.controller as { ref?: string; players?: PlayerId[] } | string | undefined;
  const one = (p: PlayerId) => (p === view.viewer ? 'you control' : `${playerName(view, p)} controls`);
  if (c === 'you') words += ` ${one(controller)}`;
  else if (c === 'opponent') words += controller === view.viewer ? ' your opponents control' : ` ${playerName(view, controller)}'s opponents control`;
  else if (typeof c === 'object' && c.ref === 'fixed' && c.players?.length === 1) words += ` ${one(c.players[0]!)}`;
  else if (c !== undefined) return null;
  return words;
}

/** The effect in words ("All creatures without flying can't block until end of turn."); undefined without a reading. */
export function gameWideText(view: GameView, e: ContinuousEffectRec): string | undefined {
  try {
    const text = renderAbility({ kind: 'spell', text: '', effect: { targets: [], steps: [{ op: 'effect', duration: e.duration, effects: [e.effect] }] } } as unknown as Parameters<typeof renderAbility>[0], { selfNames: [e.sourceName] }).join(' ');
    if (text.length > 0 && !text.includes('[cannot render')) return text;
  } catch {
    // the words below
  }
  const eff = e.effect as Restrict;
  const verb = PLURAL[`${eff.mode}:${eff.action}`];
  const who = eff.subject?.filter ? filterWords(view, eff.subject.filter, e.controller) : null;
  if (!verb || !who) return undefined;
  const target = (eff as { other?: { self?: boolean } }).other?.self && eff.action === 'attack' ? ` ${e.sourceName}` : '';
  const until = durationWords(view, e.duration, e.controller, e.sourceName);
  return `${who} ${verb.replace(/^attack/, `attack${target}`)}${until ? ` ${until}` : ''}.`;
}

export interface GameWideLine {
  id: string;
  mine: boolean;
  text: string;
}

export function gameWideLines(view: GameView): GameWideLine[] {
  const lines: GameWideLine[] = [];
  for (const e of view.continuousEffects ?? []) {
    if (!isGameWideRestriction(e)) continue;
    const mine = view.viewer !== null && e.controller === view.viewer;
    const reading = gameWideText(view, e);
    const owner = mine ? 'your' : `${playerName(view, e.controller)}'s`;
    const what = reading === undefined ? 'an effect on several permanents' : mine ? reading : `“${reading}”`;
    lines.push({ id: e.id, mine, text: `${e.sourceName} (${owner} effect): ${what}` });
  }
  return [...lines.filter((l) => l.mine), ...lines.filter((l) => !l.mine)];
}

export function GameWideNotice() {
  const view = useContext(BoardContext)?.view;
  const lines = useMemo(() => (view ? gameWideLines(view) : []), [view]);
  if (!view || view.result || lines.length === 0) return null;
  return (
    <div className="game-reveal game-wide-effects" role="status" aria-label="Lasting effects on the game">
      {lines.map((l) => (
        <p key={l.id} className="game-reveal-line">
          {l.text}
        </p>
      ))}
    </div>
  );
}
