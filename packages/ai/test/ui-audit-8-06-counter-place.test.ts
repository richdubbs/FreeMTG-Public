/**
 * Where the computer puts counters (CR 122.1a; cites from memory, unverified):
 *  - "put two +1/+1 counters on target creature": a creature that attacks (an evasive one ahead), not a wall or a Pacified creature;
 *  - "put a -1/-1 counter on target creature": the opponent's X/1 it kills;
 *  - modular (CR 702.43a): onto its own artifact creature;
 *  - graft (CR 702.58a): no counter moved onto the opponent's creature that enters; one moved onto its own;
 *  - "move a +1/+1 counter from target creature onto another target creature with the same controller" (Simic Guildmage): not spent shuffling the
 *    opponent's counters between the opponent's creatures.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

const sorcery = (name: string, text: string): CardDef => compileCard({ name, layout: 'normal', type_line: 'Sorcery', oracle_text: text, mana_cost: '{1}' } as never);
const defs = [sorcery('Test Growth', 'Put two +1/+1 counters on target creature.'), sorcery('Test Wither', 'Put a -1/-1 counter on target creature.')];

/** p1 (Alice) is the computer; Bob passes, never blocks, pays automatically. */
function step(s: GameState): GameState {
  const d = s.pending!;
  if (d.player === 'p2') {
    const answer = d.kind === 'declareBlockers' ? { kind: d.kind, blocks: [] } : d.kind === 'declareAttackers' ? { kind: d.kind, attacks: [] } : { kind: 'payCost', auto: true };
    return act(s, (d.kind === 'priority' ? { type: 'pass', player: 'p2' } : { type: 'answer', player: 'p2', decisionId: d.id, answer }) as never);
  }
  const v = viewFor(s, d.player);
  return act(s, chooseAction(v, v.pending!, 'seed') as never);
}
function until(s: GameState, done: (s: GameState) => boolean): GameState {
  s.players[0]!.stops = { ...AI_STOPS };
  for (let i = 0; i < 300 && s.pending && !done(s); i++) s = step(s);
  return s;
}
const endOfTurn = (s: GameState): boolean => s.turn.step === 'end';
const countersOn = (s: GameState, name: string, who: string): Record<string, number> => s.objects[find(s, name, 'battlefield', who)]!.counters as Record<string, number>;
const logs = (s: GameState): string[] => s.log.map((e) => e.text);

describe('where the computer puts counters', () => {
  it('+1/+1 counters go on its flyer, not on its Wall of Stone', () => {
    let s = scenario(['Forest', 'Wall of Stone', 'Grizzly Bears', 'Air Elemental', 'Hill Giant'], { defs, p1: { hand: ['Test Growth'], battlefield: ['Forest', 'Forest', 'Wall of Stone', 'Grizzly Bears', 'Air Elemental'] }, p2: { battlefield: ['Hill Giant'] } });
    s = until(s, endOfTurn);
    expect(logs(s)).toContain('Alice casts Test Growth targeting Air Elemental.');
    expect(countersOn(s, 'Wall of Stone', 'p1')['+1/+1'] ?? 0).toBe(0);
  });

  it('+1/+1 counters skip its Pacified creature', () => {
    let s = scenario(['Forest', 'Pacifism', 'Grizzly Bears', 'Llanowar Elves', 'Hill Giant'], { defs, p1: { hand: ['Test Growth'], battlefield: ['Forest', 'Forest', 'Grizzly Bears', 'Llanowar Elves'] }, p2: { hand: ['Pacifism'], battlefield: ['Hill Giant'] } });
    const aura = find(s, 'Pacifism', 'hand', 'p2');
    s.zones.hand.p2 = s.zones.hand.p2!.filter((id) => id !== aura);
    s.zones.battlefield.push(aura);
    s.objects[aura] = { ...s.objects[aura]!, zone: 'battlefield', attachedTo: find(s, 'Grizzly Bears', 'battlefield', 'p1') };
    s = until(s, endOfTurn);
    expect(logs(s)).toContain('Alice casts Test Growth targeting Llanowar Elves.');
  });

  it("a -1/-1 counter kills the opponent's X/1", () => {
    let s = scenario(['Forest', 'Grizzly Bears', 'Llanowar Elves', 'Hill Giant', 'Serra Angel'], { defs, p1: { hand: ['Test Wither'], battlefield: ['Forest', 'Forest', 'Grizzly Bears'] }, p2: { battlefield: ['Llanowar Elves', 'Hill Giant', 'Serra Angel'] } });
    s = until(s, endOfTurn);
    expect(logs(s)).toContain('Alice casts Test Wither targeting Llanowar Elves.');
  });

  it("modular puts its counters on its own artifact creature, not the opponent's", () => {
    let s = scenario(['Forest', 'Arcbound Tracker', 'Tetravus', 'Etched Slith'], { p1: { battlefield: ['Forest', { name: 'Arcbound Tracker', counters: { '+1/+1': 2 } }, 'Tetravus'] }, p2: { battlefield: ['Etched Slith'] } });
    s.objects[find(s, 'Arcbound Tracker', 'battlefield', 'p1')]!.damage = 2;
    s = until(s, endOfTurn);
    expect(countersOn(s, 'Tetravus', 'p1')['+1/+1']).toBe(2);
    expect(countersOn(s, 'Etched Slith', 'p2')['+1/+1'] ?? 0).toBe(0);
  });

  it("graft moves a counter onto its own creature that enters", () => {
    let s = scenario(['Forest', 'Plaxcaster Frogling', 'Grizzly Bears'], { p1: { battlefield: ['Forest', 'Forest', { name: 'Plaxcaster Frogling', counters: { '+1/+1': 3 } }], hand: ['Grizzly Bears'] } });
    s = until(s, endOfTurn);
    expect(countersOn(s, 'Grizzly Bears', 'p1')['+1/+1']).toBe(1);
  });

  it("graft moves no counter onto the opponent's creature that enters", () => {
    let s = scenario(['Forest', 'Plaxcaster Frogling', 'Grizzly Bears'], { p1: { battlefield: [{ name: 'Plaxcaster Frogling', counters: { '+1/+1': 3 } }] }, p2: { battlefield: ['Forest', 'Forest'], hand: ['Grizzly Bears'] } });
    s = until(s, (s) => s.turn.activePlayer === 'p2' && s.turn.step === 'main1' && s.pending?.player === 'p2' && s.pending.kind === 'priority');
    s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Grizzly Bears', 'hand', 'p2') } as never);
    s = until(s, (s) => s.zones.stack.length === 0 && s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Grizzly Bears'));
    s = until(s, (s) => s.zones.stack.length === 0 && s.pending?.kind === 'priority' && s.pending.player === 'p2');
    expect(logs(s).some((t) => /^(?:\w+'s )?Plaxcaster Frogling triggers/.test(t))).toBe(true);
    expect(countersOn(s, 'Grizzly Bears', 'p2')['+1/+1'] ?? 0).toBe(0);
    expect(countersOn(s, 'Plaxcaster Frogling', 'p1')['+1/+1']).toBe(3);
  });

  it("Simic Guildmage is not spent moving the opponent's counters between the opponent's creatures", () => {
    let s = scenario(['Forest', 'Simic Guildmage', 'Grizzly Bears', 'Air Elemental', 'Hill Giant'], { p1: { battlefield: [...Array(6).fill('Forest'), 'Simic Guildmage', 'Air Elemental'] }, p2: { battlefield: [{ name: 'Grizzly Bears', counters: { '+1/+1': 2 } }, 'Hill Giant'] } });
    s = until(s, endOfTurn);
    expect(logs(s).some((t) => /^Alice activates Simic Guildmage targeting (Grizzly Bears|Hill Giant), (Grizzly Bears|Hill Giant)/.test(t))).toBe(false);
  });
});
