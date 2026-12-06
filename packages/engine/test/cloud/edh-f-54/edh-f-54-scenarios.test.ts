/**
 * Commander group F, part 4, round edh-f-54 (2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the cards' wordings, design 6.10), three-player games, each with its negative cases. CR cites from memory (unverified and no network in this session); Scryfall
 * rulings could not be fetched.
 *
 *   CR 205.3m, 608.2d, 508.1d           "Creatures of the creature type of your choice attack this turn if able."                                                   (Walking Desecration)
 *   CR 603.7, 603.3d, 603.7c, 120.3     "Until end of turn, whenever a Salamander deals combat damage to a player, it deals that much damage to target creature that player controls." (The Sea Devils)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const handSize = (s: GameState, p: PlayerId): number => (s.zones.hand[p] ?? []).length;
const inZone = (s: GameState, zone: 'hand' | 'graveyard', p: PlayerId, name: string): boolean => (s.zones[zone][p] ?? []).some((id) => s.defs[s.objects[id]!.defId]!.name === name);

interface Picks { targets?: TargetChoice[]; yes?: boolean[]; objects?: ObjectId[] }
/** Answer the decisions in front of us until a player has priority; `yes` answers the yes/no questions in the order they are asked (then yes). What was asked is logged in `asked`. */
function settle(s0: GameState, p: Picks = {}, asked: string[] = []): GameState {
  let s = s0;
  const yes = [...(p.yes ?? [])];
  for (let guard = 0; s.pending && guard < 40; guard++) {
    const d = s.pending;
    if (d.kind === 'priority' || d.kind === 'declareAttackers' || d.kind === 'declareBlockers') break;
    asked.push(`${d.kind}:${d.player}`);
    if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: p.targets ?? [] });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: yes.length > 0 ? yes.shift()! : true });
    else if (d.kind === 'chooseObjects') { asked.push(`options:${[...d.options].sort().join(',')}`); s = answer(s, { kind: 'chooseObjects', ids: p.objects ?? d.options.slice(0, d.min) }); }
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((i) => i.id) });
    else break;
  }
  return s;
}
function resolveAll(s0: GameState, p: Picks = {}, asked: string[] = []): GameState {
  let s = settle(s0, p, asked);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 40; guard++) s = settle(pass(s), p, asked);
  return s;
}
const castNow = (s: GameState, name: string, p: Picks = {}, asked: string[] = []): GameState => resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), p, asked);
import { legalActions } from '../../../src/index';

const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const TITAN = card('Test Titan', 'Creature — Giant', '', { pt: ['6', '6'] });
const NEWT = card('Test Newt', 'Creature — Salamander', '', { pt: ['2', '2'] });
const GOBLIN = card('Test Goblin', 'Creature — Goblin', '', { pt: ['1', '1'] });

/** Pass until p1 is asked to declare attackers (turn 1). */
function toAttack(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; guard < 60 && s.pending?.kind !== 'declareAttackers'; guard++) s = settle(pass(s));
  if (s.pending?.kind !== 'declareAttackers') throw new Error(`no attack declaration: ${s.turn.step} ${s.pending?.kind}`);
  return s;
}

/** After the attack declaration: nobody blocks, everyone passes; stops when p1 is asked for targets (returned as is) or the second main phase is reached. */
function throughCombat(s0: GameState): GameState {
  let s = s0;
  for (let g = 0; g < 60 && s.turn.step !== 'main2'; g++) {
    const d = s.pending!;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (d.kind === 'chooseTargets') break;
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((i) => i.id) });
    else s = settle(s);
  }
  return s;
}
const dmg = (s: GameState, id: ObjectId): number => s.objects[id]?.damage ?? 0;

// ---- The Sea Devils ---------------------------------------------------------------------------------------------------------------------------------------------

describe('CR 603.7, 603.3d, 603.7c: "Until end of turn, whenever a Salamander deals combat damage to a player, it deals that much damage to target creature that player controls."', () => {
  const TIDE = card('Test Tide', 'Sorcery', 'Until end of turn, whenever a Salamander deals combat damage to a player, it deals that much damage to target creature that player controls.');
  const start = (): GameState => mpScenario({ players: 3, defs: [TIDE, BEAR, TITAN, NEWT], zones: { p1: { hand: ['Test Tide'], battlefield: ['Test Newt', 'Test Newt', 'Test Bear'] }, p2: { battlefield: ['Test Bear', 'Test Titan'] }, p3: { battlefield: ['Test Bear'] } } });
  it('is automated, and the target is the delayed trigger\'s own (chosen when it triggers), a creature of the player its event damaged', () => {
    expect(full(TIDE)).toBe(true);
    expect(JSON.stringify(TIDE.faces)).toContain('"targets":[{"id":"t0","kind":"object","min":1,"max":1,"text":"target creature that player controls","filter":{"types":["Creature"],"controller":{"ref":"event","role":"recipient"}}}]');
  });
  it('no target is asked as the spell is cast; when a Salamander hits a player, only that player\'s creatures can be chosen and the Salamander deals that much damage to the chosen one', () => {
    const s0 = start();
    const asked: string[] = [];
    let s = castNow(s0, 'Test Tide', {}, asked);
    expect(asked.filter((a) => a.startsWith('chooseTargets'))).toEqual([]);
    s = toAttack(s);
    const newt = on(s, 'Test Newt', 'p1')[0]!;
    s = throughCombat(answer(s, { kind: 'declareAttackers', attacks: [{ attacker: newt, defender: 'p2' }] }));
    expect(s.pending?.kind).toBe('chooseTargets');
    const d = s.pending as { objects: ObjectId[]; player: PlayerId };
    expect(d.player).toBe('p1');
    expect([...d.objects].sort()).toEqual([...on(s, 'Test Bear', 'p2'), ...on(s, 'Test Titan', 'p2')].sort());
    const titan = on(s, 'Test Titan', 'p2')[0]!;
    s = resolveAll(answer(s, { kind: 'chooseTargets', targets: [obj(titan)] }));
    expect(dmg(s, titan)).toBe(2);
    expect(life(s, 'p2')).toBe(life(s0, 'p2') - 2);
    expect(on(s, 'Test Bear', 'p3').length).toBe(1);
  });
  it('two Salamanders hitting two players: one trigger each, each with a creature of the player it hit', () => {
    const s0 = start();
    let s = toAttack(castNow(s0, 'Test Tide'));
    const [n1, n2] = on(s, 'Test Newt', 'p1');
    s = throughCombat(answer(s, { kind: 'declareAttackers', attacks: [{ attacker: n1!, defender: 'p2' }, { attacker: n2!, defender: 'p3' }] }));
    const seen: string[] = [];
    for (let g = 0; g < 6 && s.turn.step !== 'main2'; g++) {
      if (s.pending?.kind === 'chooseTargets') {
        const objects = (s.pending as { objects: ObjectId[] }).objects;
        const who = new Set(objects.map((id) => s.objects[id]!.controller));
        expect(who.size).toBe(1);
        seen.push([...who][0]!);
        s = answer(s, { kind: 'chooseTargets', targets: [obj(objects.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Bear')!)] });
      } else s = throughCombat(s);
    }
    expect(seen.sort()).toEqual(['p2', 'p3']);
    expect(on(s, 'Test Bear', 'p2')).toEqual([]);
    expect(on(s, 'Test Bear', 'p3')).toEqual([]);
    expect(on(s, 'Test Titan', 'p2').length).toBe(1);
  });
  it('a creature that is no Salamander hitting a player, and the spell not cast, trigger nothing (the negative cases)', () => {
    const s0 = start();
    let s = toAttack(castNow(s0, 'Test Tide'));
    s = throughCombat(answer(s, { kind: 'declareAttackers', attacks: [{ attacker: on(s, 'Test Bear', 'p1')[0]!, defender: 'p2' }] }));
    expect(s.turn.step).toBe('main2');
    expect(life(s, 'p2')).toBe(life(s0, 'p2') - 2);
    let t = toAttack(s0);
    t = throughCombat(answer(t, { kind: 'declareAttackers', attacks: [{ attacker: on(t, 'Test Newt', 'p1')[0]!, defender: 'p2' }] }));
    expect(t.turn.step).toBe('main2');
    expect(dmg(t, on(t, 'Test Titan', 'p2')[0]!)).toBe(0);
  });
});

// ---- Walking Desecration ----------------------------------------------------------------------------------------------------------------------------------------

describe('CR 205.3m, 608.2d, 508.1d: "{0}: Creatures of the creature type of your choice attack this turn if able."', () => {
  const ZEALOT = card('Test Zealot', 'Creature — Zombie', '{0}: Creatures of the creature type of your choice attack this turn if able.', { pt: ['1', '1'] });
  const start = (): GameState => mpScenario({ players: 3, defs: [ZEALOT, BEAR, GOBLIN], zones: { p1: { battlefield: ['Test Zealot', 'Test Goblin', 'Test Bear'] }, p2: { battlefield: ['Test Goblin'] }, p3: { battlefield: ['Test Bear'] } } });
  /** Activate it naming `type`; the state at p1's attack declaration. */
  const named = (type: string): GameState => {
    let s = start();
    s = act(s, legalActions(s, 'p1').find((x) => x.kind === 'activate')!.action as never);
    for (let g = 0; g < 10 && s.pending?.kind !== 'chooseName'; g++) s = pass(s);
    expect(s.pending?.kind).toBe('chooseName');
    expect((s.pending as { player: PlayerId }).player).toBe('p1');
    return toAttack(answer(s, { kind: 'chooseName', name: type }));
  };
  it('is automated', () => expect(full(ZEALOT)).toBe(true));
  it('the type is chosen as the ability resolves; your creature of that type must attack: declaring no attack, or an attack without it, is refused', () => {
    const s = named('Goblin');
    const goblin = on(s, 'Test Goblin', 'p1')[0]!, bear = on(s, 'Test Bear', 'p1')[0]!;
    expect(() => answer(s, { kind: 'declareAttackers', attacks: [] })).toThrow();
    expect(() => answer(s, { kind: 'declareAttackers', attacks: [{ attacker: bear, defender: 'p2' }] })).toThrow();
    const t = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: goblin, defender: 'p3' }] });
    expect(t.objects[goblin]!.tapped).toBe(true);
  });
  it('creatures of other types need not attack, and with a type none of your creatures has nothing must (the negative cases)', () => {
    const s = named('Goblin');
    const goblin = on(s, 'Test Goblin', 'p1')[0]!;
    const t = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: goblin, defender: 'p2' }] });
    expect(t.objects[on(t, 'Test Bear', 'p1')[0]!]!.tapped).toBe(false);
    const u = named('Elf');
    expect(() => answer(u, { kind: 'declareAttackers', attacks: [] })).not.toThrow();
  });
  it('without the ability nothing must attack', () => {
    const s = toAttack(start());
    expect(() => answer(s, { kind: 'declareAttackers', attacks: [] })).not.toThrow();
  });
});
