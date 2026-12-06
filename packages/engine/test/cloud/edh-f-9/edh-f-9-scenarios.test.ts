/**
 * Commander group F, part 4, round edh-f-9 (2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the cards' wordings, design 6.10), three-player games, each with its negative cases. CR cites from memory (unverified and no network in this session); Scryfall
 * rulings could not be fetched.
 *
 *   CR 118.12a, 701.21a, 701.9a, 608.2c  "Its controller loses 3 life unless they sacrifice another nonland permanent of their choice or discard a card."   (Torment of Venom)
 *   CR 601.2c, 601.7, 603.3d             "At the beginning of each player's upkeep, that player may put a +1/+1 counter on target creature of their choice." (Ley Line)
 *   CR 601.2h, 106.1, 608.2c             "When ~ enters, for each {U}{U} spent to cast it, draw a card."                                                      (Bladecoil Serpent)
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

const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const TITAN = card('Test Titan', 'Creature — Giant', '', { pt: ['6', '6'] });
const RELIC = card('Test Relic', 'Artifact', '');
const NOTE = card('Test Note', 'Sorcery', 'You gain 1 life.');

// ---- Torment of Venom -------------------------------------------------------------------------------------------------------------------------------------------

describe('CR 118.12a, 701.21a, 701.9a: "Put three -1/-1 counters on target creature. Its controller loses 3 life unless they sacrifice another nonland permanent of their choice or discard a card."', () => {
  const VENOM = card('Test Venom', 'Sorcery', 'Put three -1/-1 counters on target creature. Its controller loses 3 life unless they sacrifice another nonland permanent of their choice or discard a card.');
  const start = (p2: { battlefield: string[]; hand?: string[] }): GameState => mpScenario({ players: 3, defs: [VENOM, BEAR, TITAN, RELIC, NOTE], zones: { p1: { hand: ['Test Venom'], battlefield: ['Test Relic'] }, p2, p3: { battlefield: ['Test Bear'] } } });
  it('is automated', () => expect(full(VENOM)).toBe(true));
  it('the creature\'s controller may sacrifice ANOTHER nonland permanent of theirs: the creature itself and their lands are not offered, nor another player\'s permanents; then no life is lost', () => {
    const s0 = start({ battlefield: ['Test Titan', 'Test Relic', 'Test Bear', 'Plains'], hand: ['Test Note'] });
    const titan = on(s0, 'Test Titan', 'p2')[0]!, relic = on(s0, 'Test Relic', 'p2')[0]!, bear = on(s0, 'Test Bear', 'p2')[0]!;
    const asked: string[] = [];
    const s = castNow(s0, 'Test Venom', { targets: [obj(titan)], yes: [true], objects: [relic] }, asked);
    expect(s.objects[titan]!.counters['-1/-1']).toBe(3);
    expect(asked).toContain('yesNo:p2');
    expect(asked.filter((a) => a.startsWith('options:'))).toEqual([`options:${[relic, bear].sort().join(',')}`]);
    expect(on(s, 'Test Bear', 'p2').length).toBe(1);
    expect(on(s, 'Test Relic', 'p2')).toEqual([]);
    expect(on(s, 'Test Relic', 'p1').length).toBe(1);
    expect([life(s, 'p1'), life(s, 'p2'), life(s, 'p3')]).toEqual([20, 20, 20]);
    expect(inZone(s, 'hand', 'p2', 'Test Note')).toBe(true);
  });
  it('or discard a card instead: nothing is sacrificed and no life is lost', () => {
    const s0 = start({ battlefield: ['Test Titan', 'Test Relic'], hand: ['Test Note'] });
    const s = castNow(s0, 'Test Venom', { targets: [obj(on(s0, 'Test Titan', 'p2')[0]!)], yes: [false, true] });
    expect(on(s, 'Test Relic', 'p2').length).toBe(1);
    expect(inZone(s, 'graveyard', 'p2', 'Test Note')).toBe(true);
    expect(life(s, 'p2')).toBe(20);
  });
  it('negative: refusing both, they lose 3 life (the caster and the third player lose none)', () => {
    const s0 = start({ battlefield: ['Test Titan', 'Test Relic'], hand: ['Test Note'] });
    const s = castNow(s0, 'Test Venom', { targets: [obj(on(s0, 'Test Titan', 'p2')[0]!)], yes: [false, false] });
    expect(on(s, 'Test Relic', 'p2').length).toBe(1);
    expect(inZone(s, 'hand', 'p2', 'Test Note')).toBe(true);
    expect([life(s, 'p1'), life(s, 'p2'), life(s, 'p3')]).toEqual([20, 17, 20]);
  });
  it('negative: with only that creature, lands and no card in hand they cannot pay either way and lose 3 life; the creature is not sacrificed', () => {
    const s0 = start({ battlefield: ['Test Titan', 'Plains'] });
    const titan = on(s0, 'Test Titan', 'p2')[0]!;
    const s = castNow(s0, 'Test Venom', { targets: [obj(titan)] });
    expect(on(s, 'Test Titan', 'p2')).toEqual([titan]);
    expect(life(s, 'p2')).toBe(17);
  });
});

// ---- Ley Line ---------------------------------------------------------------------------------------------------------------------------------------------------

describe('CR 601.2c, 601.7, 603.3d: "At the beginning of each player\'s upkeep, that player may put a +1/+1 counter on target creature of their choice."', () => {
  const LINE = card('Test Line', 'Enchantment', "At the beginning of each player's upkeep, that player may put a +1/+1 counter on target creature of their choice.");
  const start = (): GameState => mpScenario({ players: 3, defs: [LINE, BEAR, TITAN], zones: { p1: { battlefield: ['Test Line', 'Test Bear'] }, p2: { battlefield: ['Test Titan'] } } });
  /** Pass to the upkeep of turn 2 (p2's) and stop at the first decision that is not priority. */
  const toUpkeepChoice = (s0: GameState): GameState => {
    let s = s0;
    for (let guard = 0; guard < 300; guard++) {
      const d = s.pending;
      if (s.turn.number === 2 && d && d.kind !== 'priority') return s;
      if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else s = pass(s);
    }
    throw new Error('no decision in the upkeep of turn 2');
  };
  it('is automated', () => expect(full(LINE)).toBe(true));
  it('in another player\'s upkeep THAT player (not the enchantment\'s controller) chooses the target, any creature, and may put the counter', () => {
    const s0 = toUpkeepChoice(start());
    expect([s0.turn.activePlayer, s0.turn.step, s0.pending!.kind, s0.pending!.player]).toEqual(['p2', 'upkeep', 'chooseTargets', 'p2']);
    const bear = on(s0, 'Test Bear', 'p1')[0]!;
    const asked: string[] = [];
    const s = resolveAll(s0, { targets: [obj(bear)], yes: [true] }, asked);
    expect(asked).toContain('yesNo:p2');
    expect(asked.some((a) => a.endsWith(':p1'))).toBe(false);
    expect(s.objects[bear]!.counters['+1/+1']).toBe(1);
  });
  it('negative: that player may decline: no counter is put', () => {
    const s0 = toUpkeepChoice(start());
    const titan = on(s0, 'Test Titan', 'p2')[0]!;
    const s = resolveAll(s0, { targets: [obj(titan)], yes: [false] });
    expect(s.objects[titan]!.counters['+1/+1'] ?? 0).toBe(0);
  });
});

// ---- Bladecoil Serpent ------------------------------------------------------------------------------------------------------------------------------------------

describe('CR 601.2h, 106.1: "When ~ enters, for each {U}{U} spent to cast it, draw a card."', () => {
  const SNAKE = card('Test Coil Snake', 'Creature — Snake', 'When this creature enters, for each {U}{U} spent to cast it, draw a card.', { pt: ['2', '2'], cost: '{4}' });
  /** Cast it with those lands; returns the state after its trigger resolved and how many cards were drawn (the hand before, less the spell itself). */
  const play = (lands: string[]): { s: GameState; drawn: number } => {
    const s0 = mpScenario({ players: 3, defs: [SNAKE], cards: ['Island'], zones: { p1: { hand: ['Test Coil Snake'], battlefield: lands } } });
    const s = resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Coil Snake', 'hand', 'p1') }));
    return { s, drawn: handSize(s, 'p1') - (handSize(s0, 'p1') - 1) };
  };
  it('is automated', () => expect(full(SNAKE)).toBe(true));
  it('cast with four blue mana: two cards; with three blue and one white: one card (whole pairs only)', () => {
    const four = play(['Island', 'Island', 'Island', 'Island']);
    expect(on(four.s, 'Test Coil Snake', 'p1').length).toBe(1);
    expect(four.drawn).toBe(2);
    expect(play(['Island', 'Island', 'Island', 'Plains']).drawn).toBe(1);
  });
  it('negative: cast with no blue mana, no card is drawn', () => {
    const none = play(['Plains', 'Plains', 'Plains', 'Plains']);
    expect(on(none.s, 'Test Coil Snake', 'p1').length).toBe(1);
    expect(none.drawn).toBe(0);
  });
});
