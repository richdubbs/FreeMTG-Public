/**
 * The bot's life against three payments (CR 119.4, 104.3b, 107.4f, 118.9):
 *  - a spell cast from the top of its library with Bolas's Citadel costs life equal to its mana value: never down to 0, nor into reach of the opponent's
 *    creatures;
 *  - a spell whose own effect costs life (Thoughtseize's "You lose 2 life") is not cast when that life leaves it dead to the opponent's next attack;
 *  - a Phyrexian symbol is paid with 2 life, not mana, when that mana casts another card in hand this turn and the life can be spared.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { scenario } from '../../engine/test/m3/scenario';
import { applyAction, compileCard, viewFor, type GameState } from '@openmtg/engine';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string) => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const onField = (s: GameState, name: string): number => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === name).length;
const inHand = (s: GameState, name: string): boolean => s.zones.hand['p1']!.some((id) => s.defs[s.objects[id]!.defId]!.name === name);

/** Both seats answer with the bot until turn `last` ends or the game does. */
function play(s: GameState, last: number): GameState {
  for (let n = 0; n < 400 && !s.result && s.pending && s.turn.number <= last; n++) {
    const v = viewFor(s, s.pending.player);
    const r = applyAction(s, chooseAction(v, v.pending!, 'k' + n));
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}

describe("Bolas's Citadel: the life a top card costs is counted", () => {
  it('at 6 life with Shivan Dragon on top: not cast (it would pay 6 life and lose)', () => {
    const s0 = scenario(['Swamp', 'Shivan Dragon', 'Grizzly Bears'], { defs: [indexCard("Bolas's Citadel")], p1: { battlefield: ["Bolas's Citadel", 'Swamp'], library: ['Shivan Dragon', 'Grizzly Bears'] } });
    s0.players[0]!.life = 6;
    const s = play(s0, 1);
    expect(s.result ?? null).toBeNull();
    expect(s.players[0]!.life).toBeGreaterThan(0);
    expect(onField(s, 'Shivan Dragon')).toBe(0);
  }, 60000);

  it('at 20 life facing two Hill Giants: stops while its life is above their 6 power', () => {
    const s0 = scenario(['Swamp', 'Shivan Dragon', 'Hill Giant'], { defs: [indexCard("Bolas's Citadel")], p1: { battlefield: ["Bolas's Citadel", 'Swamp'], library: ['Shivan Dragon', 'Shivan Dragon', 'Shivan Dragon'] }, p2: { battlefield: ['Hill Giant', 'Hill Giant'] } });
    const s = play(s0, 1);
    expect(onField(s, 'Shivan Dragon')).toBeGreaterThan(0);
    expect(s.players[0]!.life).toBeGreaterThan(6);
  }, 60000);
});

describe('a spell whose effect costs life, facing an attack', () => {
  it('Thoughtseize at 3 life facing Grizzly Bears: not cast', () => {
    const s0 = scenario(['Swamp', 'Grizzly Bears'], { defs: [indexCard('Thoughtseize')], p1: { hand: ['Thoughtseize'], battlefield: ['Swamp'] }, p2: { hand: ['Grizzly Bears'], battlefield: ['Grizzly Bears'] } });
    s0.players[0]!.life = 3;
    const s = play(s0, 1);
    expect(inHand(s, 'Thoughtseize')).toBe(true);
    expect(s.players[0]!.life).toBe(3);
  }, 60000);

  it('Sign in Blood at 3 life facing Grizzly Bears: not cast (1 life left against a 2/2)', () => {
    const s0 = scenario(['Swamp', 'Grizzly Bears'], { defs: [indexCard('Sign in Blood')], p1: { hand: ['Sign in Blood'], battlefield: ['Swamp', 'Swamp'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s0.players[0]!.life = 3;
    const s = play(s0, 1);
    expect(inHand(s, 'Sign in Blood')).toBe(true);
  }, 60000);

  it('Thoughtseize at 20 life facing Grizzly Bears: cast', () => {
    const s0 = scenario(['Swamp', 'Grizzly Bears'], { defs: [indexCard('Thoughtseize')], p1: { hand: ['Thoughtseize'], battlefield: ['Swamp'] }, p2: { hand: ['Grizzly Bears'], battlefield: ['Grizzly Bears'] } });
    const s = play(s0, 1);
    expect(inHand(s, 'Thoughtseize')).toBe(false);
    expect(s.players[0]!.life).toBe(18);
  }, 60000);
});

describe('Phyrexian mana paid with life when the mana casts another card', () => {
  it('Vault Skirge and Grizzly Bears with Swamp, Forest, Forest at 20 life: both cast, 2 life paid', () => {
    const s0 = scenario(['Swamp', 'Forest', 'Grizzly Bears'], { defs: [indexCard('Vault Skirge')], p1: { hand: ['Vault Skirge', 'Grizzly Bears'], battlefield: ['Swamp', 'Forest', 'Forest'] } });
    const s = play(s0, 1);
    expect(onField(s, 'Vault Skirge')).toBe(1);
    expect(onField(s, 'Grizzly Bears')).toBe(1);
    expect(s.players[0]!.life).toBe(18);
  }, 60000);

  it('the same at 3 life facing Grizzly Bears: the Skirge is paid with mana, no life', () => {
    const s0 = scenario(['Swamp', 'Forest', 'Grizzly Bears'], { defs: [indexCard('Vault Skirge')], p1: { hand: ['Vault Skirge', 'Grizzly Bears'], battlefield: ['Swamp', 'Forest', 'Forest'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s0.players[0]!.life = 3;
    const s = play(s0, 1);
    expect(s.players[0]!.life).toBe(3);
  }, 60000);

  it('Vault Skirge alone with Swamp and Forest at 20 life: paid with mana', () => {
    const s0 = scenario(['Swamp', 'Forest'], { defs: [indexCard('Vault Skirge')], p1: { hand: ['Vault Skirge'], battlefield: ['Swamp', 'Forest'] } });
    const s = play(s0, 1);
    expect(onField(s, 'Vault Skirge')).toBe(1);
    expect(s.players[0]!.life).toBe(20);
  }, 60000);
});
