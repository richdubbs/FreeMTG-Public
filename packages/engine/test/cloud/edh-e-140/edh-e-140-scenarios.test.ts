/**
 * Commander group E, round edh-e-140: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (wordings invented,
 * design 6.10), 4-player games, each with its negative cases.
 *
 *   CR 701.9a, 400.7   "Whenever you discard a card, you may sacrifice ~. If you do, return the discarded card from your graveyard to your hand." (eff.edhe140.return.objFromYourGraveyardToHand)
 *   CR 113.6m, 113.6j  "{4}{G}: Put ~ from exile onto the battlefield tapped. Activate only as a sorcery." (an activated ability that functions in exile)
 *   CR 113.6m, 113.6j  "{1}{W}: Return ~ from your graveyard or from exile to the battlefield tapped." (functions in both zones)
 */
import { describe, expect, it } from 'vitest';
import { legalActions, type GameState, type ObjectId } from '../../../src/index';
import { act, find, mpScenario } from '../../m12/rules/helpers';
import { card, full, resolveAll, settle } from '../cmd3/helpers';

const zoneOf = (s: GameState, id: ObjectId): string => s.objects[id]!.zone;
const defOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const activations = (s: GameState, player: string, source: ObjectId) => legalActions(s, player).filter((a) => a.kind === 'activate' && a.object === source);
const castAs = (s: GameState, name: string, player: string, picks: Parameters<typeof settle>[1] = {}): GameState => settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) } as never), picks);

describe('CR 701.9a, 400.7: "Whenever you discard a card, you may sacrifice ~. If you do, return the discarded card from your graveyard to your hand." (Pitchstone Wall)', () => {
  const WALL = card('Test Pitch Wall', 'Creature — Wall', 'Defender\nWhenever you discard a card, you may sacrifice this creature. If you do, return the discarded card from your graveyard to your hand.', ['0', '4']);
  const LOOSE = card('Test Loose Notes', 'Instant', 'Discard a card.');
  const ROT = card('Test Mind Rot', 'Sorcery', 'Target player discards a card.');
  const CHAFF = card('Test Chaff Card', 'Sorcery', 'You gain 1 life.');
  const PRIZE = card('Test Prize Card', 'Sorcery', 'You gain 2 life.');
  const start = (): GameState => mpScenario({ defs: [WALL, LOOSE, ROT, CHAFF, PRIZE], zones: { p1: { battlefield: ['Test Pitch Wall'], hand: ['Test Loose Notes', 'Test Mind Rot', 'Test Prize Card'] }, p2: { hand: ['Test Chaff Card'] } } });
  it('is full', () => expect(full(WALL)).toBe(true));
  it('discarding a card and saying yes sacrifices the Wall and returns THAT card (not the instant that made you discard) to your hand', () => {
    const s0 = start();
    const prize = find(s0, 'Test Prize Card', 'hand', 'p1');
    const s1 = resolveAll(castAs(s0, 'Test Loose Notes', 'p1', { objects: [prize] }), { objects: [prize], yes: true });
    expect(s1.zones.battlefield.some((id) => defOf(s1, id) === 'Test Pitch Wall')).toBe(false);
    const hand = s1.zones.hand['p1']!.map((id) => defOf(s1, id));
    expect(hand).toContain('Test Prize Card');
    expect(hand).not.toContain('Test Loose Notes');
    expect((s1.zones.graveyard['p1'] ?? []).map((id) => defOf(s1, id))).toContain('Test Pitch Wall');
  });
  it('negative: saying no keeps the Wall on the battlefield and the discarded card in the graveyard', () => {
    const s0 = start();
    const prize = find(s0, 'Test Prize Card', 'hand', 'p1');
    const s1 = resolveAll(castAs(s0, 'Test Loose Notes', 'p1', { objects: [prize] }), { objects: [prize], yes: false });
    expect(s1.zones.battlefield.some((id) => defOf(s1, id) === 'Test Pitch Wall')).toBe(true);
    expect((s1.zones.graveyard['p1'] ?? []).map((id) => defOf(s1, id))).toContain('Test Prize Card');
    expect(s1.zones.hand['p1']!.map((id) => defOf(s1, id))).not.toContain('Test Prize Card');
  });
  it('negative: a discarded card that a replacement effect exiled instead (Rest in Peace) is not returned from exile; the Wall is still sacrificed (CR 614.1, 400.7)', () => {
    const RIP = card('Test Quiet Rest', 'Enchantment', 'If a card or token would be put into a graveyard from anywhere, exile it instead.');
    const s0 = mpScenario({ defs: [WALL, LOOSE, ROT, CHAFF, PRIZE, RIP], zones: { p1: { battlefield: ['Test Pitch Wall', 'Test Quiet Rest'], hand: ['Test Loose Notes', 'Test Prize Card'] } } });
    const prize = find(s0, 'Test Prize Card', 'hand', 'p1');
    const s1 = resolveAll(castAs(s0, 'Test Loose Notes', 'p1', { objects: [prize] }), { objects: [prize], yes: true });
    expect(s1.zones.hand['p1']!.map((id) => defOf(s1, id))).not.toContain('Test Prize Card');
    expect(s1.zones.exile.map((id) => defOf(s1, id))).toContain('Test Prize Card');
  });
  it('negative: another player discarding a card never triggers it (only your discards)', () => {
    const s0 = start();
    const target = [{ kind: 'player', id: 'p2' }] as never;
    const s1 = resolveAll(castAs(s0, 'Test Mind Rot', 'p1', { targets: target }), { yes: true });
    expect(s1.zones.battlefield.some((id) => defOf(s1, id) === 'Test Pitch Wall')).toBe(true);
    expect((s1.zones.graveyard['p2'] ?? []).map((id) => defOf(s1, id))).toContain('Test Chaff Card');
  });
});

describe('CR 113.6m, 113.6j: "{3}{W}: Put ~ from exile onto the battlefield tapped. Activate only as a sorcery." (Torrent Elemental)', () => {
  const TORRENT = card('Test Torrent Shade', 'Creature — Elemental', 'Flying\n{3}{W}: Put this card from exile onto the battlefield tapped. Activate only as a sorcery.', ['3', '3']);
  const lands = (n: number): string[] => Array(n).fill('Plains') as string[];
  it('is full', () => expect(full(TORRENT)).toBe(true));
  it('from exile at sorcery speed it comes onto the battlefield tapped under your control', () => {
    const s0 = mpScenario({ defs: [TORRENT], zones: { p1: { exile: ['Test Torrent Shade'], battlefield: lands(4) } } });
    const id = find(s0, 'Test Torrent Shade', 'exile');
    const acts = activations(s0, 'p1', id);
    expect(acts.length).toBe(1);
    const s1 = resolveAll(settle(act(s0, acts[0]!.action as never)));
    const now = s1.zones.battlefield.find((x) => defOf(s1, x) === 'Test Torrent Shade')!;
    expect(now).toBeDefined();
    expect(s1.objects[now]!.tapped).toBe(true);
    expect(s1.objects[now]!.controller).toBe('p1');
  });
  it('negative: it is not offered from the graveyard, the hand or the battlefield, nor when the controller lacks the mana', () => {
    for (const zone of ['graveyard', 'hand'] as const) {
      const s = mpScenario({ defs: [TORRENT], zones: { p1: { [zone]: ['Test Torrent Shade'], battlefield: lands(4) } } });
      expect(activations(s, 'p1', find(s, 'Test Torrent Shade', zone, 'p1')).length, zone).toBe(0);
    }
    const b = mpScenario({ defs: [TORRENT], zones: { p1: { battlefield: ['Test Torrent Shade', ...lands(4)] } } });
    expect(activations(b, 'p1', find(b, 'Test Torrent Shade', 'battlefield')).length).toBe(0);
    const poor = mpScenario({ defs: [TORRENT], zones: { p1: { exile: ['Test Torrent Shade'], battlefield: lands(3) } } });
    expect(activations(poor, 'p1', find(poor, 'Test Torrent Shade', 'exile')).length).toBe(0);
  });
  it('negative: only its owner may use it from exile (an opponent\'s card in exile is not offered to you)', () => {
    const s = mpScenario({ defs: [TORRENT], zones: { p2: { exile: ['Test Torrent Shade'] }, p1: { battlefield: lands(4) } } });
    expect(activations(s, 'p1', find(s, 'Test Torrent Shade', 'exile')).length).toBe(0);
  });
});

describe('CR 113.6m, 113.6j: "{1}{W}: Return ~ from your graveyard or from exile to the battlefield tapped." (Mister Immortal)', () => {
  const MISTER = card('Test Mister Immortal', 'Legendary Creature — Hero', '{1}{W}: Return this card from your graveyard or from exile to the battlefield tapped.', ['2', '2']);
  const islands = (n: number): string[] => Array(n).fill('Plains') as string[];
  it('is full', () => expect(full(MISTER)).toBe(true));
  for (const zone of ['graveyard', 'exile'] as const) {
    it(`from your ${zone} it returns to the battlefield tapped`, () => {
      const s0 = mpScenario({ defs: [MISTER], zones: { p1: { [zone]: ['Test Mister Immortal'], battlefield: islands(2) } } });
      const acts = activations(s0, 'p1', find(s0, 'Test Mister Immortal', zone, 'p1'));
      expect(acts.length).toBe(1);
      const s1 = resolveAll(settle(act(s0, acts[0]!.action as never)));
      const now = s1.zones.battlefield.find((x) => defOf(s1, x) === 'Test Mister Immortal')!;
      expect(now, zone).toBeDefined();
      expect(s1.objects[now]!.tapped).toBe(true);
      expect(zoneOf(s1, now)).toBe('battlefield');
    });
  }
  it('negative: not offered from the hand or the battlefield, and not without the mana', () => {
    const h = mpScenario({ defs: [MISTER], zones: { p1: { hand: ['Test Mister Immortal'], battlefield: islands(2) } } });
    expect(activations(h, 'p1', find(h, 'Test Mister Immortal', 'hand', 'p1')).length).toBe(0);
    const b = mpScenario({ defs: [MISTER], zones: { p1: { battlefield: ['Test Mister Immortal', ...islands(2)] } } });
    expect(activations(b, 'p1', find(b, 'Test Mister Immortal', 'battlefield')).length).toBe(0);
    const poor = mpScenario({ defs: [MISTER], zones: { p1: { graveyard: ['Test Mister Immortal'], battlefield: islands(1) } } });
    expect(activations(poor, 'p1', find(poor, 'Test Mister Immortal', 'graveyard', 'p1')).length).toBe(0);
  });
});
