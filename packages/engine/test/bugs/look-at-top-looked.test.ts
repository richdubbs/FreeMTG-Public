/**
 * "Look at the top six cards of your library. You may reveal a legendary creature card from among them and put it into your hand." (Kolvori, God of Kinship;
 * CR 701.20, 608.2d, 400.2; cites from memory, unverified): the chooser is asked even when none of the six can be chosen, and the decision names every card
 * looked at (`looked`, top first), so the screen shows all six, not only the ones that can be taken.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, find, pass, scenario } from '../m3/scenario';

const SEEKER: CardDef = compileCard({
  name: 'Test Seeker', layout: 'normal', mana_cost: '{0}', type_line: 'Artifact', colors: [], keywords: [],
  oracle_text: '{T}: Look at the top six cards of your library. You may reveal a legendary creature card from among them and put it into your hand. Put the rest on the bottom of your library in a random order.',
} as OracleCard);

function look(library: string[]): GameState {
  let s: GameState = scenario(['Grizzly Bears', 'Isamaru, Hound of Konda', 'Forest'], { defs: [SEEKER], p1: { battlefield: ['Test Seeker'], library } });
  const a = legalActions(s, 'p1').find((x) => x.action.type === 'activate' && x.label.includes('Look at the top six'))!;
  s = act(s, a.action);
  for (let i = 0; i < 4 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; i++) s = pass(s);
  expect(s.pending?.kind).toBe('chooseObjects');
  return s;
}

describe('look at the top six: every card looked at is in the decision', () => {
  const lib = ['Grizzly Bears', 'Forest', 'Grizzly Bears', 'Forest', 'Grizzly Bears', 'Forest', 'Isamaru, Hound of Konda', 'Forest'];
  it('none can be chosen: asked anyway, with the six cards in library order', () => {
    const s = look(lib);
    const d = s.pending as { options: string[]; max: number; looked?: string[] };
    expect(d.options).toEqual([]);
    expect(d.looked).toEqual(s.zones.library.p1!.slice(0, 6));
  });
  it('one of the six can be chosen: the other five are in `looked` too', () => {
    const s = look(['Isamaru, Hound of Konda', ...lib.slice(1)]);
    const d = s.pending as { options: string[]; looked?: string[] };
    expect(d.options).toEqual([find(s, 'Isamaru, Hound of Konda', 'library', 'p1')]);
    expect(d.looked).toEqual(s.zones.library.p1!.slice(0, 6));
  });
});
