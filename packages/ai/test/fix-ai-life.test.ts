/**
 * The bot never loses the game to its own play (CR 104.3b, 704.5a; a loss at resolution with the opponent's is a draw, CR 104.4a):
 *  - an X paid in life: never its whole life, and only as much as the effect needs (CR 107.3a, 119.4; Toxic Deluge);
 *  - a spell whose effect makes it lose life: not cast when that kills it (CR 119.3; Night's Whisper), not aimed at itself (Sign in Blood), not at a
 *    card whose mana value it would lose (Reanimate);
 *  - modes that each make it lose life: no more than it survives (CR 700.2; Black Market Connections);
 *  - mana sources that deal damage to it: not used when the damage kills it (CR 605, 120.3a; Ancient Tomb).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { applyAction, compileCard, viewFor, type GameState } from '@openmtg/engine';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string) => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));

/** Both seats answer with the bot until the first turn ends or the game does. */
function computerTurn(s: GameState): GameState {
  for (let n = 0; n < 80 && !s.result && s.pending && s.turn.number === 1; n++) {
    const v = viewFor(s, s.pending.player);
    const r = applyAction(s, chooseAction(v, v.pending!, 'k' + n));
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}

describe('the bot does not pay or lose its last life to its own play', () => {
  it('Toxic Deluge at 20 life: X kills the creatures (Hill Giant 3/3), not X = 20 (CR 107.3a, 119.4)', () => {
    let s = scenario(['Swamp', 'Grizzly Bears', 'Hill Giant'], { defs: [indexCard('Toxic Deluge')], p1: { hand: ['Toxic Deluge'], battlefield: ['Swamp', 'Swamp', 'Swamp'] }, p2: { battlefield: ['Grizzly Bears', 'Hill Giant'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Toxic Deluge', 'hand') });
    const v = viewFor(s, 'p1');
    const a = chooseAction(v, v.pending!, 'k') as { answer: { n: number } };
    expect(a.answer.n).toBe(3);
  }, 60000);

  it('Toxic Deluge at 2 life: X stays below the life total', () => {
    let s = scenario(['Swamp', 'Grizzly Bears', 'Hill Giant'], { defs: [indexCard('Toxic Deluge')], p1: { hand: ['Toxic Deluge'], battlefield: ['Swamp', 'Swamp', 'Swamp'] }, p2: { battlefield: ['Grizzly Bears', 'Hill Giant'] } });
    s.players[0]!.life = 2;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Toxic Deluge', 'hand') });
    const v = viewFor(s, 'p1');
    const a = chooseAction(v, v.pending!, 'k') as { answer: { n: number } };
    expect(a.answer.n).toBeLessThan(2);
  }, 60000);

  it('Reanimate at 4 life: not for a creature card of mana value 4 (CR 119.3)', () => {
    let s = scenario(['Swamp', 'Hill Giant', 'Grizzly Bears'], { defs: [indexCard('Reanimate')], p1: { hand: ['Reanimate'], battlefield: ['Swamp'], graveyard: ['Hill Giant'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s.players[0]!.life = 4;
    s = computerTurn(s);
    expect(s.result).toBeNull();
    expect(s.players[0]!.life).toBeGreaterThan(0);
  }, 60000);

  it('Reanimate at 4 life with a 2- and a 4-mana creature card: the one it survives', () => {
    let s = scenario(['Swamp', 'Hill Giant', 'Grizzly Bears'], { defs: [indexCard('Reanimate')], p1: { hand: ['Reanimate'], battlefield: ['Swamp'], graveyard: ['Hill Giant', 'Grizzly Bears'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s.players[0]!.life = 4;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Reanimate', 'hand') });
    const v = viewFor(s, 'p1');
    const a = chooseAction(v, v.pending!, 'k') as { answer: { targets: { id: string }[] } };
    expect(a.answer.targets.map((t) => t.id)).toEqual([find(s, 'Grizzly Bears', 'graveyard')]);
  }, 60000);

  for (const card of ["Night's Whisper", 'Sign in Blood']) {
    it(`${card} at 2 life: not cast, or not on itself (CR 119.3)`, () => {
      let s = scenario(['Swamp', 'Grizzly Bears'], { defs: [indexCard(card)], p1: { hand: [card], battlefield: ['Swamp', 'Swamp'] }, p2: { battlefield: ['Grizzly Bears'] } });
      s.players[0]!.life = 2;
      s = computerTurn(s);
      expect(s.result).toBeNull();
      expect(s.players[0]!.life).toBe(2);
    }, 60000);
  }

  it('Sign in Blood at 3 life, no attacker facing it: cast on itself, 1 life left', () => {
    let s = scenario(['Swamp', 'Grizzly Bears'], { defs: [indexCard('Sign in Blood')], p1: { hand: ['Sign in Blood'], battlefield: ['Swamp', 'Swamp'] } });
    s.players[0]!.life = 3;
    s = computerTurn(s);
    expect(s.result).toBeNull();
    expect(s.players[0]!.life).toBe(1);
  }, 60000);

  it('Black Market Connections at 4 life: modes losing less than 4 life (CR 700.2)', () => {
    let s = scenario(['Swamp', 'Grizzly Bears'], { defs: [indexCard('Black Market Connections')], life: 4, p1: { hand: ['Swamp'], battlefield: ['Black Market Connections', 'Swamp'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = computerTurn(s);
    expect(s.result).toBeNull();
    expect(s.players[0]!.life).toBeGreaterThan(0);
    expect(s.players[0]!.life).toBeLessThan(4); // it still takes the modes it survives
  }, 60000);

  it('Sol Ring at 2 life with Ancient Tomb its only land: not cast (CR 605, 120.3a)', () => {
    let s = scenario(['Sol Ring', 'Grizzly Bears'], { defs: [indexCard('Ancient Tomb')], p1: { hand: ['Sol Ring'], battlefield: ['Ancient Tomb'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s.players[0]!.life = 2;
    s = computerTurn(s);
    expect(s.result).toBeNull();
    expect(s.players[0]!.life).toBe(2);
  }, 60000);

  it('Sol Ring at 3 life with Ancient Tomb: cast (1 life left)', () => {
    let s = scenario(['Sol Ring', 'Grizzly Bears'], { defs: [indexCard('Ancient Tomb')], p1: { hand: ['Sol Ring'], battlefield: ['Ancient Tomb'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s.players[0]!.life = 3;
    s = computerTurn(s);
    expect(s.result).toBeNull();
    expect(find(s, 'Sol Ring', 'battlefield')).toBeTruthy();
    expect(s.players[0]!.life).toBe(1);
  }, 60000);

  it('Llanowar Elves at 1 life with City of Brass its only land: not cast (CR 603.2, 120.3a)', () => {
    let s = scenario(['Llanowar Elves', 'Grizzly Bears'], { defs: [indexCard('City of Brass')], life: 1, p1: { hand: ['Llanowar Elves'], battlefield: ['City of Brass'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = computerTurn(s);
    expect(s.result).toBeNull();
    expect(s.players[0]!.life).toBe(1);
  }, 60000);

  /** The bot at `lifeTotal` with these permanents and this card in hand, against Grizzly Bears, through its first turn. */
  function lowLife(card: string, lands: string[], lifeTotal: number, graveyard: string[] = []): GameState {
    const named = [...new Set([card, ...lands, ...graveyard])].filter((n) => !['Swamp', 'Plains', 'Grizzly Bears', 'Hill Giant'].includes(n));
    const s = scenario(['Swamp', 'Plains', 'Grizzly Bears', 'Hill Giant'], { defs: named.map(indexCard), life: lifeTotal, p1: { hand: [card], battlefield: lands, graveyard }, p2: { battlefield: ['Grizzly Bears'] } });
    return computerTurn(s);
  }

  it('Mind Stone at 2 life with Ancient Tomb and two Swamps: paid with the Swamps (CR 601.2g)', () => {
    const s = lowLife('Mind Stone', ['Ancient Tomb', 'Swamp', 'Swamp'], 2);
    expect(s.result).toBeNull();
    expect(s.players[0]!.life).toBe(2);
    expect(find(s, 'Mind Stone', 'battlefield')).toBeTruthy();
  }, 60000);

  it("Ajani's Pridemate at 1 life with Adarkar Wastes and Plains: the Wastes' {C} pays the {1}", () => {
    const s = lowLife("Ajani's Pridemate", ['Adarkar Wastes', 'Plains'], 1);
    expect(s.result).toBeNull();
    expect(s.players[0]!.life).toBe(1);
    expect(find(s, "Ajani's Pridemate", 'battlefield')).toBeTruthy();
  }, 60000);

  it('Vault Skirge at 2 life with Ancient Tomb and a Swamp: every payment kills, not cast (CR 107.4f)', () => {
    const s = lowLife('Vault Skirge', ['Ancient Tomb', 'Swamp'], 2);
    expect(s.result).toBeNull();
    expect(s.players[0]!.life).toBe(2);
  }, 60000);

  it('Dusk Legion Zealot at 1 life: its own "When ~ enters, ... you lose 1 life" keeps it in hand (CR 603.6a)', () => {
    const s = lowLife('Dusk Legion Zealot', ['Swamp', 'Swamp'], 1);
    expect(s.result).toBeNull();
    expect(s.players[0]!.life).toBe(1);
  }, 60000);

  it('Reanimate at 4 life with Hill Giant and Grizzly Bears in the graveyard: cast for the Bears', () => {
    const s = lowLife('Reanimate', ['Swamp'], 4, ['Hill Giant', 'Grizzly Bears']);
    expect(s.result).toBeNull();
    expect(s.players[0]!.life).toBe(2);
  }, 60000);

  it('Toxic Deluge at 4 life with Swamp and Ancient Tomb: the X counts the Tomb, every answer is accepted', () => {
    const s = lowLife('Toxic Deluge', ['Swamp', 'Ancient Tomb'], 4);
    expect(s.result).toBeNull();
    expect(s.players[0]!.life).toBeGreaterThan(0);
  }, 60000);
});
