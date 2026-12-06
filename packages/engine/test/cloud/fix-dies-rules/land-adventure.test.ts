/**
 * CR 716.3d, 305.1, 305.2: a card on an adventure may be played from exile while it stays there; a land half ("You may play the
 * land later from exile.", Jidoor, Aristocratic Capital // Overture, from the Scryfall index, oracle.ts) is a land play: a main phase of its owner's turn, an
 * empty stack, the land drop not used.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, legalActions, type GameState } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';
import { def, full } from './oracle';

const JIDOOR = 'Jidoor, Aristocratic Capital // Overture';

function adventured(landInHand = false): { s: GameState; card: string } {
  let s = scenario(['Island', 'Plains'], { defs: [def(JIDOOR)], p1: { hand: [JIDOOR, ...(landInHand ? ['Plains'] : [])], battlefield: Array(6).fill('Island') } });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, JIDOOR, 'hand'), face: 1 });
  while (s.pending?.kind !== 'priority') s = s.pending?.kind === 'chooseTargets' ? answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }) : answer(s, { kind: 'payCost', auto: true });
  s = act(act(s, { type: 'pass', player: 'p1' }), { type: 'pass', player: 'p2' });
  const card = find(s, JIDOOR, 'exile');
  expect(s.objects[card]!.chosen?.onAdventure).toBe(true);
  return { s, card };
}

describe('CR 716.3d: the land half of an adventurer is played from exile after its adventure', () => {
  it('Jidoor compiles fully', () => expect(full(def(JIDOOR))).toBe(true));
  it('is offered and played as the land drop; it enters tapped', () => {
    const { s, card } = adventured();
    expect(legalActions(s, 'p1').some((a) => a.kind === 'playLand' && a.object === card)).toBe(true);
    const r = applyAction(s, { type: 'playLand', player: 'p1', card });
    expect(r.error).toBeUndefined();
    const t = r.state;
    const jid = find(t, JIDOOR, 'battlefield');
    expect(t.objects[jid]!.tapped).toBe(true);
    expect(t.players.find((p) => p.id === 'p1')!.landsPlayedThisTurn).toBe(1);
  });
  it('counts against the land drop: after another land it is refused', () => {
    const { s, card } = adventured(true);
    const t = act(s, { type: 'playLand', player: 'p1', card: find(s, 'Plains', 'hand') });
    expect(legalActions(t, 'p1').some((a) => a.kind === 'playLand' && a.object === card)).toBe(false);
    expect(applyAction(t, { type: 'playLand', player: 'p1', card }).error).toBeDefined();
  });
  it('the opponent can\'t play it', () => {
    const { s, card } = adventured();
    expect(legalActions(s, 'p2').some((a) => a.kind === 'playLand' && a.object === card)).toBe(false);
  });
});
