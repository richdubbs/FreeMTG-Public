/**
 * Tokens and copies on the board: a permanent that becomes a copy (Cytoshape until end of turn, a Clone for good) says what it copies, for how long and
 * which card it really is (CR 707.2, 611.2a), on its card and in its zoom; a token's zoom does not call its own type line a change (CR 111.4, 205.2a).
 */
import { fireEvent, render } from '@testing-library/react';
import { compileCard, legalActions, viewFor, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { layoutMarkers } from '../../src/board/Markers';
import { act, advanceTo, castAuto, find, passBoth, scenario } from '../prompts/harness';

const answerWith = (s: GameState, answer: never): GameState => act(s, { type: 'answer', player: s.pending!.player, decisionId: s.pending!.id, answer });

function zoomOf(s: GameState, id: string, viewer = 'p2'): HTMLElement {
  const { container } = render(<GameBoard view={viewFor(s, viewer)} />);
  fireEvent.mouseEnter(container.querySelector(`.board-card[data-object-id="${id}"]`)!);
  return container.querySelector<HTMLElement>('.zoom')!;
}

describe('a permanent that is a copy says so (CR 707.2)', () => {
  it('Cytoshape: Llanowar Elves copying Shivan Dragon until end of turn says it, on the card and in the zoom; it is gone once the effect ends', () => {
    let s = scenario(['Cytoshape', 'Llanowar Elves', 'Shivan Dragon', 'Forest', 'Island'], {
      p1: { hand: ['Cytoshape'], battlefield: ['Forest', 'Island', 'Island', 'Llanowar Elves'] }, p2: { battlefield: ['Shivan Dragon'] },
    });
    const elves = find(s, 'Llanowar Elves', 'battlefield');
    const dragon = find(s, 'Shivan Dragon', 'battlefield', 'p2');
    s = castAuto(s, 'Cytoshape', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: elves }] }] });
    s = passBoth(s);
    s = answerWith(s, { kind: 'chooseObjects', ids: [dragon] } as never);
    const text = 'Copy of Shivan Dragon until end of turn (card: Llanowar Elves)';
    const view = viewFor(s, 'p2');
    expect(layoutMarkers(view, view.objects[elves]!).map((m) => m.text)).toContain(text);
    expect(layoutMarkers(view, view.objects[dragon]!).map((m) => m.text).some((t) => t.startsWith('Copy of'))).toBe(false);
    expect(zoomOf(s, elves).querySelector('.zoom-copy-of')?.textContent).toBe(text);
    s = advanceTo(s, 2, 'upkeep');
    const later = viewFor(s, 'p2');
    expect(layoutMarkers(later, later.objects[elves]!).map((m) => m.text).some((t) => t.startsWith('Copy of'))).toBe(false);
  });

  it('a Clone copying Grizzly Bears says which card it is, with no time limit', () => {
    let s = scenario(['Clone', 'Grizzly Bears', 'Island'], { p1: { hand: ['Clone'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Grizzly Bears'] } });
    s = castAuto(s, 'Clone');
    s = passBoth(s);
    s = answerWith(s, { kind: 'chooseObjects', ids: [find(s, 'Grizzly Bears', 'battlefield')] } as never);
    const clone = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Clone')!;
    const view = viewFor(s, 'p2');
    expect(layoutMarkers(view, view.objects[clone]!).map((m) => m.text)).toContain('Copy of Grizzly Bears (card: Clone)');
  });
});

describe('tokens', () => {
  it('a Treasure token: its zoom shows its text and no "Now:" type line (the word Token is no type), and its mana ability can be used', () => {
    const maker = compileCard({ name: 'Test Treasure Maker', layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', oracle_text: 'Create a Treasure token.' });
    let s = scenario(['Island'], { p1: { hand: ['Test Treasure Maker'] }, defs: [maker] });
    s = passBoth(castAuto(s, 'Test Treasure Maker'));
    const treasure = s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token')!;
    expect(legalActions(s, 'p1').some((a) => a.kind === 'activate' && (a.action as { source?: string }).source === treasure)).toBe(true);
    const zoom = zoomOf(s, treasure, 'p1');
    expect(zoom.textContent).toContain('Sacrifice this token: Add one mana of any color.');
    expect(zoom.querySelector('.zoom-types')).toBeNull();
  });
});
