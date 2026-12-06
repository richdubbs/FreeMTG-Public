import { describe, expect, it } from 'vitest';
import type { DeclareBlockersDecision, GameView } from '@openmtg/engine';
import { attackersOf } from '../../src/prompts/combat';

// CR 506.2, 509.1a: in a multiplayer game the blockers prompt lists only the attackers attacking the players who block in this declaration.
describe('attackersOf (blockers prompt attacker list)', () => {
  const view = {
    objects: {
      lions: { id: 'lions', controller: 'p1' },
      guide: { id: 'guide', controller: 'p1' },
      wall: { id: 'wall', controller: 'p2' },
      pw: { id: 'pw', controller: 'p2' },
    },
    combat: {
      attackers: [
        { id: 'lions', defender: 'p3', defendingPlayer: 'p3', blockedBy: [], blocked: false },
        { id: 'guide', defender: 'pw', defendingPlayer: 'p2', blockedBy: [], blocked: false },
      ],
    },
  } as unknown as GameView;

  it('leaves out an attacker that attacks another player', () => {
    const d = { kind: 'declareBlockers', player: 'p2', candidates: [{ id: 'wall', attackers: [], maxBlocks: 1 }], needsMultiple: [] } as unknown as DeclareBlockersDecision;
    expect(attackersOf(view, d)).toEqual(['guide']);
  });

  it('keeps an attacker a candidate may block even when the list of combat would not', () => {
    const d = { kind: 'declareBlockers', player: 'p2', candidates: [{ id: 'wall', attackers: ['lions'], maxBlocks: 1 }], needsMultiple: [] } as unknown as DeclareBlockersDecision;
    expect(attackersOf(view, d)).toEqual(['lions', 'guide']);
  });

  it('lists the attackers of the attacked player when that player is asked', () => {
    const d = { kind: 'declareBlockers', player: 'p3', candidates: [], needsMultiple: [] } as unknown as DeclareBlockersDecision;
    expect(attackersOf(view, d)).toEqual(['lions']);
  });
});
