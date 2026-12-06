/**
 * Damage prevention shields and "damage can't be prevented" are shown where they apply (board/lasting.ts#preventionMarkers, #playerShieldMarkers;
 * CR 615.1, 615.7, 615.8, 615.12): a Healing Salve-like "prevent the next 3 damage" on a creature or a player with what is left of it, gone once used up;
 * Circle of Protection's chosen source; Fog's "prevent all combat damage" and Skullcrack's "damage can't be prevented" on every player's panel. The log lines
 * for prevented damage and for regeneration are checked too. Driven with the real engine.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, ObjectId, OracleCard, PlayerId } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { playerShieldMarkers, preventionMarkers } from '../../src/board/lasting';
import { act, answer, find, legal, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Test Salve', 'Instant', 'Prevent the next 3 damage that would be dealt to any target this turn.'),
  card('Test Shock', 'Instant', 'Test Shock deals 2 damage to any target.', { colors: ['R'] }),
  card('Test Fog', 'Instant', 'Prevent all combat damage that would be dealt this turn.'),
  card('Test Crack', 'Instant', 'Players can\'t gain life this turn. Damage can\'t be prevented this turn. Test Crack deals 3 damage to target player or planeswalker.'),
  card('Test Regen', 'Creature — Troll', '{0}: Regenerate Test Regen.', { pt: ['2', '2'] }),
  card('Test Kill', 'Instant', 'Destroy target creature.'),
  card('Test Circle', 'Enchantment', '{0}: The next time a red source of your choice would deal damage to you this turn, prevent that damage.'),
  card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] }),
  card('Test Maze', 'Instant', 'Prevent all combat damage that would be dealt to and dealt by target creature this turn.'),
];

let picks: (ObjectId | PlayerId)[] = [];
function settle(s: GameState): GameState {
  for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else if (d.kind === 'chooseTargets') {
      const t = picks.shift()!;
      s = answer(s, { kind: 'chooseTargets', targets: [t === 'p1' || t === 'p2' ? { kind: 'player', id: t } : { kind: 'object', id: t }] } as DecisionAnswer);
    } else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [picks.shift()!] } as DecisionAnswer);
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  return s;
}
function play(s: GameState, label: string, targets: (ObjectId | PlayerId)[] = [], resolve = true): GameState {
  picks = targets;
  s = settle(act(s, legal(s, 'p1').find((a) => a.label.includes(label))!.action));
  for (let i = 0; resolve && i < 20 && s.zones.stack.length > 0; i++) s = settle(pass(s));
  return s;
}
function start(): GameState {
  let s = scenario([], { p1: { battlefield: ['Test Regen', 'Test Circle', 'Test Bear'], hand: ['Test Salve', 'Test Shock', 'Test Shock', 'Test Fog', 'Test Crack', 'Test Kill'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  return s;
}
const onCard = (s: GameState, id: ObjectId, who: PlayerId = 'p1'): string[] => { const v = viewFor(s, who); return preventionMarkers(v, v.objects[id]!).map((m) => m.text); };
const onPlayer = (s: GameState, p: PlayerId, who: PlayerId = 'p1'): string[] => playerShieldMarkers(viewFor(s, who), p).map((m) => m.text);
const newLog = (s: GameState, from: number): string[] => s.log.slice(from).map((l) => l.text);

describe('damage prevention shields on the board', () => {
  it('CR 615.7: "prevent the next 3 damage" shows on the creature with what is left, and goes once used up; the log says how much was prevented', () => {
    let s = start();
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    s = play(s, 'Cast Test Salve', [bear]);
    expect(onCard(s, bear)).toEqual(['Prevents the next 3 damage until end of turn (Test Salve)']);
    expect(onCard(s, bear, 'p2')).toEqual(['Prevents the next 3 damage until end of turn (Test Salve)']);
    render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(screen.getAllByText('Prevents the next 3 damage until end of turn (Test Salve)').length).toBeGreaterThan(0);
    let n = s.log.length;
    s = play(s, 'Cast Test Shock', [bear]);
    expect(newLog(s, n)).toContain('2 damage Test Shock would deal to Test Bear is prevented (Test Salve).');
    expect(onCard(s, bear)).toEqual(['Prevents the next 1 damage until end of turn (Test Salve)']);
    n = s.log.length;
    s = play(s, 'Cast Test Shock', [bear]);
    expect(newLog(s, n)).toEqual(expect.arrayContaining(['1 damage Test Shock would deal to Test Bear is prevented (Test Salve).', "Test Shock deals 1 damage to Test Bear (Alice's)."]));
    expect(onCard(s, bear)).toEqual([]);
  });
  it('CR 615.7: a shield on a player shows on that player\'s panel only', () => {
    let s = start();
    s = play(s, 'Cast Test Salve', ['p1']);
    expect(onPlayer(s, 'p1')).toEqual(['Prevents the next 3 damage until end of turn (Test Salve)']);
    expect(onPlayer(s, 'p1', 'p2')).toEqual(['Prevents the next 3 damage until end of turn (Test Salve)']);
    expect(onPlayer(s, 'p2')).toEqual([]);
    render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(screen.getAllByText('Prevents the next 3 damage until end of turn (Test Salve)').length).toBeGreaterThan(0);
  });
  it('CR 615.8: Circle of Protection names the chosen source while it waits', () => {
    let s = start();
    s = play(s, 'Cast Test Shock', ['p1'], false);
    const shock = s.zones.stack[0]!;
    s = play(s, 'Test Circle', [shock], false);
    s = settle(pass(s));
    s = settle(pass(s));
    expect(s.zones.stack).toEqual([shock]);
    expect(onPlayer(s, 'p1')).toEqual(['Prevents the next damage from Test Shock until end of turn (Test Circle)']);
    expect(onPlayer(s, 'p2')).toEqual([]);
  });
  it('CR 615.1, 615.12: Fog and "damage can\'t be prevented" show on every player\'s panel', () => {
    let s = start();
    s = play(s, 'Cast Test Fog');
    expect(onPlayer(s, 'p1')).toEqual(['Prevents all combat damage until end of turn (Test Fog)']);
    expect(onPlayer(s, 'p2')).toEqual(['Prevents all combat damage until end of turn (Test Fog)']);
    s = start();
    s = play(s, 'Cast Test Crack', ['p2']);
    expect(onPlayer(s, 'p1')).toEqual(['Damage can\'t be prevented until end of turn (Test Crack)', 'Can\'t gain life until end of turn (Test Crack)']);
    expect(onPlayer(s, 'p2', 'p2')).toEqual(['Damage can\'t be prevented until end of turn (Test Crack)', 'Can\'t gain life until end of turn (Test Crack)']);
  });
  it('CR 615.1: Maze of Ith\'s two combat shields on a creature say which way each one works, and neither claims noncombat damage', () => {
    let s = scenario([], { p1: { hand: ['Test Maze'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
    for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    s = play(s, 'Cast Test Maze', [bear]);
    const want = ['Combat damage dealt to it is prevented until end of turn (Test Maze)', 'Combat damage it would deal is prevented until end of turn (Test Maze)'];
    expect(onCard(s, bear).sort()).toEqual(want.sort());
    expect(onCard(s, bear, 'p2').sort()).toEqual(want.sort());
  });
  it('CR 701.19a: a regeneration shield shows, is gone once used, and the log says it regenerated: tapped, removed from combat', () => {
    let s = start();
    const troll = find(s, 'Test Regen', 'battlefield', 'p1');
    s = play(s, 'Test Regen');
    render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(screen.getAllByText('Regeneration shield').length).toBeGreaterThan(0);
    const n = s.log.length;
    s = play(s, 'Cast Test Kill', [troll]);
    expect(newLog(s, n)).toContain('Test Kill resolves: Test Regen regenerates: damage is removed, it becomes tapped and is removed from combat.');
    expect(s.objects[troll]?.zone).toBe('battlefield');
    expect(s.continuousEffects).toEqual([]);
  });
});
