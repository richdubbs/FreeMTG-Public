/**
 * The turn structure (CR 500.1): every step of the turn, the current one lit, and the viewer's stops (Arena-style auto-pass settings, `StopSettings`): one
 * row of toggles for the viewer's own turns and one for the opponents' turns, under the steps. It sits in the side rail just above the prompt (like
 * Arena's phase lights by its Pass button). Clicking a stop toggles it through a `setStops` action (sent by the caller). No stop is offered for the untap
 * and cleanup steps, where nobody normally receives priority (CR 502.4, 514.3).
 *
 * `CenterLine` is the band across the middle of the table: whose turn it is and the current step, large.
 */
import { controllerOfPlayer, type GameView, type PlayerId, type PlayerState, type Step, type StopSettings } from '@openmtg/engine';
import { useBoard } from './context';
import { playerSkipMarkers } from './lasting';
import { NO_PRIORITY_STEPS, STEP_LABELS, STEP_SHORT, STEPS, playerName } from './model';
import type { SetStopsAction } from './types';
import { shownStepLabel } from './model';
import { usePlayingStep } from './fx/playingStep';
import { useMarkHelp } from './markHelp';

type Side = 'ownTurn' | 'opponentTurn';

/** The stops with `step` toggled on one side (pure; exported for the prompts and settings screens). */
export function toggleStop(stops: StopSettings, side: Side, step: Step): StopSettings {
  const has = stops[side].includes(step);
  const next = has ? stops[side].filter((s) => s !== step) : STEPS.filter((s) => s === step || stops[side].includes(s));
  return { ...stops, [side]: next };
}

/** The stop row's explanation: lit steps are where the game stops for the player; in the others it passes for them while the stack is empty (CR 117.3). */
export function stopRowHint(label: string): string {
  return `${label}: the game stops for you in the lit steps. In the other steps it passes for you while nothing is on the stack. Click a light to change it, or tick Full control to stop everywhere. Changes here are for this game; Settings sets the stops for new games.`;
}

/** The lights cover steps with an empty stack only: another player's spell or ability always asks a player who could answer it (`shouldAutoPass`). */
export const SPELL_STOPS_LINE = "Other players' spells and abilities stop you whenever you could answer them, lit or not.";

/** The line under the stop rows, on screen (the page shows no hover text): what the lights are, and that a change is for this game only. */
export function stopCaption(fullControl: boolean): string {
  return fullControl
    ? 'Full control: the game stops for you at every step (this game only).'
    : `Lit lights: where the game stops for you when you can do something. ${SPELL_STOPS_LINE} Click a light to change it (this game only).`;
}

/** The line under the stop rows in a replay: the lights are that player's, as they were, and a replay does not change them. */
export function watchedStopCaption(name: string): string {
  return `Lit lights: where the game stopped for ${name}. A replay only shows them; they can't be changed here.`;
}

/** The in-game Full control box's explanation, in plain words. */
export const FULL_CONTROL_HINT =
  'Full control: the game stops for you at every step and never passes for you. Untick to stop only in the lit steps. For this game; Settings sets it for new games.';

export function setStopsAction(player: PlayerState, side: Side, step: Step): SetStopsAction {
  return { type: 'setStops', player: player.id, stops: toggleStop(player.stops, side, step) };
}

function StopRow({ me, side, label, short }: { me: PlayerState; side: Side; label: string; short: string }) {
  const { interaction, watching } = useBoard();
  const send = watching ? undefined : interaction.onSetStops;
  return (
    <div className={`stop-row stop-row-${side === 'ownTurn' ? 'own' : 'opp'}`} role="group" aria-label={`Stops: ${label}`}>
      <span className="stop-label" title={stopRowHint(label)}>
        {short}
      </span>
      {STEPS.map((step) => {
        if (NO_PRIORITY_STEPS.includes(step)) return <span key={step} className="stop-cell" />;
        const on = me.stops.fullControl || me.stops[side].includes(step);
        // CR 510.4: one stop covers both combat damage steps (first-strike and regular)
        const name = `Stop at ${step === 'combatDamage' ? 'Damage, both first-strike and regular' : STEP_LABELS[step]} (${label.toLowerCase()})`;
        return (
          <span key={step} className="stop-cell">
            <button
              type="button"
              className={`stop-toggle${on ? ' is-on' : ''}`}
              aria-pressed={on}
              aria-label={name}
              title={me.stops.fullControl ? 'Full control: you stop at every step' : name}
              disabled={!send || me.stops.fullControl}
              onClick={() => send?.(setStopsAction(me, side, step))}
            />
          </span>
        );
      })}
    </div>
  );
}

/** The player who makes the active player's decisions this turn when another player controls them (CR 724.1, 724.5); null when they decide for themselves. */
export function turnController(view: GameView): PlayerId | null {
  if (view.turn.number === 0) return null;
  const by = controllerOfPlayer(view, view.turn.activePlayer);
  return by === view.turn.activePlayer ? null : by;
}

/**
 * How long the control of the active player lasts, as words after "You control Alice" / "Controlled by Bob": the whole turn (Mindslaver, CR 724.1), one
 * combat phase (Secret of Bloodbending), one search of their library (Opposition Agent, CR 724.2) or the resolution of one spell (Word of Command).
 * Read from the newest active record that controls the active player (CR 724.1a).
 */
export function controlSpan(view: GameView): string {
  let rec: NonNullable<GameView['playerControl']>[number] | undefined;
  for (const r of view.playerControl ?? []) {
    if (!r.active || r.player !== view.turn.activePlayer || r.controller === r.player) continue;
    if (rec === undefined || r.timestamp > rec.timestamp) rec = r;
  }
  switch (rec?.during) {
    case 'combat':
      return 'this combat';
    case 'search':
      return 'while they search';
    case 'resolving':
      return 'while the spell resolves';
    default:
      return 'this turn';
  }
}

/** The extra turns still to come, the next one first (CR 500.7: the most recently created is taken first); a player who left takes none (CR 800.4a). */
export function pendingExtraTurns(view: GameView): PlayerId[] {
  return view.turn.extraTurns.filter((id) => view.players.some((p) => p.id === id && !p.hasLost));
}

/** The queued extra turns as words, the next one first: "you", "Bob (no untap step)" for a turn that skips its untap step (Savor the Moment, CR 500.7, 502.1). */
export function pendingExtraTurnWords(view: GameView): string[] {
  const ids = view.turn.extraTurnIds ?? [];
  const noUntap = new Set(view.turn.extraTurnSkipUntap ?? []);
  return view.turn.extraTurns
    .map((who, i) => ({ who, id: ids[i] }))
    .filter(({ who }) => view.players.some((p) => p.id === who && !p.hasLost))
    .map(({ who, id }) => `${whoName(view, who)}${id !== undefined && noUntap.has(id) ? ' (no untap step)' : ''}`);
}

/** Whether an effect makes `player` skip their next turn (CR 614.10, 500.11: Lethal Vapors' "You skip your next turn."). */
function skipsNextTurn(view: GameView, player: PlayerId): boolean {
  return playerSkipMarkers(view, player).some((m) => / the turn does not happen$/.test(m.rule ?? ''));
}

/**
 * Who takes the next turn (CR 101.4, 500.7): the first extra turn still to come, else the next player still in the game (CR 800.4a) in turn order after
 * the turn the extra turns came after, the seating order or its reverse while the turn order is reversed (CR 103.1, Aeon Engine). A player whose next turn
 * an effect skips is passed over and listed in `skips` (CR 614.10). Null at the start of the game and once it is over.
 */
export function nextTurnOf(view: GameView): { player: PlayerId; skips: PlayerId[] } | null {
  if (view.turn.number === 0 || view.result) return null;
  const extras = pendingExtraTurns(view);
  if (extras.length > 0) return { player: extras[0]!, skips: [] };
  const ids = view.players.map((p) => p.id);
  const order = view.turn.reversed === true ? [...ids].reverse() : ids;
  const at = order.indexOf(view.turn.normalActive ?? view.turn.activePlayer);
  const skips: PlayerId[] = [];
  for (let k = 1; k <= order.length * 2; k++) {
    const id = order[(at + k) % order.length]!;
    if (view.players.find((p) => p.id === id)?.hasLost) continue;
    if (!skips.includes(id) && skipsNextTurn(view, id)) {
      skips.push(id);
      continue;
    }
    return { player: id, skips };
  }
  return null;
}

/** The phase bar's "Next turn: Carol" line; shown with three or more players in the game, or when someone skips their turn. Null when not shown. */
export function nextTurnLine(view: GameView): string | null {
  const next = nextTurnOf(view);
  if (next === null || pendingExtraTurns(view).length > 0) return null;
  if (view.players.filter((p) => !p.hasLost).length < 3 && next.skips.length === 0) return null;
  const skips = next.skips.map((id) => (id === view.viewer ? 'you skip yours' : `${playerName(view, id)} skips theirs`)).join(', ');
  return `Next turn: ${whoName(view, next.player)}${skips ? ` (${skips})` : ''}`;
}

const COMBAT_STEPS: readonly Step[] = ['beginCombat', 'declareAttackers', 'declareBlockers', 'combatDamage', 'endCombat'];
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];
const ordinal = (n: number): string => ORDINALS[n - 1] ?? `${n}th`;

/** CR 500.9: the words for a step an effect added to the turn ("Additional upkeep step of the turn"). */
const ADDED_STEP_WORDS: Record<Step, string> = {
  untap: 'untap step', upkeep: 'upkeep step', draw: 'draw step', main1: 'main phase', main2: 'main phase', beginCombat: 'beginning of combat step',
  declareAttackers: 'declare attackers step', declareBlockers: 'declare blockers step', combatDamage: 'combat damage step', endCombat: 'end of combat step',
  end: 'end step', cleanup: 'cleanup step',
};

/**
 * CR 500.8, 505.1: the phases an effect added to this turn ("After this main phase, there is an additional combat phase followed by an additional main
 * phase", Relentless Assault): which added combat or main phase is under way ("Second combat of the turn") and the ones still to come. Null when none.
 */
export function addedPhaseNote(view: GameView): { now: string | null; next: string | null } | null {
  if (view.turn.number === 0) return null;
  const t = view.turn;
  const step = t.step;
  const now = COMBAT_STEPS.includes(step) && (t.combats ?? 0) > 1
    ? `${ordinal(t.combats!).replace(/^./, (c) => c.toUpperCase())} combat of the turn`
    : (step === 'main1' || step === 'main2') && (t.mains ?? 0) > 2
      ? `${ordinal(t.mains!).replace(/^./, (c) => c.toUpperCase())} main phase of the turn`
      : (t.stepResume?.length ?? 0) > 0
        ? `Additional ${ADDED_STEP_WORDS[step]} of the turn`
        : null;
  const queued = t.extraPhases ?? [];
  const combats = queued.filter((x) => x.phase === 'combat').length;
  const mains = queued.filter((x) => x.phase === 'main').length;
  const parts = [combats > 0 ? `${combats === 1 ? 'an' : combats} additional combat phase${combats === 1 ? '' : 's'}` : '', mains > 0 ? `${mains === 1 ? 'an' : mains} additional main phase${mains === 1 ? '' : 's'}` : ''].filter((x) => x !== '');
  // CR 500.9: steps an effect added to this turn ("that player gets an additional upkeep step after this step", Paradox Haze), still to come
  for (const x of t.extraSteps ?? []) parts.push(`an additional ${ADDED_STEP_WORDS[x.step]}`);
  const next = parts.length > 0 ? `Still this turn: ${parts.join(' and ')}` : null;
  return now === null && next === null ? null : { now, next };
}

function whoName(view: GameView, id: PlayerId): string {
  return id === view.viewer ? 'you' : playerName(view, id);
}

/** The spells the active player has cast this turn, copies not counted (CR 707.12): what the next untap step reads for day and night (CR 502.2, 732.2). */
export function activeSpellsThisTurn(view: GameView): number {
  const turn = view.turn.number;
  const active = view.turn.activePlayer;
  return view.history.filter((e) => e.turn === turn && e.ev === 'cast' && e.actor === active && e.facts['copy'] !== true).length;
}

/**
 * CR 502.2, 732.2a-b: what the next untap step does to day or night, from the spells the active player has cast this turn: a short hint for the turn panel
 * and the full sentence. Null before the game has day or night (CR 732.2c: no check then) and at the start of the game.
 */
export function dayNightOutlook(view: GameView): { hint: string; text: string } | null {
  const d = view.designations.dayNight;
  if (d === undefined || view.turn.number === 0) return null;
  const n = activeSpellsThisTurn(view);
  const mine = view.turn.activePlayer === view.viewer;
  const name = mine ? 'you' : playerName(view, view.turn.activePlayer);
  const cast = `${mine ? 'You have' : `${name} has`} cast ${n === 0 ? 'no spells' : n === 1 ? '1 spell' : `${n} spells`} this turn.`;
  if (d === 'day') {
    return n === 0
      ? { hint: '→ night', text: `It's day. ${cast} If ${name} ${mine ? 'cast' : 'casts'} no spell this turn, it becomes night next turn.` }
      : { hint: 'stays day', text: `It's day. ${cast} It stays day next turn.` };
  }
  if (n >= 2) return { hint: '→ day', text: `It's night. ${cast} It becomes day next turn.` };
  const more = n === 0 ? 'two spells' : 'one more spell';
  return { hint: n === 0 ? 'day at 2 spells' : 'day at 1 more spell', text: `It's night. ${cast} If ${name} ${mine ? 'cast' : 'casts'} ${more} this turn, it becomes day next turn.` };
}

const NO_SPELLS_FLIP = /if no spells were cast last turn, transform/i;
const TWO_SPELLS_FLIP = /if a player cast two or more spells last turn, transform/i;

/**
 * The older werewolves ("At the beginning of each upkeep, if no spells were cast last turn, transform ~." and its back face's "if a player cast two or more
 * spells last turn"): the spells of this turn (copies left out, CR 707.10) decide whether they transform in the next upkeep: none by anyone for the front,
 * two by one player for the back. Null without one.
 */
export function werewolfOutlook(view: GameView): { hint: string; text: string } | null {
  if (view.turn.number === 0) return null;
  const front: string[] = [];
  const back: string[] = [];
  for (const id of view.zones.battlefield) {
    const o = view.objects[id];
    const face = o && !o.faceDown ? view.defs[o.defId]?.faces[o.face] : undefined;
    if (!face) continue;
    if (NO_SPELLS_FLIP.test(face.oracleText ?? '')) front.push(face.name);
    else if (TWO_SPELLS_FLIP.test(face.oracleText ?? '')) back.push(face.name);
  }
  if (front.length === 0 && back.length === 0) return null;
  const turn = view.turn.number;
  const casts = view.history.filter((e) => e.turn === turn && e.ev === 'cast' && e.facts['copy'] !== true);
  const n = casts.length;
  // the back face turns over when one player has cast two or more spells (CR 603.4): the most any one player has cast
  const most = Math.max(0, ...view.players.map((p) => casts.filter((e) => e.actor === p.id).length));
  const cast = `${n === 0 ? 'No spells have' : n === 1 ? '1 spell has' : `${n} spells have`} been cast this turn${n > 1 && most < 2 ? ', no more than one by any player' : ''}.`;
  // two of one name read "2 Moonrise Intruders"... as "Moonrise Intruder (2)", so the verb agrees with how many there are
  const list = (names: string[]): string => [...new Set(names)].map((n) => { const k = names.filter((x) => x === n).length; return k > 1 ? `${n} (${k})` : n; }).join(', ');
  const parts: string[] = [cast];
  let hint = '';
  if (front.length > 0) {
    parts.push(n === 0 ? `If none is cast, ${list(front)} transform${front.length === 1 ? 's' : ''} next upkeep.` : `${list(front)} stay${front.length === 1 ? 's' : ''} as ${front.length === 1 ? 'it is' : 'they are'} next upkeep.`);
    if (n === 0) hint = 'werewolves flip at 0 spells';
  }
  if (back.length > 0) {
    const by = `${back.length === 1 ? 'transforms' : 'transform'} back next upkeep`;
    parts.push(most >= 2 ? `${list(back)} ${by}.` : `If a player casts ${most === 0 ? 'two spells' : 'a second spell'} this turn, ${list(back)} ${by}.`);
    hint = hint || (most >= 2 ? 'werewolves flip back' : `werewolves flip back at ${most === 0 ? '2 spells' : 'a 2nd spell'} by one player`);
  }
  return { hint: hint || 'werewolves stay', text: parts.join(' ') };
}

export function PhaseBar() {
  const { view, watching } = useBoard();
  // CR 103.1: turn 0 is the start of the game (play order, mulligans): no player's turn and no step yet.
  const started = view.turn.number > 0;
  // A change playing on the board (combat damage, a trigger) lights the step it happens in, not the old step still on screen.
  const playing = usePlayingStep(view);
  const current = started ? (playing?.step ?? view.turn.step) : null;
  const me = view.players.find((p) => p.id === view.viewer) ?? null;
  const myTurn = started && me !== null && view.turn.activePlayer === me.id;
  const controller = turnController(view);
  const extras = pendingExtraTurns(view);
  const outlook = dayNightOutlook(view);
  const wolves = werewolfOutlook(view);
  const added = addedPhaseNote(view);
  const nextLine = nextTurnLine(view);
  // the Day / Night pill is a button: a click opens a note saying what switches it (markHelp.tsx)
  const help = useMarkHelp(outlook ? { dayNight: outlook.text } : undefined);
  return (
    <section className={`phase-bar${myTurn ? ' is-my-turn' : ''}`} aria-label="Turn structure">
      <div className="phase-head">
        <span className="phase-turn">
          {started ? `Turn ${view.turn.number}: ${playerName(view, view.turn.activePlayer)}${view.turn.extra ? ' (extra turn)' : ''}` : 'Start of the game'}
        </span>
        {controller !== null && (
          <span className="phase-controlled" title={`Another player controls this turn's player ${controlSpan(view)}: they make every decision for them`}>
            {controller === view.viewer ? `You control ${playerName(view, view.turn.activePlayer)} ${controlSpan(view)}` : `Controlled by ${playerName(view, controller)}${controlSpan(view) === 'this turn' ? '' : ` ${controlSpan(view)}`}`}
          </span>
        )}
        {extras.length > 0 && (
          <span className="phase-extra-turns" title="Extra turns still to come, the next one first; the most recently created is taken first">
            {`Extra turn${extras.length === 1 ? '' : 's'} next: ${pendingExtraTurnWords(view).join(', then ')}`}
          </span>
        )}
        {nextLine !== null && (
          <span className="phase-extra-turns phase-next-turn" title="Who takes the next turn, in turn order">
            {nextLine}
          </span>
        )}
        {started && view.turn.reversed === true && (
          <span className="phase-extra-turns phase-reversed" title="The turn order runs against the seating order">
            Turn order reversed
          </span>
        )}
        {added?.now && (
          <span className="phase-extra-turns phase-added-now" title="An effect added this to the turn">
            {added.now}
          </span>
        )}
        {added?.next && (
          <span className="phase-extra-turns phase-added-next" title="Phases and steps an effect added to this turn, still to come">
            {added.next}
          </span>
        )}
        {view.designations.dayNight !== undefined && (
          <button {...help.mark('dayNight')} className={`phase-daynight stat-mark is-${view.designations.dayNight}`} title="Day and night: once it is day or night, it stays so for the rest of the game">
            {view.designations.dayNight === 'day' ? 'Day' : 'Night'}
          </button>
        )}
        {outlook !== null && (
          <span className="phase-daynight-next" title={`${outlook.text}`} aria-label={outlook.text}>
            {outlook.hint}
          </span>
        )}
        {wolves !== null && (
          <span className="phase-daynight-next phase-werewolf-next" title={wolves.text} aria-label={wolves.text}>
            {wolves.hint}
          </span>
        )}
        {me && <FullControl me={me} />}
      </div>
      {help.note}
      <div className="phase-row">
        <span className="stop-label" aria-hidden="true" />
        <ol className="phase-steps">
          {STEPS.map((step) => {
            const now = step === current;
            const long = now ? shownStepLabel(view, playing) : STEP_LABELS[step];
            return (
              <li key={step} className={`phase-step${now ? ' is-current' : ''}`} aria-current={now ? 'step' : undefined} data-step={step} title={long}>
                <span className="step-long">{long}</span>
                <span className="step-short" aria-hidden="true">
                  {now ? shownStepLabel(view, playing, true) : STEP_SHORT[step]}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      {me && (
        <>
          <StopRow me={me} side="ownTurn" label="My turn" short="Me" />
          {/* M12-4a (C19): one row for every opponent's turn (the engine's stops are per side: own turn, another player's turn) */}
          <StopRow me={me} side="opponentTurn" label={view.players.length > 2 ? "Opponents' turns" : "Opponent's turn"} short="Op" />
        </>
      )}
    </section>
  );
}

function FullControl({ me }: { me: PlayerState }) {
  const { interaction, watching } = useBoard();
  const send = watching ? undefined : interaction.onSetStops;
  const on = me.stops.fullControl;
  return (
    <label className="full-control" title={FULL_CONTROL_HINT}>
      <input
        type="checkbox"
        checked={on}
        disabled={!send}
        onChange={() => send?.({ type: 'setStops', player: me.id, stops: { ...me.stops, fullControl: !on } })}
      />
      Full control
    </label>
  );
}

/** The band across the middle of the table: the turn and the current step (CR 500.1), lit in the active player's colour. */
export function CenterLine() {
  const { view, watching } = useBoard();
  const started = view.turn.number > 0;
  const mine = started && view.turn.activePlayer === view.viewer;
  const controller = turnController(view);
  const addedNow = addedPhaseNote(view)?.now ?? null;
  const playing = usePlayingStep(view);
  return (
    <div className={`center-line${mine ? ' is-mine' : started ? ' is-theirs' : ''}`} aria-hidden="true">
      <span className="center-turn">{started ? `Turn ${view.turn.number}${view.turn.extra ? ' (extra)' : ''}` : 'Game start'}</span>
      <span className="center-step">{started ? `${shownStepLabel(view, playing)}${addedNow ? ` (${addedNow.toLowerCase()})` : ''}` : 'Mulligans'}</span>
      <span className="center-player">{started ? (mine && !watching ? 'Your turn' : `${playerName(view, view.turn.activePlayer)}'s turn`) : ''}</span>
      {controller !== null && <span className="center-controller">{controller === view.viewer ? 'controlled by you' : `controlled by ${playerName(view, controller)}`}</span>}
    </div>
  );
}
