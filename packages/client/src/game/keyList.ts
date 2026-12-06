/**
 * The "Keys" list of the game screen: every keyboard key the game screen answers to, in plain words, grouped by where it works. Each entry matches a real
 * handler (test/game-key-list.test.tsx presses each one):
 * - prompts/PromptBar.tsx and prompts/keys.tsx: Space = the question's main button, Esc = close a menu, else cancel;
 * - prompts/PriorityPrompt.tsx useHoldKey: H; game/GameScreen.tsx: Z (undo, games on this computer);
 * - cards/Card.tsx, board/CardSlot.tsx, board/PlayerPanel.tsx, board/StackPanel.tsx: Enter or Space on a focused card or player; Esc closes a card's zoom;
 * - prompts/DamagePrompts.tsx: + / - (and Up / Down) on a damage pick; prompts/ChoicePrompts.tsx: Enter in a number field;
 * - board/table/useTableCamera.ts (shared table only): arrows, + / -, Home, F, 1-4;
 * - replays/viewer/useReplayKeys.ts (replays only): Space, Left / Right, Shift+Left / Right, [ / ], Home / End, Esc;
 * - game/GameBar.tsx: ? opens this list, Esc closes it.
 * The Settings screen shows `everyKey()`: every group, each saying where its keys work.
 */
export interface KeyEntry {
  keys: string;
  does: string;
}

export interface KeyGroup {
  title: string;
  entries: KeyEntry[];
}

export interface KeyListContext {
  /** A replay: its own keys replace the question's. */
  replay: boolean;
  /** Undo (Z) is offered: games played on this computer. */
  undo: boolean;
  /** The "Shared table" layout of a game of three or four (board/table/layout.ts), whose camera moves with the keys. */
  sharedTable: boolean;
}

export function keyList({ replay, undo, sharedTable }: KeyListContext): KeyGroup[] {
  const groups: KeyGroup[] = [];
  if (replay) {
    groups.push({
      title: 'Replay',
      entries: [
        { keys: 'Space', does: 'play or pause' },
        { keys: 'Left / Right arrow', does: 'one step back or forward' },
        { keys: 'Shift + Left / Right arrow', does: 'one turn back or forward' },
        { keys: '[ / ]', does: 'slower or faster' },
        { keys: 'Home / End', does: 'go to the start or the end' },
        { keys: 'Esc', does: 'close what is open, else leave the replay' },
      ],
    });
  } else {
    const play: KeyEntry[] = [
      { keys: 'Space', does: 'press the main button of the question (pass, OK, done); on a button reached with Tab, Space presses that button' },
      { keys: 'Esc', does: 'close what is open, else cancel the question when it can be cancelled' },
      { keys: 'H', does: 'stop at every chance to act this turn, on or off' },
    ];
    if (undo) play.push({ keys: 'Z', does: 'undo your last action' });
    groups.push({ title: 'Playing', entries: play });
  }
  groups.push({
    title: 'Cards and buttons',
    entries: [
      { keys: 'Tab / Shift + Tab', does: 'move to the next or previous card or button' },
      { keys: 'Enter or Space', does: 'use the card, player or button you are on' },
      { keys: 'Esc', does: 'close a card shown large' },
      ...(replay
        ? []
        : [
            { keys: '+ or Up arrow', does: 'one more damage to the creature or player you are on, when you split damage' },
            { keys: '- or Down arrow', does: 'one less damage, when you split damage' },
            { keys: 'Enter', does: 'OK, in a number box' },
          ]),
    ],
  });
  if (sharedTable) {
    groups.push({
      title: 'Table view',
      entries: [
        ...(replay ? [] : [{ keys: 'Arrow keys', does: 'look around the table' }]),
        { keys: '+ / -', does: 'zoom in or out' },
        ...(replay ? [] : [{ keys: 'Home', does: 'back to your own seat' }]),
        { keys: 'F', does: 'the camera follows the mouse, on or off' },
        { keys: '1 to 4', does: "look at that player's side (your own number brings you back)" },
      ],
    });
  }
  groups.push({ title: 'This list', entries: [{ keys: '?', does: 'open this list' }, { keys: 'Esc', does: 'close it' }] });
  return groups;
}

/** Every key of the game and replay screens, for the Settings screen: each group says where its keys work. */
export function everyKey(): KeyGroup[] {
  const game = keyList({ replay: false, undo: true, sharedTable: true });
  const replay = keyList({ replay: true, undo: false, sharedTable: false })[0]!;
  const named: Record<string, string> = {
    'Table view': 'Shared table (three or four players)',
    'This list': 'The list of keys, on the game screen',
  };
  const out = game.map((g) => ({
    title: named[g.title] ?? g.title,
    entries: g.entries.map((e) => (e.keys === 'Z' ? { keys: 'Z', does: 'undo your last action, in games where the Undo button shows' } : e)),
  }));
  out.splice(out.length - 1, 0, replay);
  return out;
}
