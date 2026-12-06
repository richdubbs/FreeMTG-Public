/**
 * `repeatSummary` (core/digest.ts): the position a player's own repeated moves are watched by (play/src/computer.ts). Basalt Monolith tapped for
 * {C}{C}{C} and untapped with that mana again and again is an optional loop (CR 732.2a): each round comes back to the same position, though the turn's
 * activation count grows (so `gameDigest` and `loopSummary` never repeat).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, gameDigest, repeatSummary, type Action, type CardDef, type GameState } from '../../src/index';
import { act, scenario } from '../m3/scenario';

const monolith = compileCard({
  object: 'card', id: 'basalt', oracle_id: 'basalt', name: 'Basalt Monolith', lang: 'en', layout: 'normal', mana_cost: '{3}', cmc: 3, type_line: 'Artifact',
  oracle_text: "Basalt Monolith doesn't untap during your untap step.\n{T}: Add {C}{C}{C}.\n{3}: Untap Basalt Monolith.",
  colors: [], color_identity: [], keywords: [], legalities: {}, set: 'tst', collector_number: '1', rarity: 'uncommon',
} as never) as CardDef;

/** One round of the loop: tap for {C}{C}{C}, pay it for "{3}: Untap", both players pass, it resolves. */
function round(s: GameState, source: string): GameState {
  s = act(s, { type: 'activate', player: 'p1', source, ability: 'p:0:1' });
  s = act(s, { type: 'activate', player: 'p1', source, ability: 'p:0:2' });
  for (let i = 0; i < 10 && s.zones.stack.length > 0; i++) {
    const d = s.pending!;
    const a: Action = d.kind === 'priority' ? { type: 'pass', player: d.player } : { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'payCost', auto: true } as never };
    s = act(s, a);
  }
  return s;
}

describe('repeatSummary', () => {
  it('reads every round of the Basalt Monolith loop the same; the full digest does not', () => {
    let s = scenario(['Forest'], { defs: [monolith], p1: { battlefield: ['Basalt Monolith'] }, p2: { battlefield: ['Forest'] } });
    const source = s.zones.battlefield.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Basalt Monolith')!;
    const first = repeatSummary(s);
    const digests = new Set([gameDigest(s)]);
    for (let i = 0; i < 3; i++) {
      s = round(s, source);
      expect(s.zones.stack).toEqual([]);
      expect(s.objects[source]!.tapped).toBe(false);
      expect(s.pending?.player).toBe('p1');
      expect(repeatSummary(s)).toBe(first);
      digests.add(gameDigest(s));
    }
    expect(digests.size).toBe(4);
  });

  it('tells apart positions that differ in life, the board or who holds priority', () => {
    const s = scenario(['Forest'], { defs: [monolith], p1: { battlefield: ['Basalt Monolith'] }, p2: { battlefield: ['Forest'] } });
    const base = repeatSummary(s);
    expect(repeatSummary({ ...s, players: s.players.map((p, i) => (i === 1 ? { ...p, life: p.life - 1 } : p)) })).not.toBe(base);
    const source = s.zones.battlefield[0]!;
    expect(repeatSummary({ ...s, objects: { ...s.objects, [source]: { ...s.objects[source]!, tapped: !s.objects[source]!.tapped } } })).not.toBe(base);
    expect(repeatSummary({ ...s, priority: { ...s.priority, player: 'p2' } })).not.toBe(base);
  });
});
