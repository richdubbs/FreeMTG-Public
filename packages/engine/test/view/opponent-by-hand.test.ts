/**
 * A spell resolved by hand (CR 608.2): the other player's stand-in says they wait for a spell or ability to be resolved by hand, never its text or the
 * adjustments; a cancellable by-hand step (a static ability applied by hand) stays "to decide".
 */
import { describe, expect, it } from 'vitest';
import { viewFor, waitingActivity, type CardDef } from '../../src/index';
import { castAuto, passBoth, scenario } from '../m3/scenario';
import { synth } from '../m3/synthetic';

const TEXT = 'Draw three cards, then put two cards from your hand on top of your library in any order.';
const brainstorm: CardDef = synth({ name: 'Test Brainstorm', cost: '{W}', type: 'Instant', abilities: [{ kind: 'manual', text: TEXT, reason: 'test: manual spell', shape: 'spell' }] });

describe('waiting while the other player resolves by hand', () => {
  it('names the activity, not the card text', () => {
    const s = passBoth(castAuto(scenario(['Grizzly Bears', 'Mountain'], { defs: [brainstorm], p1: { hand: ['Test Brainstorm'], battlefield: ['Plains'], library: ['Grizzly Bears'] } }), 'Test Brainstorm'));
    expect(s.pending).toMatchObject({ kind: 'manualResolve', player: 'p1' });
    const seen = viewFor(s, 'p2').pending!;
    expect(seen.kind).toBe('priority');
    expect(seen.prompt).toBe('Waiting for the other player to resolve a spell or ability by hand.');
    expect(waitingActivity(seen)).toBe('resolve a spell or ability by hand');
    expect(JSON.stringify(seen)).not.toContain('Draw three');
    expect(viewFor(s, 'p1').pending!.kind).toBe('manualResolve');
  });

  it('a by-hand step that is not a resolving spell or ability stays "to decide"', () => {
    const d = { kind: 'manualResolve', id: 'd1', player: 'p1', prompt: 'x', sourceName: 'X', text: 'x', cancellable: true, resolvingId: 'o1' };
    const s = scenario([], {});
    const seen = viewFor({ ...s, pending: d as never }, 'p2').pending!;
    expect(seen.prompt).toBe('Waiting for the other player to decide.');
    expect(waitingActivity(seen)).toBeNull();
  });
});
