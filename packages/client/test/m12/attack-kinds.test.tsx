/**
 * A game with several opponents and many creatures of one name (a token army, CR 111.1): the attack question has one line per name, "Every Grizzly
 * Bears (5) attacks [target]", that sends every one of them at one player, planeswalker or battle (CR 508.1b; each attacker is still declared on its
 * own, CR 508.1a), and the 5 single target lines fold away while they all agree. The block question has "Block with every <name> (N)", then the attacker
 * (CR 509.1a). Real 4-player states (the multiplayer scenario helper).
 */
import { act as reactAct, fireEvent, render, screen } from '@testing-library/react';
import type { GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { StateConnection, click } from '../prompts/harness';
import { answer, findAll, mpScenario, passUntil } from '../../../engine/test/m12/rules/helpers';

const ARMY = ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Llanowar Elves', 'Llanowar Elves', 'Serra Angel'];

function toAttack(): GameState {
  const s = mpScenario({
    cards: ['Grizzly Bears', 'Llanowar Elves', 'Serra Angel', 'Jace Beleren'],
    zones: { p1: { battlefield: ARMY }, p4: { battlefield: [{ name: 'Jace Beleren', counters: { loyalty: 3 } }] } },
  });
  return passUntil(s, (x) => x.pending?.kind === 'declareAttackers', 'the attack');
}

function renderIt(s: GameState) {
  const conn = new StateConnection(s);
  const store = new SelectionStore();
  render(
    <PromptSelectionProvider store={store}>
      <PromptBar connection={conn} armDelayMs={0} />
    </PromptSelectionProvider>,
  );
  return { conn, store };
}

const button = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement;
async function choose(label: string, value: string) {
  await reactAct(async () => {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  });
}

describe('every creature of one name at one target, with several opponents', () => {
  it('one line per name sends them all at a player; their single lines fold away; the button names the split; the engine accepts it', async () => {
    const s = toAttack();
    const bears = findAll(s, 'Grizzly Bears', 'battlefield', 'p1');
    const elves = findAll(s, 'Llanowar Elves', 'battlefield', 'p1');
    const { conn, store } = renderIt(s);
    const line = screen.getByLabelText('Every Grizzly Bears (5) attacks') as HTMLSelectElement;
    expect(line.value).toBe('none');
    expect([...line.options].map((o) => o.textContent)).toEqual(['Not attacking', 'Pick a target…', 'Bob', 'Carol', 'Dan', "Jace Beleren (Dan's)"]);
    expect(screen.getByLabelText('Every Llanowar Elves (2) attacks')).toBeTruthy();
    // the Angel is alone: no line of its own kind
    expect(screen.queryByLabelText(/^Every Serra Angel/)).toBeNull();
    await choose('Every Grizzly Bears (5) attacks', 'p3');
    expect(line.value).toBe('p3');
    for (const b of bears) expect(store.snapshot().marks[b]).toBe('attacking Carol');
    // the five single lines are folded under "Choose for each ..." instead of filling the prompt
    expect(screen.getByText('Choose for each Grizzly Bears on its own (5)')).toBeTruthy();
    expect(screen.getAllByLabelText(/^Grizzly Bears #\d attacks$/)).toHaveLength(5);
    expect(screen.getAllByLabelText(/^Grizzly Bears #\d attacks$/).every((el) => el.closest('details') !== null)).toBe(true);
    await choose('Every Llanowar Elves (2) attacks', 'p4');
    await click('Attack: Carol (5), Dan (2)');
    expect(conn.errors).toEqual([]);
    expect(conn.state.combat?.attackers.map((x) => [x.id, x.defender])).toEqual([...bears.map((b) => [b, 'p3']), ...elves.map((e) => [e, 'p4'])]);
  });

  it('a planeswalker as the target; one changed on its own makes the line say "different targets" and the single lines come back', async () => {
    const s = toAttack();
    const bears = findAll(s, 'Grizzly Bears', 'battlefield', 'p1');
    const jace = findAll(s, 'Jace Beleren', 'battlefield', 'p4')[0]!;
    const { conn } = renderIt(s);
    await choose('Every Grizzly Bears (5) attacks', jace);
    await choose('Grizzly Bears #2 attacks', 'p2');
    const line = screen.getByLabelText('Every Grizzly Bears (5) attacks') as HTMLSelectElement;
    expect(line.value).toBe('mixed');
    expect(line.selectedOptions[0]!.textContent).toBe('Different targets (each one below)');
    expect(screen.getAllByLabelText(/^Grizzly Bears #\d attacks$/).every((el) => el.closest('details') === null)).toBe(true);
    await click("Attack: Bob (1), Jace Beleren (Dan's) (4)");
    expect(conn.errors).toEqual([]);
    expect(conn.state.combat?.attackers.filter((x) => x.defender === jace)).toHaveLength(4);
    expect(conn.state.combat?.attackers.find((x) => x.id === bears[1])?.defender).toBe('p2');
  });

  it('"Pick a target…" declares them all waiting for a target; a click on a player aims them; "Not attacking" takes them back', async () => {
    const s = toAttack();
    const bears = findAll(s, 'Grizzly Bears', 'battlefield', 'p1');
    const { store } = renderIt(s);
    await choose('Every Grizzly Bears (5) attacks', '');
    expect(button('Pick a target for 5 attackers').disabled).toBe(true);
    await reactAct(async () => {
      store.click('p2');
    });
    for (const b of bears) expect(store.snapshot().marks[b]).toBe('attacking Bob');
    await choose('Every Grizzly Bears (5) attacks', 'none');
    expect(button('No attacks').disabled).toBe(false);
  });
});

describe('every creature of one name blocks one attacker', () => {
  it('"Block with every Grizzly Bears (3)", then the attacker: all three block it; the engine accepts it', async () => {
    let s = mpScenario({
      cards: ['Grizzly Bears', 'Serra Angel', 'Llanowar Elves'],
      zones: { p1: { battlefield: ['Serra Angel', 'Llanowar Elves'] }, p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Llanowar Elves'] } },
    });
    const angel = findAll(s, 'Serra Angel', 'battlefield', 'p1')[0]!;
    const elf = findAll(s, 'Llanowar Elves', 'battlefield', 'p1')[0]!;
    s = passUntil(s, (x) => x.pending?.kind === 'declareAttackers', 'the attack');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: angel, defender: 'p2' }, { attacker: elf, defender: 'p2' }] });
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers', 'the blocks');
    const bears = findAll(s, 'Grizzly Bears', 'battlefield', 'p2');
    const { conn } = renderIt(s);
    expect(button(/^Llanowar Elves \(Alice's/).disabled).toBe(true);
    await click('Block with every Grizzly Bears (3)');
    expect(screen.getByText('Now click the attacker every Grizzly Bears (3) blocks.')).toBeTruthy();
    await click(/^Serra Angel/);
    // Grizzly Bears can't block a flyer (CR 702.9b): said in words, nothing is blocked
    expect(screen.getByText('Every Grizzly Bears (3): none of them can block Serra Angel.')).toBeTruthy();
    await click('Block with every Grizzly Bears (3)');
    await click(/^Llanowar Elves \(Alice's/);
    expect(screen.getAllByRole('listitem').map((li) => li.textContent?.replace('Remove', ''))).toEqual([
      "Grizzly Bears #1 blocks Llanowar Elves (Alice's, tapped)",
      "Grizzly Bears #2 blocks Llanowar Elves (Alice's, tapped)",
      "Grizzly Bears #3 blocks Llanowar Elves (Alice's, tapped)",
    ]);
    await click('Confirm blocks');
    expect(conn.errors).toEqual([]);
    expect(conn.state.combat?.blockers?.map((b) => b.id).sort()).toEqual([...bears].sort());
  });
});
