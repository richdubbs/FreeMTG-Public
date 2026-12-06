/**
 * edh-j-20 (Commander group B/D, part 20): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, the
 * cards' wordings, design 6.10), in four-player games. CR cites are from memory unless marked: listed as unverified in the record.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

interface Script { targets?: ObjectId[][]; yes?: boolean[]; divisions?: number[][]; players?: PlayerId[][] }
function drive(s0: GameState, script: Script): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseTargets') { const pl = script.players?.shift(); s = answer(s, { kind: 'chooseTargets', targets: (pl ? pl.map((id) => ({ kind: 'player', id })) : (script.targets?.shift() ?? []).map((id) => ({ kind: 'object', id }))) as never }); }
    else if (p.kind === 'chooseDivision') s = answer(s, { kind: 'chooseDivision', amounts: script.divisions?.shift() ?? p.targets.map((_t, i) => (i === 0 ? p.total - (p.targets.length - 1) : 1)) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
const settle = (s0: GameState, script: Script = {}): GameState => { let s = drive(s0, script); for (let guard = 0; s.zones.stack.length > 0 && guard < 80; guard++) s = drive(pass(s), script); return s; };
const castFree = (s0: GameState, name: string, script: Script = {}, who: PlayerId = 'p1'): GameState => settle(act(s0, { type: 'cast', player: who, card: find(s0, name, 'hand', who) }), script);
const onBf = (s: GameState, id: ObjectId): boolean => s.zones.battlefield.includes(id);
const dmg = (s: GameState, id: ObjectId): number => s.objects[id]!.damage;
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;

// ---- Fight with Fire -------------------------------------------------------------------------------------------------------------------------------------------------
// Scryfall rulings (2018-04-27): "You choose how many targets Fight with Fire has and how the damage is divided as you put the spell onto the stack. Each target must receive at least 1
// damage if Fight with Fire is kicked." "If some of the targets are illegal targets as Fight with Fire tries to resolve, the original division of damage still applies and the damage
// that would have been dealt to the illegal targets is lost." "If Fight with Fire is kicked, it can target creatures, players, and planeswalkers." CR 702.33a, 601.2c-d, 614.15.
const PYRE = card('Test Pyre', 'Sorcery', 'Kicker {0}\nTest Pyre deals 5 damage to target creature. If this spell was kicked, it deals 10 damage divided as you choose among any number of targets instead.');
const OX = card('Test Ox', 'Creature — Ox', '', { pt: ['2', '12'] });
const BIRD = card('Test Bird', 'Creature — Bird', '', { pt: ['1', '3'] });
const WALL = card('Test Wall', 'Creature — Wall', '', { pt: ['0', '20'] });

describe('CR 702.33a, 601.2d, 614.15: "~ deals 5 damage to target creature. If ~ was kicked, it deals 10 damage divided as you choose among any number of targets instead."', () => {
  const defs = [PYRE, OX, BIRD, WALL];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Pyre'] }, p2: { battlefield: ['Test Ox', 'Test Bird'] }, p3: { battlefield: ['Test Wall'] } } });
  it('is automated', () => expect(full(PYRE)).toBe(true));
  it('not kicked: 5 damage to the one target creature and nothing else (the 10 is not dealt)', () => {
    const s0 = start();
    const [ox, bird, wall] = [find(s0, 'Test Ox', 'battlefield'), find(s0, 'Test Bird', 'battlefield'), find(s0, 'Test Wall', 'battlefield')];
    const s = castFree(s0, 'Test Pyre', { yes: [false], targets: [[ox]] });
    expect(dmg(s, ox)).toBe(5);
    expect(dmg(s, bird)).toBe(0);
    expect(dmg(s, wall)).toBe(0);
    expect(life(s, 'p2')).toBe(20);
  });
  it('kicked: the 10 is divided as announced among several targets (6 and 4); the single-creature 5 is not dealt as well', () => {
    const s0 = start();
    const [ox, bird, wall] = [find(s0, 'Test Ox', 'battlefield'), find(s0, 'Test Bird', 'battlefield'), find(s0, 'Test Wall', 'battlefield')];
    const s = castFree(s0, 'Test Pyre', { yes: [true], targets: [[ox, wall]], divisions: [[6, 4]] });
    expect(dmg(s, ox)).toBe(6);
    expect(dmg(s, wall)).toBe(4);
    expect(dmg(s, bird)).toBe(0);
  });
  it('kicked: a player can be a target and takes its share (ruling)', () => {
    const s0 = start();
    const ox = find(s0, 'Test Ox', 'battlefield');
    const s = castFree(s0, 'Test Pyre', { yes: [true], players: [['p3']], divisions: [[10]] });
    expect(life(s, 'p3')).toBe(10);
    expect(dmg(s, ox)).toBe(0);
  });
  it('kicked: a target that became illegal loses its share and the other target keeps its own (ruling)', () => {
    const s0 = start();
    const [ox, bird] = [find(s0, 'Test Ox', 'battlefield'), find(s0, 'Test Bird', 'battlefield')];
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Pyre', 'hand', 'p1') }), { yes: [true], targets: [[ox, bird]], divisions: [[7, 3]] });
    s = structuredClone(s);
    s.zones.battlefield = s.zones.battlefield.filter((id) => id !== bird);
    s = settle(s);
    expect(dmg(s, ox)).toBe(7);
  });
});
