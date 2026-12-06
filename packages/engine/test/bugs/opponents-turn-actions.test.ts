/**
 * Acting during the opponent's turn: Rapier Wit's stun counter only on the caster's own turn ("If it's your turn", CR 122.1d, 500.1), Brineborn
 * Cutthroat's counter for a spell cast during an opponent's turn (CR 603.2, 500.1), Seedborn Muse untapping its controller's permanents in each other
 * player's untap step (CR 502.3).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, ObjectId, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { advanceTo, castAuto, find, pass, scenario } from '../m3/scenario';

function card(name: string, cost: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const WIT = card('Rapier Wit', '{1}{W}', 'Instant', "Tap target creature. If it's your turn, put a stun counter on it. (If a permanent with a stun counter would become untapped, remove one from it instead.)\nDraw a card.");
const CUT = card('Brineborn Cutthroat', '{1}{U}', 'Creature — Merfolk Pirate', "Flash (You may cast this spell any time you could cast an instant.)\nWhenever you cast a spell during an opponent's turn, put a +1/+1 counter on this creature.", ['2', '1']);
const MUSE = card('Seedborn Muse', '{3}{G}{G}', 'Creature — Spirit', "Untap all permanents you control during each other player's untap step.", ['2', '4']);
const defs = [WIT, CUT, MUSE];
const resolve = (s: GameState): GameState => { for (let i = 0; i < 8 && s.zones.stack.length > 0; i++) s = pass(s); return s; };
const target = (id: ObjectId) => ({ kind: 'chooseTargets', targets: [{ kind: 'object', id }] }) as never;
const toP1 = (s: GameState): GameState => (s.pending?.kind === 'priority' && s.pending.player === 'p2' ? pass(s) : s);
const stun = (s: GameState, id: ObjectId) => s.objects[id]!.counters?.stun ?? 0;

describe('acting during the opponent\'s turn', () => {
  it('Rapier Wit on your own turn: tapped and a stun counter', () => {
    let s = scenario(['Grizzly Bears'], { defs, p1: { hand: ['Rapier Wit'], battlefield: ['Plains', 'Plains'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    s = resolve(castAuto(s, 'Rapier Wit', { answers: [target(bears)] }));
    expect(s.objects[bears]!.tapped).toBe(true);
    expect(stun(s, bears)).toBe(1);
  });
  it('Rapier Wit on the opponent\'s turn: tapped, no stun counter', () => {
    let s = scenario(['Grizzly Bears'], { defs, p1: { hand: ['Rapier Wit'], battlefield: ['Plains', 'Plains'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = toP1(advanceTo(s, 2, 'upkeep'));
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    s = resolve(castAuto(s, 'Rapier Wit', { answers: [target(bears)] }));
    expect(s.objects[bears]!.tapped).toBe(true);
    expect(stun(s, bears)).toBe(0);
  });
  it('Brineborn Cutthroat: a counter for a spell cast on the opponent\'s turn only', () => {
    let s = scenario(['Giant Growth', 'Forest'], { defs, p1: { hand: ['Giant Growth', 'Giant Growth'], battlefield: ['Brineborn Cutthroat', 'Forest', 'Forest'] } });
    const cut = find(s, 'Brineborn Cutthroat', 'battlefield', 'p1');
    s = resolve(castAuto(s, 'Giant Growth', { answers: [target(cut)] }));
    expect(s.objects[cut]!.counters?.['+1/+1'] ?? 0).toBe(0);
    s = toP1(advanceTo(s, 2, 'upkeep'));
    s = castAuto(s, 'Giant Growth', { answers: [target(cut)] });
    s = resolve(s);
    expect(s.objects[cut]!.counters?.['+1/+1'] ?? 0).toBe(1);
  });
  it('Seedborn Muse: your permanents untap in the opponent\'s untap step', () => {
    let s = scenario(['Forest'], { defs, p1: { battlefield: ['Seedborn Muse', { name: 'Forest', tapped: true }] } });
    const forest = find(s, 'Forest', 'battlefield', 'p1');
    s = advanceTo(s, 2, 'upkeep');
    expect(s.objects[forest]!.tapped).toBe(false);
  });
});
