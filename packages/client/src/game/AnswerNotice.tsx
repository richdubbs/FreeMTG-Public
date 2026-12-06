/**
 * Notices for what another player did in response to the viewer's spell or ability ("Computer cast Giant Growth targeting Grizzly Bears in answer to your
 * Shock.") and when one of the viewer's permanents or spells is destroyed or countered ("Your Gray Ogre is destroyed (Murder resolves)."). Shown above the
 * prompt whether animations are on or off so fast computer responses and removals are never missed.
 */
import type { GameView, LogEntry } from '@openmtg/engine';
import { viewersLastTurn } from './OpponentPlayNotice';
import { stackItems } from '../board/model';

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripCastPrefix(line: string, actor: string): string {
  const rest = line.slice(`${actor} casts `.length).replace(/\.$/, '');
  return rest.replace(/\s+paying\s+\{.*$/, '');
}

/**
 * What another player's spell that is still on the stack was cast in answer to: the object right under it (the top of the stack when it was cast,
 * CR 117.1, 405.2). Its name ("Fork", "Venser, Shaper Savant's ability": a triggered or activated ability counts as much as a spell) when that object is
 * the viewer's; null when it is not; undefined when the spell is no longer on the stack, or more than one of that name is, so the log has to tell.
 */
function answeredOnStack(view: GameView, actor: string, rest: string): string | null | undefined {
  const bottomUp = [...stackItems(view)].reverse();
  const actorId = view.players.find((p) => p.name === actor)?.id;
  const at = bottomUp.flatMap((item, i) => (item.kind === 'spell' && item.controller === actorId && rest.startsWith(item.name) ? [i] : []));
  if (at.length !== 1) return undefined;
  const under = bottomUp[at[0]! - 1];
  if (!under || under.controller !== view.viewer) return null;
  return under.kind === 'spell' ? under.name : `${under.name}'s ability`;
}

/** Walk the view's log since the viewer's last turn and build response and loss notices (newest first, up to `max`). */
export function answerNoticeLines(view: GameView, max = 3): string[] {
  if (view.viewer === null) return [];
  const me = view.players.find((p) => p.id === view.viewer);
  if (!me) return [];
  const myName = me.name;
  const others = view.players.filter((p) => p.id !== view.viewer).map((p) => p.name);
  const myPermNames = new Set<string>();
  for (const o of Object.values(view.objects)) {
    if (o.controller === view.viewer && (o.zone === 'battlefield' || o.zone === 'graveyard' || o.zone === 'exile' || o.zone === 'stack')) {
      const n = view.defs[o.defId]?.faces[o.face ?? 0]?.name ?? view.defs[o.defId]?.name;
      if (n) myPermNames.add(n);
    }
  }
  for (const l of Object.values(view.lki ?? {})) {
    if (l.object.controller === view.viewer) {
      const n = view.defs[l.object.defId]?.faces[l.object.face ?? 0]?.name ?? view.defs[l.object.defId]?.name;
      if (n) myPermNames.add(n);
    }
  }

  const since = viewersLastTurn(view);
  const from = since > 0 ? Math.min(since, view.turn.number - 1) : view.turn.number - 1;
  // The stack as the log tells it (CR 405.1): each spell cast and ability activated goes on top, marked when it is the viewer's; when every player still in
  // the game has passed in succession the top object resolves (CR 117.4) and comes off. A spell whose resolution is told only by its effect ("Lightning
  // Bolt deals 3 damage to Player 1.") so leaves it, and a later spell is not an answer to it.
  const stack: { name: string; mine: boolean }[] = [];
  const players = view.players.filter((p) => !p.hasLost).length;
  const out: string[] = [];

  for (const e of view.log) {
    if (e.turn <= from) continue;
    const rules = e.rules ?? [];

    if (e.passes !== undefined && e.passes.length >= players) stack.pop();
    if (rules.includes('CR 601.2') || rules.includes('CR 602.2')) {
      const actor = view.players.map((p) => p.name).find((n) => e.text.startsWith(`${n} casts `) || e.text.startsWith(`${n} activates `));
      if (actor !== undefined) {
        const mine = actor === myName;
        const cast = new RegExp(`^${escapeRe(actor)} casts ([^(.]+?)(?:\\s+(?:targeting|choosing|with|for|paying|from)\\b|\\.|$)`).exec(e.text);
        const act = new RegExp(`^${escapeRe(actor)} activates ([^:'"]+?)(?:'s ability|\\s+targeting\\b|:)`).exec(e.text);
        const name = cast?.[1]?.trim() ?? (act?.[1] ? `${act[1].trim()}'s ability` : null);
        if (name !== null) {
          // 1. Opponent casts a spell in answer to the viewer's spell or ability on the stack.
          // the stack itself says what the spell answered while it is there (the viewer's trigger on top of the viewer's spell, say); the log only after
          if (!mine && e.text.startsWith(`${actor} casts `)) {
            const what = stripCastPrefix(e.text, actor);
            const onStack = answeredOnStack(view, actor, what);
            const targetMine = onStack === undefined ? [...stack].reverse().find((x) => x.mine)?.name : onStack;
            if (targetMine) out.push(`${actor} cast ${what} in answer to your ${targetMine}.`);
          }
          stack.push({ name, mine });
        }
      }
    }
    const activeMine = stack.filter((x) => x.mine).map((x) => x.name);

    // 2. Viewer's spell is countered by an opponent's spell or ability (CR 701.6a).
    if (rules.includes('CR 701.6a')) {
      const m = /^(?:(.+?) resolves:\s*)?(.+?) is countered\.$/.exec(e.text);
      if (m) {
        const by = m[1];
        const raw = m[2]!.replace(new RegExp(`\\s*\\(${escapeRe(myName)}'s\\)$`), '').trim();
        const mine = e.text.includes(`(${myName}'s)`) || activeMine.includes(raw);
        const idx = stack.map((x) => x.name).lastIndexOf(raw);
        if (idx >= 0) stack.splice(idx, 1); // a countered spell leaves the stack (CR 701.6a), whoever's it is
        if (mine) {
          out.push(`Your ${raw} is countered${by ? ` (${by})` : ''}.`);
        }
      }
    }

    // 3. Viewer's permanent is destroyed on this turn or since last turn (CR 701.8, 704.5f, 704.5g, 704.5h).
    if (rules.some((r) => r === 'CR 701.8' || r === 'CR 701.8a') && e.turn === view.turn.number) {
      const m = /^(?:(.+?) resolves:\s*)?(.+?) is destroyed\.$/.exec(e.text);
      if (m) {
        const by = m[1];
        const subj = m[2]!;
        const otherOwned = others.some((n) => subj.includes(`(${n}'s)`) || subj.includes(`(owned by ${n})`));
        const clean = subj
          .replace(new RegExp(`\\s*\\(${escapeRe(myName)}'s\\)`), '')
          .replace(new RegExp(`\\s*\\(owned by ${escapeRe(myName)}\\)`), '')
          .trim();
        const baseName = clean.replace(/\s*\((?:#\d+|token copy)\)$/, '');
        if (!otherOwned && (subj.includes(`(${myName}'s)`) || subj.includes(`(owned by ${myName})`) || myPermNames.has(baseName))) {
          out.push(`Your ${clean} is destroyed${by ? ` (${by})` : ''}.`);
        }
      }
    }
  }

  return [...new Set(out)].slice(-max).reverse();
}

export function AnswerNotice({ view, except = [] }: { view: GameView; except?: readonly string[] }) {
  if (view.result) return null;
  const lines = answerNoticeLines(view).filter((t) => !except.includes(t));
  if (lines.length === 0) return null;
  return (
    <div className="game-reveal" role="status" aria-label="Responses and outcomes">
      {lines.map((t, i) => (
        <p key={i} className="game-reveal-line">
          {t}
        </p>
      ))}
    </div>
  );
}
