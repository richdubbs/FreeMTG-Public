/**
 * A player's life changes of this turn (CR 119.3), read from the view's log, for the line under the player's disc. The engine writes every gain and loss
 * as one line, "<name> gains|loses N life (<cause>). Life: L." (engine rules/life.ts `changeLife`), and a gain or loss a "can't" stops as
 * "<name> can't gain|lose life, so <cause> does nothing." (CR 119.7, 119.8), and a gain or loss a replacement effect changed (Sulfuric Vortex,
 * CR 614.1) as "<name> gains|loses N life instead of M (<source>)." (engine effects/bodies/m5.ts). The disc's number alone and its short +/- flash (gone at once with
 * animations off) do not say why the total moved; this names each change and its source in plain text. Without a change this turn, the turn before is
 * shown, so the other player's turn is still readable on the player's own next turn.
 */
import type { GameView, LogEntry, PlayerState } from '@openmtg/engine';

export interface LifeChangeLine {
  /** Signed amount; 0 for a change a "can't" stopped. */
  delta: number;
  cause: string;
  /** The rule stopped the change (CR 119.7 / 119.8). */
  stopped?: 'gain' | 'lose';
  /** A replacement effect changed the amount (CR 614.1): the amount it would have been, and the change actually made (as its own log line, if any). */
  replaced?: { verb: 'gain' | 'lose'; from: number; to: number };
}

export interface LifeChangeSummary {
  /** The turn the changes are from: this one, or the one before when this turn has none yet. */
  turn: 'this' | 'last';
  /** Sum of the deltas. */
  net: number;
  /** Newest first, at most `max`. */
  lines: LifeChangeLine[];
  /** Changes left out of `lines`. */
  more: number;
  /** With `turn` 'this': the net change of the turn before, when it had any (the other player's attacks are not lost once this turn has a change). */
  before?: number;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** One log line as a change of this player's life, or null. */
export function parseLifeLine(name: string, e: LogEntry): LifeChangeLine | null {
  // a resolution whose effect is this one line opens it with "<spell or ability> resolves: " (engine effects/run.ts)
  const n = `(?:.*? resolves: )?${esc(name)}`;
  const m = new RegExp(`^${n} (gains|loses) (\\d+) life \\((.*)\\)\\. Life: -?\\d+\\.$`).exec(e.text);
  if (m) return { delta: (m[1] === 'gains' ? 1 : -1) * Number(m[2]), cause: m[3]! };
  const c = new RegExp(`^${n} can't (gain|lose) life, so (.*) does nothing\\.$`).exec(e.text);
  if (c) return { delta: 0, cause: c[2]!, stopped: c[1] as 'gain' | 'lose' };
  // the changed amount, when not 0, is logged again as its own gain or loss line: this one only says what it replaced
  const r = new RegExp(`^${n} (gains|loses) (\\d+) life instead of (\\d+) \\((.*)\\)\\.$`).exec(e.text);
  if (r) return { delta: 0, cause: r[4]!, replaced: { verb: r[1] === 'gains' ? 'gain' : 'lose', from: Number(r[3]), to: Number(r[2]) } };
  return null;
}

export function lifeChangeSummary(view: GameView, player: PlayerState, max = 3): LifeChangeSummary | null {
  const now = view.turn.number;
  if (now <= 0) return null;
  const of = (turn: number) =>
    view.log
      .filter((e) => e.turn === turn)
      .map((e) => parseLifeLine(player.name, e))
      .filter((l): l is LifeChangeLine => l !== null);
  const net = (ls: LifeChangeLine[]) => ls.reduce((s, l) => s + l.delta, 0);
  const prev = now > 1 ? of(now - 1) : [];
  let turn: 'this' | 'last' = 'this';
  let all = of(now);
  if (all.length === 0) {
    turn = 'last';
    all = prev;
  }
  if (all.length === 0) return null;
  const lines = all.slice(-max).reverse();
  return { turn, net: net(all), lines, more: all.length - lines.length, ...(turn === 'this' && prev.length > 0 ? { before: net(prev) } : {}) };
}

/** "+3" / "−2" (a real minus sign) / "0". */
export function signed(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0';
}

/** One change as the line shows it: "−3 damage from Lightning Bolt", "no gain: Sulfuric Vortex's ability (can't gain life)". */
export function lifeLineText(l: LifeChangeLine): string {
  if (l.replaced) return l.replaced.to === 0 ? `no ${l.replaced.verb === 'gain' ? 'gain' : 'loss'} of ${l.replaced.from}: ${l.cause}` : `${l.replaced.verb} ${l.replaced.to} instead of ${l.replaced.from}: ${l.cause}`;
  if (l.stopped) return `no ${l.stopped === 'gain' ? 'gain' : 'loss'}: ${l.cause} (can't ${l.stopped} life)`;
  return `${signed(l.delta)} ${l.cause}`;
}
