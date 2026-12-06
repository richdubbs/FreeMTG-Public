/**
 * edh-e-133 (group E): played scenarios of the engine behaviour this round adds, through applyAction with synthetic cards (invented wordings, design 6.10)
 * compiled by the game's default compiler. Nothing is mocked.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type AbilityDef, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, answer, find, life, passBoth, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, cost = '{0}', pt?: [string, string], colors: string[] = []): CardDef {
  return compileCard({ name, layout: 'normal', type_line: type, oracle_text: text, mana_cost: cost, colors, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard as never);
}
const manualParts = (d: CardDef): AbilityDef[] => d.faces.flatMap((f) => f.abilities).filter((a) => a.kind === 'manual' || JSON.stringify(a).includes('"op":"manual"'));
const player = (id: 'p1' | 'p2'): TargetChoice => ({ kind: 'player', id } as TargetChoice);
const BASICS = ['Mountain', 'Island', 'Swamp', 'Forest', 'Plains'];
const named = (s: GameState, name: string): ObjectId[] => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === name);

/** Answer the decisions in front of us until the stack is empty. */
function settle(s0: GameState, o: { targets?: TargetChoice[][]; picks?: ObjectId[][] } = {}): GameState {
  let s = s0;
  for (let i = 0; i < 60 && !s.result; i++) {
    if (s.pending?.kind === 'priority') { if (s.zones.stack.length === 0) break; s = passBoth(s); continue; }
    const d = s.pending as { kind: string };
    if (d.kind === 'chooseTargets' && (o.targets?.length ?? 0) > 0) s = answer(s, { kind: 'chooseTargets', targets: o.targets!.shift()! });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseObjects' && (o.picks?.length ?? 0) > 0) s = answer(s, { kind: 'chooseObjects', ids: o.picks!.shift()! });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true } as DecisionAnswer);
    else break;
  }
  return s;
}

describe('CR 107.4, 202.1, 113.7a: "the number of red mana symbols in the sacrificed creature\'s mana cost" (q manaSymbols of the sacrificed object)', () => {
  const ALTAR = card('Test Ember Altar', 'Enchantment', "{0}, Sacrifice a creature: ~ deals damage to any target equal to the number of red mana symbols in the sacrificed creature's mana cost.");
  const TWIN = card('Test Twin Flame', 'Creature — Elemental', '', '{1}{R}{R}', ['2', '2'], ['R']);
  const OX = card('Test Plain Ox', 'Creature — Ox', '', '{2}{G}', ['2', '2'], ['G']);
  const DEFS = [ALTAR, TWIN, OX];
  it('is automated with the symbols of the sacrificed object', () => {
    expect(manualParts(ALTAR)).toEqual([]);
    expect(JSON.stringify(ALTAR.faces[0]!.abilities)).toContain('"q":"manaSymbols"');
    expect(JSON.stringify(ALTAR.faces[0]!.abilities)).toContain('"costSacrificed"');
  });
  const run = (victim: string): GameState => {
    let s = scenario(BASICS, { p1: { battlefield: ['Test Ember Altar', victim] }, defs: DEFS });
    const altar = named(s, 'Test Ember Altar')[0]!;
    s = act(s, { type: 'activate', player: 'p1', source: altar, ability: 'p:0:0' });
    return settle(s, { targets: [[player('p2')]], picks: [[named(s, victim)[0]!]] });
  };
  it('two red symbols deal 2 damage', () => {
    const s = run('Test Twin Flame');
    expect(named(s, 'Test Twin Flame')).toEqual([]);
    expect(life(s, 'p2')).toBe(18);
  });
  it('a creature with no red symbol deals 0 damage (negative)', () => {
    const s = run('Test Plain Ox');
    expect(named(s, 'Test Plain Ox')).toEqual([]);
    expect(life(s, 'p2')).toBe(20);
  });
});

describe("CR 105.1, 701.9a, 113.7a: \"discards all cards of each of the sacrificed creature's colors\" (sharesWith color of the sacrificed object)", () => {
  const EXTRACT = card('Test Color Purge', 'Sorcery', "As an additional cost to cast this spell, sacrifice a creature.\nTarget player reveals their hand and discards all cards of each of the sacrificed creature's colors.", '{0}');
  const GOLEM = card('Test Gilded Drake', 'Creature — Drake', '', '{1}{R}{G}', ['2', '2'], ['R', 'G']);
  const CONSTRUCT = card('Test Gray Construct', 'Artifact Creature — Construct', '', '{2}', ['1', '1']);
  const RED = card('Test Red Spark', 'Instant', 'Test Red Spark deals 1 damage to any target.', '{R}', undefined, ['R']);
  const GREEN = card('Test Green Growth', 'Instant', 'You gain 1 life.', '{G}', undefined, ['G']);
  const BLUE = card('Test Blue Glimpse', 'Instant', 'Draw a card.', '{U}', undefined, ['U']);
  const ROCK = card('Test Plain Rock', 'Artifact', '', '{1}');
  const DEFS = [EXTRACT, GOLEM, CONSTRUCT, RED, GREEN, BLUE, ROCK];
  it('is automated with the colors shared with the sacrificed object', () => {
    expect(manualParts(EXTRACT)).toEqual([]);
    expect(JSON.stringify(EXTRACT.faces[0]!.abilities)).toContain('"quality":"color"');
  });
  const run = (victim: string): GameState => {
    let s = scenario(BASICS, { p1: { hand: ['Test Color Purge'], battlefield: [victim] }, p2: { hand: ['Test Red Spark', 'Test Green Growth', 'Test Blue Glimpse', 'Test Plain Rock'] }, defs: DEFS });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Color Purge', 'hand', 'p1') });
    return settle(s, { targets: [[player('p2')]], picks: [[named(s, victim)[0]!]] });
  };
  const hand = (s: GameState): string[] => s.zones.hand['p2']!.map((id) => s.defs[s.objects[id]!.defId]!.name).sort();
  it('a red-green creature takes the red and green cards, not the blue or colorless one', () => {
    const s = run('Test Gilded Drake');
    expect(named(s, 'Test Gilded Drake')).toEqual([]);
    expect(hand(s)).toEqual(['Test Blue Glimpse', 'Test Plain Rock']);
  });
  it('a colorless creature takes nothing (negative)', () => {
    const s = run('Test Gray Construct');
    expect(hand(s)).toEqual(['Test Blue Glimpse', 'Test Green Growth', 'Test Plain Rock', 'Test Red Spark']);
  });
});
