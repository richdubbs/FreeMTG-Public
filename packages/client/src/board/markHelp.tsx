/**
 * Plain explanations of the game-wide marks a player can have (the monarch CR 726, the initiative CR 727, the city's blessing CR 702.131c, speed
 * CR 702.179, energy CR 122.1, experience CR 122.1, rad CR 729, poison CR 122.1f, The Ring CR 701.54, the venture marker CR 309.4, day and night CR 732),
 * shown as visible text: each mark is a button, and clicking it opens a small note under it. The app removes hover text (app/noHoverText.ts), so the
 * marks' `title`s never reach a player; this note is where the explanation lives.
 */
import { useState, type MouseEvent, type ReactNode } from 'react';

export type MarkKey = 'monarch' | 'initiative' | 'citysBlessing' | 'speed' | 'energy' | 'experience' | 'rad' | 'poison' | 'ring' | 'dungeon' | 'enduringStory' | 'dayNight'
  | 'companion'
  | 'manaPool'
  | 'commanderTax';

export const MARK_HELP: Record<MarkKey, { name: string; text: string }> = {
  monarch: {
    name: 'The monarch',
    text: 'Draws an extra card at the end of each of their turns. A player whose creature deals combat damage to the monarch becomes the monarch.',
  },
  initiative: {
    name: 'The initiative',
    text: 'Ventures into Undercity when they take it and at the start of each of their upkeeps. A player whose creatures deal combat damage to them takes it.',
  },
  citysBlessing: {
    name: "The city's blessing",
    text: 'Kept for the rest of the game. A player gets it with ascend once they control ten or more permanents; some cards get stronger with it.',
  },
  speed: {
    name: 'Speed',
    text: 'Goes up by 1, once per turn, on their own turn when an opponent loses life. It never goes above 4 (max speed); some cards get stronger at max speed.',
  },
  energy: {
    name: 'Energy',
    text: 'Energy counters, kept from turn to turn. Cards pay {E} costs with them.',
  },
  experience: {
    name: 'Experience',
    text: 'Experience counters, kept for the rest of the game. Cards that count them get stronger as they grow.',
  },
  rad: {
    name: 'Rad counters',
    text: 'At the start of their first main phase they mill that many cards; for each nonland card milled they lose 1 life and remove a rad counter.',
  },
  poison: {
    name: 'Poison',
    text: 'Ten or more poison counters loses the game. At three or more, the player is corrupted: some opponents’ cards get stronger.',
  },
  ring: {
    name: 'The Ring',
    text: 'Each time the Ring tempts this player, they choose a Ring-bearer and The Ring emblem gains one more ability, up to four. Open the Ring-bearer to see what it gets.',
  },
  dungeon: {
    name: 'Dungeon',
    text: 'The room their venture marker is on. Each venture moves it to a next room and does that room’s effect. Open the dungeon card in their command pile to see the rooms.',
  },
  enduringStory: {
    name: 'Enduring story',
    text: 'Kept for the rest of the game. A player gets it while they control three or more artifacts, legendaries and/or Sagas.',
  },
  dayNight: {
    name: 'Day and night',
    text: 'Once it is day or night it stays so for the rest of the game. Day becomes night after a turn in which its player cast no spells; night becomes day after a turn in which its player cast two or more.',
  },
  companion: {
    name: 'Companion',
    text: 'Revealed before the game and kept outside it. Once per game, in a main phase of their own turn with an empty stack, its owner may pay {3} to put it into their hand; then it stays in the game.',
  },
  manaPool: {
    name: 'Mana pool',
    text: 'Mana made and not spent yet. It empties at the end of each step and phase unless an effect keeps it. A * marks mana with a spending restriction or from a snow source.',
  },
  commanderTax: {
    name: 'Commander tax',
    text: 'Casting a commander from the command zone costs {2} more for each time it was already cast from there this game. Cast from anywhere else, it costs what its card says.',
  },
};

/** The energy, experience and rad counter names a player can have that have an explanation. */
export function counterMark(name: string): MarkKey | undefined {
  return name === 'energy' || name === 'experience' || name === 'rad' ? name : undefined;
}

/**
 * One open note at a time for a group of marks: `mark(key)` gives a mark's button props, `note` is the open note (or null). A second click on the same
 * mark, or the note's Close button, closes it.
 */
export function useMarkHelp(now?: Partial<Record<MarkKey, string>>) {
  const [open, setOpen] = useState<MarkKey | null>(null);
  const mark = (key: MarkKey) => ({
    type: 'button' as const,
    'aria-expanded': open === key,
    'data-mark': key,
    onClick: (e: MouseEvent) => {
      e.stopPropagation();
      setOpen((o) => (o === key ? null : key));
    },
  });
  const note: ReactNode = open === null ? null : <MarkNote mark={open} now={now?.[open]} onClose={() => setOpen(null)} />;
  return { mark, note, open };
}

/** `now`: this game's state of the mark in a sentence, shown after the explanation (for day and night, what happens next turn). */
export function MarkNote({ mark, now, onClose }: { mark: MarkKey; now?: string | undefined; onClose: () => void }) {
  const help = MARK_HELP[mark];
  return (
    <div className="mark-note" role="note" data-mark-note={mark} onClick={(e) => e.stopPropagation()}>
      <strong className="mark-note-name">{help.name}:</strong> <span className="mark-note-text">{help.text}</span>
      {now && <span className="mark-note-now"> {now}</span>}
      <button type="button" className="mark-note-close" onClick={onClose}>
        Close
      </button>
    </div>
  );
}
