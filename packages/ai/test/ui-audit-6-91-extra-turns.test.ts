/**
 * Extra turns and extra combats (CR 500.7, 500.8): a mass grant of double strike that makes the attack lethal is cast (CR 702.4b), and a landfall
 * trigger that adds a combat phase waits for the land played after the regular combat, so the creatures attack twice.
 */
import { describe, expect, it } from 'vitest';
import { viewFor, type Action, type GameState } from '@openmtg/engine';
import { act, scenario, type Zones } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const ai = (s: GameState): Action => { const v = viewFor(s, s.pending!.player); return chooseAction(v, v.pending!, 'scenario'); };

/** Both players played by the bot through turn 1; what p1 did, and the state at the end. */
function playTurn(cards: string[], p1: Zones, life?: number): { s: GameState; did: string[] } {
  let s = scenario(cards, { p1, ...(life !== undefined ? { life } : {}) });
  const did: string[] = [];
  for (let n = 0; !s.result && s.turn.number === 1 && n < 500; n++) {
    const a = ai(s);
    if (s.pending!.player === 'p1' && a.type !== 'pass') {
      const card = (a as { card?: string }).card;
      did.push(`${s.turn.step} ${a.type === 'answer' ? a.answer.kind : a.type}${card ? ' ' + s.defs[s.objects[card]!.defId]!.name : ''}`);
    }
    s = act(s, a);
  }
  return { s, did };
}

const mountains = (n: number): string[] => Array(n).fill('Mountain') as string[];

describe('extra combats', () => {
  it('casts Savage Beating in combat when double strike makes the unblocked attack lethal', () => {
    const { s, did } = playTurn(['Savage Beating', 'Mountain', 'Grizzly Bears', 'Serra Angel'], { hand: ['Savage Beating'], battlefield: [...mountains(5), 'Grizzly Bears', 'Serra Angel'] }, 10);
    expect(did).toContain('declareBlockers cast Savage Beating');
    expect(s.result?.winner).toBe('p1');
  });

  it('with Moraug, plays the land after combat so the added combat untaps and attacks again', () => {
    const { s, did } = playTurn(['Moraug, Fury of Akoum', 'Mountain', 'Grizzly Bears'], { hand: ['Mountain'], battlefield: [...mountains(3), 'Moraug, Fury of Akoum', 'Grizzly Bears'] });
    expect(did).toContain('main2 playLand Mountain');
    expect(did.filter((d) => d === 'declareAttackers declareAttackers')).toHaveLength(2);
    expect(s.result?.winner).toBe('p1'); // 7 + 3 in the first combat, 8 + 4 in the added one
  });

  it('without a creature that can attack, Moraug does not hold the land', () => {
    const { did } = playTurn(['Moraug, Fury of Akoum', 'Mountain'], { hand: ['Mountain'], battlefield: [...mountains(3), { name: 'Moraug, Fury of Akoum', since: 1 }] });
    expect(did[0]).toBe('main1 playLand Mountain');
  });
});
