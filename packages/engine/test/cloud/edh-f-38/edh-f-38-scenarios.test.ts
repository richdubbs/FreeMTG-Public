/**
 * Commander group F, round edh-f-38: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10),
 * with their negative cases.
 *
 *   CR 120.2, 510.2, 306.7, 113.6     "Whenever combat damage is dealt to you or a planeswalker you control, if ~ is in your graveyard, destroy target attacking creature, then
 *                                     put ~ on top of your library." (Vengeful Pharaoh)
 *   CR 701.9a-b, 608.2c, 118.12       "discard a card at random. If you discard a creature card this way, return it from your graveyard to the battlefield unless any player
 *                                     pays 5 life." (Aether Rift)
 */
import { describe, expect, it } from 'vitest';
import { type GameState, type ObjectId } from '../../../src/index';
import { advanceTo, answer, life, pass, scenario, zoneNames } from '../../m3/scenario';
import { card, full, settle } from '../cmd3/helpers';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';

const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const has = (s: GameState, name: string, player?: string): boolean => s.zones.battlefield.some((id) => nameOf(s, id) === name && (player === undefined || s.objects[id]!.controller === player));
const on = (s: GameState, name: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name)!;
const BEAR = card('Test Plain Bear', 'Creature — Bear', '', ['2', '2']);
const ISLAND = card('Island', 'Basic Land — Island', '{T}: Add {U}.');

describe('CR 120.2, 510.2, 306.7, 113.6: "Whenever combat damage is dealt to you or a planeswalker you control, if ~ is in your graveyard, destroy target attacking creature, then put ~ on top of your library." (Vengeful Pharaoh)', () => {
  const PHARAOH = card('Test Grudging King', 'Creature — Zombie', 'Whenever combat damage is dealt to you or a planeswalker you control, if Test Grudging King is in your graveyard, destroy target attacking creature, then put Test Grudging King on top of your library.', ['5', '4']);
  const WALKER = card('Test Quiet Walker', 'Legendary Planeswalker — Test', '+1: You gain 1 life.');
  const D = [PHARAOH, BEAR, WALKER];
  /** p2 attacks on turn 2 with a Bear; `where` is where p1's King is; `walker`: the attack is at p1's planeswalker. */
  const attack = (where: 'graveyard' | 'battlefield' | 'hand', walker = false): GameState => {
    let s = advanceTo(scenario([], { defs: D, p1: { [where]: ['Test Grudging King'], ...(walker ? { battlefield: [{ name: 'Test Quiet Walker', counters: { loyalty: 4 } }, ...(where === 'battlefield' ? ['Test Grudging King'] : [])] } : {}) }, p2: { battlefield: ['Test Plain Bear'] } }), 2, 'main1');
    s = toDeclareAttackers(s);
    const bear = on(s, 'Test Plain Bear');
    s = declareAttackers(s, [walker ? [bear, on(s, 'Test Quiet Walker')] : [bear]]);
    for (let guard = 0; guard < 40 && !s.result && s.turn.step !== 'main2' && s.turn.step !== 'end'; guard++) {
      if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bear }] });
      else if (s.pending?.kind === 'priority') s = pass(s);
      else s = settle(s);
    }
    return s;
  };
  it('is full', () => expect(full(PHARAOH), JSON.stringify(PHARAOH.automation)).toBe(true));
  it('in your graveyard, combat damage dealt to you: the attacking creature is destroyed and the card is put on top of your library', () => {
    const s = attack('graveyard');
    expect(life(s, 'p1')).toBe(18);
    expect(has(s, 'Test Plain Bear')).toBe(false);
    expect(zoneNames(s, 'graveyard', 'p1')).not.toContain('Test Grudging King');
    expect(nameOf(s, s.zones.library.p1![0]!)).toBe('Test Grudging King');
  });
  it('combat damage dealt to a planeswalker you control triggers it too', () => {
    const s = attack('graveyard', true);
    expect(life(s, 'p1')).toBe(20);
    expect(has(s, 'Test Plain Bear')).toBe(false);
    expect(nameOf(s, s.zones.library.p1![0]!)).toBe('Test Grudging King');
  });
  it('review: one creature attacks you and one your planeswalker, damage dealt at once: ONE trigger (one target asked), as the batch of damage to you alone', () => {
    let s = advanceTo(scenario([], { defs: D, p1: { graveyard: ['Test Grudging King'], battlefield: [{ name: 'Test Quiet Walker', counters: { loyalty: 4 } }] }, p2: { battlefield: ['Test Plain Bear', 'Test Plain Bear'] } }), 2, 'main1');
    s = toDeclareAttackers(s);
    const bears = s.zones.battlefield.filter((id) => nameOf(s, id) === 'Test Plain Bear');
    s = declareAttackers(s, [[bears[0]!], [bears[1]!, on(s, 'Test Quiet Walker')]]);
    let asked = 0;
    for (let guard = 0; guard < 40 && !s.result && s.turn.step !== 'main2' && s.turn.step !== 'end'; guard++) {
      if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (s.pending?.kind === 'chooseTargets') { asked++; s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bears[0]! }] }); }
      else if (s.pending?.kind === 'priority') s = pass(s);
      else s = settle(s);
    }
    expect(asked).toBe(1);
    expect(s.zones.battlefield.filter((id) => nameOf(s, id) === 'Test Plain Bear').length).toBe(1);
    expect(nameOf(s, s.zones.library.p1![0]!)).toBe('Test Grudging King');
  });
  it('negative: on the battlefield it does not trigger (the ability works only in the graveyard)', () => {
    const s = attack('battlefield');
    expect(has(s, 'Test Plain Bear')).toBe(true);
    expect(has(s, 'Test Grudging King')).toBe(true);
  });
  it('negative: in your hand it does not trigger', () => {
    const s = attack('hand');
    expect(has(s, 'Test Plain Bear')).toBe(true);
    expect(zoneNames(s, 'hand', 'p1')).toContain('Test Grudging King');
  });
});

describe('CR 701.9a-b, 608.2c, 118.12: "discard a card at random. If you discard a creature card this way, return it from your graveyard to the battlefield unless any player pays 5 life." (Aether Rift)', () => {
  const RIFT = card('Test Torn Veil', 'Enchantment', 'At the beginning of your upkeep, discard a card at random. If you discard a creature card this way, return it from your graveyard to the battlefield unless any player pays 5 life.');
  const D = [RIFT, BEAR, ISLAND];
  /** p1's upkeep of turn 3 with one card in hand; `pays`: the answers to "pay 5 life?" in the order they are asked. */
  const upkeep = (hand: string, pays: boolean[]): { s: GameState; asked: string[] } => {
    let s = advanceTo(scenario([], { defs: D, p1: { battlefield: ['Test Torn Veil'], hand: [hand] } }), 3, 'upkeep');
    const queue = [...pays];
    const asked: string[] = [];
    for (let guard = 0; guard < 60 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
      const d = s.pending!;
      if (d.kind === 'yesNo') { asked.push(d.player); s = answer(s, { kind: 'yesNo', yes: queue.shift() ?? false }); }
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'priority') s = pass(s);
      else s = settle(s);
    }
    return { s, asked };
  };
  it('is full', () => expect(full(RIFT), JSON.stringify(RIFT.automation)).toBe(true));
  it('a creature card discarded, nobody pays: it returns from the graveyard to the battlefield under your control; each player was asked', () => {
    const { s, asked } = upkeep('Test Plain Bear', []);
    expect(has(s, 'Test Plain Bear', 'p1')).toBe(true);
    expect(zoneNames(s, 'graveyard', 'p1')).not.toContain('Test Plain Bear');
    expect(asked).toEqual(['p1', 'p2']);
    expect(life(s, 'p1')).toBe(20);
    expect(life(s, 'p2')).toBe(20);
  });
  it('the opponent pays 5 life: the card stays in the graveyard', () => {
    const { s } = upkeep('Test Plain Bear', [false, true]);
    expect(has(s, 'Test Plain Bear')).toBe(false);
    expect(zoneNames(s, 'graveyard', 'p1')).toContain('Test Plain Bear');
    expect(life(s, 'p2')).toBe(15);
    expect(life(s, 'p1')).toBe(20);
  });
  it('you may pay too: you pay 5 life, the opponent is not asked', () => {
    const { s, asked } = upkeep('Test Plain Bear', [true]);
    expect(has(s, 'Test Plain Bear')).toBe(false);
    expect(life(s, 'p1')).toBe(15);
    expect(asked).toEqual(['p1']);
  });
  it('negative: a land card discarded: nothing returns and nobody is asked', () => {
    const { s, asked } = upkeep('Island', [true, true]);
    expect(zoneNames(s, 'graveyard', 'p1')).toContain('Island');
    expect(asked).toEqual([]);
    expect(life(s, 'p1')).toBe(20);
  });
});
