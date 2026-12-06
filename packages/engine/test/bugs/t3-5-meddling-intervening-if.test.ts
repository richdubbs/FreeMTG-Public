/**
 * T3-5 (CR 603.4, 603.7, cites from memory, unverified): "At the beginning of each of that player's upkeeps, if that card is exiled, ...": an intervening
 * "if": once the card left exile the delayed trigger does not trigger any more (nothing goes on the stack at later upkeeps).
 * Helpers as in c4-9-meddling-once.test.ts:
 * Bug C4-9: Ertai's Meddling: "the player puts it onto the stack as a copy of the original spell": the exiled card itself goes onto the stack (with the
 * original spell's choices), so it happens once, and a permanent spell becomes that card on the battlefield, not a token (CR 707.10, 608.2h, 400.7).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';

const card = (name: string, type: string, text: string, cost = '{0}', pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
const MEDDLE = card("Ertai's Meddling", 'Instant', "X can't be 0.\nTarget spell's controller exiles it with X delay counters on it.\nAt the beginning of each of that player's upkeeps, if that card is exiled, remove a delay counter from it. If the card has no delay counters on it, the player puts it onto the stack as a copy of the original spell.", '{X}{U}');
const GAIN = card('Test Gain', 'Sorcery', 'You gain 5 life.');
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const MYO = card('Test Myo', 'Creature — Spirit', 'When this creature enters, if you cast it from your hand, you gain 5 life.', '{0}', ['1', '1']);
const SPENT = card('Test Spent', 'Sorcery', 'You gain life equal to the amount of mana spent to cast this spell.', '{3}');
const ZAP = card('Test Zap', 'Instant', 'Test Zap deals 3 damage to any target.');
const LAND = card('Test Land', 'Land', '{T}: Add {U}.');
const LIB = Array(20).fill('Test Land') as string[];
const life = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;

function run(s0: GameState, stop: (s: GameState) => boolean, target?: () => string): GameState {
  let s = s0;
  for (let i = 0; i < 2000 && !stop(s) && s.pending; i++) {
    const p = s.pending;
    if (p.kind === 'priority') s = act(s, { type: 'pass', player: p.player });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: 1 } as DecisionAnswer);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets' && target) s = answer(s, { kind: 'chooseTargets', targets: [{ kind: target() === 'p1' || target() === 'p2' ? 'player' : 'object', id: target() }] } as never);
    else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] } as never);
    else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] } as never);
    else break;
  }
  return s;
}

function meddled(name: string, lands = 0, target?: (s: GameState) => string): GameState {
  const s0 = scenario([], { defs: [MEDDLE, GAIN, BEAR, MYO, SPENT, ZAP, LAND], p1: { hand: [name], battlefield: Array(lands).fill('Test Land') as string[], library: LIB }, p2: { hand: ["Ertai's Meddling"], battlefield: ['Test Land', 'Test Land', 'Test Land'], library: LIB } });
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
  s = run(s, (t) => t.pending?.kind === 'priority' && t.pending.player === 'p2', target ? () => target(s0) : undefined);
  const spell = s.zones.stack[0]!;
  s = act(s, { type: 'cast', player: 'p2', card: find(s, "Ertai's Meddling", 'hand', 'p2') });
  s = run(s, (t) => t.zones.exile.some((id) => t.objects[id]!.defId === name), () => spell);
  expect(s.zones.exile.some((id) => s.objects[id]!.defId === name)).toBe(true);
  return s;
}

describe("Ertai's Meddling's delayed trigger checks \"if that card is exiled\" as it would trigger (CR 603.4)", () => {
  it('after the card came back from exile, later upkeeps trigger nothing', () => {
    let s = meddled('Test Gain');
    const triggers = (t: GameState): number => t.log.filter((l) => /A delayed triggered ability of Ertai's Meddling triggers/.test((l as { text?: string }).text ?? String(l))).length;
    s = run(s, (t) => t.turn.number >= 5 && t.turn.step === 'main1');
    expect(s.zones.exile.some((id) => s.objects[id]!.defId === 'Test Gain')).toBe(false);
    const once = triggers(s);
    expect(once).toBe(1);
    s = run(s, (t) => t.turn.number >= 13 && t.turn.step === 'main1');
    expect(s.turn.number).toBeGreaterThanOrEqual(13);
    expect(triggers(s)).toBe(once);
  });
  it('while the card is exiled with counters left, each upkeep still triggers (a counter comes off)', () => {
    let s = meddled('Test Gain');
    const card = s.zones.exile.find((id) => s.objects[id]!.defId === 'Test Gain')!;
    s.objects[card]!.counters = { delay: 3 };
    s = run(s, (t) => t.turn.number >= 3 && t.turn.step === 'main1');
    expect(s.objects[card]?.counters.delay).toBe(2);
  });
});
