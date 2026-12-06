/**
 * The bot with Vehicles, Mounts and Rooms:
 *  - a Vehicle that came under its control this turn is not crewed before combat: crewed, it is a summoning-sick creature that can't attack (CR 302.6,
 *    702.122a), so the crew would only keep its own attackers home;
 *  - nor one the opponent's untapped blockers would kill for nothing: it would stay home and its crew would sit tapped through the opponent's turn,
 *    unless the attack with it is lethal;
 *  - nor one whose crew would leave too few blockers home for the opponent's next attack, and a crewed Vehicle is never counted as a blocker for that
 *    attack: it is a creature only until end of turn (CR 702.122a);
 *  - a Mount is saddled with a summoning-sick creature only when it will attack: saddled and kept home, the creature sat tapped for nothing (CR 702.171a);
 *  - an attacker whose own attack trigger may cost it life (Caustic Bronco unsaddled: the revealed card's mana value) stays home when that loss would put
 *    it within reach of the opponent's creatures (CR 603.2, 702.171b);
 *  - it unlocks a Room's locked door, a special action, when that door is worth casting (CR 709.5e, 709.5h, 116.2m).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction, explainPriority } from '../src/index';

/** Pass (and declare no attack) until p2's first main phase of turn 2. */
function toP2Main(s: GameState): GameState {
  while (!(s.turn.number === 2 && s.turn.step === 'main1' && s.pending?.player === 'p2')) {
    const d = s.pending!;
    s = act(s, d.kind === 'declareAttackers' ? { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } } : { type: 'pass', player: d.player });
  }
  return s;
}

/** Pass until p2's declare-attackers decision of turn 2. */
function toP2Attack(s: GameState): GameState {
  while (!(s.turn.number === 2 && s.pending?.kind === 'declareAttackers')) {
    const d = s.pending!;
    s = act(s, d.kind === 'declareAttackers' ? { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } } : { type: 'pass', player: d.player });
  }
  return s;
}

const labels = (s: GameState): string[] => explainPriority(viewFor(s, 'p2'), 'seed').map((x) => x.label);

describe('a Vehicle that entered this turn is not crewed to attack', () => {
  it("Smuggler's Buggy that came under the bot's control this turn: no crew, the Hill Giants attack", () => {
    const s = toP2Main(scenario(['Grizzly Bears', 'Hill Giant', "Smuggler's Buggy"], { stops: AI_STOPS, life: 30, p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: [{ name: "Smuggler's Buggy", since: 2 }, 'Hill Giant', 'Hill Giant'] } }));
    expect(labels(s).some((l) => /Crew/.test(l))).toBe(false);
  });

  it("the same Buggy under the bot's control since an earlier turn is crewed", () => {
    const s = toP2Main(scenario(['Grizzly Bears', 'Hill Giant', "Smuggler's Buggy"], { stops: AI_STOPS, life: 30, p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ["Smuggler's Buggy", 'Hill Giant', 'Hill Giant'] } }));
    expect(labels(s).some((l) => /Crew/.test(l))).toBe(true);
  });
});

describe('a Vehicle a blocker would kill is not crewed', () => {
  const oppLife = (s: GameState, life: number): GameState => ({ ...s, players: s.players.map((p) => (p.id === 'p1' ? { ...p, life } : p)) });

  it("Smuggler's Buggy against two untapped Colossal Dreadmaws: no crew, the Hill Giant stays untapped", () => {
    const s = toP2Main(scenario(['Hill Giant', "Smuggler's Buggy", 'Colossal Dreadmaw'], { stops: AI_STOPS, life: 30, p1: { battlefield: ['Colossal Dreadmaw', 'Colossal Dreadmaw'] }, p2: { battlefield: ["Smuggler's Buggy", 'Hill Giant'] } }));
    expect(labels(s).some((l) => /Crew/.test(l))).toBe(false);
  });

  it('the same board with the opponent at 3 and two Hill Giants: the attack is lethal, so it crews', () => {
    const s = toP2Main(oppLife(scenario(['Hill Giant', "Smuggler's Buggy", 'Colossal Dreadmaw'], { stops: AI_STOPS, life: 30, p1: { battlefield: ['Colossal Dreadmaw'] }, p2: { battlefield: ["Smuggler's Buggy", 'Hill Giant', 'Hill Giant'] } }), 3));
    expect(labels(s).some((l) => /Crew/.test(l))).toBe(true);
  });
});

describe('crewing leaves enough blockers home', () => {
  // the bot at `life` with Smuggler's Buggy and two Hill Giants; the opponent's three Grizzly Bears are tapped now and attack next turn
  const start = (life: number): GameState => {
    const s = scenario(['Grizzly Bears', 'Hill Giant', "Smuggler's Buggy"], { stops: AI_STOPS, p1: { battlefield: [{ name: 'Grizzly Bears', tapped: true }, { name: 'Grizzly Bears', tapped: true }, { name: 'Grizzly Bears', tapped: true }] }, p2: { battlefield: ["Smuggler's Buggy", 'Hill Giant', 'Hill Giant'] } });
    return toP2Main({ ...s, players: s.players.map((p) => (p.id === 'p2' ? { ...p, life } : p)) });
  };

  it('at 5 life it crews with one Hill Giant and attacks with the Buggy, keeping the other Giant home (not the Buggy, which cannot block next turn)', () => {
    let s = start(5);
    for (let i = 0; i < 40 && s.pending?.kind !== 'declareAttackers'; i++) s = act(s, chooseAction(viewFor(s, 'p2'), s.pending!, 'seed'));
    const d = s.pending!;
    const a = chooseAction(viewFor(s, 'p2'), d, 'seed');
    const attackers = a.type === 'answer' && a.answer.kind === 'declareAttackers' ? a.answer.attacks.map((x) => s.objects[x.attacker]!.defId) : [];
    expect(attackers).toEqual(["Smuggler's Buggy"]);
  });

  it('at 3 life it does not crew: one Giant home would leave two Bears unblocked', () => {
    expect(labels(start(3)).some((l) => /Crew/.test(l))).toBe(false);
  });
});

describe('a Mount is saddled only to attack', () => {
  it('Caustic Bronco against an untapped Colossal Dreadmaw: no saddle with the new Hill Giant', () => {
    const s = toP2Main(scenario(['Caustic Bronco', 'Hill Giant', 'Colossal Dreadmaw'], { stops: AI_STOPS, p1: { battlefield: ['Colossal Dreadmaw'] }, p2: { battlefield: ['Caustic Bronco', { name: 'Hill Giant', since: 2 }] } }));
    expect(labels(s).some((l) => /Saddle/.test(l))).toBe(false);
  });

  it('Calamity, Galloping Inferno with nothing to block it: saddled with the new Hill Giant', () => {
    const s = toP2Main(scenario(['Calamity, Galloping Inferno', 'Hill Giant', 'Grizzly Bears'], { stops: AI_STOPS, p1: { battlefield: [{ name: 'Grizzly Bears', tapped: true }] }, p2: { battlefield: ['Calamity, Galloping Inferno', { name: 'Hill Giant', since: 2 }] } }));
    expect(labels(s).some((l) => /Saddle/.test(l))).toBe(true);
  });
});

describe('an attacker whose own trigger costs the bot life', () => {
  const attacks = (life: number, oppLife = 20): string[] => {
    let s = scenario(['Caustic Bronco', 'Colossal Dreadmaw', 'Grizzly Bears'], { stops: AI_STOPS, p1: { battlefield: [{ name: 'Grizzly Bears', tapped: true }, { name: 'Grizzly Bears', tapped: true }] }, p2: { battlefield: ['Caustic Bronco'], hand: ['Colossal Dreadmaw'] } });
    s = { ...s, players: s.players.map((p) => (p.id === 'p2' ? { ...p, life } : { ...p, life: oppLife })) };
    s = toP2Attack(s);
    const v = viewFor(s, 'p2');
    const a = chooseAction(v, v.pending!, 'seed');
    return a.type === 'answer' && a.answer.kind === 'declareAttackers' ? a.answer.attacks.map((x) => x.attacker) : [];
  };

  it('unsaddled Caustic Bronco stays home at 9 life when a 6-mana-value reveal would leave 3 against 4 power', () => {
    expect(attacks(9)).toEqual([]);
  });

  it('it attacks at 20 life', () => {
    expect(attacks(20).length).toBe(1);
  });

  it('it attacks at 9 life when its hit is lethal (the opponent at 2)', () => {
    expect(attacks(9, 2).length).toBe(1);
  });
});

describe('the bot unlocks a Room door', () => {
  const ROOM: CardDef = compileCard({
    name: 'Test Funeral // Test Hall', layout: 'split', type_line: 'Enchantment — Room // Enchantment — Room', mana_cost: '{2}{B} // {6}{B}{B}', colors: ['B'],
    card_faces: [
      { name: 'Test Funeral', type_line: 'Enchantment — Room', mana_cost: '{2}{B}', oracle_text: 'Whenever a creature you control dies, each opponent loses 1 life and you gain 1 life.' },
      { name: 'Test Hall', type_line: 'Enchantment — Room', mana_cost: '{6}{B}{B}', oracle_text: 'When you unlock this door, return all creature cards from your graveyard to the battlefield.' },
    ],
  } as unknown as OracleCard);

  it('Test Hall locked, eight Swamps open, creature cards in the graveyard: the bot unlocks it', () => {
    let s = scenario(['Swamp', 'Hill Giant', 'Colossal Dreadmaw'], { defs: [ROOM], stops: AI_STOPS, p2: { battlefield: [ROOM.name, ...Array(8).fill('Swamp')], graveyard: ['Hill Giant', 'Colossal Dreadmaw'] } });
    const room = find(s, ROOM.name, 'battlefield', 'p2');
    s = { ...s, objects: { ...s.objects, [room]: { ...s.objects[room]!, unlocked: [0] } } } as GameState;
    s = toP2Main(s);
    expect(legalActions(s, 'p2').some((a) => a.action.type === 'special' && a.action.kind === 'unlock')).toBe(true);
    for (let i = 0; i < 20 && s.turn.number === 2 && s.turn.step === 'main1' && !(s.objects[room]!.unlocked ?? []).includes(1); i++) {
      const d = s.pending!;
      if (d.player !== 'p2') { s = act(s, { type: 'pass', player: d.player }); continue; }
      const v = viewFor(s, 'p2');
      s = act(s, chooseAction(v, d, 'seed'));
    }
    expect(s.objects[room]!.unlocked ?? []).toContain(1);
  });

  it('the same door with no creature card in the graveyard is left locked', () => {
    let s = scenario(['Swamp'], { defs: [ROOM], stops: AI_STOPS, p2: { battlefield: [ROOM.name, ...Array(8).fill('Swamp')] } });
    const room = find(s, ROOM.name, 'battlefield', 'p2');
    s = { ...s, objects: { ...s.objects, [room]: { ...s.objects[room]!, unlocked: [0] } } } as GameState;
    s = toP2Main(s);
    expect(labels(s).find((l) => /Unlock/.test(l))).toBeUndefined();
  });
});

describe('the saddle question', () => {
  it('cites CR 702.171a, not the crew rule', () => {
    let s = toP2Main(scenario(['Caustic Bronco', 'Hill Giant'], { stops: AI_STOPS, p2: { battlefield: ['Caustic Bronco', 'Hill Giant', 'Hill Giant'] } }));
    const saddle = legalActions(s, 'p2').find((a) => a.action.type === 'activate' && /Saddle/.test(a.label))!;
    expect(saddle).toBeDefined();
    s = act(s, saddle.action);
    const rules = (s.pending as { rules?: string[] } | null)?.rules ?? [];
    expect(rules).toContain('CR 702.171a');
    expect(rules).not.toContain('CR 702.122a');
  });
});

describe('a vigilant or flying attacker is not tapped to crew a ground Vehicle', () => {
  // the bot with Smuggler's Buggy (5/5, crew 2) against an untapped Grizzly Bears
  const start = (mine: string[]): GameState => toP2Main(scenario(['Grizzly Bears', "Smuggler's Buggy", 'Serra Angel'], { stops: AI_STOPS, life: 30, p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ["Smuggler's Buggy", ...mine] } }));

  it('Serra Angel alone: no crew (it attacks for 4 in the air and still blocks), the Angel attacks', () => {
    expect(labels(start(['Serra Angel'])).some((l) => /Crew/.test(l))).toBe(false);
  });

  it('Serra Angel and Grizzly Bears: the Bears crew, and the Angel attacks beside the Buggy', () => {
    let s = start(['Serra Angel', 'Grizzly Bears']);
    for (let i = 0; i < 40 && s.pending?.kind !== 'declareAttackers'; i++) s = act(s, chooseAction(viewFor(s, s.pending!.player), s.pending!, 'seed'));
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    expect(s.objects[bears]!.tapped).toBe(true);
    const a = chooseAction(viewFor(s, 'p2'), s.pending!, 'seed');
    const attackers = a.type === 'answer' && a.answer.kind === 'declareAttackers' ? a.answer.attacks.map((x) => s.objects[x.attacker]!.defId).sort() : [];
    expect(attackers).toEqual(['Serra Angel', "Smuggler's Buggy"]);
  });
});
