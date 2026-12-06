/**
 * Boast (CR 702.142a, 508.8, 117.3a; cites from memory, unverified): with the default stops (own turn: main 1, declare blockers, main 2), after the active
 * player attacks with a creature whose boast ability they can activate and pay for, the game stops for them in the declare attackers step, before blockers
 * are declared (Goldmaw Champion's "tap target creature" keeps a creature from blocking only then). Without a boast to use, the step is passed as before.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, DEFAULT_STOPS, legalActions, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { answer, find, pass, scenario } from '../m3/scenario';

const STOPS = { ...DEFAULT_STOPS, fullControl: false };
function card(name: string, cost: string, type: string, text: string, pt: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: ['W'], keywords: ['Boast'], power: pt[0], toughness: pt[1] } as OracleCard);
}
const DEFS = [
  card('Goldmaw Champion', '{2}{W}', 'Creature — Dwarf Warrior', 'Boast — {1}{W}: Tap target creature. (Activate only if this creature attacked this turn and only once each turn.)', ['2', '3']),
  card('Usher of the Fallen', '{W}', 'Creature — Spirit Warrior', 'Boast — {1}{W}: Create a 1/1 white Human Warrior creature token. (Activate only if this creature attacked this turn and only once each turn.)', ['2', '1']),
];

function attackWith(name: string, lands: number): GameState {
  let s: GameState = scenario(['Plains', 'Grizzly Bears'], {
    stops: STOPS, defs: DEFS,
    p1: { battlefield: [...Array<string>(lands).fill('Plains'), { name, since: -1 }] },
    p2: { battlefield: [{ name: 'Grizzly Bears', since: -1 }] },
  });
  for (let i = 0; i < 40 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
  expect(s.pending?.kind).toBe('declareAttackers');
  return answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, name, 'battlefield', 'p1'), defender: 'p2' }] } as never);
}
const boastOffered = (s: GameState): boolean => legalActions(s, 'p1').some((a) => a.action.type === 'activate' && /Boast|Tap target creature/i.test(a.label));

describe('boast: the game stops for the attacker in the declare attackers step', () => {
  it('Goldmaw Champion attacked and {1}{W} is available: priority in declare attackers, boast offered', () => {
    const s = attackWith('Goldmaw Champion', 2);
    expect(s.turn.step).toBe('declareAttackers');
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p1' });
    expect(boastOffered(s)).toBe(true);
  });
  it('Usher of the Fallen without the mana for its boast: the step is passed as before', () => {
    const s = attackWith('Usher of the Fallen', 0);
    expect(s.turn.step === 'declareAttackers' && s.pending?.kind === 'priority' && s.pending.player === 'p1').toBe(false);
  });
  it('a creature without boast: the step is passed as before', () => {
    const s = attackWith('Grizzly Bears', 2);
    expect(s.turn.step === 'declareAttackers' && s.pending?.kind === 'priority' && s.pending.player === 'p1').toBe(false);
  });
});
