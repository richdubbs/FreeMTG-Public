/**
 * Commander group F, part 4, round edh-f-29 (2026-11-10): the round's reading played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the card's wording, design 6.10), three-player games, with its negative cases. CR cites from memory (unverified and no network in this session).
 *
 *   CR 602.5b, 506.2, 802.2, 802.2a  "{2}, {T}: Target creature gains vigilance until end of turn. Activate only during combat and only if defending player controls a snow land."  (Arcum's Sleigh)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { answer, findAll, pass, scenario } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);

const SLEIGH = card('Test Sleigh', 'Artifact', '{2}, {T}: Target creature gains vigilance until end of turn. Activate only during combat and only if defending player controls a snow land.');
const TUNDRA = card('Test Snow Field', 'Snow Land', '{T}: Add {C}.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const GUARD = card('Test Guard Post', 'Artifact', '{T}: Target creature gets +1/+1 until end of turn. Activate only during combat and only if defending player controls no snow lands.');
const defs = [SLEIGH, TUNDRA, BEAR, GUARD];
type Board = Partial<Record<PlayerId, string[]>>;
/** A three-player game (p1 active) with these permanents; p1 always has two Plains for the Sleigh's cost. */
const three = (b: Board): GameState => mpScenario({ players: 3, defs, zones: { p1: { battlefield: [...(b.p1 ?? []), 'Plains', 'Plains'] }, p2: { battlefield: b.p2 ?? [] }, p3: { battlefield: b.p3 ?? [] } } });
/** The same in a two-player game. */
const two = (b: Board): GameState => scenario([], { defs, p1: { battlefield: [...(b.p1 ?? []), 'Plains', 'Plains'] }, p2: { battlefield: b.p2 ?? [] } });
const can = (s: GameState, who: PlayerId, name: string): boolean => legalActions(s, who).some((a) => a.kind === 'activate' && a.object === on(s, name, who)[0]);
/** Pass until `who` has priority in the beginning of combat step of turn 1. */
function beginCombat(s0: GameState, who: PlayerId = 'p1'): GameState {
  let s = s0;
  for (let guard = 0; guard < 60 && !(s.turn.step === 'beginCombat' && s.pending?.kind === 'priority' && s.pending.player === who); guard++) s = pass(s);
  if (s.turn.step !== 'beginCombat') throw new Error(`not in the beginning of combat step: ${s.turn.step}`);
  return s;
}
/** p1 attacks these players with one Bear each; the state with `who`'s priority in the declare attackers step. */
function attacking(s0: GameState, defenders: PlayerId[], who: PlayerId = 'p1'): GameState {
  let s = s0;
  for (let guard = 0; guard < 60 && s.pending?.kind !== 'declareAttackers'; guard++) s = pass(s);
  const bears = on(s, 'Test Bear', 'p1');
  s = answer(s, { kind: 'declareAttackers', attacks: defenders.map((defender, i) => ({ attacker: bears[i]!, defender })) });
  for (let guard = 0; guard < 10 && !(s.pending?.kind === 'priority' && s.pending.player === who); guard++) s = pass(s);
  return s;
}

describe('CR 602.5b, 506.2, 802.2, 802.2a: "Activate only during combat and only if defending player controls a snow land." on an object that is not attacking', () => {
  it('is automated', () => expect(full(SLEIGH)).toBe(true));
  it('three players: every opponent of the active player is a defending player and the controller chooses one: a snow land of the player being attacked, or of the one who is not, is enough', () => {
    expect(can(attacking(three({ p1: ['Test Sleigh', 'Test Bear'], p2: ['Test Snow Field'] }), ['p2']), 'p1', 'Test Sleigh')).toBe(true);
    expect(can(attacking(three({ p1: ['Test Sleigh', 'Test Bear'], p2: ['Test Snow Field'] }), ['p3']), 'p1', 'Test Sleigh')).toBe(true);
  });
  it('in the beginning of combat step, before any attack, it can be activated too (three players and two players)', () => {
    expect(can(beginCombat(three({ p1: ['Test Sleigh', 'Test Bear'], p3: ['Test Snow Field'] })), 'p1', 'Test Sleigh')).toBe(true);
    expect(can(beginCombat(two({ p1: ['Test Sleigh', 'Test Bear'], p2: ['Test Snow Field'] })), 'p1', 'Test Sleigh')).toBe(true);
  });
  it('negative: no defending player controls a snow land (the active player\'s own snow land does not count): it cannot, in three players and in two', () => {
    expect(can(attacking(three({ p1: ['Test Sleigh', 'Test Bear', 'Test Snow Field'] }), ['p2']), 'p1', 'Test Sleigh')).toBe(false);
    expect(can(beginCombat(two({ p1: ['Test Sleigh', 'Test Bear', 'Test Snow Field'] })), 'p1', 'Test Sleigh')).toBe(false);
  });
  it('negative: outside combat it cannot, whoever controls a snow land', () => {
    const s = three({ p1: ['Test Sleigh', 'Test Bear'], p2: ['Test Snow Field'], p3: ['Test Snow Field'] });
    expect(s.turn.step).toBe('main1');
    expect(can(s, 'p1', 'Test Sleigh')).toBe(false);
  });
});

describe('CR 802.2a: the older negative form, "... only if defending player controls no snow lands", on an object that is not attacking (Kjeldoran Guard\'s wording)', () => {
  it('is automated', () => expect(full(GUARD)).toBe(true));
  it('two players: the nonactive player is the defending player: with a snow land of theirs it cannot, with none it can (as before this round)', () => {
    expect(can(beginCombat(two({ p1: ['Test Guard Post', 'Test Bear'], p2: ['Test Snow Field'] })), 'p1', 'Test Guard Post')).toBe(false);
    expect(can(beginCombat(two({ p1: ['Test Guard Post', 'Test Bear'] })), 'p1', 'Test Guard Post')).toBe(true);
  });
  it('three players: it can when SOME defending player controls no snow land: the attacked player has one, the other has none', () => {
    expect(can(attacking(three({ p1: ['Test Guard Post', 'Test Bear'], p2: ['Test Snow Field'] }), ['p2']), 'p1', 'Test Guard Post')).toBe(true);
  });
  it('three players, on defense: a defending player who controls a snow land may mean the other defending player, who controls none', () => {
    expect(can(attacking(three({ p1: ['Test Bear'], p2: ['Test Guard Post', 'Test Snow Field'] }), ['p2'], 'p2'), 'p2', 'Test Guard Post')).toBe(true);
  });
  it('negative, three players: every defending player controls a snow land: it cannot', () => {
    expect(can(attacking(three({ p1: ['Test Guard Post', 'Test Bear'], p2: ['Test Snow Field'], p3: ['Test Snow Field'] }), ['p2']), 'p1', 'Test Guard Post')).toBe(false);
  });
});
