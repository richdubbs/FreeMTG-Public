/**
 * Commander group F, part 4, round edh-f-24 (2026-11-10): the round's reading played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the card's wording, design 6.10), three-player games, with its negative cases. CR cites from memory (unverified and no network in this session).
 *
 *   CR 701.40a, 708.8, 510.2, 400.7  "Whenever a creature you control that was turned face up this turn deals combat damage to a player, draw a card."  (Kaust, Eyes of the Glade)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const handSize = (s: GameState, p: PlayerId): number => (s.zones.hand[p] ?? []).length;
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;

const SCOUT = card('Test Glade Scout', 'Legendary Creature — Dryad Detective', 'Whenever a creature you control that was turned face up this turn deals combat damage to a player, draw a card.\n{T}: Turn target face-down attacking creature you control face up.', ['1', '1']);
const LURKER = card('Test Lurker', 'Creature — Beast', '', ['4', '4']);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);

/** p1 controls the Scout, a face-down Lurker and a Bear; p2 controls the same trigger source and a Bear. */
function start(): GameState {
  return mpScenario({ players: 3, defs: [SCOUT, LURKER, BEAR], zones: { p1: { battlefield: ['Test Glade Scout', 'Test Lurker', 'Test Bear'] }, p2: { battlefield: ['Test Glade Scout'] } },
    setup: (s) => { const l = Object.values(s.objects).find((x) => s.defs[x.defId]?.name === 'Test Lurker')!; Object.assign(l, { faceDown: true, faceDownInfo: { by: 'morph', profile: 'plain' } }); } });
}
/** p1 attacks p2 with the Lurker and the Bear; `turnUp`: the Scout turns the Lurker face up in the declare attackers step. Returns the state at the end of combat and the cards p1 drew in combat. */
function combat(turnUp: boolean): { s: GameState; drawn: number } {
  let s = start();
  const lurker = Object.values(s.objects).find((x) => s.defs[x.defId]?.name === 'Test Lurker' && x.zone === 'battlefield')!.id;
  const bear = on(s, 'Test Bear', 'p1')[0]!;
  for (let guard = 0; guard < 60 && s.pending?.kind !== 'declareAttackers'; guard++) s = pass(s);
  s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: lurker, defender: 'p2' }, { attacker: bear, defender: 'p2' }] });
  const before = handSize(s, 'p1');
  if (turnUp) {
    const scout = on(s, 'Test Glade Scout', 'p1')[0]!;
    const a = legalActions(s, 'p1').find((x) => x.kind === 'activate' && x.object === scout)!;
    s = act(s, a.action as never);
    for (let guard = 0; guard < 20 && s.pending && s.pending.kind !== 'priority'; guard++) {
      const d = s.pending;
      if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: lurker }] });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else break;
    }
    for (let guard = 0; guard < 20 && s.zones.stack.length > 0; guard++) s = pass(s);
    expect(s.objects[lurker]!.faceDown ?? false).toBe(false);
  }
  for (let guard = 0; guard < 80 && !(s.turn.step === 'endCombat' && s.zones.stack.length === 0 && s.pending?.kind === 'priority'); guard++) {
    s = s.pending?.kind === 'declareBlockers' ? answer(s, { kind: 'declareBlockers', blocks: [] }) : pass(s);
  }
  return { s, drawn: handSize(s, 'p1') - before };
}

describe('CR 701.40a, 708.8, 510.2: "Whenever a creature you control that was turned face up this turn deals combat damage to a player, draw a card."', () => {
  it('is automated', () => expect(full(SCOUT)).toBe(true));
  it('the creature turned face up this turn deals combat damage: its controller draws ONE card (the Bear that was never face down draws none; the other player\'s copy does not trigger)', () => {
    const r = combat(true);
    expect(life(r.s, 'p2')).toBe(20 - 4 - 2);
    expect(r.drawn).toBe(1);
    expect(handSize(r.s, 'p2')).toBe(handSize(start(), 'p2'));
  });
  it('negative: left face down (a 2/2), it deals combat damage and nothing is drawn', () => {
    const r = combat(false);
    expect(life(r.s, 'p2')).toBe(20 - 2 - 2);
    expect(r.drawn).toBe(0);
  });
});
