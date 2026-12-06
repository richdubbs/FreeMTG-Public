/**
 * edh-j-12 (Commander lane edh-j): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and wordings, design 6.10).
 * Each test is named after the rule it checks, with its negative case. CR cites are from memory and listed as unverified in the record.
 *
 *   CR 406.3, 607.2a, 701.6a, 201.2   "Turn all cards exiled with ~ face up. Counter all spells with those names."
 *   CR 508.7                          "When ~ enters during the declare attackers step, for each attacking creature, you may reselect which player or permanent that creature is attacking."
 *   CR 608.2d, 119.3, 701.21a, 107.1  "Target opponent chooses a number. You may have that player lose that much life. If you don't, that player sacrifices all but that many permanents of their choice."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { answer, find, findAll, pass, scenario } from '../../m3/scenario';
import { declareAttackers, toDeclareAttackers, passUntil } from '../../m4/helpers';
import { activate, cast, drive, resolveAll, target } from '../../m5/cr-examples/helpers';
import { act } from '../../m5/helpers';

function mk(name: string, type: string, text: string, p?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(p ? { power: p[0], toughness: p[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const life = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;
const inGy = (s: GameState, p: 'p1' | 'p2', name: string): boolean => s.zones.graveyard[p]!.some((id) => s.objects[id]!.defId === name);

describe('CR 406.3, 607.2a, 701.6a, 201.2: "Turn all cards exiled with ~ face up. Counter all spells with those names."', () => {
  const THIEF = mk('Test Thief', 'Creature — Merfolk Rogue', 'Whenever ~ becomes tapped, exile the top two cards of target opponent\'s library face down.\nYou may look at cards exiled with ~.\n{U}, Sacrifice ~: Turn all cards exiled with ~ face up. Counter all spells with those names.', ['1', '1'], '{0}');
  const BOLT = mk('Test Bolt', 'Instant', 'Test Bolt deals 3 damage to target player.');
  const SHOCK = mk('Test Shock', 'Instant', 'Test Shock deals 2 damage to target player.');
  const WRATH = mk('Test Wrath', 'Instant', 'Test Wrath deals 4 damage to target player.');
  const DEFS = [THIEF, BOLT, SHOCK, WRATH];
  it('the synthetic Thief is automated', () => expect(full(THIEF), JSON.stringify(THIEF.automation)).toBe(true));
  it('fail closed: the counter sentence with no card list before it, or after another instruction, stays manual', () => {
    expect(full(mk('Test A', 'Instant', 'Counter all spells with those names.'))).toBe(false);
    expect(full(mk('Test B', 'Instant', 'Draw a card. Counter all spells with those names.'))).toBe(false);
  });

  /** p1 attacks with the Thief (it becomes tapped: two cards of p2's library are exiled face down), then, in the second main phase, p2 casts `cast2` and p1 answers with the Thief's ability. */
  function play(p2Library: string[], p2Hand: string[], p2Casts: string[], p1Hand: string[] = []): { s: GameState; exiled: string[]; before: GameState } {
    let s = scenario(['Island'], { defs: DEFS, p1: { battlefield: ['Test Thief', 'Island'], hand: p1Hand }, p2: { library: p2Library, hand: p2Hand } });
    const thief = find(s, 'Test Thief', 'battlefield');
    s = declareAttackers(toDeclareAttackers(s), [[thief]]);
    // the "becomes tapped" trigger chooses target opponent
    for (let i = 0; i < 12 && s.zones.stack.length === 0 && s.pending?.kind !== 'chooseTargets'; i++) s = s.pending?.kind === 'priority' ? pass(s) : s;
    if (s.pending?.kind === 'chooseTargets') s = answer(s, target('p2'));
    s = resolveAll(s);
    const exiledIds = s.zones.exile.filter((id) => s.objects[id]!.owner === 'p2');
    const exiled = exiledIds.map((id) => s.objects[id]!.defId);
    expect(exiledIds.every((id) => s.objects[id]!.faceDown === true), 'exiled face down').toBe(true);
    s = passUntil(s, (x) => x.turn.step === 'main2' && x.pending?.kind === 'priority', 'the second main phase', 80);
    // p2 casts its spells in p1's second main phase (full control: p2 has priority after p1 passes)
    for (const name of p2Casts) {
      s = pass(s);
      s = cast(s, name, [target('p1')], 'p2');
    }
    const before = s;
    return { s, exiled, before };
  }

  it('counters a spell with the name of an exiled card and turns the cards face up in exile', () => {
    const r = play(['Test Bolt', 'Test Shock'], ['Test Bolt'], ['Test Bolt']);
    expect(r.exiled.sort()).toEqual(['Test Bolt', 'Test Shock']);
    let s = r.s;
    const thief = find(s, 'Test Thief', 'battlefield');
    s = pass(s); // p2 (the caster) passes: p1 receives priority with the spell on the stack
    s = activate(s, thief, [], /Turn all cards/i);
    s = resolveAll(s);
    expect(s.zones.exile.filter((id) => s.objects[id]!.owner === 'p2').every((id) => s.objects[id]!.faceDown !== true), 'turned face up').toBe(true);
    expect(inGy(s, 'p2', 'Test Bolt'), 'the spell was countered').toBe(true);
    expect(life(s, 'p1')).toBe(20);
    expect(s.zones.battlefield.includes(thief), 'the Thief was sacrificed as a cost').toBe(false);
  });

  it('either exiled card names the spells to counter (two names)', () => {
    const r = play(['Test Bolt', 'Test Shock'], ['Test Shock'], ['Test Shock']);
    let s = r.s;
    s = pass(s);
    s = activate(s, find(s, 'Test Thief', 'battlefield'), [], /Turn all cards/i);
    s = resolveAll(s);
    expect(inGy(s, 'p2', 'Test Shock'), 'the second name counters too').toBe(true);
    expect(life(s, 'p1')).toBe(20);
  });
  it('every spell with the name is countered, whoever controls it (ruling 2008-04-01): your own too', () => {
    const r = play(['Test Bolt', 'Test Shock'], [], [], ['Test Bolt']);
    let s = r.s;
    s = cast(s, 'Test Bolt', [target('p2')]);
    s = activate(s, find(s, 'Test Thief', 'battlefield'), [], /Turn all cards/i);
    s = resolveAll(s);
    expect(inGy(s, 'p1', 'Test Bolt')).toBe(true);
    expect(life(s, 'p2'), 'only the Thief\'s combat damage: the Bolt was countered').toBe(19);
  });
  it('negative: a spell with another name resolves', () => {
    const r = play(['Test Bolt', 'Test Shock'], ['Test Wrath'], ['Test Wrath']);
    let s = r.s;
    const thief = find(s, 'Test Thief', 'battlefield');
    s = pass(s);
    s = activate(s, thief, [], /Turn all cards/i);
    s = resolveAll(s);
    expect(life(s, 'p1')).toBe(16);
  });
});

describe('CR 508.7: "When ~ enters during the declare attackers step, for each attacking creature, you may reselect which player or permanent that creature is attacking."', () => {
  const PLANETAR = mk('Test Windshaper', 'Creature — Angel', 'Flash\nFlying\nWhen ~ enters during the declare attackers step, for each attacking creature, you may reselect which player or permanent that creature is attacking.', ['2', '2']);
  const LEADER = mk('Test Raid Leader', 'Creature — Warrior', '', ['3', '3']);
  const SCOUT = mk('Test Raid Scout', 'Creature — Scout', '', ['1', '1']);
  const SAGE = mk('Test Wall Sage', 'Legendary Planeswalker — Sage', '+1: You gain 1 life.', undefined, '{2}');
  const DEFS = [PLANETAR, LEADER, SCOUT, SAGE];
  const attackWith = (ids: string[], defender = 'p2') => ({ kind: 'declareAttackers' as const, attacks: ids.map((attacker) => ({ attacker, defender })) });
  function run(s0: GameState, done: (s: GameState) => boolean): GameState {
    let s = s0;
    for (let i = 0; i < 200; i++) {
      if (done(s)) return s;
      if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (s.pending?.kind === 'priority') s = act(s, { type: 'pass', player: s.pending.player });
      else throw new Error(`a ${s.pending?.kind} decision is pending`);
    }
    throw new Error('never reached');
  }
  const defenderOf = (s: GameState, id: string): string | null | undefined => s.combat?.attackers.find((a) => a.id === id)?.defender;
  it('is automated; fail closed: without "may", or reselecting only players, stays manual', () => {
    expect(full(PLANETAR), JSON.stringify(PLANETAR.automation)).toBe(true);
    expect(full(mk('Test A', 'Creature — Angel', 'When ~ enters during the declare attackers step, for each attacking creature, reselect which player or permanent that creature is attacking.', ['2', '2']))).toBe(false);
    expect(full(mk('Test B', 'Creature — Angel', 'When ~ enters during the declare attackers step, for each attacking creature, you may reselect which player that creature is attacking.', ['2', '2']))).toBe(false);
    expect(full(mk('Test C', 'Creature — Angel', 'When ~ enters during the declare attackers step, for each creature, you may reselect which player or permanent that creature is attacking.', ['2', '2']))).toBe(false);
  });
  function setup(): { s: GameState; leader: string; scout: string; sage: string } {
    let s = scenario([], { defs: DEFS, p1: { battlefield: ['Test Raid Leader', 'Test Raid Scout'], hand: ['Test Windshaper'] }, p2: { battlefield: [{ name: 'Test Wall Sage', counters: { loyalty: 4 } }] } });
    const leader = find(s, 'Test Raid Leader', 'battlefield');
    const scout = find(s, 'Test Raid Scout', 'battlefield');
    const sage = find(s, 'Test Wall Sage', 'battlefield');
    s = run(s, (x) => x.pending?.kind === 'declareAttackers');
    s = drive(answer(s, attackWith([leader, scout])));
    return { s, leader, scout, sage };
  }
  /** Flash the Windshaper in during the declare attackers step; `picks` answer the reselect decision of each attacker in turn (null: keep). */
  function flashIn(s0: GameState, picks: (string | null)[]): GameState {
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Windshaper', 'hand', 'p1') }));
    s = pass(pass(s));
    s = pass(pass(s));
    // several attacking creatures are handled one at a time, in the order the controller of the ability picks (CR 608.2f): the offered order, the Raid Leader first
    if (s.pending?.kind === 'order') s = answer(s, { kind: 'order', ids: s.pending.items.map((x) => x.id) });
    for (const pick of picks) if (s.pending?.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: pick === null ? [] : [pick] });
    return s;
  }
  it('each attacking creature is offered in turn: one is moved onto the planeswalker, the other kept; the damage follows', () => {
    const { s: s0, leader, scout, sage } = setup();
    const s = flashIn(s0, [sage, null]);
    expect(s.turn.step).toBe('declareAttackers');
    expect(defenderOf(s, leader)).toBe(sage);
    expect(defenderOf(s, scout)).toBe('p2');
    const t = run(s, (x) => x.turn.step === 'main2' && x.pending?.kind === 'priority');
    expect(life(t, 'p2')).toBe(19); // the Scout's 1 damage; the Raid Leader's 3 went to the planeswalker
    expect(t.objects[sage]!.counters['loyalty']).toBe(1);
  });
  it('"you may": keeping every attacker as declared is allowed, and no attack trigger happens again', () => {
    const { s: s0, leader, scout } = setup();
    const s = flashIn(s0, [null, null]);
    expect(defenderOf(s, leader)).toBe('p2');
    expect(defenderOf(s, scout)).toBe('p2');
    expect(life(run(s, (x) => x.turn.step === 'main2' && x.pending?.kind === 'priority'), 'p2')).toBe(16);
  });
  it('the opponents\' attackers are reselected too, by you, among what their controller can attack (your side of the table)', () => {
    let s = scenario([], { defs: DEFS, p1: { battlefield: [{ name: 'Test Wall Sage', counters: { loyalty: 4 } }], hand: ['Test Windshaper'] }, p2: { battlefield: ['Test Raid Leader'] } });
    s = run(s, (x) => x.turn.activePlayer === 'p2' && x.pending?.kind === 'declareAttackers');
    const leader = find(s, 'Test Raid Leader', 'battlefield');
    const sage = find(s, 'Test Wall Sage', 'battlefield');
    s = drive(answer(s, { kind: 'declareAttackers', attacks: [{ attacker: leader, defender: 'p1' }] }));
    s = s.pending?.player === 'p1' ? s : pass(s);
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Windshaper', 'hand', 'p1') }));
    s = pass(pass(s));
    s = pass(pass(s));
    expect(s.pending?.kind).toBe('chooseOption');
    expect(s.pending?.player, 'the Windshaper\'s controller chooses').toBe('p1');
    s = answer(s, { kind: 'chooseOption', ids: [sage] });
    expect(defenderOf(s, leader)).toBe(sage);
  });
  it('during the main phase the trigger does not happen (the creature must enter during the declare attackers step)', () => {
    let s = scenario([], { defs: DEFS, p1: { battlefield: ['Test Raid Leader'], hand: ['Test Windshaper'] } });
    s = pass(pass(drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Windshaper', 'hand', 'p1') }))));
    expect(s.zones.stack).toHaveLength(0);
    expect(s.pending?.kind).toBe('priority');
  });
});
