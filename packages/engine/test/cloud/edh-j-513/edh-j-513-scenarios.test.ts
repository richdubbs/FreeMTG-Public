/**
 * Commander lane edh-j, round edh-j-513: the Equipment-granted ability whose cost unattaches the Equipment and whose last sentence depends on what it was
 * attached to ("unattached from a Ninja"), played through the engine with a synthetic card (invented name), compiled by the game's default compiler.
 * CR cites: 701.3d, 118.3, 602.2 (unattach as a cost), 608.2h (last known information), 613.1b / 611.2a (a control change with no duration), 120.3 (damage).
 * Unverified from memory: the numbers of 608.2h and 611.2a.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, answer, find, legal, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.autoRatio === 1 && d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
function settle(s0: GameState, targets: { kind: 'player' | 'object'; id: string }[] = []): GameState {
  let s = s0;
  for (let guard = 0; guard < 20 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else break;
  }
  return s;
}
function resolve(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; guard < 20 && s.zones.stack.length > 0; guard++) s = pass(pass(s));
  return s;
}
const activatable = (s: GameState, source: ObjectId): { ability?: string }[] => legal(s, 'p1', 'activate').map((x) => x.action as { source?: string; ability?: string }).filter((x) => x.source === source);

const NINJA = card('Test Ninja', 'Creature — Human Ninja', '', ['2', '2']);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const OX = card('Test Ox', 'Creature — Ox', '', ['4', '4']);
const SHURIKEN = card('Test Shuriken', 'Artifact — Equipment', 'Equipped creature has "{T}, Unattach Test Shuriken: Test Shuriken deals 2 damage to target creature. That creature\'s controller gains control of Test Shuriken unless it was unattached from a Ninja."\nEquip {2}');

describe('CR 701.3d, 608.2h: "Unattach <Equipment>: ... That creature\'s controller gains control of <Equipment> unless it was unattached from a Ninja." (the Shuriken reading)', () => {
  it('is automated; the control change is guarded by what the cost let go of', () => {
    expect(full(SHURIKEN)).toBe(true);
    const json = JSON.stringify(SHURIKEN.faces);
    expect(json).toContain('"ref":"costUnattachedFrom"');
    expect(json).toContain('"kind":"unattach"');
  });
  function setup(host: 'Test Ninja' | 'Test Bear', victim: 'Test Ox' | 'Test Bear'): { s: GameState; host: ObjectId; shuriken: ObjectId; victim: ObjectId } {
    const s = scenario(['Mountain'], { p1: { battlefield: [host, 'Test Shuriken'] }, p2: { battlefield: [victim === 'Test Bear' ? 'Test Bear' : victim] }, defs: [NINJA, BEAR, OX, SHURIKEN] });
    const h = find(s, host, 'battlefield', 'p1');
    const shuriken = find(s, 'Test Shuriken', 'battlefield', 'p1');
    const v = find(s, victim, 'battlefield', 'p2');
    s.objects[shuriken]!.attachedTo = h;
    s.objects[h]!.controlledSinceTurn = -1;
    return { s, host: h, shuriken, victim: v };
  }
  const grantedOf = (s: GameState, source: ObjectId): string => activatable(s, source).find((a) => a.ability?.startsWith('g:'))!.ability!;
  const fire = (s0: GameState, host: ObjectId, victim: ObjectId): GameState => resolve(settle(act(s0, { type: 'activate', player: 'p1', source: host, ability: grantedOf(s0, host) }), [{ kind: 'object', id: victim }]));

  it('a non-Ninja carried it: it deals 2 damage and the creature\'s controller gains control of it', () => {
    const { s: s0, host, shuriken, victim } = setup('Test Bear', 'Test Ox');
    const s = fire(s0, host, victim);
    expect(s.objects[shuriken]!.attachedTo ?? null).toBeNull();
    expect(s.objects[victim]!.damage).toBe(2);
    expect(s.objects[shuriken]!.controller).toBe('p2');
  });
  it('a Ninja carried it: the same damage, and the Shuriken stays with its controller', () => {
    const { s: s0, host, shuriken, victim } = setup('Test Ninja', 'Test Ox');
    const s = fire(s0, host, victim);
    expect(s.objects[victim]!.damage).toBe(2);
    expect(s.objects[shuriken]!.controller).toBe('p1');
    expect(s.objects[host]!.tapped).toBe(true);
  });
  it('the creature dies to the 2 damage: its controller still gains control (last known information, CR 608.2h)', () => {
    const { s: s0, host, shuriken, victim } = setup('Test Bear', 'Test Bear');
    const s = fire(s0, host, victim);
    expect(s.zones.graveyard['p2']!.some((id) => s.objects[id]!.defId === 'Test Bear')).toBe(true);
    expect(s.objects[shuriken]!.controller).toBe('p2');
  });
  it('negative: not equipped, no granted ability to activate', () => {
    const { s, host, shuriken } = setup('Test Bear', 'Test Ox');
    delete s.objects[shuriken]!.attachedTo;
    expect(activatable(s, host).filter((a) => a.ability?.startsWith('g:'))).toEqual([]);
  });
});
