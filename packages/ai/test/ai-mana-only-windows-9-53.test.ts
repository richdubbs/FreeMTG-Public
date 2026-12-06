/**
 * Auto-pass and a sacrifice outlet that is a mana ability (Ashnod's Altar, CR 605.1a): mana abilities never count as something to do on their own
 * (CR 605.3a), except an ability that sacrifices another permanent, which always counts when a fodder permanent is available so either seat can sacrifice a
 * creature in response to removal or before a borrowed creature returns.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type GameState, type OracleCard, type PlayerId } from '@openmtg/engine';
import { act, advanceTo, answer, castAuto, find, scenario } from '../../engine/test/m3/scenario';
import { Game } from '../../engine/src/core/game';
import { hasPriorityActions } from '../../engine/src/core/legal';
import { AI_STOPS, chooseAction } from '../src/index';

const card = (o: Partial<OracleCard> & { name: string; oracle_text: string; type_line: string }): ReturnType<typeof compileCard> =>
  compileCard({ layout: 'normal', mana_cost: '', colors: [], ...o } as OracleCard);
const ALTAR = card({ name: "Ashnod's Altar", mana_cost: '{3}', cmc: 3, type_line: 'Artifact', oracle_text: 'Sacrifice a creature: Add {C}{C}.' } as never);
const TREASURE_ROCK = card({ name: 'Lotus Petal', mana_cost: '{0}', cmc: 0, type_line: 'Artifact', oracle_text: '{T}, Sacrifice this artifact: Add one mana of any color.' } as never);
const TRAVELER = card({ name: 'Doomed Traveler', mana_cost: '{W}', cmc: 1, type_line: 'Creature — Human Soldier', colors: ['W'], power: '1', toughness: '1',
  oracle_text: 'When this creature dies, create a 1/1 white Spirit creature token with flying.' } as never);
const STP = card({ name: 'Swords to Plowshares', mana_cost: '{W}', cmc: 1, type_line: 'Instant', colors: ['W'],
  oracle_text: 'Exile target creature. Its controller gains life equal to its power.' } as never);
const TREASON = card({ name: 'Act of Treason', mana_cost: '{2}{R}', cmc: 3, type_line: 'Sorcery', colors: ['R'],
  oracle_text: 'Gain control of target creature until end of turn. Untap that creature. It gains haste until end of turn.' } as never);
const DEFS = [ALTAR, TREASURE_ROCK, TRAVELER, STP, TREASON];

const choice = (s: GameState, p: PlayerId) => { const v = viewFor(s, p); return chooseAction(v, v.pending!, 'x'); };
const computer = (s: GameState): GameState => { s.players[1]!.stops = { ...AI_STOPS, ownTurn: [...AI_STOPS.ownTurn], opponentTurn: [...AI_STOPS.opponentTurn] }; return s; };
const names = (s: GameState, p: PlayerId) => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => s.objects[id]!.defId.replace(/^token:(.*?) Token:.*$/, '$1'));

/** The human (p1) aims Swords to Plowshares at the computer's Doomed Traveler; then the computer plays and the human passes until the stack is empty. */
function exileTraveler(p2: string[]): GameState {
  let s = computer(scenario(['Plains'], { defs: DEFS, p1: { hand: ['Swords to Plowshares'], battlefield: ['Plains'] }, p2: { battlefield: p2 } }));
  const target = find(s, 'Doomed Traveler', 'battlefield', 'p2');
  s = castAuto(s, 'Swords to Plowshares', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] } as never] });
  for (let n = 0; n < 30 && s.pending && !s.result && (s.zones.stack.length > 0 || s.pending.player === 'p2'); n++) {
    const d = s.pending;
    if (d.player === 'p1') { s = act(s, { type: 'pass', player: 'p1' }); continue; }
    const a = choice(s, 'p2');
    if (a.type === 'pass' && s.zones.stack.length === 0) break;
    s = applyAction(s, a).state;
  }
  return s;
}

describe("the computer's mana outlet with nothing else to do (CR 605.3a, 117.3)", () => {
  it("Swords to Plowshares on Doomed Traveler beside Ashnod's Altar: the computer sacrifices it in response (Spirit made, the spell has no target)", () => {
    const s = exileTraveler(["Ashnod's Altar", 'Doomed Traveler']);
    expect(names(s, 'p2')).toContain('Spirit');
    expect(s.zones.exile).toHaveLength(0);
  });

  it('without the Altar the Traveler is exiled (nothing to answer with)', () => {
    const s = exileTraveler(['Doomed Traveler']);
    expect(names(s, 'p2')).not.toContain('Doomed Traveler');
    expect(names(s, 'p2')).not.toContain('Spirit');
  });

  it('an Altar with a creature counts as something to do even with default stops, while an Altar alone or a Lotus Petal (sacrifices only itself) does not', () => {
    const s = scenario(['Plains'], { defs: DEFS, p1: { battlefield: ["Ashnod's Altar", 'Doomed Traveler', 'Lotus Petal'] } });
    const g = new Game(s);
    s.players[0]!.stops = { ownTurn: ['main1'], opponentTurn: [], fullControl: false };
    expect(hasPriorityActions(g, 'p1')).toBe(true);
    const altarOnly = scenario(['Plains'], { defs: DEFS, p1: { battlefield: ["Ashnod's Altar"] } });
    altarOnly.players[0]!.stops = { ownTurn: ['main1'], opponentTurn: [], fullControl: false, manaOutlets: true };
    expect(hasPriorityActions(new Game(altarOnly), 'p1')).toBe(false);
    const petal = scenario(['Plains'], { defs: DEFS, p1: { battlefield: ['Lotus Petal', 'Doomed Traveler'] } });
    petal.players[0]!.stops = { ownTurn: ['main1'], opponentTurn: [], fullControl: false, manaOutlets: true };
    expect(hasPriorityActions(new Game(petal), 'p1')).toBe(false);
  });

  it("the computer's own turn: it borrows the human's Doomed Traveler with Act of Treason and sacrifices it to the Altar before it goes back", () => {
    let s = computer(scenario(['Mountain'], { defs: DEFS, p1: { battlefield: ['Doomed Traveler'] },
      p2: { hand: ['Act of Treason'], battlefield: ["Ashnod's Altar", 'Mountain', 'Mountain', 'Mountain'], library: ['Mountain', 'Mountain'] } }));
    s = advanceTo(s, 2, 'main1');
    for (let n = 0; n < 200 && s.pending && !s.result && s.turn.number === 2; n++) {
      const d = s.pending;
      if (d.player === 'p2') { s = applyAction(s, choice(s, 'p2')).state; continue; }
      s = d.kind === 'declareBlockers' ? answer(s, { kind: 'declareBlockers', blocks: [] }) : act(s, { type: 'pass', player: 'p1' });
    }
    expect(s.zones.graveyard.p1!.map((id) => s.objects[id]!.defId)).toContain('Doomed Traveler');
    expect(names(s, 'p2')).toContain('Spirit');
  });
});
