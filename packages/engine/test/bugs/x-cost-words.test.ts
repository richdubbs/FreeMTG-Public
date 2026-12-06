/**
 * X in costs (CR 107.3, 107.3b, 601.2b): the words a player reads about X. A spell with {X} in its mana cost cast without paying it (cascade) has X = 0, and both
 * the question and the cast line say so; a cost with {X}{X} says X is paid twice; the chosen X stays in the cast line and on the stack (Fireball, Walking Ballista).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const BALLISTA = card('Walking Ballista', 'Artifact Creature — Construct', 'Walking Ballista enters with X +1/+1 counters on it.\n{4}: Put a +1/+1 counter on Walking Ballista.\nRemove a +1/+1 counter from Walking Ballista: It deals 1 damage to any target.', { pt: ['0', '0'], cost: '{X}{X}' });
const BBE = card('Bloodbraid Elf', 'Creature — Elf Berserker', 'Haste\nCascade', { pt: ['3', '2'], cost: '{2}{R}{G}' });
const lastLog = (s: GameState, re: RegExp): string | undefined => [...s.log].reverse().find((l) => re.test(l.text))?.text;
const payAll = (s: GameState): GameState => { while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true }); return s; };

describe('X in costs: what the player is told', () => {
  it('CR 107.3b: cascade into Blaze asks "X is 0." and the cast line says "with X = 0"', () => {
    let s = scenario(['Mountain', 'Forest', 'Blaze'], { p1: { hand: ['Bloodbraid Elf'], battlefield: ['Mountain', 'Mountain', 'Forest', 'Forest'], library: ['Blaze'] }, defs: [BBE] });
    s = payAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Bloodbraid Elf', 'hand') }));
    expect(lastLog(s, /casts Bloodbraid Elf/)).toBe('Alice casts Bloodbraid Elf.'); // no X on a spell without one
    s = pass(pass(s));
    expect(s.pending).toMatchObject({ kind: 'yesNo', prompt: 'Cast Blaze without paying its mana cost? X is 0.' });
    expect(s.pending!.rules).toContain('CR 107.3b');
    s = answer(s, { kind: 'yesNo', yes: true });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    expect(lastLog(s, /casts Blaze/)).toBe('Alice casts Blaze from exile without paying its mana cost while an effect resolves with X = 0 targeting Bob.');
  });
  it('CR 107.3: {X}{X} (Walking Ballista) says X is paid twice; X and the counters reach the other player', () => {
    let s = scenario(['Plains'], { p1: { hand: ['Walking Ballista'], battlefield: Array(5).fill('Plains') }, defs: [BALLISTA] });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Walking Ballista', 'hand') });
    expect(s.pending).toMatchObject({ kind: 'chooseNumber', prompt: 'Choose a value for X for Walking Ballista. Its cost has {X}{X}: you pay X twice.', min: 0, max: 2 });
    s = payAll(answer(s, { kind: 'chooseNumber', n: 2 }));
    expect(lastLog(s, /casts Walking Ballista/)).toBe('Alice casts Walking Ballista with X = 2.');
    const id = find(s, 'Walking Ballista', 'stack');
    expect(viewFor(s, 'p2').objects[id]!.stack!.x).toBe(2);
    s = pass(pass(s));
    expect(viewFor(s, 'p2').objects[id]?.counters ?? viewFor(s, 'p2').objects[find(s, 'Walking Ballista', 'battlefield')]!.counters).toEqual({ '+1/+1': 2 });
  });
  it('a single {X} (Fireball) keeps the plain question', () => {
    const s = scenario(['Fireball', 'Mountain'], { p1: { hand: ['Fireball'], battlefield: Array(5).fill('Mountain') } });
    expect(act(s, { type: 'cast', player: 'p1', card: find(s, 'Fireball', 'hand') }).pending).toMatchObject({ kind: 'chooseNumber', prompt: 'Choose a value for X for Fireball.', max: 4 });
  });
});
