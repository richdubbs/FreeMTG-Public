/**
 * The bottom bar of the game board (docs/design/m8-client.md screens 6-7): the pending decision of the player on screen, its buttons, Cancel where the
 * decision is cancellable (CR 734.1), and the engine's explanation and rule when an action is rejected. It talks to the game only through `GameConnection`
 * (docs/design/online.md), so the same bar serves hot-seat and online play.
 *
 * Shortcuts: Space = OK / pass, Esc = cancel. Space after a mouse click is the OK too (the click left the focus on a chip or a board card, and pressing it
 * again would undo the click); Space on a control focused with the keyboard (Tab) is left to that control.
 * Click safety: a new prompt's actions work only `armDelayMs` after it appears, so the second click of a double click (which lands on the next prompt's
 * button in the same place, e.g. Pass priority) does not act twice.
 * Accessibility: the prompt text is a polite live region; when the focused button goes away with the old prompt, the focus moves to the new prompt's text.
 * Sound (docs/design/sound.md): a decision of the player on screen says "your move" (priority.mine, see `yourMoveHeard` for when), and a rejection is
 * heard (ui.error).
 */
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { controllerOfPlayer, decidingPlayer, type Action, type ActionError, type DecisionAnswer, type GameView } from '@openmtg/engine';
import { waitingActivity } from '@openmtg/engine';
import { useSfxOn } from '../audio/useSfxOn';
import type { GameConnection } from '../connection/GameConnection';
import { BUSY_MESSAGE } from '../connection/PacedConnection';
import { useGameView, useHandoff, useLegalActions } from '../connection/useGame';
import { gameSfx, soundClock, type SoundClock } from '../game/sound';
import { useYourMoveTitle } from '../game/tabTitle';
import { yourLossReason } from '../game/labels';
import { WINDOW_OPEN_TEXT, clearShortcutNote, openWindow, sayShortcut } from '../game/shortcutNote';
import { Rules } from './Chips';
import { Spoken } from './spoken';
import { stripRuleCitations } from '../cards/stripRules';
import { CardNameSearchContext, serverCardNameSearch } from './ChooseNamePrompt';
import { DecisionPrompt } from './DecisionPrompt';
import { FOCUS_KEYS, isPressable, KeysContext, keyOwnedByTarget, type KeyHandlers } from './keys';
import { playerName } from './names';
import { redirectedPrompt } from './PlayerChoicePrompts';
import type { CardNameSearch } from './types';
import { PromptActionGroupContext, PromptActions } from './PromptActions';
import { ThinkingNote } from './ThinkingNote';
import { StageHostContext } from './stage';
import './prompts.css';

export interface PromptBarProps {
  connection: GameConnection;
  /** Card-name search for "choose a card name" (defaults to the local server's search). */
  searchCardNames?: CardNameSearch;
  /** How long after a new prompt appears its actions start to work (default 300 ms; tests pass 0). */
  armDelayMs?: number;
}

/** How long the view an accepted action was taken on stays inert at most, when no newer view comes. */
const STALE_VIEW_MS = 3000;

/**
 * Focus the prompt's main button in its action slot (else its first enabled button). Never Cancel: a second Enter there would undo the choice; with
 * nothing else enabled (the choice is not complete yet) the focus stays and the prompt says so.
 */
export function focusActions(slot: HTMLElement): boolean {
  const enabled = [...slot.querySelectorAll<HTMLButtonElement>('button')].filter((b) => !b.disabled && b.closest('[inert], .prompt-cancel') === null);
  const target = enabled.find((b) => b.classList.contains('button-primary')) ?? enabled[0];
  target?.focus();
  return target !== undefined;
}

const isSpace = (e: KeyboardEvent) => e.key === ' ' || e.code === 'Space';

/** "Your move" waits this long after its decision appears: the turn banner, which says it louder, comes with the same new view and wins. */
export const YOUR_MOVE_DELAY_MS = 250;

/**
 * Whether a decision of the player on screen that just appeared says "your move" (priority.mine). Not when it only continues what that player just did on
 * this bar (a cast asks for its targets, then its cost; a pass moves on to their own next step): the previous decision here was theirs and they acted on
 * it. Heard when the decision comes back from the other player (CR 117.3: priority passes to them), or is the first this bar shows (after the pass
 * cover), or replaces one of theirs they did not act on (an undo, the other player's response).
 */
export function yourMoveHeard(prevMine: boolean, acted: boolean): boolean {
  return !prevMine || !acted;
}

/**
 * ... and whether it may sound now: at most once a second, never over the player's own turn banner or the game's start (they already say it), nor
 * right after the lock-on warning of the other player's spell or ability aimed at the player (it says "respond" already, CR 115.1).
 */
export function yourMoveClear(clock: SoundClock): boolean {
  return (
    !clock.recent('priority.mine', 1000) && !clock.recent('turn.mine', 1500) && !clock.recent('game.start', 2500) && !clock.recent('card.targeted', 700)
  );
}

export function PromptBar({ connection, searchCardNames = serverCardNameSearch, armDelayMs = 300 }: PromptBarProps) {
  const view = useGameView(connection);
  const legal = useLegalActions(connection);
  const handoff = useHandoff(connection);
  const [error, setError] = useState<ActionError | null>(null);
  const [busy, setBusy] = useState(false);
  // Where a decision drawn on the board's stage wants the action buttons (stage.tsx); null while no stage is shown.
  const [stageActions, setStageActions] = useState<HTMLElement | null>(null);
  const stageError = error && error.message !== BUSY_MESSAGE ? stripRuleCitations(error.message.replace(/^Not allowed:\s*/, '')) : null;
  const stageHost = useMemo(() => ({ actions: stageActions, setActions: setStageActions, error: stageError }), [stageActions, stageError]);
  // When a decision is drawn on the board's centered stage, its action buttons sit outside the prompt in the Tab order; "Go to the buttons" jumps there.
  const actionSlot = stageActions;
  const [skipNote, setSkipNote] = useState(false);
  const keys = useRef<KeyHandlers>({ primary: null, escape: null });
  const textRef = useRef<HTMLParagraphElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const armedAt = useRef(0);
  const d = view.pending;
  const mine = d !== null && handoff === null && view.viewer !== null && decidingPlayer(d) === view.viewer; // also a decision of a player this seat controls (CR 724.5)
  const decisionId = d?.id ?? null;

  useEffect(() => setError(null), [decisionId, view.actionCount]);
  // A refusal is written under the prompt's choices: brought into sight in the box that scrolls, so the player sees why nothing happened.
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [error]);
  useSfxOn('ui.error', error);
  // The tab title (and the desktop app's taskbar button) says "Your move" while this decision waits and the page is in the background.
  useYourMoveTitle(mine);

  // "Your move": decided when the decision appears, heard a moment later if nothing louder said it meanwhile and the decision is still the one on screen.
  const shownDecision = useRef<{ key: string | null; mine: boolean }>({ key: null, mine: false });
  const acted = useRef(false);
  const moveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const decisionKey = decisionId === null ? null : `${decisionId}:${mine ? 'mine' : 'theirs'}`;
  useEffect(() => {
    const prev = shownDecision.current;
    if (decisionKey === prev.key) return;
    shownDecision.current = { key: decisionKey, mine };
    const heard = mine && yourMoveHeard(prev.mine, acted.current);
    acted.current = false;
    if (!heard) return;
    if (moveTimer.current) clearTimeout(moveTimer.current);
    const key = decisionKey;
    moveTimer.current = setTimeout(() => {
      moveTimer.current = null;
      if (shownDecision.current.key === key && yourMoveClear(soundClock)) gameSfx('priority.mine');
    }, YOUR_MOVE_DELAY_MS);
  }, [decisionKey, mine]);
  // Unmounted: nothing more to say (and StrictMode's remount decides afresh).
  useEffect(
    () => () => {
      if (moveTimer.current) clearTimeout(moveTimer.current);
      moveTimer.current = null;
      shownDecision.current = { key: null, mine: false };
    },
    [],
  );

  // A new prompt: arm its actions after the delay, and give the focus to its text when the focused button went away with the old prompt.
  useLayoutEffect(() => {
    armedAt.current = Date.now() + armDelayMs;
    const active = document.activeElement;
    if (mine && (active === null || active === document.body)) textRef.current?.focus({ preventScroll: true });
    // The new prompt can arrive while its slot is still inert (GameScreen clears `inert` after this effect, at the end of the board animation): an inert
    // text refuses the focus, so it is given once the slot is no longer inert, unless the player has put the focus somewhere meanwhile.
    const text = textRef.current;
    if (!mine || !text || text.closest('[inert]') === null || (active !== null && active !== document.body)) return;
    const started = Date.now();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const retry = () => {
      timer = null;
      const now = document.activeElement;
      if (!text.isConnected || (now !== null && now !== document.body)) return;
      if (text.closest('[inert]') === null) text.focus({ preventScroll: true });
      else if (Date.now() - started < STALE_VIEW_MS) timer = setTimeout(retry, 50);
    };
    timer = setTimeout(retry, 0);
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [decisionId, mine, armDelayMs]);

  const armed = useCallback(() => armDelayMs <= 0 || Date.now() >= armedAt.current, [armDelayMs]);

  // An accepted action whose new state has not reached the screen yet: the view it was taken on stays inert (no second click answers it, or lands on the
  // next question by accident) until the connection shows a newer view, or for STALE_VIEW_MS at most.
  const staleView = useRef<GameView | null>(null);
  const [, setStaleShown] = useState<GameView | null>(null);
  const staleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (staleTimer.current) clearTimeout(staleTimer.current);
  }, []);
  const waiting = staleView.current !== null && staleView.current === view;
  // A paced screen still shows an older state than the game's (the change an answer made is being animated): the question on screen was answered.
  const behind = useSyncExternalStore(connection.subscribe, () => (connection as { stale?: () => boolean }).stale?.() ?? false);
  const send = useCallback(
    async (a: Action) => {
      if (!armed()) return;
      const before = connection.view();
      if (staleView.current !== null && staleView.current === before) return;
      acted.current = true;
      setBusy(true);
      try {
        const r = await connection.act(a);
        setError(r.ok ? null : r.error);
        if (r.ok && connection.view() === before) {
          staleView.current = before;
          setStaleShown(before);
          if (staleTimer.current) clearTimeout(staleTimer.current);
          staleTimer.current = setTimeout(() => {
            staleTimer.current = null;
            if (staleView.current === before) {
              staleView.current = null;
              setStaleShown(null);
            }
          }, STALE_VIEW_MS);
        }
      } finally {
        setBusy(false);
      }
    },
    [connection, armed],
  );

  const answer = useCallback(
    (a: DecisionAnswer) => {
      if (d) void send({ type: 'answer', player: d.player, decisionId: d.id, answer: a });
    },
    [d, send],
  );
  // Auto pay: a cost with only one way to pay (the engine's `onlyWay`: the same source names whichever way, no life for
  // Phyrexian mana, no X) is paid at once, without the arm delay and without showing the payment prompt. Once per decision (StrictMode runs effects twice).
  const autoPay = mine && d?.kind === 'payCost' && d.autoPayable && d.onlyWay === true;
  // A decision paid once can come back (Undo restores the state, and with it the decision id; or the automatic answer was refused): it is then not paid
  // again, and the normal payment prompt is shown. Only while the automatic answer is on its way is the prompt left out.
  const autoPaid = useRef<Set<string>>(new Set());
  const [autoPaying, setAutoPaying] = useState<string | null>(null);
  useEffect(() => {
    if (!autoPay || !d || autoPaid.current.has(d.id)) return;
    const id = d.id;
    autoPaid.current.add(id);
    acted.current = true;
    setAutoPaying(id);
    void connection
      .act({ type: 'answer', player: d.player, decisionId: id, answer: { kind: 'payCost', auto: true } })
      .then((r) => setError(r.ok ? null : r.error))
      .finally(() => setAutoPaying((cur) => (cur === id ? null : cur)));
  }, [autoPay, d, connection]);
  // Paid, and the paced screen still shows the older state (the spell resolving): the question it answered is not offered again with its buttons.
  const autoPayHidden = autoPay && !!d && (!autoPaid.current.has(d.id) || autoPaying === d.id || behind);

  // Auto target: "target opponent" (or any target choice whose one legal choice is a single opponent, with nothing else to pick) is
  // answered at once with that opponent: there is nothing to choose (CR 601.2c, 115.1). Once per decision, like auto pay.
  const onlyOpponent =
    mine && d?.kind === 'chooseTargets' && d.objects.length === 0 && d.players.length === 1 && d.min === 1 && d.players[0] !== view.viewer ? d.players[0]! : null;
  const autoTargeted = useRef<string | null>(null);
  useEffect(() => {
    if (onlyOpponent === null || !d || autoTargeted.current === d.id) return;
    autoTargeted.current = d.id;
    acted.current = true;
    void connection
      .act({ type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'chooseTargets', targets: [{ kind: 'player', id: onlyOpponent }] } })
      .then((r) => setError(r.ok ? null : r.error));
  }, [onlyOpponent, d, connection]);

  const cancel = useCallback(() => {
    if (d?.cancellable) void send({ type: 'cancel', player: d.player });
  }, [d, send]);

  // Keyboard shortcuts read the latest state through a ref, so the listeners are installed once.
  const latest = useRef({ mine, busy: busy || waiting, cancel });
  latest.current = { mine, busy: busy || waiting, cancel };
  // Why Space can't press the main button right now, for the shortcut note; null when it can (or when nobody plays from this seat).
  const spaceWhyNot = useRef<() => string | null>(() => null);
  spaceWhyNot.current = () => {
    if (view.viewer === null || view.result !== null || handoff !== null) return null;
    if (openWindow()) return WINDOW_OPEN_TEXT;
    if (!mine) return d === null ? 'the game is moving on; nothing is waiting for your answer.' : `it is ${playerName(view, decidingPlayer(d))}'s turn to answer, not yours.`;
    if (busy || waiting) return 'the game is still answering your last action. Press it again in a moment.';
    if (!keys.current.primary) return 'this question has no main button; choose with a click, or Tab to a button and press Space.';
    if (keys.current.primaryReady && !keys.current.primaryReady()) return keys.current.primaryWhyNot?.() ?? 'the main button is greyed out; finish your choice first.';
    return null;
  };
  const sayWhySpace = () => {
    const why = spaceWhyNot.current();
    if (why === null) return false;
    sayShortcut('Space', why);
    return true;
  };
  useEffect(() => {
    let pointerFocus = false; // the focus was last moved by a mouse / touch click, not by the keyboard
    const onPointer = () => {
      pointerFocus = true;
    };
    // Capture phase: runs before the focused element's own handler (a board card presses itself on Space and calls preventDefault).
    const onKeyCapture = (e: KeyboardEvent) => {
      if (FOCUS_KEYS.includes(e.key)) pointerFocus = false;
      if (!isSpace(e) || !pointerFocus || !isPressable(e.target) || !latest.current.mine) return;
      e.preventDefault();
      e.stopPropagation();
      (e.target as HTMLElement).blur(); // the keyup must not press it either
      if (e.repeat || sayWhySpace()) return;
      if (latest.current.busy) return;
      clearShortcutNote();
      keys.current.primary?.();
    };
    const onKey = (e: KeyboardEvent) => {
      const now = latest.current;
      if (isSpace(e) && !e.defaultPrevented && !e.repeat && !keyOwnedByTarget(e.target) && !e.ctrlKey && !e.metaKey && !e.altKey && sayWhySpace()) {
        e.preventDefault();
        return;
      }
      if (e.defaultPrevented || !now.mine || now.busy) return;
      if (isSpace(e)) {
        if (keyOwnedByTarget(e.target) || e.repeat || !keys.current.primary) return;
        e.preventDefault();
        clearShortcutNote();
        keys.current.primary();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (keys.current.escape?.()) return;
        now.cancel();
      }
    };
    window.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('mousedown', onPointer, true);
    window.addEventListener('keydown', onKeyCapture, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('mousedown', onPointer, true);
      window.removeEventListener('keydown', onKeyCapture, true);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // The keyboard focus is lost to the page when its element goes away later than the prompt changes (a card cast from the hand leaves the board after the
  // new prompt is shown) or sits in the prompt slot while it is inert (GameScreen, while the board animates): it comes back to the prompt text once the
  // text can take it. A focus that leaves for a plain click elsewhere (its element stays and is not inert) is left alone.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onFocusOut = (e: FocusEvent) => {
      const from = e.target;
      if (e.relatedTarget !== null || !(from instanceof Element)) return;
      if (timer) clearTimeout(timer);
      const started = Date.now();
      const retry = () => {
        timer = null;
        const active = document.activeElement;
        // A button that turns disabled after its press ("Attack with all" once every creature attacks) drops the focus like one that went away.
        const disabled = from instanceof HTMLButtonElement && from.disabled;
        if ((active !== null && active !== document.body) || (from.isConnected && from.closest('[inert]') === null && !disabled)) return;
        const text = textRef.current;
        if (text && latest.current.mine && text.closest('[inert]') === null) text.focus({ preventScroll: true });
        else if (Date.now() - started < STALE_VIEW_MS) timer = setTimeout(retry, 50);
      };
      timer = setTimeout(retry, 0);
    };
    document.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('focusout', onFocusOut);
      if (timer) clearTimeout(timer);
    };
  }, []);

  // Any interaction with the prompt makes a shown rejection stale (the choice it was about is being changed).
  const clearError = () => {
    if (error) setError(null);
  };

  // M12-4b (m12 design D8, 5.3 item 6): the player on screen has left a multiplayer game that goes on (they conceded or lost): they watch the others.
  const viewerOut = !view.result && view.viewer !== null && view.players.some((p) => p.id === view.viewer && p.hasLost);
  const [besideTable, setBesideTable] = useState(false);
  const cancellableNow = Boolean(mine && d?.cancellable);
  const actionGroup = useMemo(() => ({ cancellable: cancellableNow, besideTable, setBesideTable }), [cancellableNow, besideTable]);
  // M12-4b (CR 800.4g-h): a decision redirected to this player because its player left the game says so above the choice.
  const redirected = mine && d ? redirectedPrompt(d.prompt) : null;
  let text: string | null;
  let body = null;
  if (view.result) text = 'The game is over.';
  else if (handoff !== null) text = `Pass the screen to ${playerName(view, handoff)}.`;
  else if (viewerOut) {
    // How they lost (CR 704.5a-c, 704.6c) or that they conceded (CR 104.3a).
    const me = view.players.find((p) => p.id === view.viewer);
    const how = me?.conceded ? 'You conceded. ' : me?.lostReason ? `You lost: ${yourLossReason(me.lostReason)}. ` : '';
    text = `${how}You have left the game; it goes on for the others${d ? `. Waiting for ${playerName(view, d.player)}.` : '.'}`;
  }
  else if (!d) text = null;
  // CR 724.5: a controlled player's decision is made by the player who controls them; their own screen waits for that player
  // what the other player is doing when its kind is public (declaring blockers, a mulligan: core/view.ts waitingActivity), else only that they decide
  else if (!mine) {
    const doing = waitingActivity(d);
    text = d.decidedBy !== undefined && d.decidedBy !== d.player ? `Waiting for ${playerName(view, d.decidedBy)}, who decides for ${playerName(view, d.player)}${doing ? `, to ${doing}` : ''}.` : `Waiting for ${playerName(view, d.player)}${doing ? ` to ${doing}` : ''}.`;
  }
  else if (autoPayHidden) text = d.prompt;
  // The opening hand once kept or sent back (CR 103.5): its question goes away at once, not left up with its buttons while the game goes on.
  else if (d.kind === 'mulligan' && (waiting || behind)) text = 'Waiting for the game to go on…';
  else {
    const rawText = stripRuleCitations(redirected ? redirected.rest : d.prompt);
    if (d.kind === 'priority' && !redirected) {
      const after = rawText.replace(/^.+?\.\s*Take an action or pass\.\s*/, '').trim();
      text = after.length > 0 ? after : null;
    } else {
      text = rawText;
    }
    body = (
      <>
        {redirected && (
          <p className="prompt-redirected" role="note">
            {redirected.who} left the game: you make this choice for them.
          </p>
        )}
        {!redirected && d.player !== view.viewer && (
          <p className="prompt-redirected prompt-controlled" role="note">
            {controllerOfPlayer(view, d.player) === view.viewer
              ? `You control ${playerName(view, d.player)}: you make this choice for them.`
              : `You make this choice for ${playerName(view, d.player)}.`}
          </p>
        )}
        <DecisionPrompt d={d} view={view} legal={legal} answer={answer} act={(a) => void send(a)} busy={busy || waiting} />
        {d.cancellable && (
          <PromptActions className="prompt-cancel">
            <button type="button" disabled={busy || waiting} onClick={cancel} title="Esc">
              Cancel
            </button>
          </PromptActions>
        )}
      </>
    );
  }

  return (
    <KeysContext.Provider value={keys}>
      <StageHostContext.Provider value={stageHost}>
        <CardNameSearchContext.Provider value={searchCardNames}>
          <PromptActionGroupContext.Provider value={actionGroup}>
            <section
              className="prompt-bar"
              aria-label="Prompt"
              data-decision={mine ? d?.kind : undefined}
              onClickCapture={clearError}
              onChangeCapture={clearError}
            >
            <div className="prompt-live" aria-live="polite" aria-atomic="true">
              {text !== null && (
                <p className="prompt-text" ref={textRef} tabIndex={-1}>
                  <Spoken text={stripRuleCitations(text)} /> {mine && d ? <Rules rules={d.rules} /> : null}
                </p>
              )}
            </div>
            <ThinkingNote connection={connection} view={view} player={!view.result && handoff === null && d && !mine ? decidingPlayer(d) : null} />
            {body}
            {body && actionSlot && (
              <button
                type="button"
                className="prompt-skip"
                onClick={() => {
                  if (!focusActions(actionSlot)) setSkipNote(true);
                }}
                onBlur={() => setSkipNote(false)}
              >
                Go to the buttons{skipNote ? ': finish the choice first' : ''}
              </button>
            )}
            {error && (
              <div className="prompt-error" role="alert" ref={errorRef}>
                <strong>{error.message === BUSY_MESSAGE ? 'Wait:' : 'Not allowed:'}</strong> {stripRuleCitations(error.message.replace(/^Not allowed:\s*/, ''))} <Rules rules={error.rules} />
              </div>
            )}
            </section>
          </PromptActionGroupContext.Provider>
        </CardNameSearchContext.Provider>
      </StageHostContext.Provider>
    </KeysContext.Provider>
  );
}
