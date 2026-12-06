/**
 * The bot with creature lands and utility lands:
 *  - "{1}: This land becomes a 2/2 creature until end of turn" (Mutavault, Inkmoth Nexus; CR 205.1b, 611.2a) is used before combat on its own turn when the
 *    animated land attacks safely, paid with its other lands so it stays untapped to attack (CR 302.6, 508.1a), and the land attacks;
 *  - not at the end of the opponent's turn, where the creature does nothing before it stops being one (CR 514.2), and not twice in a turn;
 *  - not into a blocker that would kill it for nothing, nor with mana the spell in hand needs;
 *  - in the opponent's declare attackers step it is animated to block an attacker it kills and survives, not one that kills it for nothing (CR 509.1a);
 *  - Inkmoth Nexus attacks for poison (CR 702.90b);
 *  - "Target creature can't be blocked this turn" (Rogue's Passage, CR 509.1b) is used before its own attack on a creature a blocker would stop, which then
 *    attacks, and not at the end of the opponent's turn.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction, explainPriority } from '../src/index';

const land = (name: string, oracle_text: string): CardDef => compileCard({ name, layout: 'normal', type_line: 'Land', mana_cost: '', oracle_text, colors: [], keywords: [] } as unknown as OracleCard);
const MUTAVAULT = land('Mutavault', "{T}: Add {C}.\n{1}: This land becomes a 2/2 creature with all creature types until end of turn. It's still a land.");
const INKMOTH = land('Inkmoth Nexus', "{T}: Add {C}.\n{1}: This land becomes a 1/1 Phyrexian Blinkmoth artifact creature with flying and infect until end of turn. It's still a land.");
const PASSAGE = land("Rogue's Passage", "{T}: Add {C}.\n{4}, {T}: Target creature can't be blocked this turn.");
const defs = [MUTAVAULT, INKMOTH, PASSAGE];

type Script = { p1Attacks?: (s: GameState) => string[] };

/** Play to `until`: the bot (p2) makes every decision of its own; p1 passes, attacks with the creatures `p1Attacks` names, and never blocks. */
function play(s: GameState, until: (s: GameState) => boolean, script: Script = {}): { s: GameState; log: string[] } {
  const log: string[] = [];
  for (let n = 0; n < 300 && s.pending && !until(s); n++) {
    const d = s.pending;
    if (d.player === 'p2') {
      const v = viewFor(s, 'p2');
      const a = chooseAction(v, d, 'seed');
      if (a.type === 'activate') log.push(`${s.turn.number}/${s.turn.step} activate ${s.defs[s.objects[a.source]!.defId]?.name}`);
      if (a.type === 'answer' && a.answer.kind === 'declareAttackers') log.push(...a.answer.attacks.map((x) => `attack ${s.defs[s.objects[x.attacker]!.defId]?.name}`));
      if (a.type === 'answer' && a.answer.kind === 'declareBlockers') log.push(...a.answer.blocks.map((x) => `block ${s.defs[s.objects[x.blocker]!.defId]?.name}`));
      s = act(s, a);
    } else if (d.kind === 'declareAttackers') {
      const ids = script.p1Attacks?.(s) ?? [];
      s = act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareAttackers', attacks: ids.map((attacker) => ({ attacker, defender: 'p2' })) } });
    } else if (d.kind === 'declareBlockers') {
      s = act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareBlockers', blocks: [] } });
    } else s = act(s, { type: 'pass', player: d.player });
  }
  return { s, log };
}

const afterTurn = (n: number) => (s: GameState): boolean => s.turn.number > n;
const p1 = (s: GameState) => s.players.find((p) => p.id === 'p1')!;
const named = (s: GameState, name: string, who: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === who && s.defs[s.objects[id]!.defId]?.name === name);

describe('a creature land is animated to attack on the bot\'s turn', () => {
  it('Mutavault and two Plains against an empty board: animated once, paid with a Plains, it attacks for 2', () => {
    const { s, log } = play(scenario(['Plains'], { defs, stops: AI_STOPS, p2: { battlefield: ['Mutavault', 'Plains', 'Plains'] } }), afterTurn(2));
    expect(log.filter((l) => /activate Mutavault/.test(l))).toEqual(['2/main1 activate Mutavault']);
    expect(log).toContain('attack Mutavault');
    expect(p1(s).life).toBe(18);
  });

  it('Inkmoth Nexus attacks for a poison counter', () => {
    const { s, log } = play(scenario(['Plains'], { defs, stops: AI_STOPS, p2: { battlefield: ['Inkmoth Nexus', 'Plains'] } }), afterTurn(2));
    expect(log).toContain('attack Inkmoth Nexus');
    expect(p1(s).poison).toBe(1);
  });

  it('Inkmoth Nexus at the opponent\'s nine poison counters: the attack wins', () => {
    let s0 = scenario(['Plains', 'Colossal Dreadmaw'], { defs, stops: AI_STOPS, p1: { battlefield: ['Colossal Dreadmaw'] }, p2: { battlefield: ['Inkmoth Nexus', 'Plains'] } });
    s0 = { ...s0, players: s0.players.map((p) => (p.id === 'p1' ? { ...p, poison: 9 } : p)) };
    const { s, log } = play(s0, (x) => afterTurn(2)(x) || x.result !== null);
    expect(log).toContain('attack Inkmoth Nexus');
    expect(s.result?.winner).toBe('p2');
  });

  it('nothing is animated at the end of the opponent\'s turn', () => {
    const { log } = play(scenario(['Plains'], { defs, stops: AI_STOPS, p2: { battlefield: ['Mutavault', 'Inkmoth Nexus', 'Plains', 'Plains'] } }), (s) => s.turn.number === 2);
    expect(log).toEqual([]);
  });

  it('Mutavault against an untapped Colossal Dreadmaw stays a land', () => {
    const { log } = play(scenario(['Plains', 'Colossal Dreadmaw'], { defs, stops: AI_STOPS, p1: { battlefield: ['Colossal Dreadmaw'] }, p2: { battlefield: ['Mutavault', 'Plains', 'Plains'] } }), afterTurn(2));
    expect(log.some((l) => /Mutavault/.test(l))).toBe(false);
  });

  it('with Serra Angel in hand and exactly five lands, the Angel is cast and Mutavault is not animated', () => {
    const { s, log } = play(scenario(['Plains', 'Serra Angel'], { defs, stops: AI_STOPS, p2: { battlefield: ['Mutavault', 'Plains', 'Plains', 'Plains'], hand: ['Serra Angel', 'Plains'] } }), afterTurn(2));
    expect(log.some((l) => /activate Mutavault/.test(l))).toBe(false);
    expect(named(s, 'Serra Angel', 'p2').length).toBe(1);
  });
});

describe('a creature land is animated to block', () => {
  const blocking = (attacker: string): string[] => {
    const s0 = scenario(['Plains', attacker], { defs, stops: AI_STOPS, p1: { battlefield: [attacker] }, p2: { battlefield: ['Mutavault', 'Plains'] } });
    return play(s0, (s) => s.turn.number > 1 || s.turn.step === 'end', { p1Attacks: (s) => named(s, attacker, 'p1') }).log;
  };

  it('Raging Goblin (1/1) attacks; Mutavault and a Plains: animated in the declare attackers step, it blocks and kills it', () => {
    expect(blocking('Raging Goblin')).toEqual(['1/declareAttackers activate Mutavault', 'block Mutavault']);
  });

  it('Hill Giant (3/3) attacks: Mutavault would die for nothing, so it stays a land', () => {
    expect(blocking('Hill Giant')).toEqual([]);
  });
});

describe("Rogue's Passage", () => {
  const board = () => scenario(['Plains', 'Hill Giant', 'Colossal Dreadmaw'], { defs, stops: AI_STOPS, p1: { battlefield: ['Colossal Dreadmaw'] }, p2: { battlefield: ["Rogue's Passage", 'Plains', 'Plains', 'Plains', 'Plains', 'Hill Giant'] } });

  it('not used at the end of the opponent\'s turn', () => {
    const { log } = play(board(), (s) => s.turn.number === 2);
    expect(log).toEqual([]);
  });

  it('before its attack, on the Hill Giant the Dreadmaw would block, and the Giant attacks', () => {
    const { s, log } = play(board(), afterTurn(2));
    expect(log).toEqual(["2/main1 activate Rogue's Passage", 'attack Hill Giant']);
    expect(p1(s).life).toBe(17);
  });

  it('not used when nothing could block the attacker anyway', () => {
    const s0 = scenario(['Plains', 'Hill Giant'], { defs, stops: AI_STOPS, p2: { battlefield: ["Rogue's Passage", 'Plains', 'Plains', 'Plains', 'Plains', 'Hill Giant'] } });
    const v = viewFor(play(s0, (s) => s.turn.number === 2 && s.turn.step === 'main1' && s.pending?.player === 'p2').s, 'p2');
    expect(explainPriority(v, 'seed').some((x) => /Rogue's Passage/.test(x.label))).toBe(false);
  });
});
