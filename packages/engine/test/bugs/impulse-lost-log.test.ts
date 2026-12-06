/**
 * CR 611.2a, 514.2: when an impulse draw's permission ends in the cleanup step (Act on Impulse: "Until end of turn, you may play those cards."), the log
 * names the exiled cards the player can no longer play; a card played from exile before then is not named, and a face-down one is never named.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type GameState } from '../../src/index';
import { act, castAuto, find, pass, passBoth, scenario } from '../m3/scenario';

const ACT_ON_IMPULSE = compileCard({
  oracle_id: 'test-act-on-impulse', name: 'Act on Impulse', layout: 'normal', mana_cost: '{2}{R}', cmc: 3, type_line: 'Sorcery',
  oracle_text: 'Exile the top three cards of your library. Until end of turn, you may play those cards. (If you cast a spell this way, you still pay its costs. You can play a land this way only if you have an available land play remaining.)',
  colors: ['R'], color_identity: ['R'], keywords: [],
} as never);

function cast(): GameState {
  const s0 = scenario(['Mountain', 'Grizzly Bears', 'Hill Giant'], {
    p1: { hand: ['Act on Impulse'], library: ['Grizzly Bears', 'Hill Giant', 'Mountain'], battlefield: ['Mountain', 'Mountain', 'Mountain'] },
    defs: [ACT_ON_IMPULSE],
  });
  return passBoth(castAuto(s0, 'Act on Impulse'));
}
function toNextTurn(s: GameState): GameState {
  for (let i = 0; i < 60 && s.turn.number === 1; i++) s = s.pending?.kind === 'priority' ? pass(s) : s;
  return s;
}
const lines = (s: GameState): string[] => s.log.map((e) => e.text).filter((t) => /can no longer play/.test(t));

describe('CR 611.2a: the log names the exiled cards that can no longer be played', () => {
  it('the cards left unplayed when the turn ends', () => {
    const s = toNextTurn(cast());
    expect(lines(s)).toEqual(['Alice can no longer play Grizzly Bears, Hill Giant, Mountain from exile.']);
  });
  it('a card played from exile is not named', () => {
    let s = cast();
    s = act(s, { type: 'playLand', player: 'p1', card: find(s, 'Mountain', 'exile') } as never);
    s = toNextTurn(s);
    expect(lines(s)).toEqual(['Alice can no longer play Grizzly Bears, Hill Giant from exile.']);
  });
  it('a face-down exiled card is not named', () => {
    let s = cast();
    const giant = find(s, 'Hill Giant', 'exile');
    s = { ...s, objects: { ...s.objects, [giant]: { ...s.objects[giant]!, faceDown: true } } };
    s = toNextTurn(s);
    expect(lines(s)[0]).toMatch(/a face-down card/);
    expect(lines(s)[0]).not.toMatch(/Hill Giant/);
  });
});
