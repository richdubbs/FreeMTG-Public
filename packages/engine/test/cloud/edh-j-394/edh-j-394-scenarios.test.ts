/**
 * edh-j-394: the round's cards played through the engine (Stangg, Echo Warrior's own wording, the Equipment and Aura invented), in four-player games. Each test is named after the rule it
 * checks, with its negative case. CR cites are from memory (unverified).
 *
 *   CR 111.4, 508.4, 707.2, 303.4f, 301.5c, 603.7, 701.21a   "Whenever Stangg attacks, create Stangg Twin, a legendary 3/4 red and green Human Warrior creature token. It enters tapped and attacking.
 *                                                             For each Aura and Equipment attached to Stangg, create a token that's a copy of it attached to Stangg Twin. Sacrifice all tokens
 *                                                             created this way at the beginning of the next end step."
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState, type ObjectId } from '../../../src/index';
import { answer, find } from '../../m3/scenario';
import { toDeclareAttackers, toStep } from '../../m4/helpers';
import { mpScenario } from '../../m12/rules/helpers';
import { card, full, resolveAll, settle } from '../cmd3/helpers';

const TEXT = 'Whenever Stangg attacks, create Stangg Twin, a legendary 3/4 red and green Human Warrior creature token. It enters tapped and attacking. For each Aura and Equipment attached to Stangg, create a token that\'s a copy of it attached to Stangg Twin. Sacrifice all tokens created this way at the beginning of the next end step.';
const STANGG = card('Stangg, Echo Warrior', 'Legendary Creature — Human Warrior', TEXT, ['3', '4']);
const BLADE = card('Test Blade', 'Artifact — Equipment', 'Equipped creature gets +1/+1.\nEquip {1}');
const WARD = card('Test Ward', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +0/+1.');
const OTHER = card('Test Other', 'Creature — Bear', '', ['1', '1']);

const board = (attach: boolean): GameState => mpScenario({
  defs: [STANGG, BLADE, WARD, OTHER],
  zones: { p1: { battlefield: ['Stangg, Echo Warrior', 'Test Blade', 'Test Ward', 'Test Other'] } },
  setup: (s) => {
    if (!attach) return;
    const host = find(s, 'Stangg, Echo Warrior', 'battlefield');
    s.objects[find(s, 'Test Blade', 'battlefield')]!.attachedTo = host;
    s.objects[find(s, 'Test Ward', 'battlefield')]!.attachedTo = host;
  },
});
const twins = (s: GameState): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && getChars(s, id).name === 'Stangg Twin');
const tokensOf = (s: GameState): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token');
const attackWithStangg = (s0: GameState): GameState => {
  let s = toDeclareAttackers(s0);
  s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Stangg, Echo Warrior', 'battlefield'), defender: 'p2' }] });
  return resolveAll(s);
};

describe('CR 111.4, 508.4, 707.2, 303.4f, 603.7: Stangg, Echo Warrior', () => {
  it('is automated', () => {
    expect(full(STANGG)).toBe(true);
  });

  it('creates Stangg Twin tapped and attacking, copies every Aura and Equipment attached to Stangg onto it, and sacrifices all of those tokens at the next end step', () => {
    let s = attackWithStangg(board(true));
    const [twin] = twins(s);
    expect(twins(s).length).toBe(1);
    expect(s.objects[twin!]!.tapped).toBe(true);
    expect(s.combat!.attackers.map((a) => a.id)).toContain(twin);
    const copies = tokensOf(s).filter((id) => id !== twin);
    expect(copies.map((id) => getChars(s, id).name).sort()).toEqual(['Test Blade', 'Test Ward']);
    for (const id of copies) expect(s.objects[id]!.attachedTo).toBe(twin);
    // the originals stay attached to Stangg
    expect(s.objects[find(s, 'Test Blade', 'battlefield')]!.attachedTo).toBe(find(s, 'Stangg, Echo Warrior', 'battlefield'));
    // the tokens go away at the beginning of the next end step, the creature that is no token stays
    s = resolveAll(toStep(s, 'end'));
    expect(tokensOf(s)).toEqual([]);
    expect(find(s, 'Stangg, Echo Warrior', 'battlefield')).toBeDefined();
    expect(find(s, 'Test Other', 'battlefield')).toBeDefined();
  });

  it('with nothing attached to Stangg only the Twin is made, and it too is sacrificed at the end step', () => {
    let s = attackWithStangg(board(false));
    expect(tokensOf(s).length).toBe(1);
    expect(twins(s).length).toBe(1);
    s = resolveAll(toStep(s, 'end'));
    expect(tokensOf(s)).toEqual([]);
  });

  it('copies only what is attached to Stangg: an Equipment attached to another creature is not copied', () => {
    const s0 = board(false);
    s0.objects[find(s0, 'Test Blade', 'battlefield')]!.attachedTo = find(s0, 'Test Other', 'battlefield');
    const s = attackWithStangg(s0);
    expect(tokensOf(s).length).toBe(1);
  });
});
