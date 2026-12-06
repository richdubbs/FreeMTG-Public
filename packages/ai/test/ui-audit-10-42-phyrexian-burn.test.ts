/**
 * A Phyrexian symbol the bot can only pay with 2 life (CR 107.4f, 119.4) is paid for a play worth that life: low on life, Gut Shot with no red source is
 * not cast at the opponent's face for 1 damage and Gitaxian Probe with no blue source is not cast, but Gut Shot still kills an X/1 creature or deals the
 * last point of damage, Dismember still kills a creature, and at 20 life Gitaxian Probe is still cast for 2 life.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { scenario } from '../../engine/test/m3/scenario';
import { applyAction, compileCard, viewFor, type GameState } from '@openmtg/engine';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string) => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const inHand = (s: GameState, name: string): boolean => s.zones.hand['p1']!.some((id) => s.defs[s.objects[id]!.defId]!.name === name);
const onField = (s: GameState, name: string): number => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === name).length;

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

const DEFS = () => ['Gut Shot', 'Glistener Elf', 'Gitaxian Probe', 'Dismember', 'Mutagenic Growth', 'Blightbelly Rat'].map(indexCard);

describe('Gut Shot paid with 2 life', () => {
  it("both players at 6 life, the bot on the draw with two Gut Shots and no land out: none cast at the opponent's face in the opponent's turn", () => {
    const hand = ['Forest', 'Dismember', 'Mutagenic Growth', 'Blightbelly Rat', 'Gut Shot', 'Gut Shot', 'Blightbelly Rat'];
    const s0 = scenario(['Forest', 'Grizzly Bears', 'Swamp'], { defs: DEFS(), p1: { hand: ['Forest', 'Grizzly Bears'], library: ['Forest', 'Forest'] }, p2: { hand, library: ['Swamp', 'Swamp'] } });
    s0.players[0]!.life = 6;
    s0.players[1]!.life = 6;
    const s = play(s0, 1);
    expect(s.zones.hand['p2']!.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Gut Shot')).toHaveLength(2);
    expect(s.players[1]!.life).toBe(6);
  }, 60000);

  it('at 6 life against a Glistener Elf: cast, the Elf dies', () => {
    const s0 = scenario(['Forest'], { defs: DEFS(), p1: { hand: ['Gut Shot'], battlefield: ['Forest'] }, p2: { battlefield: ['Glistener Elf', 'Forest'] } });
    s0.players[0]!.life = 6;
    const s = play(s0, 2);
    expect(inHand(s, 'Gut Shot')).toBe(false);
    expect(onField(s, 'Glistener Elf')).toBe(0);
  }, 60000);

  it('at 6 life against an opponent at 1 life: cast, the opponent loses', () => {
    const s0 = scenario(['Forest'], { defs: DEFS(), p1: { hand: ['Gut Shot'], battlefield: ['Forest'] }, p2: { battlefield: ['Forest'] } });
    s0.players[0]!.life = 6;
    s0.players[1]!.life = 1;
    const s = play(s0, 2);
    expect(s.result?.winner).toBe('p1');
  }, 60000);
});

describe('Gitaxian Probe and Dismember paid with life', () => {
  it('Gitaxian Probe at 6 life with no blue source, facing Grizzly Bears: not cast', () => {
    const s0 = scenario(['Forest', 'Grizzly Bears'], { defs: DEFS(), p1: { hand: ['Gitaxian Probe'], battlefield: ['Forest'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s0.players[0]!.life = 6;
    const s = play(s0, 1);
    expect(inHand(s, 'Gitaxian Probe')).toBe(true);
    expect(s.players[0]!.life).toBe(6);
  }, 60000);

  it('Gitaxian Probe at 20 life: cast for 2 life', () => {
    const s0 = scenario(['Forest', 'Grizzly Bears'], { defs: DEFS(), p1: { hand: ['Gitaxian Probe'], battlefield: ['Forest'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const s = play(s0, 1);
    expect(inHand(s, 'Gitaxian Probe')).toBe(false);
    expect(s.players[0]!.life).toBe(18);
  }, 60000);

  it('Dismember at 8 life with one Forest against Grizzly Bears: cast, the Bears die', () => {
    const s0 = scenario(['Forest', 'Grizzly Bears'], { defs: DEFS(), p1: { hand: ['Dismember'], battlefield: ['Forest'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s0.players[0]!.life = 8;
    const s = play(s0, 2);
    expect(onField(s, 'Grizzly Bears')).toBe(0);
  }, 60000);
});
