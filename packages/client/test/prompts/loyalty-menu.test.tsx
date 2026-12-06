/**
 * A planeswalker's menu in the priority prompt (CR 606.3, 606.4): a loyalty ability that can't be activated now (not enough loyalty for its minus cost,
 * one already activated this turn) is listed greyed with the reason instead of missing, a planeswalker with none usable still opens its menu, and one that
 * may activate another this turn (Oath of Teferi) says so.
 */
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { GameState } from '@openmtg/engine';
import { legal } from '../../../engine/test/m3/scenario';
import { act, click, find, renderPrompt, scenario } from './harness';

const CHANDRA = 'Chandra, Torch of Defiance';

/** Alice's first main phase with Chandra (loyalty 2: her −3 and −7 can't be paid) and, optionally, Oath of Teferi. */
function chandra(oath = false): GameState {
  let s = scenario([CHANDRA, 'Grizzly Bears', 'Oath of Teferi'], { p1: { battlefield: [{ name: CHANDRA, counters: { loyalty: 2 } }, ...(oath ? ['Oath of Teferi'] : [])] }, p2: { battlefield: ['Grizzly Bears'] } });
  for (let i = 0; i < 20 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority' && s.pending.player === 'p1'); i++) s = act(s, { type: 'pass', player: s.pending!.player });
  return s;
}
/** Chandra's "+1: Add {R}{R}." is activated and resolves (a loyalty ability uses the stack, CR 606.2). */
function addRR(s: GameState): GameState {
  s = act(s, legal(s, 'p1', 'activate').find((a) => a.label.endsWith('+1: Add {R}{R}.'))!.action);
  for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = act(s, { type: 'pass', player: s.pending!.player });
  expect(s.zones.stack).toEqual([]);
  return s;
}

describe('the loyalty abilities of a planeswalker', () => {
  it('CR 606.4: a minus ability the loyalty can not pay is greyed with the reason, the usable ones stay buttons', async () => {
    const s = chandra();
    renderPrompt(s);
    await click(`Board ${find(s, CHANDRA, 'battlefield', 'p1')}`);
    const menu = screen.getByRole('group', { name: `Actions of ${CHANDRA}` });
    const plus = within(menu).getByRole('button', { name: /\+1: Add \{R\}\{R\}\.$/ });
    expect((plus as HTMLButtonElement).disabled).toBe(false);
    const minus = within(menu).getByRole('button', { name: /-3: .*4 damage to target creature.*enough loyalty counters/ });
    expect((minus as HTMLButtonElement).disabled).toBe(true);
    expect(within(menu).getByRole('button', { name: /-7: You get an emblem with "Whenever you cast a spell, this emblem deals 5 damage/ })).toBeTruthy();
  });

  it('CR 606.4: a minus ability the loyalty can not pay yet says how far off it is (the ultimate at 7 with 2 loyalty: 5 more)', async () => {
    const s = chandra();
    renderPrompt(s);
    await click(`Board ${find(s, CHANDRA, 'battlefield', 'p1')}`);
    const menu = screen.getByRole('group', { name: `Actions of ${CHANDRA}` });
    expect(within(menu).getByRole('button', { name: /-7: You get an emblem.*Needs 7 loyalty, has 2 \(5 more\)\./ })).toBeTruthy();
    expect(within(menu).getByRole('button', { name: /-3: .*Needs 3 loyalty, has 2 \(1 more\)\./ })).toBeTruthy();
    expect(within(menu).getByRole('button', { name: /\+1: Add \{R\}\{R\}\.$/ }).textContent).not.toMatch(/Needs/);
  });

  it('CR 606.3: after one loyalty ability this turn the planeswalker still opens its menu, every ability greyed with the reason', async () => {
    const s = addRR(chandra());
    expect(legal(s, 'p1', 'activate').filter((a) => a.object === find(s, CHANDRA, 'battlefield', 'p1'))).toEqual([]);
    const { conn } = renderPrompt(s);
    await click(`Board ${find(s, CHANDRA, 'battlefield', 'p1')}`);
    expect(conn.sent).toEqual([]);
    const menu = screen.getByRole('group', { name: `Actions of ${CHANDRA}` });
    const buttons = within(menu).getAllByRole('button').filter((b) => b.textContent !== 'Close');
    expect(buttons).toHaveLength(4);
    expect(buttons.every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
    expect(buttons[1]!.textContent).toMatch(/\+1: Add \{R\}\{R\}\. \(Only one loyalty ability of each permanent can be activated each turn\.\)/);
  });

  it("CR 606.3: Oath of Teferi's second activation is offered and the menu says one was used", async () => {
    const s = addRR(chandra(true));
    renderPrompt(s);
    await click(`Board ${find(s, CHANDRA, 'battlefield', 'p1')}`);
    const menu = screen.getByRole('group', { name: `Actions of ${CHANDRA}` });
    expect(within(menu).getByText(/has already activated a loyalty ability this turn; an effect lets it activate another\./)).toBeTruthy();
    expect((within(menu).getByRole('button', { name: /\+1: Add \{R\}\{R\}\.$/ }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('CR 606.4, 704.5i: a minus ability says the loyalty it leaves, and that taking the last counters puts the planeswalker into the graveyard', async () => {
    let s = scenario([CHANDRA, 'Grizzly Bears'], { p1: { battlefield: [{ name: CHANDRA, counters: { loyalty: 7 } }] }, p2: { battlefield: ['Grizzly Bears'] } });
    for (let i = 0; i < 20 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority' && s.pending.player === 'p1'); i++) s = act(s, { type: 'pass', player: s.pending!.player });
    renderPrompt(s);
    await click(`Board ${find(s, CHANDRA, 'battlefield', 'p1')}`);
    const menu = screen.getByRole('group', { name: `Actions of ${CHANDRA}` });
    expect(within(menu).getByRole('button', { name: /-3: .*4 damage to target creature\. \(leaves it at 4 loyalty\)$/ })).toBeTruthy();
    expect(within(menu).getByRole('button', { name: /-7: .*\(leaves it at 0 loyalty: Chandra, Torch of Defiance is put into its owner's graveyard\)$/ })).toBeTruthy();
    expect(within(menu).getByRole('button', { name: /\+1: Add \{R\}\{R\}\.$/ })).toBeTruthy(); // a plus cost gets no note
  });

  it('CR 606.4, 601.2f: with Carth the Lion the note counts the additional [+1] (a −3 removes two counters)', async () => {
    let s = scenario([CHANDRA, 'Carth the Lion', 'Grizzly Bears'], { p1: { battlefield: [{ name: CHANDRA, counters: { loyalty: 4 } }, 'Carth the Lion'] }, p2: { battlefield: ['Grizzly Bears'] } });
    for (let i = 0; i < 20 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority' && s.pending.player === 'p1'); i++) s = act(s, { type: 'pass', player: s.pending!.player });
    renderPrompt(s);
    await click(`Board ${find(s, CHANDRA, 'battlefield', 'p1')}`);
    const menu = screen.getByRole('group', { name: `Actions of ${CHANDRA}` });
    expect(within(menu).getByRole('button', { name: /-3: .*\(leaves it at 2 loyalty\)$/ })).toBeTruthy();
  });

  it("the other player's planeswalker opens no menu (no greyed list of someone else's abilities)", () => {
    const s = scenario([CHANDRA], { p2: { battlefield: [{ name: CHANDRA, counters: { loyalty: 4 } }] } });
    renderPrompt(s);
    expect(screen.queryByRole('button', { name: `Board ${find(s, CHANDRA, 'battlefield', 'p2')}` })).toBeNull();
  });
});
