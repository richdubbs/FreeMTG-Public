/**
 * Log noise: lines that repeat each other or say what nothing reads.
 *  - CR 700.13: "X commits a crime." only when something in the game cares about that player's crimes (a permanent, a spell or ability on the stack, a card in
 *    the command zone or a graveyard, a delayed trigger); the crime is still an event and still recorded.
 *  - CR 120.3a: damage dealt to a player is its own line and the life loss it causes keeps its "loses N life (damage from ...)" line, which the life-changes
 *    summary under each player reads; a loss changed by a replacement keeps its own line.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard, type TargetChoice } from '../../src/index';
import { act, answer, find, passBoth, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost = '{0}', pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const SHOCK = card('Test Shock', 'Instant', 'Test Shock deals 3 damage to any target.');
const SNEAK = card('Test Sneak', 'Creature — Elf', 'Whenever you commit a crime, you gain 1 life.', '{0}', ['1', '1']);
const WATCH = card('Test Watch', 'Creature — Elf', 'Whenever an opponent commits a crime, you gain 1 life.', '{0}', ['1', '1']);
const MINER = card('Test Miner', 'Creature — Zombie', 'Whenever you commit a crime, you may pay {B}. If you do, return this card from your graveyard to the battlefield.', '{B}', ['2', '2']);
const DOUBLE = card('Test Double', 'Enchantment', 'If an opponent would lose life during your turn, they lose twice that much life instead.');
const DEFS = [SHOCK, SNEAK, WATCH, MINER, DOUBLE];

function drive(s0: GameState, targets: TargetChoice[][]): GameState {
  let s = s0;
  const q = [...targets];
  for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
    const p = s.pending;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: q.shift() ?? [] });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
function shockP2(s0: GameState): GameState {
  let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Shock', 'hand', 'p1') }), [[{ kind: 'player', id: 'p2' }]]);
  for (let i = 0; i < 8 && s.zones.stack.length > 0; i++) s = drive(passBoth(s), []);
  return s;
}
const texts = (s: GameState): string[] => s.log.map((e) => e.text);
const crimeLines = (s: GameState): string[] => texts(s).filter((t) => /^\w+ commits a crime\.$/.test(t));

describe('log noise: crimes', () => {
  it('no crime line when nothing in the game cares about crimes', () => {
    const s = shockP2(scenario([], { defs: DEFS, p1: { hand: ['Test Shock'] } }));
    expect(crimeLines(s)).toEqual([]);
    expect(s.history.some((h) => JSON.stringify(h).includes('commitCrime'))).toBe(true); // still an event the turn's history records
  });

  it('the line when a permanent cares about that player\'s crimes ("whenever you" of the criminal, "whenever an opponent" of the other player)', () => {
    expect(crimeLines(shockP2(scenario([], { defs: DEFS, p1: { hand: ['Test Shock'], battlefield: ['Test Sneak'] } })))).toEqual(['Alice commits a crime.']);
    expect(crimeLines(shockP2(scenario([], { defs: DEFS, p1: { hand: ['Test Shock'] }, p2: { battlefield: ['Test Watch'] } })))).toEqual(['Alice commits a crime.']);
  });

  it('no line when what cares watches the other player\'s crimes', () => {
    expect(crimeLines(shockP2(scenario([], { defs: DEFS, p1: { hand: ['Test Shock'] }, p2: { battlefield: ['Test Sneak'] } })))).toEqual([]);
    expect(crimeLines(shockP2(scenario([], { defs: DEFS, p1: { hand: ['Test Shock'], battlefield: ['Test Watch'] } })))).toEqual([]);
  });

  it('a card in its owner\'s graveyard that cares counts too', () => {
    expect(crimeLines(shockP2(scenario([], { defs: DEFS, p1: { hand: ['Test Shock'], graveyard: ['Test Miner'] } })))).toEqual(['Alice commits a crime.']);
  });
});

describe('log noise: damage to a player and the life it loses', () => {
  it('"Test Shock deals 3 damage to Bob." and the loss line the life-changes summary reads', () => {
    const s = shockP2(scenario([], { defs: DEFS, p1: { hand: ['Test Shock'] } }));
    expect(texts(s)).toContain('Test Shock deals 3 damage to Bob.');
    expect(texts(s)).toContain('Bob loses 3 life (damage from Test Shock). Life: 17.');
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(17);
  });

  it('a loss changed by a replacement keeps its own line', () => {
    const s = shockP2(scenario([], { defs: DEFS, p1: { hand: ['Test Shock'], battlefield: ['Test Double'] } }));
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(14);
    expect(texts(s).some((t) => /^Bob loses 6 life \(damage from Test Shock\)\. Life: 14\.$/.test(t))).toBe(true);
    expect(texts(s)).toContain('Test Shock deals 3 damage to Bob.');
  });
});
