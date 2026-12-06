/**
 * "Copy details" in Report a bug: a short plain-text summary to paste into a message. The version and build, the app (browser or desktop), the
 * format, each player's deck name, the turn, what the player wrote, and the last lines of the log. The log lines come from the view on screen, which
 * the engine already redacted for this viewer (CR 400.2), so a hidden card is never named. A deck name is cut to its last part when it looks like a
 * file path, so no folder of this computer is copied.
 */
import type { GameView } from '@openmtg/engine';
import { PLATFORM_LABEL, type AppPlatform } from '../app/platform';
import { formatLabel } from '../replays/file';

/** How many of the newest log lines are copied. */
export const DETAILS_LOG_LINES = 50;

export interface DetailsInput {
  view: GameView;
  app: { version: string; commit: string | null };
  platform: AppPlatform;
  /** The format id, or null when this screen does not know it. */
  format: string | null;
  /** Each seat's player name and deck name, as New game started the game; empty when this screen does not know them. */
  decks: readonly { player: string; deck: string }[];
  words?: string;
  card?: string;
}

/** A deck name without any folder before it ("C:\\Users\\x\\Goblins.dek" -> "Goblins.dek"). */
export function plainDeckName(name: string): string {
  const parts = name.split(/[\\/]/);
  return (parts[parts.length - 1] ?? '').trim() || 'a deck';
}

export function detailsText(d: DetailsInput): string {
  const { view } = d;
  const active = view.players.find((p) => p.id === view.turn.activePlayer);
  const log = [...view.log].sort((a, b) => a.seq - b.seq).slice(-DETAILS_LOG_LINES);
  const lines = [
    `FreeMTG ${d.app.version}${d.app.commit ? ` (build ${d.app.commit})` : ''}, ${PLATFORM_LABEL[d.platform]}`,
    `Format: ${d.format === null ? 'not known on this screen' : formatLabel(d.format)}`,
    `Decks: ${d.decks.length === 0 ? 'not known on this screen' : d.decks.map((s) => `${s.player}: ${plainDeckName(s.deck)}`).join('; ')}`,
    `Turn ${view.turn.number}${active ? `, ${active.name}'s turn` : ''}. Life: ${view.players.map((p) => `${p.name} ${p.life}`).join(', ')}.`,
  ];
  if (d.words && d.words.trim() !== '') lines.push(`What happened: ${d.words.trim()}`);
  if (d.card && d.card.trim() !== '') lines.push(`Card: ${d.card.trim()}`);
  lines.push(`Last ${log.length} log line${log.length === 1 ? '' : 's'}, oldest first:`, ...log.map((e) => `T${e.turn}  ${e.text}`));
  return `${lines.join('\n')}\n`;
}
