/**
 * What the players read when a discarded card replaces where it goes (CR 702.35a, 614.1a, 614.6, 403.1): Fiery Temper's madness trigger on the stack says
 * what it does (cast it for its madness cost, or it goes to the graveyard), and the log of a card that replaces its own move names the card once and says
 * "onto the battlefield" (Obstinate Baloth discarded to Mind Rot), "into exile" (madness).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const MIND_ROT = card('Mind Rot', 'Sorcery', 'Target player discards two cards.', '{0}');
const BALOTH = card('Obstinate Baloth', 'Creature — Beast', 'When this creature enters, you gain 4 life.\nIf a spell or ability an opponent controls causes you to discard this card, put it onto the battlefield instead of putting it into your graveyard.', '{2}{G}{G}', ['4', '4']);
const defs = [MIND_ROT, BALOTH];

function mindRot(p2hand: string[], p2field: string[] = []): GameState {
  let s = scenario(['Lightning Bolt', 'Fiery Temper', 'Mountain'], { p1: { hand: ['Mind Rot'] }, p2: { hand: p2hand, battlefield: p2field }, defs });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Mind Rot', 'hand', 'p1') });
  for (let i = 0; i < 20 && s.pending; i++) {
    const k = s.pending.kind;
    if (k === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer);
    else if (k === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (k === 'chooseObjects') { const d = s.pending as { options: string[]; min: number }; s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.min) } as DecisionAnswer); }
    else if (k === 'priority' && s.zones.stack.length > 0 && s.zones.stack.every((id) => s.objects[id]?.kind !== 'ability')) s = pass(s);
    else break;
  }
  return s;
}
const lines = (s: GameState, p: 'p1' | 'p2'): string[] => viewFor(s, p).log.map((l) => l.text);

describe('discard replacements: the stack and the log', () => {
  it('madness: the trigger on the stack says what it does, and the exile line names the card once', () => {
    const s = mindRot(['Lightning Bolt', 'Fiery Temper'], ['Mountain']);
    const top = s.objects[s.zones.stack[s.zones.stack.length - 1]!]!;
    expect(top.kind).toBe('ability');
    for (const p of ['p1', 'p2'] as const) {
      const item = viewFor(s, p).objects[top.id];
      expect(JSON.stringify(item)).toMatch(/Madness: its owner may cast this card for its madness cost/);
      expect(lines(s, p)).toContain('Fiery Temper is put into exile instead.');
    }
  });

  it('Obstinate Baloth discarded to Mind Rot: "put onto the battlefield instead", named once', () => {
    const s = mindRot(['Lightning Bolt', 'Obstinate Baloth']);
    expect(Object.values(s.objects).find((o) => s.defs[o.defId]?.name === 'Obstinate Baloth')?.zone).toBe('battlefield');
    for (const p of ['p1', 'p2'] as const) expect(lines(s, p)).toContain('Obstinate Baloth is put onto the battlefield instead.');
  });
});
