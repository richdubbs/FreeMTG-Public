/**
 * The bot with a Spacecraft (station, CR 702.184, 722) does not tap its whole board into it:
 *  - before combat it taps only creatures that could not attack anyway (summoning sick), and attacks with the rest;
 *  - it stops at the next threshold (the weakest creature that reaches it) and never stations once the highest threshold is reached;
 *  - it keeps enough creatures untapped to block an opposing board that would otherwise be lethal;
 *  - it taps an attacker when that makes the Spacecraft a creature that attacks for more.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type Action, type CardDef, type GameState, type ObjectId, type OracleCard } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const SHIP = card('Test Cruiser', 'Artifact — Spacecraft', "Station (Tap another creature you control: Put charge counters equal to its power on this Spacecraft. Station only as a sorcery. It's an artifact creature at 7+.)\n3+ | Whenever this Spacecraft attacks, draw a card.\n7+ | Flying", ['5', '5'], '{3}');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}');
const OX = card('Test Ox', 'Creature — Ox', '', ['4', '4'], '{3}');
const GIANT = card('Test Giant', 'Creature — Giant', '', ['3', '3'], '{3}');
const DEFS = [SHIP, BEAR, OX, GIANT];
type Spec = string | { name: string; since?: number; counters?: Record<string, number> };

/** The bot (p2) plays its first main phase of turn 2 until it moves on: what it tapped for station, and the Spacecraft's counters then. */
function main1(p2: Spec[], p1: Spec[] = [], life = 20): { tapped: string[]; charge: number; s: GameState } {
  let s = scenario([], { stops: AI_STOPS, defs: DEFS, p1: { battlefield: p1 as never }, p2: { battlefield: p2 as never } });
  s = { ...s, players: s.players.map((p) => (p.id === 'p2' ? { ...p, life } : p)) };
  while (!(s.turn.number === 2 && s.turn.step === 'main1' && s.pending?.player === 'p2')) {
    const d = s.pending!;
    s = act(s, d.kind === 'declareAttackers' ? { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } } : { type: 'pass', player: d.player });
  }
  const tapped: string[] = [];
  for (let i = 0; i < 40 && s.pending?.player === 'p2' && s.turn.step === 'main1'; i++) {
    const v = viewFor(s, 'p2');
    const a: Action = chooseAction(v, v.pending!, 'seed');
    if (a.type === 'answer' && a.answer.kind === 'chooseObjects') tapped.push(...a.answer.ids.map((id: ObjectId) => s.defs[s.objects[id]!.defId]!.name));
    if (a.type === 'pass') break;
    s = act(s, a);
  }
  const ship = Object.values(s.objects).find((o) => s.defs[o.defId]?.name === 'Test Cruiser' && o.zone === 'battlefield')!;
  return { tapped, charge: ship.counters['charge'] ?? 0, s };
}

const sick = (name: string): Spec => ({ name, since: 2 });

describe('station before combat', () => {
  it('five Bears able to attack: none is tapped for station before combat', () => {
    const r = main1(['Test Cruiser', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Bear'], ['Test Bear']);
    expect(r.tapped).toEqual([]);
    expect(r.charge).toBe(0);
  });

  it('a summoning-sick Ox stations, the Bear that can attack does not', () => {
    const r = main1(['Test Cruiser', sick('Test Ox'), 'Test Bear']);
    expect(r.tapped).toEqual(['Test Ox']);
    expect(r.charge).toBe(4);
  });

  it('it stops at the next threshold: at 5 counters, of a sick Ox and a sick Bear only the Bear is tapped (5 + 2 = 7)', () => {
    const r = main1([{ name: 'Test Cruiser', counters: { charge: 5 } }, sick('Test Ox'), sick('Test Bear')]);
    expect(r.tapped).toEqual(['Test Bear']);
    expect(r.charge).toBe(7);
  });

  it('at its highest threshold it is not stationed at all', () => {
    const r = main1([{ name: 'Test Cruiser', counters: { charge: 7 } }, sick('Test Ox'), sick('Test Bear')]);
    expect(r.tapped).toEqual([]);
    expect(r.charge).toBe(7);
  });

  it('two Giants facing it at 6 life: one sick Bear stays untapped to block', () => {
    const r = main1(['Test Cruiser', sick('Test Bear'), sick('Test Bear')], ['Test Giant', 'Test Giant'], 6);
    expect(r.tapped).toEqual(['Test Bear']);
    expect(r.charge).toBe(2);
  });

  it('at 5 counters, one Bear able to attack is tapped: the Spacecraft becomes a 5/5 flier that can attack', () => {
    const r = main1([{ name: 'Test Cruiser', counters: { charge: 5 } }, 'Test Bear', 'Test Bear']);
    expect(r.tapped).toEqual(['Test Bear']);
    expect(r.charge).toBe(7);
  });
});

describe('station after combat', () => {
  it('Bears that stay home against an Ox station in the second main phase', () => {
    let s = main1(['Test Cruiser', 'Test Bear', 'Test Bear'], ['Test Ox']).s;
    for (let i = 0; i < 80 && s.pending && s.turn.number === 2; i++) {
      const d = s.pending;
      const v = viewFor(s, d.player);
      const a: Action = d.player === 'p2' ? chooseAction(v, v.pending!, 'seed')
        : d.kind === 'declareBlockers' ? { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareBlockers', blocks: [] } } : d.kind === 'priority' ? { type: 'pass', player: d.player } : chooseAction(v, v.pending!, 'seed');
      s = act(s, a);
    }
    const ship = Object.values(s.objects).find((o) => s.defs[o.defId]?.name === 'Test Cruiser')!;
    expect(ship.counters['charge']).toBe(4);
  });
});

describe('saddle (CR 702.171) is not repeated', () => {
  const MOUNT = card('Test Steed', 'Creature — Horse Mount', 'Whenever this creature attacks while saddled, draw a card.\nSaddle 1', ['3', '3'], '{2}');
  it('three summoning-sick Bears: the Steed is saddled once, two Bears stay untapped', () => {
    let s = scenario([], { stops: AI_STOPS, defs: [...DEFS, MOUNT], p2: { battlefield: ['Test Steed', sick('Test Bear'), sick('Test Bear'), sick('Test Bear')] as never } });
    while (!(s.turn.number === 2 && s.turn.step === 'main1' && s.pending?.player === 'p2')) {
      const d = s.pending!;
      s = act(s, d.kind === 'declareAttackers' ? { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } } : { type: 'pass', player: d.player });
    }
    for (let i = 0; i < 40 && s.pending?.player === 'p2' && s.turn.step === 'main1'; i++) {
      const v = viewFor(s, 'p2');
      const a: Action = chooseAction(v, v.pending!, 'seed');
      if (a.type === 'pass') break;
      s = act(s, a);
    }
    const bears = Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === 'Test Bear' && o.zone === 'battlefield');
    expect(bears.filter((o) => o.tapped).length).toBe(1);
  });
});
