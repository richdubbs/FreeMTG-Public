/**
 * Unleash (CR 702.98a): "You may have this creature enter with a +1/+1 counter on it. It can't block as long as it has a +1/+1 counter on it." The question
 * asked as the creature enters names unleash and says what the counter costs, and cites unleash's rule (not riot's, CR 702.136a, which shares the body).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, castAuto, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, pt: [string, string], cost: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], power: pt[0], toughness: pt[1] } as OracleCard);
}
const CACKLER = card('Rakdos Cackler', 'Creature — Devil', 'Unleash (You may have this creature enter with a +1/+1 counter on it. It can\'t block as long as it has a +1/+1 counter on it.)', ['1', '1'], '{B/R}');
const RIOT = card('Test Rioter', 'Creature — Goblin', 'Riot (This creature enters with your choice of a +1/+1 counter or haste.)', ['2', '1'], '{1}{R}');

const resolveTop = (s: GameState): GameState => { for (let i = 0; i < 4 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; i++) s = pass(s); return s; };

describe('unleash: the question as the creature enters', () => {
  it('CR 702.98a: says it is unleash and that the creature cannot block while it has the counter', () => {
    let s = scenario(['Swamp'], { defs: [CACKLER], p1: { hand: ['Rakdos Cackler'], battlefield: ['Swamp'] } });
    s = resolveTop(castAuto(s, 'Rakdos Cackler'));
    const d = s.pending as { kind: string; prompt: string; options: { id: string; label: string }[]; rules: string[] };
    expect(d.kind).toBe('chooseOption');
    expect(d.prompt).toBe("Unleash: Rakdos Cackler may enter with a +1/+1 counter on it. It can't block as long as it has a +1/+1 counter on it.");
    expect(d.options.map((o) => o.label)).toEqual(['a +1/+1 counter', 'no counter']);
    expect(d.rules).toContain('CR 702.98a');
    expect(d.rules).not.toContain('CR 702.136a');
    s = answer(s, { kind: 'chooseOption', ids: ['0'] } as never);
    s = resolveTop(s);
    expect(s.objects[find(s, 'Rakdos Cackler', 'battlefield')]!.counters['+1/+1']).toBe(1);
    expect(s.log.some((l) => l.text === 'Rakdos Cackler enters with a +1/+1 counter (the choice of Alice).')).toBe(true);
  });
  it('CR 702.136a: riot keeps its own question', () => {
    let s = scenario(['Mountain'], { defs: [RIOT], p1: { hand: ['Test Rioter'], battlefield: ['Mountain', 'Mountain'] } });
    s = resolveTop(castAuto(s, 'Test Rioter'));
    const d = s.pending as { kind: string; prompt: string; rules: string[] };
    expect(d.prompt).toBe('As Test Rioter enters, choose one.');
    expect(d.rules).toContain('CR 702.136a');
  });
  it('CR 702.136a: the choice is logged once, not again as a second "enters with" line', () => {
    for (const [id, said, again] of [['1', 'Test Rioter enters with haste (the choice of Alice).', 'Test Rioter enters with Haste.'], ['0', 'Test Rioter enters with a +1/+1 counter (the choice of Alice).', 'Test Rioter enters with 1 +1/+1 counter on it.']] as const) {
      let s = scenario(['Mountain'], { defs: [RIOT], p1: { hand: ['Test Rioter'], battlefield: ['Mountain', 'Mountain'] } });
      s = resolveTop(castAuto(s, 'Test Rioter'));
      s = resolveTop(answer(s, { kind: 'chooseOption', ids: [id] } as never));
      const lines = s.log.map((l) => l.text);
      expect(lines).toContain(said);
      expect(lines).not.toContain(again);
    }
  });
});

