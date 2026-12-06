/**
 * The legend rule's choice (CR 704.5j) lists two permanents of one name: each says what tells it apart (tapped, counters, the Aura on it, summoning sickness),
 * so the player can tell the one already there from the copy that just entered. Driven with the real engine.
 */
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { distinctLabels } from '../../src/prompts/names';
import { act, answer, find, legal, pass, put, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [card('Test Legend', 'Legendary Creature — Human', '', ['2', '2']), card('Test Aura', 'Enchantment — Aura', 'Enchant creature')];

function legendChoice(old: { tapped?: boolean; counters?: Record<string, number> }, withAura = false): GameState {
  let s = scenario([], { p1: { battlefield: [{ name: 'Test Legend', ...old }], hand: ['Test Legend'] }, defs: DEFS });
  if (withAura) s.objects[put(s, 'p1', 'battlefield', 'Test Aura')]!.attachedTo = find(s, 'Test Legend', 'battlefield', 'p1');
  s = act(s, legal(s, 'p1').find((a) => a.label.includes('Test Legend'))!.action);
  for (let i = 0; i < 6 && s.pending?.kind !== 'chooseObjects'; i++) s = s.pending?.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true } as DecisionAnswer) : pass(s);
  return s;
}
const labelsOf = (s: GameState): string[] => {
  const d = s.pending as { kind: string; prompt: string; options: string[] };
  expect(d.kind).toBe('chooseObjects');
  expect(d.prompt).toMatch(/^Legend rule: you control more than one legendary permanent named Test Legend\./);
  return Object.values(distinctLabels(viewFor(s, 'p1'), d.options)).sort();
};

describe('legend rule: the two copies read apart', () => {
  it('CR 704.5j, 302.6: two untapped copies without counters: the new one says it is summoning sick (not "#1" and "#2")', () => {
    expect(labelsOf(legendChoice({}))).toEqual(['Test Legend', 'Test Legend (summoning sick)']);
  });
  it('CR 303.4: the old one names the Aura on it', () => {
    expect(labelsOf(legendChoice({}, true))).toEqual(['Test Legend (summoning sick)', 'Test Legend (with Test Aura)']);
  });
  it('labels that already differ (tapped, counters) are left as they are', () => {
    expect(labelsOf(legendChoice({ tapped: true, counters: { '+1/+1': 1 } }))).toEqual(['Test Legend', 'Test Legend (tapped, 1 +1/+1 counter)']);
  });
});
