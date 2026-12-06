/**
 * Commander group F, part 4, round edh-f-59 (2026-11-10): the round's reading played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the card's wording, design 6.10), three-player games, with its negative cases. CR cites from memory (unverified and no network in this session); Scryfall
 * rulings could not be fetched.
 *
 *   CR 613.1d, 613.1f, 613.4b, 306.5b   "Each planeswalker with one or more loyalty counters on it loses all abilities and is a creature with power and toughness each equal to the
 *                                        number of loyalty counters on it."                                                                                   (Spark Rupture)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const handSize = (s: GameState, p: PlayerId): number => (s.zones.hand[p] ?? []).length;
const inZone = (s: GameState, zone: 'hand' | 'graveyard', p: PlayerId, name: string): boolean => (s.zones[zone][p] ?? []).some((id) => s.defs[s.objects[id]!.defId]!.name === name);

interface Picks { targets?: TargetChoice[]; yes?: boolean[]; objects?: ObjectId[] }
/** Answer the decisions in front of us until a player has priority; `yes` answers the yes/no questions in the order they are asked (then yes). What was asked is logged in `asked`. */
function settle(s0: GameState, p: Picks = {}, asked: string[] = []): GameState {
  let s = s0;
  const yes = [...(p.yes ?? [])];
  for (let guard = 0; s.pending && guard < 40; guard++) {
    const d = s.pending;
    if (d.kind === 'priority' || d.kind === 'declareAttackers' || d.kind === 'declareBlockers') break;
    asked.push(`${d.kind}:${d.player}`);
    if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: p.targets ?? [] });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: yes.length > 0 ? yes.shift()! : true });
    else if (d.kind === 'chooseObjects') { asked.push(`options:${[...d.options].sort().join(',')}`); s = answer(s, { kind: 'chooseObjects', ids: p.objects ?? d.options.slice(0, d.min) }); }
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((i) => i.id) });
    else break;
  }
  return s;
}
function resolveAll(s0: GameState, p: Picks = {}, asked: string[] = []): GameState {
  let s = settle(s0, p, asked);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 40; guard++) s = settle(pass(s), p, asked);
  return s;
}
const castNow = (s: GameState, name: string, p: Picks = {}, asked: string[] = []): GameState => resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), p, asked);
import { getChars } from '../../../src/rules/characteristics';
import { legalActions } from '../../../src/index';

const RUPTURE = card('Test Rupture', 'Enchantment', 'Each planeswalker with one or more loyalty counters on it loses all abilities and is a creature with power and toughness each equal to the number of loyalty counters on it.');
const WALKER = card('Test Walker', 'Legendary Planeswalker — Tester', '+1: You gain 1 life.\n−1: Draw a card.');
const SEER = card('Test Seer', 'Legendary Planeswalker — Seer', '+1: You gain 2 life.');
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const SHOCK = card('Test Shock', 'Instant', '~ deals 2 damage to any target.');
const WIPE = card('Test Wipe', 'Instant', 'Destroy target enchantment.');

describe('CR 613.1d, 613.1f, 613.4b: "Each planeswalker with one or more loyalty counters on it loses all abilities and is a creature with power and toughness each equal to the number of loyalty counters on it."', () => {
  const start = (rupture: boolean): GameState => mpScenario({ players: 3, defs: [RUPTURE, WALKER, SEER, BEAR, SHOCK, WIPE], zones: {
    p1: { hand: ['Test Shock', 'Test Wipe'], battlefield: [...(rupture ? ['Test Rupture'] : []), { name: 'Test Walker', counters: { loyalty: 3 } }, 'Test Bear'] as never },
    p2: { battlefield: [{ name: 'Test Seer', counters: { loyalty: 5 } }] as never }, p3: { battlefield: ['Test Bear'] } } });
  const loyal = (s: GameState): boolean => legalActions(s, 'p1').some((a) => a.kind === 'activate' && a.object === on(s, 'Test Walker', 'p1')[0]);
  it('is automated', () => expect(full(RUPTURE)).toBe(true));
  it('every player\'s planeswalker is a creature too, as large as its loyalty, and has no abilities: no loyalty ability can be activated', () => {
    const s = start(true);
    const w = getChars(s, on(s, 'Test Walker', 'p1')[0]!), q = getChars(s, on(s, 'Test Seer', 'p2')[0]!);
    expect(w.types).toEqual(expect.arrayContaining(['Planeswalker', 'Creature']));
    expect([w.power, w.toughness]).toEqual(['3', '3']);
    expect([q.power, q.toughness]).toEqual(['5', '5']);
    expect(w.abilities.length).toBe(0);
    expect(loyal(s)).toBe(false);
    const b = getChars(s, on(s, 'Test Bear', 'p1')[0]!);
    expect([b.power, b.toughness, b.types.includes('Planeswalker')]).toEqual(['2', '2', false]);
  });
  it('without it a planeswalker is no creature and its loyalty abilities can be activated; when it leaves, they come back (the negative cases)', () => {
    const s0 = start(false);
    expect(getChars(s0, on(s0, 'Test Walker', 'p1')[0]!).types).not.toContain('Creature');
    expect(loyal(s0)).toBe(true);
    const s1 = start(true);
    const s = castNow(s1, 'Test Wipe', { targets: [obj(on(s1, 'Test Rupture', 'p1')[0]!)] });
    expect(getChars(s, on(s, 'Test Walker', 'p1')[0]!).types).not.toContain('Creature');
    expect(loyal(s)).toBe(true);
  });
  it('damage dealt to such a planeswalker removes that many loyalty counters and stays on the creature: 2 damage to one with 3 loyalty leaves a 1/1 with 2 damage, which dies', () => {
    const s0 = start(true);
    const s = castNow(s0, 'Test Shock', { targets: [obj(on(s0, 'Test Walker', 'p1')[0]!)] });
    expect(on(s, 'Test Walker', 'p1')).toEqual([]);
    const t = castNow(s0, 'Test Shock', { targets: [obj(on(s0, 'Test Seer', 'p2')[0]!)] });
    const seer = on(t, 'Test Seer', 'p2')[0]!;
    expect(t.objects[seer]!.counters['loyalty']).toBe(3);
    expect([getChars(t, seer).power, getChars(t, seer).toughness]).toEqual(['3', '3']);
  });
});
