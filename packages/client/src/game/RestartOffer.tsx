/**
 * Under the status line of a game against the computer that broke (its game worker failed or stopped answering): "Start again from the start of turn N",
 * with what it does in plain words beside it (never only on hover). The new game replaces this one on the same route, so Leave, Rematch and the replay
 * work as for any game.
 */
import { useState } from 'react';
import type { GameConnection } from '../connection/GameConnection';
import { restartOfferFor } from '../connection/restartGame';

export function restartLabelOf(turn: number): string {
  return `Start again from the start of turn ${turn}`;
}

export function restartNoteOf(turn: number, lost: number): string {
  const moves = lost === 0 ? 'No moves will be lost' : lost === 1 ? 'The last move will be lost' : `The last ${lost} moves will be lost`;
  return `${moves}: the game is rebuilt from its saved moves up to the start of turn ${turn}, and the computer may play differently this time.`;
}

export function RestartOffer({ connection, onRestarted }: { connection: GameConnection; onRestarted: (next: GameConnection) => void }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const offer = restartOfferFor(connection);
  const point = offer?.point() ?? null;
  if (!offer || (!point && !busy)) return null;
  const start = () => {
    setBusy(true);
    setFailed(false);
    let next: { connection: GameConnection; ready: Promise<boolean> };
    try {
      next = offer.restart();
    } catch (e) {
      console.error('[RestartOffer] the game could not start again', e);
      setBusy(false);
      setFailed(true);
      return;
    }
    void next.ready.then((ok) => {
      if (ok) onRestarted(next.connection);
      else {
        setBusy(false);
        setFailed(true);
      }
    });
  };
  return (
    <div className="game-restart" role="group" aria-label="Start again">
      {busy ? (
        <p className="game-restart-note">Starting the game again…</p>
      ) : (
        point && (
          <>
            <button type="button" className="button-primary" onClick={start}>
              {restartLabelOf(point.turn)}
            </button>
            <p className="game-restart-note">{restartNoteOf(point.turn, point.lost)}</p>
          </>
        )
      )}
      {failed && <p className="game-restart-note">The game could not be started again. Leave the game with Leave at the top: it is kept on the Replays screen.</p>}
    </div>
  );
}
