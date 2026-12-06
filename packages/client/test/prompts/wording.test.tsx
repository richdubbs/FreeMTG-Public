/**
 * The words of the prompt bar: a choice among the top cards of a library that is not a search is not headed "Search" (CR 701.23 is search; Gonti, Lord of Luxury
 * only looks at cards), and a refusal reads "Not allowed:" once.
 */
import { pointAtStack } from '../board/stack-zoom';
import { fireEvent, render } from '@testing-library/react';
import { compileCard, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView } from '../../src/connection/useGame';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { answer, castAuto, passUntil, scenario, StateConnection } from './harness';

function Board({ conn }: { conn: StateConnection }) {
  const view = useGameView(conn);
  return <GameBoard view={view} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
}

function renderOnBoard(conn: StateConnection) {
  return render(
    <PromptSelectionProvider store={new SelectionStore()}>
      <Board conn={conn} />
    </PromptSelectionProvider>,
  );
}

describe('prompt bar words', () => {
  it('Gonti looks at the top cards of a library: the stage is not headed "Search"', () => {
    let s = scenario(['Gonti, Lord of Luxury', 'Swamp', 'Island', 'Grizzly Bears', 'Lightning Bolt'], {
      p1: { hand: ['Gonti, Lord of Luxury'], battlefield: ['Swamp', 'Swamp', 'Island', 'Island'] },
      p2: { library: ['Grizzly Bears', 'Lightning Bolt', 'Island', 'Grizzly Bears', 'Island'] },
    });
    s = castAuto(s, 'Gonti, Lord of Luxury');
    s = passUntil(s, (x) => x.pending?.kind === 'chooseObjects' || x.pending?.kind === 'chooseTargets', 'Gonti');
    if (s.pending?.kind === 'chooseTargets') {
      s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      s = passUntil(s, (x) => x.pending?.kind === 'chooseObjects', 'Gonti look');
    }
    renderOnBoard(new StateConnection(s));
    const st = document.querySelector<HTMLElement>('.prompt-stage')!;
    expect(st).not.toBeNull();
    expect(st.getAttribute('aria-label')).not.toMatch(/^Search/);
    expect(st.getAttribute('aria-label')).toMatch(/library/);
  });

  it('a refusal says "Not allowed:" once', async () => {
    const s: GameState = scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'] } });
    class Refusing extends StateConnection {
      override readonly act = async () => ({ ok: false as const, error: { message: 'Not allowed: "No more than one creature can attack each combat." (Silent Arbiter).', rules: ['CR 508.1c'] } as never });
    }
    const utils = renderOnBoard(new Refusing(s));
    const pass = utils.getAllByRole('button').find((b) => /pass/i.test(b.textContent ?? ''))!;
    fireEvent.click(pass);
    const box = await utils.findByRole('alert');
    expect(box.textContent!.match(/Not allowed:/g)?.length).toBe(1);
  });

  it('a scry is not headed "Search" and shows the top cards in the library\'s order', () => {
    const temple = compileCard({ name: 'Temple of Malice', layout: 'normal', mana_cost: '', type_line: 'Land', colors: [], keywords: ['Scry'],
      oracle_text: 'This land enters tapped.\nWhen this land enters, scry 1. (Look at the top card of your library. You may put that card on the bottom.)\n{T}: Add {B} or {R}.' } as unknown as OracleCard);
    let s = scenario(['Grizzly Bears', 'Lightning Bolt'], { defs: [temple], p1: { hand: ['Temple of Malice'], library: ['Lightning Bolt', 'Grizzly Bears'] } } as never);
    const conn = new StateConnection(s);
    const play = conn.legalActions().find((a) => a.kind === 'playLand');
    expect(play).toBeDefined();
    void conn.act(play!.action);
    conn.set(passUntil(conn.state, (x) => x.pending?.kind === 'chooseObjects', 'the scry'));
    renderOnBoard(conn);
    const st = document.querySelector<HTMLElement>('.prompt-stage')!;
    expect(st).not.toBeNull();
    expect(st.getAttribute('aria-label')).toBe('Look at the top 1 card of your library');
    expect(st.querySelector('.prompt-stage-sub')!.textContent).not.toMatch(/of the \d+ cards in your library can be chosen/);
  });

  it('the stack on the table tags a copy of an activated ability "Copy", and only the copy', () => {
    let s = scenario(['Acorn Catapult', 'Plains', 'Hill Giant'], { p1: { battlefield: ['Acorn Catapult', 'Plains'] }, p2: { battlefield: ['Hill Giant'] } });
    const conn0 = new StateConnection(s);
    const a = conn0.legalActions().find((x) => x.kind === 'activate')!;
    void conn0.act(a.action);
    s = answer(conn0.state, { kind: 'chooseTargets', targets: [{ kind: 'object', id: Object.values(conn0.state.objects).find((o) => s.defs[o.defId]?.name === 'Hill Giant')!.id }] });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    const top = s.zones.stack[s.zones.stack.length - 1]!;
    s.objects[top]!.stack!.isCopy = true;
    renderOnBoard(new StateConnection(s));
    const entry = document.querySelector(`[data-table-stack-id="${top}"]`)!;
    expect(entry.querySelector('.table-stack-copy')?.textContent).toBe('Copy');
    expect(document.querySelectorAll('.table-stack-copy')).toHaveLength(1);
    expect(pointAtStack(top).querySelector('.stack-kind')?.textContent).toBe('Copy of an activated ability');
  });
});
