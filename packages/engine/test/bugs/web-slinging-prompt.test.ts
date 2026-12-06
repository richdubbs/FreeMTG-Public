/**
 * CR 702.188a: web-slinging is paid by "returning a tapped creature you control to its owner's hand". The question that asks which one names a tapped creature
 * ("Return to your hand 1 tapped creature to pay for ..."), not a bare count; only tapped creatures are offered, and Sensational Save counts the mana value
 * of the one returned (Scarlet Spider, Ben Reilly enters with that many +1/+1 counters).
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';

const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;

describe('web-slinging: the question names a tapped creature', () => {
  it('Scarlet Spider, Ben Reilly: two tapped creatures and an untapped one; the tapped ones are offered and the prompt says so', () => {
    let s: GameState = scenario(['Scarlet Spider, Ben Reilly', 'Grizzly Bears', 'Hill Giant', 'Llanowar Elves', 'Mountain', 'Forest'], {
      p1: { hand: ['Scarlet Spider, Ben Reilly'], battlefield: [{ name: 'Grizzly Bears', tapped: true }, { name: 'Hill Giant', tapped: true }, 'Llanowar Elves', 'Mountain', 'Forest'] },
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Scarlet Spider, Ben Reilly', 'hand', 'p1'), method: 'web-slinging' });
    for (let i = 0; i < 4 && s.pending?.kind === 'payCost'; i++) s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    expect(s.pending?.kind).toBe('chooseObjects');
    expect(s.pending && 'prompt' in s.pending ? s.pending.prompt : '').toBe('Return to your hand 1 tapped creature to pay for Scarlet Spider, Ben Reilly.');
    const options = (s.pending as { options: ObjectId[] }).options;
    expect(options.map((id) => nameOf(s, id)).sort()).toEqual(['Grizzly Bears', 'Hill Giant']);
  });
});
