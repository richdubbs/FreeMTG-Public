/**
 * M6-11 (m6 design 3.4 "Reveals", CR 708.9): face-down cards are revealed to every player when they leave the battlefield or the stack (for anywhere but the
 * battlefield), when their owner leaves the game, and at the end of the game; a manifested or cloaked instant or sorcery is revealed when its controller
 * tries to turn it face up (CR 701.40g, 701.58g). The engine writes a public log line for each reveal; this notice above the prompt repeats this turn's
 * reveals so they are not lost in the log, and at the end of the game it names every face-down permanent and spell, which the view now shows to everybody.
 * Read only from the view: nothing here can name a card the view does not show.
 *
 * Cards revealed by an effect (CR 701.20a: Goblin Guide's top card, "reveal cards until", "search ... reveal it", "target opponent reveals their hand") are
 * usually moved at once, so the board never shows them face up; this turn's reveal lines are repeated here too, for every player, as the log names them to
 * that viewer (a reveal to some players only reads "reveals a card to ..." for the others).
 */
import type { GameObject, GameView } from '@openmtg/engine';
import { faceDownRealName, isFaceDownObject } from '../cards/objectStatus';
import { playerName } from './labels';

/** The rules the engine cites on a reveal of a face-down card. */
const REVEAL_RULES: ReadonlySet<string> = new Set(['CR 708.9', 'CR 701.40g', 'CR 701.58g']);

/** This turn's reveal lines (newest first, at most `max`). */
export function revealLines(view: GameView, max = 3): string[] {
  return view.log
    .filter((e) => e.turn === view.turn.number && (e.rules ?? []).some((r) => REVEAL_RULES.has(r)))
    .slice(-max)
    .reverse()
    .map((e) => e.text);
}

/**
 * CR 103.6b: a card revealed from an opening hand (the Chancellors) is revealed before the first turn (turn 0) and stays in the hand, so the board never shows it:
 * its line is repeated through the first turn too.
 */
function openingReveal(view: GameView, e: GameView['log'][number]): boolean {
  return e.turn === 0 && view.turn.number <= 1 && (e.rules ?? []).includes('CR 103.6b');
}

const isEffectReveal = (e: GameView['log'][number]): boolean => (e.rules ?? []).includes('CR 701.20a');

/**
 * Cascade (CR 702.85a) and discover (CR 701.57a) exile cards face up and put the rest on the bottom at once: their lines (the cards exiled and the card found,
 * the cast that could not be made, the card put into the hand, the rest put on the bottom) are repeated with the reveals. The line that only announces the
 * ability resolving ("Bloodbraid Elf: cascade.") is not.
 */
const EXILE_UNTIL_RULES: ReadonlySet<string> = new Set(['CR 702.85a', 'CR 701.57a']);
const isExileUntilLine = (e: GameView['log'][number]): boolean =>
  (e.rules ?? []).some((r) => EXILE_UNTIL_RULES.has(r)) && !/^[^:]+: (cascade|discover)( \d+)?\.$/i.test(e.text);

/** CR 701.20a: this turn's lines of cards revealed by an effect or a cost, and of cascade and discover (newest first, at most `max`); the face-down reveals are `revealLines`. */
export function cardRevealLines(view: GameView, max = 3): string[] {
  return view.log
    .filter((e) => (openingReveal(view, e) || (e.turn === view.turn.number && (isEffectReveal(e) || isExileUntilLine(e)))) && !(e.rules ?? []).some((r) => REVEAL_RULES.has(r)))
    .slice(-max)
    .reverse()
    .map((e) => e.text);
}

/**
 * CR 103.5: how many times each other player redrew their opening hand and how many cards they put on the bottom, repeated through every player's first
 * turn: a player who kept first never saw the others decide, and the log drawer is closed. Counts only (the cards stay hidden). In a multiplayer or Brawl
 * game the first mulligan puts nothing on the bottom (CR 103.5c, 903.12g).
 */
export function openingMulliganLines(view: GameView): string[] {
  if (view.result || view.turn.number < 1 || view.turn.number > view.players.length) return [];
  const free = view.options.commander?.freeMulligan === true || view.options.multiplayer !== undefined ? 1 : 0;
  return view.players
    .filter((p) => p.id !== view.viewer && p.mulligans > 0)
    .map((p) => {
      const n = Math.max(0, p.mulligans - free);
      const took = `${p.name} took ${p.mulligans} mulligan${p.mulligans === 1 ? '' : 's'}${free ? (p.mulligans === 1 ? ' (free)' : ' (the first one free)') : ''}`;
      return `${took} and put ${n === 0 ? 'no cards' : `${n} card${n === 1 ? '' : 's'}`} on the bottom of their library.`;
    });
}

/** CR 708.9: at the end of the game, the face-down permanents and spells with their real names (the view shows them to every player then). */
export function revealedAtEnd(view: GameView): { id: string; text: string }[] {
  if (!view.result) return [];
  const out: { id: string; text: string }[] = [];
  for (const id of [...view.zones.battlefield, ...view.zones.stack]) {
    const o: GameObject | undefined = view.objects[id];
    if (!o || !isFaceDownObject(o) || o.kind === 'ability') continue;
    const name = faceDownRealName(view, o);
    if (name) out.push({ id, text: `${playerName(view, o.controller)}'s face-down ${o.zone === 'stack' ? 'spell' : 'creature'} was ${name}` });
  }
  // CR 702.143f: every face-down foretold card is revealed at the end of the game too
  for (const id of view.zones.exile) {
    const o: GameObject | undefined = view.objects[id];
    if (!o || o.faceDown !== true || o.kind !== 'card' || o.chosen?.['foretold'] === undefined) continue;
    const name = faceDownRealName(view, o);
    if (name) out.push({ id, text: `${playerName(view, o.owner)}'s foretold card was ${name}` });
  }
  return out;
}

export function RevealNotice({ view }: { view: GameView }) {
  const lines = revealLines(view);
  const atEnd = revealedAtEnd(view);
  const shown = view.result ? [] : cardRevealLines(view);
  const redraws = openingMulliganLines(view);
  if (lines.length === 0 && atEnd.length === 0 && shown.length === 0 && redraws.length === 0) return null;
  return (
    <div className="game-reveal" role="status" aria-label={lines.length > 0 || atEnd.length > 0 ? 'Revealed face-down cards' : shown.length > 0 ? 'Revealed cards' : 'Opening hands'}>
      {redraws.map((t, i) => (
        <p key={`m${i}`} className="game-reveal-line game-mulligan-line">
          {t}
        </p>
      ))}
      {shown.map((t, i) => (
        <p key={`r${i}`} className="game-reveal-line">
          {t}
        </p>
      ))}
      {lines.map((t, i) => (
        <p key={`l${i}`} className="game-reveal-line">
          Revealed: {t}
        </p>
      ))}
      {atEnd.length > 0 && (
        <p className="game-reveal-line" title="Every face-down permanent, face-down spell and foretold card is revealed at the end of the game">
          Revealed at the end of the game: {atEnd.map((x) => x.text).join('; ')}.
        </p>
      )}
    </div>
  );
}
