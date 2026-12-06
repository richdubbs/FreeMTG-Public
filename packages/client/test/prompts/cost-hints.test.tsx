/**
 * What the prompts say about costs: a click on a card in the player's own hand that can't be cast says why (CR 601.2h, 117.1a) and sends nothing; the payment
 * prompt names the effect that changed the spell's total cost (Thalia, Guardian of Thraben, CR 601.2f); the menu of a card with an alternative cost shows the
 * price of that way (evoke, CR 118.9).
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '@openmtg/engine';
import { compileCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView, useLegalActions } from '../../src/connection/useGame';
import { useBoardInteraction } from '../../src/game/interaction';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { act, advanceTo, answer, castAuto, clickEl, find, pass, renderPrompt, scenario, StateConnection } from './harness';

function renderScreen(s: GameState) {
  const conn = new StateConnection(s);
  const store = new SelectionStore();
  function Screen() {
    const view = useGameView(conn);
    const legal = useLegalActions(conn);
    const interaction = useBoardInteraction(conn, store);
    return <GameBoard view={view} legalActions={legal} interaction={interaction} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
  }
  const utils = render(
    <PromptSelectionProvider store={store}>
      <Screen />
    </PromptSelectionProvider>,
  );
  return { conn, ...utils };
}

const slot = (container: HTMLElement, id: string) => container.querySelector<HTMLElement>(`.board-card[data-object-id="${id}"]`)!;

const MULLDRIFTER = compileCard({
  name: 'Mulldrifter', layout: 'normal', mana_cost: '{4}{U}', type_line: 'Creature — Elemental', colors: ['U'], keywords: ['Flying', 'Evoke'], power: '2', toughness: '2',
  oracle_text: "Flying\nWhen Mulldrifter enters, draw two cards.\nEvoke {2}{U} (You may cast this spell for its evoke cost. If you do, it's sacrificed when it enters.)",
} as OracleCard) as CardDef;

describe('cost hints in the prompts', () => {
  it("CR 601.2h: a click on a creature card the player can't pay for says why and sends nothing", async () => {
    let s = scenario(['Grizzly Bears', 'Mountain'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Mountain'] } });
    s = advanceTo(s, 1, 'main1');
    const { conn, container } = renderScreen(s);
    await clickEl(slot(container, find(s, 'Grizzly Bears', 'hand', 'p1')));
    expect(conn.sent).toEqual([]);
    expect(screen.getByText("You can't cast it right now: You can't pay {1}{G} with the mana you can produce. It needs {G}, but none of your untapped mana sources can make green mana.")).toBeTruthy();
  });

  it("CR 709.3: a split card neither half of which can be cast says why for each half", async () => {
    const split = compileCard({
      name: 'Expansion // Explosion', layout: 'split', mana_cost: '{U/R}{U/R} // {X}{U}{U}{R}{R}', type_line: 'Instant // Sorcery', colors: ['U', 'R'],
      card_faces: [
        { name: 'Expansion', mana_cost: '{U/R}{U/R}', type_line: 'Instant', oracle_text: 'Copy target instant or sorcery spell with mana value 4 or less. You may choose new targets for the copy.' },
        { name: 'Explosion', mana_cost: '{X}{U}{U}{R}{R}', type_line: 'Sorcery', oracle_text: 'Explosion deals X damage to any target. Target player draws X cards.' },
      ],
    } as unknown as OracleCard) as CardDef;
    let s = scenario(['Island', 'Mountain'], { p1: { hand: ['Expansion // Explosion'], battlefield: ['Island', 'Island', 'Mountain', 'Island'] }, defs: [split] });
    s = advanceTo(s, 1, 'main1');
    const { conn, container } = renderScreen(s);
    await clickEl(slot(container, find(s, 'Expansion // Explosion', 'hand', 'p1')));
    expect(conn.sent).toEqual([]);
    const hint = screen.getByText(/^You can't cast it right now\. Expansion needs a target/).textContent!;
    expect(hint).toMatch(/Explosion: You can't pay \{U\}\{U\}\{R\}\{R\} with the mana you can produce\. It needs \{R\}\{R\}, but you can make only 1 red mana \(Mountain\)/);
  });

  it("CR 117.1a: off the player's own turn, with a spell on the stack: Bob's click on his creature card says it waits for his own turn", async () => {
    let s = scenario(['Grizzly Bears', 'Forest', 'Lightning Bolt', 'Mountain'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { hand: ['Grizzly Bears'], battlefield: ['Forest', 'Forest'] } });
    s = castAuto(s, 'Lightning Bolt', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }] });
    s = pass(s);
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p2' });
    const { conn, container } = renderScreen(s);
    await clickEl(slot(container, find(s, 'Grizzly Bears', 'hand', 'p2')));
    expect(conn.sent).toEqual([]);
    expect(screen.getByText(/^You can't cast it right now: .*during your own turn/)).toBeTruthy();
  });

  it('CR 601.2f: the payment prompt names Thalia as the reason the spell costs more', () => {
    let s = scenario(['Lightning Bolt', 'Mountain', 'Llanowar Elves', 'Thalia, Guardian of Thraben'], {
      p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain', 'Mountain', 'Llanowar Elves'] },
      p2: { battlefield: ['Thalia, Guardian of Thraben'] },
    });
    s = advanceTo(s, 1, 'main1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand', 'p1') });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer);
    expect(s.pending?.kind).toBe('payCost');
    renderPrompt(s);
    expect(screen.getByText('Cost changed by Thalia, Guardian of Thraben: Noncreature spells cost {1} more to cast.')).toBeTruthy();
  });

  it("CR 601.2f, 601.2h: a click on a spell another permanent's cost increase puts out of reach names that permanent", async () => {
    let s = scenario(['Lightning Bolt', 'Mountain', 'Thalia, Guardian of Thraben'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Thalia, Guardian of Thraben'] } });
    s = advanceTo(s, 1, 'main1');
    const { conn, container } = renderScreen(s);
    await clickEl(slot(container, find(s, 'Lightning Bolt', 'hand', 'p1')));
    expect(conn.sent).toEqual([]);
    expect(screen.getByText(/costs 2 mana; you have 1 untapped land\b.*\. That is \{1\} more than its mana cost because of Thalia, Guardian of Thraben\.$/)).toBeTruthy();
  });

  it("CR 601.2f: a spell's own cost change reads with its name, not the rules text's ~ (Fireball with two targets)", () => {
    let s = scenario(['Fireball', 'Mountain'], { p1: { hand: ['Fireball'], battlefield: ['Mountain', 'Mountain', 'Mountain'] } });
    s = advanceTo(s, 1, 'main1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Fireball', 'hand', 'p1') });
    if (s.pending?.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: 1 } as DecisionAnswer);
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }, { kind: 'player', id: 'p2' }] } as DecisionAnswer);
    expect(s.pending?.kind).toBe('payCost');
    renderPrompt(s);
    expect(screen.getByText(/^Cost changed by Fireball: Fireball costs \{1\} more to cast for each target beyond the first/)).toBeTruthy();
  });

  it('CR 118.9: the evoke button shows what evoking costs', async () => {
    let s = scenario(['Island'], { p1: { hand: ['Mulldrifter'], battlefield: Array(5).fill('Island') }, defs: [MULLDRIFTER] });
    s = advanceTo(s, 1, 'main1');
    const { container } = renderScreen(s);
    await clickEl(slot(container, find(s, 'Mulldrifter', 'hand', 'p1')));
    const evoke = screen.getByRole('button', { name: 'Cast Mulldrifter (evoke)' });
    expect(evoke.getAttribute('title')).toBe('Costs {2}{U}');
    expect(evoke.querySelector('.prompt-action-cost')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cast Mulldrifter' }).querySelector('.prompt-action-cost')).toBeNull();
  });
});
