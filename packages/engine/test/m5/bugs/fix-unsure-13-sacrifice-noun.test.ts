/** A sacrifice cost's prompt names the kind of permanent its filter asks for ("Sacrifice 1 creature"), as an unless-pay question does for Acererak the Archlich. */
import { describe, expect, it } from 'vitest';
import { partText } from '../../../src/rules/cost';

describe('sacrifice cost prompt noun', () => {
  it('names the filter noun', () => {
    expect(partText({ kind: 'sacrifice', filter: { types: ['Creature'], controller: 'you' }, count: 1 } as never)).toBe('Sacrifice 1 creature');
    expect(partText({ kind: 'sacrifice', filter: { types: ['Artifact'] }, count: 2 } as never)).toBe('Sacrifice 2 artifacts');
  });
  it('falls back to permanents for a filter it cannot name', () => {
    expect(partText({ kind: 'sacrifice', filter: { controller: 'you' }, count: 1 } as never)).toBe('Sacrifice 1 permanent');
    expect(partText({ kind: 'sacrifice', filter: { types: ['Artifact', 'Creature'] }, count: 2 } as never)).toBe('Sacrifice 2 permanents');
  });
});
