/**
 * Tiered spells (CR 702.183a, 700.2h): the question that asks for the mode names each tier and shows its additional cost before its text,
 * so the player sees the price of each tier ("Thundara — {3} — Thunder Magic deals 4 damage to target creature.").
 * Saga chapter lines (CR 714.2b) show the printed em dash in the log and in the question that orders triggered abilities (CR 603.3b), not the parser's "--".
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, advanceTo, castAuto, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const THUNDER = card('Thunder Magic', 'Instant', 'Tiered (Choose one additional cost.)\n• Thunder — {0} — Thunder Magic deals 2 damage to target creature.\n• Thundara — {3} — Thunder Magic deals 4 damage to target creature.\n• Thundaga — {5}{R} — Thunder Magic deals 8 damage to target creature.', '{R}');
const SPREE = card('Test Spree Shot', 'Instant', 'Spree (Choose one or more additional costs.)\n+ {1} — Test Spree Shot deals 2 damage to target creature.\n+ {2} — You gain 3 life.', '{R}');
const BEAR = card('Test Bear', 'Creature — Bear', '', '{1}{G}', ['2', '2']);

const labels = (s: GameState): { label: string; disabled?: string }[] => (s.pending as { options: { label: string; disabled?: string }[] }).options;

describe('tiered modes show their names and costs', () => {
  it('CR 702.183a: Thunder Magic names each tier and its additional cost', () => {
    let s = scenario(['Mountain'], { defs: [THUNDER, BEAR], p1: { hand: ['Thunder Magic'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain'] }, p2: { battlefield: ['Test Bear'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Thunder Magic', 'hand', 'p1') });
    expect(s.pending?.kind).toBe('chooseOption');
    const opts = labels(s);
    expect(opts.map((o) => o.label)).toEqual([
      'Thunder — {0} — Thunder Magic deals 2 damage to target creature.',
      'Thundara — {3} — Thunder Magic deals 4 damage to target creature.',
      'Thundaga — {5}{R} — Thunder Magic deals 8 damage to target creature.',
    ]);
    expect(opts[2]!.disabled).toBeDefined();
  });
  it('CR 702.172a: a Spree mode keeps its text alone (the mode cards already show its "+ cost")', () => {
    let s = scenario(['Mountain'], { defs: [SPREE, BEAR], p1: { hand: ['Test Spree Shot'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain'] }, p2: { battlefield: ['Test Bear'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Spree Shot', 'hand', 'p1') });
    expect(s.pending?.kind).toBe('chooseOption');
    expect(labels(s).map((o) => o.label)).toEqual(['Test Spree Shot deals 2 damage to target creature.', 'You gain 3 life.']);
  });
});

const MOG = card('Test Mog Saga', 'Enchantment Creature — Saga Moogle', '(As this Saga enters and after your draw step, add a lore counter. Sacrifice after IV.)\nI, II, III, IV — Stampede! — Other creatures you control get +1/+0 until end of turn.', '{1}', ['3', '3']);

describe('saga chapter lines show the em dash', () => {
  it('CR 714.2b, 603.3b: the log line and the order question say "I, II —", never "--"', () => {
    let s = scenario(['History of Benalia', 'Plains'], { defs: [MOG], p1: { hand: ['History of Benalia', 'Test Mog Saga'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains'] } });
    s = pass(pass(castAuto(s, 'History of Benalia')));
    s = pass(pass(s));
    s = pass(pass(castAuto(s, 'Test Mog Saga')));
    s = pass(pass(s));
    const line = s.log.find((l) => /History of Benalia triggers/.test(l.text))!.text;
    expect(line).toContain('I, II — Create');
    expect(s.log.some((l) => / triggers.*--/.test(l.text))).toBe(false);
    s = advanceTo(s, 3, 'main1');
    for (let i = 0; i < 6 && s.pending?.kind !== 'order'; i++) s = pass(s);
    expect(s.pending?.kind).toBe('order');
    const items = (s.pending as { items: { label: string }[] }).items.map((x) => x.label);
    expect(items.some((l) => l.includes('I, II — Create'))).toBe(true);
    expect(items.some((l) => l.includes('I, II, III, IV — Other creatures'))).toBe(true);
    expect(items.every((l) => !l.includes('--'))).toBe(true);
  });
});

const IFRIT = card('Summon: G.F. Ifrit', 'Enchantment Creature — Saga Demon', '(As this Saga enters and after your draw step, add a lore counter. Sacrifice after IV.)\nI, II — You may discard a card. If you do, draw a card.\nIII, IV — Add {R}.', '{2}{R}', ['3', '2']);

describe('a "may" question on a saga chapter', () => {
  it('CR 714.2b, 608.2d: G.F. Ifrit asks "you may discard a card. Do you?", never "--"', () => {
    let s = scenario(['Mountain'], { defs: [IFRIT], p1: { hand: ['Summon: G.F. Ifrit', 'Mountain'], battlefield: ['Mountain', 'Mountain', 'Mountain'] } });
    s = pass(pass(castAuto(s, 'Summon: G.F. Ifrit')));
    for (let i = 0; i < 4 && (s.pending as { prompt?: string } | undefined)?.prompt?.includes('Do you?') !== true; i++) s = pass(s);
    expect((s.pending as { prompt: string }).prompt).toBe('Summon: G.F. Ifrit: you may discard a card. Do you? (I, II — You may discard a card. If you do, draw a card.)');
  });
});
