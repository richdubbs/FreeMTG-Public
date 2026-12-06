/**
 * fix-unsure-1: what the log says for two actions whose result was right but whose line left out a part of it, played through the engine with synthetic cards
 * compiled by the game's default compiler.
 *
 *   CR 305.1, 601.3   a land played from the graveyard with a permission says so and names the permission's source, as a spell cast from there does
 *   CR 702.85a        cascade: the exiled cards that are not cast are put on the bottom of the library in a random order, and the log says so
 *   CR 601.3          "a permanent spell of each permanent type": an artifact creature card's two ways are named by the type each uses
 *   CR 704.5j         the legend rule: the log names the permanent kept
 */
import { describe, expect, it } from 'vitest';
import { legalActions, type GameState } from '../../../src/index';
import { act, answer, find, mpScenario, pass } from '../../m12/rules/helpers';
import { card, full } from '../cmd3/helpers';

const GRAVE = card('Test Grave Lord', 'Legendary Creature — Elemental Avatar', 'During each of your turns, you may play a land and cast a permanent spell of each permanent type from your graveyard.', ['6', '6'], '{0}');
const CASCADER = card('Test Cascader', 'Sorcery', 'Cascade\nYou gain 1 life.', undefined, '{3}');
const THOPTER = card('Test Thopter', 'Artifact Creature — Thopter', 'Flying', ['0', '2'], '{0}');
const HERO = card('Test Legend Hero', 'Legendary Creature — Human Knight', '', ['2', '2'], '{0}');
const SHOCK = card('Test Small Shock', 'Instant', 'You gain 2 life.', undefined, '{1}');
const texts = (s: GameState): string[] => s.log.map((l) => l.text);

describe('fix-unsure-1: log lines', () => {
  it('CR 305.1, 601.3: "plays Plains from their graveyard (Test Grave Lord)"; a land from the hand is logged as before', () => {
    expect(full(GRAVE)).toBe(true);
    const s0 = mpScenario({ defs: [GRAVE], seed: 'fu1-a', zones: { p1: { battlefield: ['Test Grave Lord'], graveyard: ['Plains'], hand: ['Plains'] } } });
    const s = act(s0, { type: 'playLand', player: 'p1', card: find(s0, 'Plains', 'graveyard', 'p1') } as never);
    expect(texts(s)).toContain('Alice plays Plains from their graveyard (Test Grave Lord).');
    const t = act(s0, { type: 'playLand', player: 'p1', card: find(s0, 'Plains', 'hand', 'p1') } as never);
    expect(texts(t)).toContain('Alice plays Plains.');
  });

  it('CR 702.85a: the cascade cards not cast go to the bottom of the library, and the log says so; the library keeps its size', () => {
    expect(full(CASCADER)).toBe(true);
    const s0 = mpScenario({ defs: [CASCADER, SHOCK], seed: 'fu1-b', zones: { p1: { hand: ['Test Cascader'], battlefield: ['Plains', 'Plains', 'Plains'], library: ['Test Small Shock'] } } });
    const size = s0.zones.library.p1!.length;
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Cascader', 'hand', 'p1') } as never);
    for (let i = 0; i < 60 && s.pending && !s.result; i++) {
      const p = s.pending as { kind: string };
      if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); }
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false } as never);
      else throw new Error(`unexpected ${p.kind}`);
    }
    const lines = texts(s);
    const cascade = lines.findIndex((l) => l.startsWith('Alice cascades'));
    expect(cascade).toBeGreaterThan(-1);
    expect(lines.slice(cascade).some((l) => /^\d+ exiled cards? (is|are) put on the bottom of the library in a random order\.$/.test(l))).toBe(true);
    expect(s.zones.library.p1!.length).toBe(size);
    expect(s.zones.exile.filter((id) => s.objects[id]!.owner === 'p1')).toEqual([]);
  });

  it('CR 601.3: the two graveyard ways of an artifact creature card read "as an artifact" and "as a creature"; a creature card with one way has no type words', () => {
    const s0 = mpScenario({ defs: [GRAVE, THOPTER, HERO], seed: 'fu1-c', zones: { p1: { battlefield: ['Test Grave Lord'], graveyard: ['Test Thopter', 'Test Legend Hero'] } } });
    const labels = legalActions(s0, 'p1').filter((a) => a.kind === 'cast').map((a) => a.label);
    expect(labels).toContain('Cast Test Thopter from your graveyard as an artifact (Test Grave Lord)');
    expect(labels).toContain('Cast Test Thopter from your graveyard as a creature (Test Grave Lord)');
    expect(labels.filter((l) => l.startsWith('Cast Test Legend Hero'))).toEqual(['Cast Test Legend Hero']);
  });

  it('CR 704.5j: "Alice keeps Test Legend Hero (legend rule)." and the other copy goes to the graveyard', () => {
    const s0 = mpScenario({ defs: [HERO], seed: 'fu1-d', zones: { p1: { battlefield: ['Test Legend Hero'], hand: ['Test Legend Hero'] } } });
    const first = s0.zones.battlefield.find((id) => s0.objects[id]!.defId === 'Test Legend Hero')!;
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Legend Hero', 'hand', 'p1') } as never);
    for (let i = 0; i < 20 && s.pending && !s.result; i++) {
      const p = s.pending as { kind: string; options?: string[] };
      if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); }
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
      else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [first] } as never);
      else throw new Error(`unexpected ${p.kind}`);
    }
    expect(texts(s)).toContain('Alice keeps Test Legend Hero (legend rule).');
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Test Legend Hero')).toEqual([first]);
  });
});
