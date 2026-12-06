/**
 * What the screen says: the turn labels skip a player who left (CR 800.4a), extra turns still to come and a controlled turn are shown (CR 500.7, 724.1),
 * a stack target names whose it is, the block screen says what each attacker attacks (CR 508.1b), a Curse shows the player it enchants (CR 303.4e), a
 * merged permanent's zoom lists the abilities of the cards under it (CR 702.140e), the graveyard viewer closes when a card in it is cast, and the land
 * plays of the turn are counted (CR 305.2).
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { legalActions, viewFor, type GameState } from '@openmtg/engine';
import { describe, expect, it, vi } from 'vitest';
import { GameBoard } from '../../src/board';
import { charsOf, defOf } from '../../src/board/model';
import { stackTargetLabel } from '../../src/board/StackPanel';
import { pendingExtraTurns, turnController } from '../../src/board/PhaseBar';
import { tableSeating } from '../../src/board/table/seats';
import { tableState, viewOf, withLeft } from '../m12-board/fixtures';
import { currentCharsLines, mergedAbilityLines, statusLines } from '../../src/cards/objectStatus';
import { landPlaysLine } from '../../src/prompts/PriorityPrompt';
import { castAuto, declareAttackers, find, pass, renderPrompt, scenario, toDeclareAttackers, toDeclareBlockers, tweak } from '../prompts/harness';
import { mutate, OVER, resolveTop, UNDER } from '../../../engine/test/m6/mutate/support';
import { put } from '../../../engine/test/m3/scenario';
import { StateConnection } from '../prompts/harness';
import { inStack } from '../board/stack-zoom';

describe('turn labels (CR 101.4, 800.4a)', () => {
  it('a player who left is "out", and the player after them is next (four players)', () => {
    const base = tableState(4);
    const [p1, p2, p3, p4] = base.players.map((p) => p.id);
    const s = withLeft(base, p2!, 1, 'has 0 or less life');
    const rel = Object.fromEntries(tableSeating(viewOf(s, p1!), p1!).all.map((x) => [x.player.id, x.relation]));
    expect(rel).toEqual({ [p1!]: 'you', [p2!]: 'out', [p3!]: 'next', [p4!]: 'previous' });
    // from the seat before the one who left: the player after them is next; from the seat after: the one before them is previous
    const fromP4 = Object.fromEntries(tableSeating(viewOf(s, p4!), p4!).all.map((x) => [x.player.id, x.relation]));
    expect(fromP4).toEqual({ [p4!]: 'you', [p1!]: 'next', [p2!]: 'out', [p3!]: 'previous' });
  });

  it('the seat plate says "out" instead of "next"', () => {
    const base = scenario(['Island'], { p1: { battlefield: ['Island'] } });
    const s = tweak(base, (t) => {
      t.players[1]!.hasLost = true;
    });
    const seats = tableSeating(viewFor(s, 'p1'), 'p1');
    expect(seats.all.map((x) => x.relation)).toEqual(['you', 'out']);
  });
});

describe('extra turns and controlled turns on the phase bar (CR 500.7, 724.1)', () => {
  it('pending extra turns are listed, the next one first, without a player who left', () => {
    const s = tweak(scenario(['Island'], { p1: { battlefield: ['Island'] } }), (t) => {
      t.turn.extraTurns = ['p2', 'p1'];
    });
    const view = viewFor(s, 'p1');
    expect(pendingExtraTurns(view)).toEqual(['p2', 'p1']);
    const { container, unmount } = render(<GameBoard view={view} />);
    expect(container.querySelector('.phase-extra-turns')?.textContent).toBe('Extra turns next: Bob, then you');
    unmount();
    const gone = tweak(s, (t) => {
      t.players[1]!.hasLost = true;
    });
    expect(pendingExtraTurns(viewFor(gone, 'p1'))).toEqual(['p1']);
  });

  it('a turn another player controls says who controls it (Mindslaver)', () => {
    const s = tweak(scenario(['Island'], { p1: { battlefield: ['Island'] } }), (t) => {
      t.playerControl = [{ id: 'pc1', controller: 'p2', player: 'p1', during: 'turn', timestamp: 1, active: true, sourceName: 'Mindslaver' }];
    });
    expect(turnController(viewFor(s, 'p2'))).toBe('p2');
    const { container, unmount } = render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(container.querySelector('.phase-controlled')?.textContent).toBe('You control Alice this turn');
    expect(container.querySelector('.center-controller')?.textContent).toBe('controlled by you');
    unmount();
    const other = render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(other.container.querySelector('.phase-controlled')?.textContent).toBe('Controlled by Bob');
    other.unmount();
    const free = render(<GameBoard view={viewFor(scenario(['Island'], { p1: { battlefield: ['Island'] } }), 'p1')} />);
    expect(free.container.querySelector('.phase-controlled')).toBeNull();
    free.unmount();
  });

  it('a search another player controls (Opposition Agent) says so, not "this turn" (CR 724.2)', () => {
    const s = tweak(scenario(['Island'], { p1: { battlefield: ['Island'] } }), (t) => {
      t.playerControl = [{ id: 'pc1', controller: 'p2', player: 'p1', during: 'search', timestamp: 1, active: true, sourceName: 'Opposition Agent' }];
    });
    const { container, unmount } = render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(container.querySelector('.phase-controlled')?.textContent).toBe('You control Alice while they search');
    unmount();
    const other = render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(other.container.querySelector('.phase-controlled')?.textContent).toBe('Controlled by Bob while they search');
    other.unmount();
  });

  it('the controller\'s prompt says they decide for the controlled player (CR 724.5)', () => {
    const s = tweak(scenario(['Island'], { p1: { battlefield: ['Island'] } }), (t) => {
      t.playerControl = [{ id: 'pc1', controller: 'p2', player: 'p1', during: 'turn', timestamp: 1, active: true, sourceName: 'Mindslaver' }];
      if (t.pending) t.pending = { ...t.pending, decidedBy: 'p2' };
    });
    // the controller's seat sees the decision (the harness shows the asked player's seat)
    const proto = StateConnection.prototype as unknown as { viewer: () => string | null };
    const viewer = proto.viewer;
    proto.viewer = () => 'p2';
    const { container, unmount } = renderPrompt(s);
    proto.viewer = viewer;
    expect(container.querySelector('.prompt-controlled')?.textContent).toBe('You control Alice: you make this choice for them.');
    unmount();
  });
});

describe('a choice made for another player without controlling them (Odric, CR 509.1)', () => {
  it('says "You make this choice for", not that the viewer controls them', () => {
    const s = tweak(scenario(['Island'], { p1: { battlefield: ['Island'] } }), (t) => {
      if (t.pending) t.pending = { ...t.pending, decidedBy: 'p2' };
    });
    const proto = StateConnection.prototype as unknown as { viewer: () => string | null };
    const viewer = proto.viewer;
    proto.viewer = () => 'p2';
    const { container, unmount } = renderPrompt(s);
    proto.viewer = viewer;
    expect(container.querySelector('.prompt-controlled')?.textContent).toBe('You make this choice for Alice.');
    unmount();
  });
});

describe('a stack target says whose it is', () => {
  it('a Counterspell aimed at the other player\'s Counterspell names that one\'s controller', () => {
    let s = scenario(['Grizzly Bears', 'Counterspell', 'Forest', 'Island'], {
      p1: { hand: ['Grizzly Bears', 'Counterspell'], battlefield: ['Forest', 'Forest', 'Island', 'Island'] },
      p2: { hand: ['Counterspell'], battlefield: ['Island', 'Island'] },
    });
    s = castAuto(s, 'Grizzly Bears');
    s = pass(s);
    const bears = s.zones.stack[0]!;
    s = castAuto(s, 'Counterspell', { player: 'p2', answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] }] });
    const theirs = s.zones.stack[1]!;
    s = pass(s);
    s = castAuto(s, 'Counterspell', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: theirs }] }] });
    const mine = s.zones.stack[2]!;
    const view = viewFor(s, 'p1');
    expect(stackTargetLabel(view, theirs)).toBe("Counterspell (Bob's, on the stack)");
    expect(stackTargetLabel(view, mine)).toBe('Counterspell (on the stack)');
    expect(stackTargetLabel(view, 'p2')).toBe('Bob');
    const { container, unmount } = render(<GameBoard view={view} cardsMayOverlap />);
    const chips = inStack('.stack-targets .target-chip', container).map((c) => c.textContent);
    expect(chips).toContain("Counterspell (Bob's, on the stack)");
    unmount();
  });
});

describe('the block screen says what each attacker attacks (CR 508.1b)', () => {
  it('"attacking you" and "attacking Jace Beleren"', () => {
    let s = scenario(['Grizzly Bears', 'Llanowar Elves', 'Jace Beleren', 'Elite Vanguard'], {
      p1: { battlefield: ['Grizzly Bears', 'Llanowar Elves'] },
      p2: { battlefield: [{ name: 'Jace Beleren', counters: { loyalty: 3 } }, 'Elite Vanguard'] },
    });
    s = toDeclareAttackers(s);
    const jace = find(s, 'Jace Beleren', 'battlefield');
    s = declareAttackers(s, [[find(s, 'Grizzly Bears', 'battlefield')], [find(s, 'Llanowar Elves', 'battlefield'), jace]]);
    s = toDeclareBlockers(s);
    renderPrompt(s);
    const group = screen.getByRole('group', { name: 'Attackers' });
    const texts = [...group.querySelectorAll('button')].map((b) => b.textContent);
    expect(texts.some((t) => t?.startsWith("Grizzly Bears (Alice's, tapped) · attacking you"))).toBe(true);
    expect(texts.some((t) => t?.startsWith("Llanowar Elves (Alice's, tapped) · attacking Jace Beleren"))).toBe(true);
  });
});

describe('a Curse shows the player it enchants (CR 303.4e)', () => {
  it('the Curse says whom it enchants (the enchanted player\'s strip pill is drawn by PlayerPanel)', () => {
    const curses: string[] = [];
    const s = tweak(scenario(['Curse of Bloodletting', 'Island'], { p1: { battlefield: ['Island'] } }), (t) => {
      for (let i = 0; i < 2; i++) {
        const id = put(t, 'p1', 'battlefield', 'Curse of Bloodletting');
        t.objects[id]!.attachedTo = 'p2';
        curses.push(id);
      }
    });
    const view = viewFor(s, 'p1');
    expect(statusLines(view, view.objects[curses[0]!]!).map((l) => l.text)).toContain('Enchanting Bob');
    const bobView = viewFor(s, 'p2');
    expect(statusLines(bobView, bobView.objects[curses[0]!]!).map((l) => l.text)).toContain('Enchanting you');
  });
});

describe('a merged permanent\'s zoom lists the abilities of the cards under it (CR 702.140e)', () => {
  it('Gemrazer under Llanowar Elves: reach and trample from Gemrazer', () => {
    let s = scenario(['Gemrazer', 'Llanowar Elves', 'Forest'], { p1: { battlefield: ['Forest', 'Forest', 'Forest', 'Llanowar Elves'], hand: ['Gemrazer'] } });
    const elves = find(s, 'Llanowar Elves', 'battlefield');
    s = resolveTop(mutate(s, elves), [UNDER]);
    while (s.zones.stack.length > 0) s = resolveTop(s);
    const view = viewFor(s, 'p1');
    const o = view.objects[elves]!;
    const lines = mergedAbilityLines(view, o, charsOf(view, o)).map((l) => l.text);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^From Gemrazer: /);
    expect(lines[0]).toMatch(/Reach/i);
    expect(lines[0]).toMatch(/Trample/i);
    expect(lines[0]).not.toMatch(/\{T\}: Add/); // the Elves' own ability is on the picture
  });

  it('Gemrazer over Llanowar Elves: the Elves\' mana ability is listed and the zoom does not say its printed abilities are gone', () => {
    let s = scenario(['Gemrazer', 'Llanowar Elves', 'Forest'], { p1: { battlefield: ['Forest', 'Forest', 'Forest', 'Llanowar Elves'], hand: ['Gemrazer'] } });
    const elves = find(s, 'Llanowar Elves', 'battlefield');
    s = resolveTop(mutate(s, elves), [OVER]);
    while (s.zones.stack.length > 0) s = resolveTop(s);
    const view = viewFor(s, 'p1');
    const o = view.objects[elves]!;
    const chars = charsOf(view, o);
    expect(mergedAbilityLines(view, o, chars).map((l) => l.text)).toEqual(['From Llanowar Elves: {T}: Add {G}.']);
    expect(currentCharsLines(o, defOf(view, o), chars).map((l) => l.text)).not.toContain('Has none of its printed abilities');
  });
});

describe('the graveyard viewer closes when a card in it is cast (CR 601.2)', () => {
  it('a click on Faithless Looting (flashback) in the pile closes the pile and plays it', async () => {
    const s = scenario(['Faithless Looting', 'Mountain'], { p1: { graveyard: ['Faithless Looting'], battlefield: ['Mountain', 'Mountain', 'Mountain'] } });
    const looting = find(s, 'Faithless Looting', 'graveyard');
    const legal = legalActions(s, 'p1');
    expect(legal.some((a) => a.kind === 'cast' && (a.action as { card?: string }).card === looting)).toBe(true);
    const onObjectClick = vi.fn();
    const { container, unmount } = render(<GameBoard view={viewFor(s, 'p1')} legalActions={legal} interaction={{ onObjectClick, selectable: [looting] }} />);
    fireEvent.click(container.querySelector('button[data-pile="graveyard"][data-player-id="p1"]')!);
    const card = document.querySelector(`.zone-viewer [data-object-id="${looting}"]`)!;
    expect(card).toBeTruthy();
    fireEvent.click(card);
    expect(onObjectClick).toHaveBeenCalledWith(looting);
    await waitFor(() => expect(document.querySelector('.zone-viewer')).toBeNull());
    unmount();
  });
});

describe('land plays of the turn (CR 305.2)', () => {
  it('with Azusa: "1 of 3 used, 2 left"', () => {
    const s = tweak(scenario(['Azusa, Lost but Seeking', 'Forest'], { p1: { battlefield: ['Azusa, Lost but Seeking'], hand: ['Forest'] } }), (t) => {
      t.players[0]!.landsPlayedThisTurn = 1;
    });
    expect(landPlaysLine(viewFor(s, 'p1'), 'p1')).toBe('Land plays this turn: 1 of 3 used, 2 left.');
    const { container } = renderPrompt(s);
    expect(container.querySelector('.prompt-land-plays')?.textContent).toBe('Land plays this turn: 1 of 3 used, 2 left.');
  });

  it('the land drop used and a land in the hand: says why no land can be played; nothing on a plain turn', () => {
    const plain = scenario(['Forest'], { p1: { battlefield: ['Forest'], hand: ['Forest'] } });
    expect(landPlaysLine(viewFor(plain, 'p1'), 'p1')).toBeNull();
    const used = tweak(plain, (t) => {
      t.players[0]!.landsPlayedThisTurn = 1;
    });
    expect(landPlaysLine(viewFor(used, 'p1'), 'p1')).toBe('Land plays this turn: 1 of 1 used: no other land can be played this turn.');
    expect(landPlaysLine(viewFor(used, 'p2'), 'p2')).toBeNull(); // not p2's turn
  });
});
