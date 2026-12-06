/**
 * The notice above the prompt (game/OpponentPlayNotice.tsx) that names what the other players cast and activated this turn, shown when the board does not
 * animate: a spell the computer casts and that resolves while everyone else passes automatically is then never on screen, only in the log (CR 601.2).
 */
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { viewFor, type GameState } from '@openmtg/engine';
import { OpponentPlayNotice, opponentPlayLines } from '../../src/game/OpponentPlayNotice';
import { castAuto, find, pass, scenario } from '../../../engine/test/m3/scenario';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers } from '../../../engine/test/m4/helpers';

afterEach(() => {
  document.body.innerHTML = '';
});

/** Alice's Shock at Bob's Grizzly Bears, cast and resolved. */
function shockTheBears(): GameState {
  let s = scenario(['Shock', 'Mountain', 'Grizzly Bears'], { p1: { hand: ['Shock'], battlefield: ['Mountain'] }, p2: { battlefield: ['Grizzly Bears'] } });
  const bears = find(s, 'Grizzly Bears', 'battlefield', 'p2');
  s = castAuto(s, 'Shock', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] }] });
  for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}

describe('CR 601.2: the other players\' spells of this turn are named above the prompt', () => {
  it('a spell that came and went is named to the other player, with its target', () => {
    const s = shockTheBears();
    expect(s.zones.stack).toEqual([]);
    expect(opponentPlayLines(viewFor(s, 'p2'))).toEqual([expect.stringMatching(/^Alice casts Shock.*Grizzly Bears/)]);
    render(<OpponentPlayNotice view={viewFor(s, 'p2')} />);
    expect(screen.getByRole('status', { name: 'Played by other players since your last turn' }).textContent).toMatch(/Alice casts Shock/);
  });

  it("not the viewer's own spells, and nothing for a spectator", () => {
    const s = shockTheBears();
    expect(opponentPlayLines(viewFor(s, 'p1'))).toEqual([]);
    expect(opponentPlayLines(viewFor(s, null))).toEqual([]);
    const { container } = render(<OpponentPlayNotice view={viewFor(s, 'p1')} />);
    expect(container.textContent).toBe('');
  });

  it('this turn and the turn before, not older', () => {
    const s = shockTheBears();
    const v = viewFor(s, 'p2');
    expect(opponentPlayLines({ ...v, turn: { ...v.turn, number: v.turn.number + 2 } })).toEqual([]);
  });

  it("the other player's spells stay into the viewer's next turn (the computer's turn passes with no stop for the viewer)", () => {
    const s = shockTheBears();
    const v = viewFor(s, 'p2');
    const next = { ...v, turn: { ...v.turn, number: v.turn.number + 1, activePlayer: 'p2' } };
    expect(opponentPlayLines(next)).toEqual([expect.stringMatching(/^Turn \d+: Alice casts Shock.*Grizzly Bears/)]);
    render(<OpponentPlayNotice view={next} />);
    expect(screen.getByRole('status', { name: 'Played by other players since your last turn' }).textContent).toMatch(/Alice casts Shock/);
  });

  it('CR 508.1: the other player\'s attack is named, newest first; not the viewer\'s own', () => {
    const s = shockTheBears();
    const v = viewFor(s, 'p2');
    const seq = (v.log.at(-1)?.seq ?? 0) + 1;
    const attack = { seq, turn: v.turn.number, text: 'Alice attacks with Raging Goblin (Bob).', rules: ['CR 508.1', 'CR 508.1k'], level: 'action' as const };
    const own = { seq: seq + 1, turn: v.turn.number, text: 'Bob attacks with Grizzly Bears (Alice).', rules: ['CR 508.1', 'CR 508.1k'], level: 'action' as const };
    expect(opponentPlayLines({ ...v, log: [...v.log, attack, own] })).toEqual(['Alice attacks with Raging Goblin (Bob).', expect.stringMatching(/^Alice casts Shock/)]);
    expect(opponentPlayLines({ ...viewFor(s, 'p1'), log: [...v.log, attack] })).toEqual([]);
  });

  it("CR 509.1: the other player's blocks are named (the computer's blocks and the damage pass with no stop for the attacker); not the viewer's own", () => {
    let s = scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = toDeclareAttackers(s);
    const a = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    s = toDeclareBlockers(declareAttackers(s, [[a]]));
    s = declareBlockers(s, [[find(s, 'Grizzly Bears', 'battlefield', 'p2'), a]]);
    expect(opponentPlayLines(viewFor(s, 'p1'))).toContain("Bob blocks: Grizzly Bears (Bob's) blocks Grizzly Bears (Alice's).");
    expect(opponentPlayLines(viewFor(s, 'p2')).some((l) => / blocks: /.test(l))).toBe(false);
  });

  it("CR 603.3: the other player's triggered ability put on the stack is named (a death trigger that kills the viewer's creature); not the viewer's own", () => {
    const s = shockTheBears();
    const v = viewFor(s, 'p2');
    const seq = (v.log.at(-1)?.seq ?? 0) + 1;
    const theirs = { seq, turn: v.turn.number, text: "Alice puts Goblin Arsonist's triggered ability on the stack targeting Raging Goblin.", rules: ['CR 603.3'], level: 'action' as const };
    const own = { seq: seq + 1, turn: v.turn.number, text: "Bob puts Blood Artist's triggered ability on the stack targeting Alice.", rules: ['CR 603.3'], level: 'action' as const };
    const triggered = { seq: seq + 2, turn: v.turn.number, text: 'Goblin Arsonist triggers: When Goblin Arsonist dies, you may have it deal 1 damage to any target.', rules: ['CR 603.2'], level: 'info' as const };
    expect(opponentPlayLines({ ...v, log: [...v.log, theirs, own, triggered] })).toEqual([theirs.text, expect.stringMatching(/^Alice casts Shock/)]);
    render(<OpponentPlayNotice view={{ ...v, log: [...v.log, theirs] }} />);
    expect(screen.getByRole('status', { name: 'Played by other players since your last turn' }).textContent).toMatch(/Goblin Arsonist's triggered ability on the stack targeting Raging Goblin/);
  });

  it('a line the hot-seat "While you were away" notice already shows is not repeated (the same fact twice)', () => {
    const s = shockTheBears();
    const v = viewFor(s, 'p2');
    const [line] = opponentPlayLines(v);
    const { container } = render(<OpponentPlayNotice view={v} except={[line!]} />);
    expect(container.textContent).toBe('');
  });

  it("only since the viewer's last turn: gone once the viewer has had a turn after it", () => {
    const s = shockTheBears();
    const v = viewFor(s, 'p2');
    const bobsTurn = { seq: 9999, turn: v.turn.number + 1, text: `Turn ${v.turn.number + 1}: Bob.`, level: 'info' as const };
    expect(opponentPlayLines({ ...v, turn: { ...v.turn, number: v.turn.number + 1 }, log: [...v.log, bobsTurn] })).toHaveLength(1); // Bob's own turn: Alice's spell of the turn before
    expect(opponentPlayLines({ ...v, turn: { ...v.turn, number: v.turn.number + 2 }, log: [...v.log, bobsTurn] })).toEqual([]);
  });
});

describe('four players: the notice keeps what each of the three other players did since the viewer\'s last turn', () => {
  it("Bob's, Carol's and Dan's spells of their three turns are all named at the start of Alice's next turn, newest first", () => {
    const v = viewFor(shockTheBears(), 'p1');
    const line = (seq: number, turn: number, text: string, rules?: string[]) => ({ seq, turn, text, level: rules ? ('action' as const) : ('info' as const), ...(rules ? { rules } : {}) });
    const players = ['Alice', 'Bob', 'Carol', 'Dan'].map((name, i) => ({ ...v.players[0]!, id: `p${i + 1}`, name }));
    const log = [
      line(1, 4, 'Turn 4: Alice.'), line(2, 4, 'Alice casts Shock targeting Bob.', ['CR 601.2']),
      line(3, 5, 'Turn 5: Bob.'), line(4, 5, 'Bob casts Grizzly Bears.', ['CR 601.2']),
      line(5, 6, 'Turn 6: Carol.'), line(6, 6, 'Carol casts Shock targeting Grizzly Bears (Bob\'s).', ['CR 601.2']), line(7, 6, 'Carol casts Hill Giant.', ['CR 601.2']),
      line(8, 7, 'Turn 7: Dan.'), line(9, 7, 'Dan casts Lightning Bolt targeting Hill Giant.', ['CR 601.2']),
      line(10, 8, 'Turn 8: Alice.'),
    ];
    const view = { ...v, players, log, turn: { ...v.turn, number: 8 } };
    expect(opponentPlayLines(view)).toEqual([
      'Turn 7: Dan casts Lightning Bolt targeting Hill Giant.', 'Turn 6: Carol casts Hill Giant.', "Turn 6: Carol casts Shock targeting Grizzly Bears (Bob's).", 'Turn 5: Bob casts Grizzly Bears.',
    ]);
    // before the change only Alice's own turn counted: nothing was named once her turn began
    expect(opponentPlayLines({ ...view, log: [...log, line(11, 8, 'Alice casts Hill Giant.', ['CR 601.2'])] })).toHaveLength(4);
  });

  it("at the start of the viewer's own turn, the other player's plays since the viewer's previous turn are named too, with their turn", () => {
    const s = shockTheBears();
    const v = viewFor(s, 'p2');
    const at = (ahead: number, step: string) => ({ ...v, turn: { ...v.turn, number: v.turn.number + ahead, activePlayer: 'p2', step } }) as typeof v;
    const turn = v.turn.number;
    expect(opponentPlayLines(at(1, 'main1'))).toEqual([expect.stringMatching(new RegExp(`^Turn ${turn}: Alice casts Shock.*Grizzly Bears`))]);
    expect(opponentPlayLines(at(2, 'upkeep'))).toHaveLength(0); // this turn and the turn before only ("this turn and the turn before, not older")
    render(<OpponentPlayNotice view={at(1, 'draw')} />);
    expect(screen.getByRole('status', { name: 'Played by other players since your last turn' }).textContent).toMatch(new RegExp(`Turn ${turn}: Alice casts Shock`));
    // later in that turn it stays; three turns on it is gone; with three players it is named too (each other player's turns since the viewer's last)
    expect(opponentPlayLines(at(1, 'combatBegin'))).toHaveLength(1);
    expect(opponentPlayLines(at(3, 'main1'))).toEqual([]);
    expect(opponentPlayLines({ ...at(1, 'main1'), players: [...v.players, { ...v.players[0]!, id: 'p3', name: 'Cleo' }] })).toHaveLength(1);
  });
});

describe('a busy turn of the other player: nothing drops off silently, triggers named too', () => {
  const line = (seq: number, turn: number, text: string, rules: string[]) => ({ seq, turn, text, rules, level: 'action' as const });

  it('more than three lines: the newest three, then how many earlier ones the Log has', () => {
    const s = shockTheBears();
    const v = viewFor(s, 'p2');
    const seq = (v.log.at(-1)?.seq ?? 0) + 1;
    const t = v.turn.number;
    const log = [
      ...v.log,
      line(seq, t, 'Alice casts Raging Goblin.', ['CR 601.2']),
      line(seq + 1, t, 'Alice attacks with Raging Goblin (Bob).', ['CR 508.1']),
      line(seq + 2, t, 'Alice casts Goblin Piker.', ['CR 601.2']),
    ];
    const busy = { ...v, log };
    expect(opponentPlayLines(busy)).toEqual(['Alice casts Goblin Piker.', 'Alice attacks with Raging Goblin (Bob).', 'Alice casts Raging Goblin.']);
    render(<OpponentPlayNotice view={busy} />);
    const box = screen.getByRole('status', { name: 'Played by other players since your last turn' });
    expect(box.textContent).not.toMatch(/Alice casts Shock/);
    expect(box.textContent).toMatch(/1 earlier play since your last turn not shown here: open the Log to read them\./);
  });

  it('three lines or fewer: no count line', () => {
    const s = shockTheBears();
    render(<OpponentPlayNotice view={viewFor(s, 'p2')} />);
    expect(screen.getByRole('status').textContent).not.toMatch(/not shown here/);
  });

  it('CR 603.3: the other player\'s triggered ability put on the stack is named; not the viewer\'s own', () => {
    const s = shockTheBears();
    const v = viewFor(s, 'p2');
    const seq = (v.log.at(-1)?.seq ?? 0) + 1;
    const theirs = line(seq, v.turn.number, "Alice puts Goblin Arsonist's triggered ability on the stack targeting Bob.", ['CR 603.3']);
    const own = line(seq + 1, v.turn.number, "Bob puts Blood Artist's triggered ability on the stack targeting Alice.", ['CR 603.3']);
    expect(opponentPlayLines({ ...v, log: [...v.log, theirs, own] })[0]).toBe("Alice puts Goblin Arsonist's triggered ability on the stack targeting Bob.");
    expect(opponentPlayLines({ ...v, log: [...v.log, theirs, own] })).not.toContain(own.text);
  });
});
