/**
 * Searching a library on the board's stage: the search opens by itself, shows every card of the library (CR 701.23a), the ones it can't find (CR 701.23b) not choosable, left to
 * right with the rightmost on top, and a click chooses a card. Marshals' Pathcruiser: "When this Vehicle enters, search your library for a basic land card,
 * reveal it, put it into your hand, then shuffle."
 */
import { act as reactAct, fireEvent, render, within } from '@testing-library/react';
import { compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView } from '../../src/connection/useGame';
import { searchedLibrary, searchOrder, searchSought } from '../../src/prompts/ChoicePrompts';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { castAuto, find, passUntil, scenario, StateConnection } from './harness';

function Board({ conn }: { conn: StateConnection }) {
  const view = useGameView(conn);
  return <GameBoard view={view} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
}

function renderOnBoard(state: GameState) {
  const conn = new StateConnection(state);
  const utils = render(
    <PromptSelectionProvider store={new SelectionStore()}>
      <Board conn={conn} />
    </PromptSelectionProvider>,
  );
  return { conn, ...utils };
}

/** The Pathcruiser's enters trigger asking which basic land to find; the library also holds cards the search can't find. */
function searching(): GameState {
  let s = scenario(["Marshals' Pathcruiser", 'Forest', 'Island', 'Grizzly Bears', 'Lightning Bolt'], {
    p1: { hand: ["Marshals' Pathcruiser"], battlefield: ['Plains', 'Plains', 'Plains'], library: ['Grizzly Bears', 'Island', 'Lightning Bolt', 'Forest'] },
  });
  s = castAuto(s, "Marshals' Pathcruiser");
  return passUntil(s, (x) => x.pending?.kind === 'chooseObjects', 'the search');
}

const stage = () => document.querySelector<HTMLElement>('.prompt-stage')!;
const slots = () => [...stage().querySelectorAll<HTMLElement>('.prompt-search .prompt-search-slot')];

describe('searching a library (CR 701.23)', () => {
  it('opens by itself and shows every card of the library by name, left to right; only the cards the search can find can be chosen', () => {
    const s = searching();
    renderOnBoard(s);
    const st = stage();
    expect(st.getAttribute('aria-label')).toBe('Search your library');
    const names = slots().map((el) => el.getAttribute('aria-label'));
    const library = s.zones.library.p1!.length;
    // CR 701.23a: the searcher looks at the whole library (the scenario's library also holds 20 Plains); Grizzly Bears and Lightning Bolt can't be found
    // and come last, so in a big library the cards the search can take are the first ones on the stage.
    expect(names).toHaveLength(library);
    expect(names.slice(0, 2)).toEqual(['Forest', 'Island']);
    expect(names.slice(2, -2).every((n) => n === 'Plains')).toBe(true);
    expect(names.slice(-2)).toEqual(["Grizzly Bears (can't be chosen)", "Lightning Bolt (can't be chosen)"]);
    const findable = (s.pending as { options: string[] }).options.length;
    expect(slots().filter((el) => el.getAttribute('aria-disabled') === 'false')).toHaveLength(findable);
    expect(st.querySelector('.prompt-stage-sub')!.textContent).toBe(`Looking for a basic land card. Choose up to 1 (0 chosen). ${findable} of the ${library} cards in your library can be chosen.`);
    // The fan knows how many cards it lays out (the CSS overlaps them to fit; later cards are on top).
    expect(st.querySelector<HTMLElement>('.prompt-search')!.style.getPropertyValue('--search-n')).toBe(String(names.length));
    // No stage card is a board card.
    expect(st.querySelector('[data-object-id]')).toBeNull();
  });

  it('a click chooses a card (a second click takes it back); OK puts it into the hand', async () => {
    const s = searching();
    const { conn } = renderOnBoard(s);
    const forest = slots()[0]!;
    await reactAct(async () => {
      fireEvent.click(forest);
    });
    expect(forest.getAttribute('aria-pressed')).toBe('true');
    expect(within(forest).getByText('Chosen')).toBeTruthy();
    expect(stage().querySelector('.prompt-stage-sub')!.textContent).toContain('(1 chosen)');
    await reactAct(async () => {
      fireEvent.click(forest);
    });
    expect(forest.getAttribute('aria-pressed')).toBe('false');
    await reactAct(async () => {
      fireEvent.click(forest);
    });
    await reactAct(async () => {
      fireEvent.click(within(stage()).getByRole('button', { name: 'OK' }));
    });
    expect(conn.errors).toEqual([]);
    expect(find(conn.state, 'Forest', 'hand', 'p1')).toBeTruthy();
  });

  it('only a choice among cards of one library is a search', () => {
    const s = searching();
    const view = viewFor(s, 'p1');
    const options = (s.pending as { options: string[] }).options;
    expect(searchedLibrary(view, options)).toBe('p1');
    expect(searchedLibrary(view, [...options, find(s, 'Plains', 'battlefield')])).toBeNull();
    expect(searchOrder(view, options).slice(0, 2).map((id) => s.defs[s.objects[id]!.defId]!.name)).toEqual(['Forest', 'Island']);
  });
});

describe('a search looks at the whole library (CR 701.23a)', () => {
  /** Alice's Bribery at Bob, whose library holds no creature card: nothing can be found. */
  function bribery(): GameState {
    let s = scenario(['Bribery', 'Island', 'Lightning Bolt'], { p1: { hand: ['Bribery'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Island'] }, p2: { library: ['Lightning Bolt'] } });
    s = castAuto(s, 'Bribery', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }] });
    return passUntil(s, (x) => x.pending?.kind === 'chooseObjects', 'the search');
  }

  it("with nothing to find the window still opens and shows all of Bob's library; OK goes on", async () => {
    const s = bribery();
    const { conn } = renderOnBoard(s);
    const st = stage();
    expect(st.getAttribute('aria-label')).toBe("Search Bob's library");
    const library = s.zones.library.p2!.length;
    expect(slots()).toHaveLength(library);
    expect(slots()[0]!.getAttribute('aria-label')).toBe("Lightning Bolt (can't be chosen)");
    expect(slots().every((el) => el.getAttribute('aria-disabled') === 'true')).toBe(true);
    expect(st.querySelector('.prompt-stage-sub')!.textContent).toBe(`Looking for a creature card. Nothing can be taken from Bob's library: these are its ${library} cards.`);
    await reactAct(async () => {
      fireEvent.click(within(stage()).getByRole('button', { name: 'OK' }));
    });
    expect(conn.errors).toEqual([]);
    expect(conn.state.pending?.kind).toBe('priority');
  });

  it('the question\'s chips list the cards it can find in the window\'s order (by name), not the library\'s', () => {
    let s = scenario(["Marshals' Pathcruiser", 'Forest', 'Island'], { p1: { hand: ["Marshals' Pathcruiser"], battlefield: ['Plains', 'Plains', 'Plains'], library: ['Island', 'Forest'] } });
    s = castAuto(s, "Marshals' Pathcruiser");
    s = passUntil(s, (x) => x.pending?.kind === 'chooseObjects', 'the search');
    expect(s.defs[s.objects[s.zones.library.p1![0]!]!.defId]!.name).toBe('Island'); // the library's own order: Island on top
    renderOnBoard(s);
    const chips = [...document.querySelectorAll<HTMLElement>('.prompt-chips .prompt-chip')].map((el) => el.textContent ?? '');
    const order = chips.map((t) => (/Forest/.test(t) ? 'F' : /Island/.test(t) ? 'I' : /Plains/.test(t) ? 'P' : '?'));
    expect(order.slice(0, 3)).toEqual(['F', 'I', 'P']);
  });
});

describe('a search says what it looks for and how much of the library it searches', () => {
  it('the stage repeats what the card looks for (from the prompt)', () => {
    expect(searchSought('Search your library for a basic land card (0 to 1).')).toBe('a basic land card');
    expect(searchSought("Search Bob's library for a creature card: nothing in it can be taken.")).toBe('a creature card');
    expect(searchSought('Search your library (1).')).toBeNull();
  });

  it('Aven Mindcensor (CR 614.1a): only the top four cards are shown, and the stage says they are four of the library', () => {
    let s = scenario(["Marshals' Pathcruiser", 'Forest', 'Island', 'Grizzly Bears', 'Lightning Bolt', 'Aven Mindcensor'], {
      p1: { hand: ["Marshals' Pathcruiser"], battlefield: ['Plains', 'Plains', 'Plains'], library: ['Grizzly Bears', 'Island', 'Lightning Bolt', 'Forest'] },
      p2: { battlefield: ['Aven Mindcensor'] },
    });
    s = castAuto(s, "Marshals' Pathcruiser");
    s = passUntil(s, (x) => x.pending?.kind === 'chooseObjects', 'the search');
    renderOnBoard(s);
    const library = s.zones.library.p1!.length;
    expect(slots()).toHaveLength(4);
    expect(stage().querySelector('.prompt-stage-sub')!.textContent).toBe(`Looking for a basic land card. Choose up to 1 (0 chosen). 2 of the 4 cards searched (of ${library}) in your library can be chosen.`);
  });
});

describe("Cultivate's second question (CR 608.2d): which found land goes onto the battlefield", () => {
  const CULTIVATE = compileCard({ name: 'Cultivate', layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', colors: [], keywords: [],
    oracle_text: 'Search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the other into your hand, then shuffle.' } as OracleCard);

  it('is not titled as the top cards of the library, and says what the choice is for', async () => {
    let s = scenario(['Forest', 'Island', 'Lightning Bolt'], { p1: { hand: ['Cultivate'], library: ['Forest', 'Lightning Bolt', 'Island'] }, defs: [CULTIVATE] });
    s = castAuto(s, 'Cultivate');
    s = passUntil(s, (x) => x.pending?.kind === 'chooseObjects', 'the search');
    const found = (s.pending as { options: string[] }).options.filter((id) => /Forest|Island/.test(s.defs[s.objects[id]!.defId]!.name));
    const { conn } = renderOnBoard(s);
    for (const id of found.slice(0, 2)) {
      const name = s.defs[s.objects[id]!.defId]!.name;
      await reactAct(async () => {
        fireEvent.click(slots().find((el) => el.getAttribute('aria-label') === name)!);
      });
    }
    await reactAct(async () => {
      fireEvent.click(within(stage()).getByRole('button', { name: 'OK' }));
    });
    expect(conn.errors).toEqual([]);
    expect(conn.state.pending?.kind).toBe('chooseObjects');
    expect(stage().getAttribute('aria-label')).toBe('Cards from your library');
    expect(stage().querySelector('.prompt-stage-sub')!.textContent).toMatch(/^Cultivate: choose 1 to put onto the battlefield tapped \(the rest go into .*hand\)\. Choose 1 \(0 chosen\) from these 2 cards\.$/);
    expect(slots()).toHaveLength(2);
  });
});
