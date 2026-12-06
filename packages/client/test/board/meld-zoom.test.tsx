/**
 * CR 712.4, 701.42a: pointing at a meld card (Bruna, the Fading Light) shows the card it melds into with its partner (Brisela, Voice of Nightmares), as its
 * back is half of that card; a melded Brisela shows no such picture.
 */
import { fireEvent, render, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { viewFor } from '@openmtg/engine';
import { GameBoard, type BoardCardProps } from '../../src/board';
import { find, scenario } from '../prompts/harness';

const BRUNA = 'Bruna, the Fading Light';
const GISELA = 'Gisela, the Broken Blade';
const BRISELA = 'Brisela, Voice of Nightmares';
const spyRenderer = (p: BoardCardProps) => <span className="spy" data-def={p.def?.name ?? 'back'} data-face-index={p.face} />;

function zoomOf(owner: 'p1' | 'p2', viewer: 'p1' | 'p2', name: string) {
  const s = scenario([BRUNA, GISELA, BRISELA], { [owner]: { battlefield: [name] } });
  const id = find(s, name, 'battlefield');
  const { container } = render(<GameBoard view={viewFor(s, viewer)} renderCard={spyRenderer} />);
  fireEvent.mouseEnter(container.querySelector<HTMLElement>(`.board-card[data-object-id="${id}"]`)!);
  return container.querySelector<HTMLElement>('.zoom:not(.zoom-empty)')!;
}

describe('the zoom of a meld card shows what it melds into', () => {
  it("Bob's Bruna, seen by Alice: Brisela is drawn with its partner named", () => {
    const zoom = zoomOf('p2', 'p1', BRUNA);
    expect(zoom.querySelector(`[aria-label="Melds into: ${BRISELA}"]`)).toBeTruthy();
    expect(within(zoom).getByText(`With ${GISELA}, melds into ${BRISELA}`)).toBeTruthy();
    expect([...zoom.querySelectorAll('.spy')].map((x) => x.getAttribute('data-def'))).toEqual([BRUNA, BRISELA]);
  });
  it('a melded Brisela on the battlefield has no meld picture of its own', () => {
    const zoom = zoomOf('p1', 'p1', BRISELA);
    expect(zoom.querySelector('.zoom-meld')).toBeNull();
  });
});
