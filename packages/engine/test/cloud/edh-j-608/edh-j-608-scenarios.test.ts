/**
 * Round edh-j-608: Shaman's Trance played through the engine with synthetic cards (invented names, design 6.10). Alice (p1) is the active player of turn 1.
 * CR cites are from memory of the Comprehensive Rules (unverified): 305.1, 601.3, 404.1, 400.3, 611.2a, 101.2.
 */
import { describe, expect, it } from 'vitest';
import { legalActions, type GameState, type PlayerId } from '../../../src/index';
import { act, card, find, full, passBoth, scenario } from '../r3-cost/support';
import { getChars } from '../../../src/rules/characteristics';
import { drive } from '../r3-cost/support';
import { until } from '../../m6/dfc/support';
import { mpScenario } from '../../m12/rules/helpers';

const TRANCE = card('Test Trance Rite', 'Instant', "Other players can't play lands or cast spells from their graveyards this turn. You may play lands and cast spells from other players' graveyards this turn as though those cards were in your graveyard.", '{0}');
const WALKER = card('Test Grave Walker', 'Artifact', 'You may play cards from your graveyard.', '{0}');
const MEADOW = card('Test Meadow', 'Basic Land — Forest', '');
const SPARK = card('Test Spark', 'Instant', 'You gain 1 life.', '{0}');
const BOLT = card('Test Their Bolt', 'Instant', 'You gain 5 life.', '{0}');
const defs = [TRANCE, WALKER, MEADOW, SPARK, BOLT];
const nameOf = (s: GameState, id: string): string => getChars(s, id).name;
const castable = (s: GameState, p: 'p1' | 'p2'): string[] => legalActions(s, p).filter((a) => a.kind === 'cast' && a.object !== undefined && s.objects[a.object]!.zone === 'graveyard').map((a) => nameOf(s, a.object!)).sort();
const landable = (s: GameState, p: 'p1' | 'p2'): string[] => legalActions(s, p).filter((a) => a.kind === 'playLand' && s.objects[(a as unknown as { object: string }).object]!.zone === 'graveyard').map((a) => nameOf(s, (a as unknown as { object: string }).object)).sort();
const castTrance = (s: GameState, by: 'p1' | 'p2'): GameState => {
  let t = act(s, { type: 'cast', player: by, card: find(s, 'Test Trance Rite', 'hand', by) });
  t = drive(t);
  for (let i = 0; i < 6 && t.zones.stack.length > 0; i++) t = passBoth(t);
  return t;
};

describe("Shaman's Trance: \"Other players can't play lands or cast spells from their graveyards this turn. You may play lands and cast spells from other players' graveyards this turn as though those cards were in your graveyard.\"", () => {
  it('has no manual part', () => expect(full(TRANCE)).toBe(true));
  it('CR 404.1, 305.1, 601.3: you may play lands and cast spells from another player\'s graveyard this turn, and not from your own', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Trance Rite'], graveyard: ['Test Spark', 'Test Meadow'] }, p2: { graveyard: ['Test Their Bolt', 'Test Meadow'] } });
    expect(castable(s0, 'p1')).toEqual([]);
    expect(landable(s0, 'p1')).toEqual([]);
    const s = castTrance(s0, 'p1');
    expect(castable(s, 'p1')).toEqual(['Test Their Bolt']);
    expect(landable(s, 'p1')).toEqual(['Test Meadow']);
    const land = legalActions(s, 'p1').find((a) => a.kind === 'playLand')!;
    expect(s.objects[(land as unknown as { object: string }).object]!.owner).toBe('p2');
  });
  it('the spell cast from the other graveyard resolves, and the card is played from there (CR 601.2, 400.3)', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Trance Rite'] }, p2: { graveyard: ['Test Their Bolt'] } });
    let s = castTrance(s0, 'p1');
    const life = s.players.find((p) => p.id === 'p1')!.life;
    s = act(s, { type: 'cast', player: 'p1', card: s.zones.graveyard['p2']!.find((id) => nameOf(s, id) === 'Test Their Bolt')! });
    s = drive(s);
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = passBoth(s);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(life + 5);
    expect(s.zones.graveyard['p2']!.map((id) => nameOf(s, id))).toEqual(['Test Their Bolt']); // back in its owner's graveyard
  });
  it('the permission ends with the turn (CR 611.2a)', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Trance Rite'] }, p2: { graveyard: ['Test Their Bolt'] } });
    let s = castTrance(s0, 'p1');
    expect(castable(s, 'p1')).toEqual(['Test Their Bolt']);
    s = until(s, (t) => t.turn.number === 3 && t.turn.step === 'main1' && t.pending?.kind === 'priority');
    expect(castable(s, 'p1')).toEqual([]);
  });
  it('other players cannot play lands or cast spells from their graveyards this turn; before the spell they can (CR 101.2)', () => {
    let s = scenario([], { defs, p1: { hand: ['Test Trance Rite'] }, p2: { battlefield: ['Test Grave Walker'], graveyard: ['Test Spark', 'Test Meadow'] } });
    s = until(s, (t) => t.turn.activePlayer === 'p2' && t.turn.step === 'main1' && t.pending?.kind === 'priority');
    expect(castable(s, 'p2')).toEqual(['Test Spark']);
    expect(landable(s, 'p2')).toEqual(['Test Meadow']);
    s = act(s, { type: 'pass', player: 'p2' });
    s = castTrance(s, 'p1');
    expect(s.turn.activePlayer).toBe('p2');
    expect(castable(s, 'p2')).toEqual([]);
    expect(landable(s, 'p2')).toEqual([]);
  });
  it('the negative case: its controller is not an "other player": their own graveyard permission still works', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Trance Rite'], battlefield: ['Test Grave Walker'], graveyard: ['Test Spark', 'Test Meadow'] }, p2: { graveyard: ['Test Their Bolt'] } });
    const s = castTrance(s0, 'p1');
    expect(castable(s, 'p1')).toEqual(['Test Spark', 'Test Their Bolt', 'Test Trance Rite']); // the Rite itself is in their graveyard now: their own permission casts it
    expect(landable(s, 'p1')).toEqual(['Test Meadow']);
  });
});

describe("Shaman's Trance with three players", () => {
  const FB = card('Test Flasher', 'Instant', 'You gain 3 life.\nFlashback {0}', '{1}');
  const SORC = card('Test Sorc', 'Sorcery', 'You gain 2 life.', '{0}');
  const all = [TRANCE, MEADOW, SPARK, SORC, FB];
  const gyActs = (s: GameState, p: PlayerId): string[] => legalActions(s, p).filter((a) => (a.kind === 'cast' || a.kind === 'playLand') && a.object && s.objects[a.object]!.zone === 'graveyard').map((a) => `${a.kind}:${nameOf(s, a.object!)}@${s.objects[a.object!]!.owner}|${a.label}`).sort();
  const settleStack = (t0: GameState): GameState => { let t = t0; for (let i = 0; i < 12 && t.zones.stack.length > 0; i++) { t = drive(t); if (t.zones.stack.length === 0) break; t = act(t, { type: 'pass', player: t.pending!.player }); } return t; };
  const start = (): GameState => mpScenario({ players: 3, cards: [], defs: all, zones: {
    p1: { hand: ['Test Trance Rite'], graveyard: ['Test Flasher'], battlefield: ['Plains', 'Plains'] },
    p2: { hand: ['Test Trance Rite'], graveyard: ['Test Flasher', 'Test Spark'] },
    p3: { graveyard: ['Test Spark', 'Test Meadow'] } } });
  it('CR 101.2: another player\'s Trance bans a player only from the cards they own: a third player\'s graveyard stays usable, and flashback works on other players\' cards (ruling 2004-10-04)', () => {
    let t = drive(act(start(), { type: 'cast', player: 'p1', card: find(start(), 'Test Trance Rite', 'hand', 'p1') }));
    t = act(t, { type: 'pass', player: 'p1' });
    t = drive(act(t, { type: 'cast', player: 'p2', card: find(t, 'Test Trance Rite', 'hand', 'p2') }));
    t = settleStack(t);
    const mine = gyActs(t, 'p1');
    expect(mine.some((x) => x.startsWith('cast:Test Spark@p3'))).toBe(true);
    expect(mine.some((x) => x.startsWith('playLand:Test Meadow@p3'))).toBe(true);
    expect(mine.some((x) => x.startsWith('cast:Test Flasher@p2') && x.includes('flashback'))).toBe(true);
    expect(mine.some((x) => x.includes('@p1'))).toBe(false); // never from their own graveyard (p2's Rite bans it, and p1's own Rite does not allow it)
  });
});

