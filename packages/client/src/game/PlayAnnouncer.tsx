/**
 * A spoken-only line (screen readers) for what happens while the player is not asked anything: the other players' spells and abilities with their targets
 * (CR 601.2, 602.2) and the viewer's own life changes (CR 119.3). The prompt's live text only says "respond to Lightning Bolt or pass" or "Waiting for
 * Computer.", and a spell that resolves while everyone passes automatically is never asked about at all. Each screen update that adds such log lines reads
 * them once, in log order (a new element each time, so the same words twice in a row are read twice); the log of the game so far is not read when the game screen opens, after an undo, or when the seat on screen changes.
 */
import { useEffect, useRef, useState } from 'react';
import type { GameView } from '@openmtg/engine';
import { isOtherPlayersPlay } from './OpponentPlayNotice';

/** The log lines after `afterSeq` that are read out to the viewer: the other players' casts and activations, and the viewer's life changes. */
export function playAnnouncement(view: GameView, afterSeq: number): string {
  if (view.viewer === null) return '';
  const me = view.players.find((p) => p.id === view.viewer)?.name;
  const life = me === undefined ? null : new RegExp(`^${me.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} (loses|gains) \\d+ life\\b`);
  return view.log
    .filter((e) => e.seq > afterSeq && (isOtherPlayersPlay(view, e) || (life !== null && life.test(e.text))))
    .map((e) => e.text)
    .join(' ');
}

export function PlayAnnouncer({ view }: { view: GameView }) {
  const last = view.log.length > 0 ? view.log[view.log.length - 1]!.seq : 0;
  const seen = useRef<{ seq: number; viewer: GameView['viewer'] } | null>(null);
  const [said, setSaid] = useState({ text: '', n: 0 });
  useEffect(() => {
    const before = seen.current;
    seen.current = { seq: last, viewer: view.viewer };
    if (before === null || before.viewer !== view.viewer || last <= before.seq) return;
    const text = playAnnouncement(view, before.seq);
    if (text !== '') setSaid((was) => ({ text, n: was.n + 1 }));
  }, [view, last]);
  return (
    <div className="sr-only" aria-live="polite" aria-atomic="true" data-testid="play-announcer">
      {said.text !== '' && <p key={said.n}>{said.text}</p>}
    </div>
  );
}
