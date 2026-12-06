import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type GameState, type OracleCard, type PlayerId } from '../../src/index';
import { act, castAuto, pass, scenario } from '../m3/scenario';
const texts = (s: GameState, v: PlayerId | null): string[] => viewFor(s, v).log.map((l) => l.text);
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
// Brainstorm's put-back choice names the cards only to the player who chose them; the other player reads the count (CR 400.2).
describe('Brainstorm put-back choice in the log', () => {
  it('names the two cards to the caster only', () => {
    const BS = compileCard({ name: 'Brainstorm', layout: 'normal', mana_cost: '{U}', type_line: 'Instant', colors: ['U'], oracle_text: 'Draw three cards, then put two cards from your hand on top of your library in any order.' } as OracleCard);
    let s: GameState = scenario(['Island', 'Grizzly Bears', 'Hill Giant', 'Serra Angel'], { defs: [BS], p1: { hand: ['Brainstorm', 'Grizzly Bears', 'Hill Giant'], battlefield: ['Island'], library: ['Serra Angel', 'Island', 'Island', 'Island'] } });
    s = castAuto(s, 'Brainstorm');
    for (let i = 0; i < 40 && s.pending; i++) {
      const d = s.pending as { kind: string; player: PlayerId; id: string; options?: string[]; max?: number; items?: { id: string }[] };
      const reply = (a: unknown) => act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: a as never });
      if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); }
      else if (d.kind === 'chooseObjects') { const ids = d.options!.filter((id) => /Bears|Giant/.test(nameOf(s, id))); s = reply({ kind: 'chooseObjects', ids: ids.slice(0, d.max) }); }
      else if (d.kind === 'orderObjects' || d.kind === 'order') s = reply({ kind: 'order', ids: d.items!.map((x) => x.id) });
      else break;
    }
    expect(texts(s, 'p1')).toContain('Alice chooses Grizzly Bears, Hill Giant.');
    expect(texts(s, 'p2')).toContain('Alice chooses 2 cards.');
    for (const v of ['p2', null] as const) expect(texts(s, v).filter((t) => /Grizzly Bears|Hill Giant|Serra Angel/.test(t))).toEqual([]);
  });
});
