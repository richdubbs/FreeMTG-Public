/**
 * The "blocks:" log line names which creature of one name was blocked when a player attacks with two of the same name (CR 509.1): "Wall of Wood blocks
 * Ingenious Infiltrator (#1)", as the attack line and the damage lines number them. Before, both blocks read "blocks Ingenious Infiltrator".
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, findAll, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, pt: [string, string], cost: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], power: pt[0], toughness: pt[1] } as OracleCard);
}
const BEARS = card('Grizzly Bears', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
const WALL = card('Wall of Wood', 'Creature — Wall', 'Defender', ['0', '3'], '{G}');
const lines = (s: GameState): string[] => s.log.map((l) => l.text);

function toBlocks(two: boolean): { s: GameState; bears: string[]; walls: string[] } {
  let s = scenario([], { p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: two ? ['Wall of Wood', 'Wall of Wood'] : ['Wall of Wood', 'Grizzly Bears'] }, defs: [BEARS, WALL] });
  for (let i = 0; i < 60 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
  const bears = findAll(s, 'Grizzly Bears', 'battlefield', 'p1');
  s = answer(s, { kind: 'declareAttackers', attacks: bears.map((attacker) => ({ attacker, defender: 'p2' })) } as DecisionAnswer);
  for (let i = 0; i < 20 && s.pending?.kind !== 'declareBlockers'; i++) s = pass(s);
  return { s, bears, walls: findAll(s, 'Wall of Wood', 'battlefield', 'p2') };
}

describe('the block line says which of two attackers of one name is blocked', () => {
  it('CR 509.1: one wall blocks the second of two Grizzly Bears', () => {
    const { s: s0, bears, walls } = toBlocks(false);
    const s = answer(s0, { kind: 'declareBlockers', blocks: [{ blocker: walls[0]!, attacker: bears[1]! }] } as DecisionAnswer);
    expect(lines(s)).toContain('Bob blocks: Wall of Wood blocks Grizzly Bears (Alice\'s, #2).');
  });
  it('CR 509.1: two walls of one name, each on one of two attackers of one name', () => {
    const { s: s0, bears, walls } = toBlocks(true);
    const s = answer(s0, { kind: 'declareBlockers', blocks: [{ blocker: walls[0]!, attacker: bears[0]! }, { blocker: walls[1]!, attacker: bears[1]! }] } as DecisionAnswer);
    expect(lines(s)).toContain('Bob blocks: Wall of Wood (#1) blocks Grizzly Bears (#1); Wall of Wood (#2) blocks Grizzly Bears (#2).');
  });
});
