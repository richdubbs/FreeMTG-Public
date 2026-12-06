import { describe, expect, it } from 'vitest';
import { compileCard, type GameState, type OracleCard, type StopSettings } from '../../src/index';
import { CHARS_CACHE_STATS } from '../../src/rules/characteristics';
import { spellAbilityGrantsPossible } from '../../src/statics/rule-sources';
import { act, find, scenario } from '../m3/scenario';
import { mpScenario } from '../m12/rules/helpers';

// A static ability that names spells on the stack ("can't be countered") next to one that grants an ability to permanents: nothing can give a spell an
// ability, so asking whether a player could cast a card must not lay out every object again for each card in their hand.
const RHYTHM = compileCard({ layout: 'normal', name: 'Rhythm of the Wild', mana_cost: '{1}{R}{G}', type_line: 'Enchantment', colors: ['R', 'G'],
  oracle_text: "Creature spells you control can't be countered.\nNontoken creatures you control have riot." } as OracleCard);

const STOPS: StopSettings = { ownTurn: ['main1', 'declareBlockers', 'main2'], opponentTurn: ['upkeep', 'declareAttackers', 'declareBlockers', 'end'], fullControl: false };

function game(): GameState {
  const hand = [...Array(6).fill('Craw Wurm'), 'Hill Giant'];
  const field = (n: number) => [...Array(n).fill('Grizzly Bears'), ...Array(4).fill({ name: 'Forest', tapped: true })];
  let s = mpScenario({
    cards: ['Craw Wurm', 'Hill Giant', 'Grizzly Bears', 'Forest'], defs: [RHYTHM],
    zones: { p1: { battlefield: ['Rhythm of the Wild', ...field(20)], hand: hand.slice(1) }, p2: { battlefield: field(20), hand }, p3: { battlefield: field(20), hand }, p4: { battlefield: field(20), hand } },
  });
  // p1 stops only in their first main phase (a Plains they drew would stop them in the second one)
  s = { ...s, players: s.players.map((p) => ({ ...p, stops: { ...STOPS, ownTurn: p.id === 'p1' ? ['main1'] : [...STOPS.ownTurn], opponentTurn: [...STOPS.opponentTurn] } })) };
  return s;
}

describe('an answer that walks through steps where the other players have a stop', () => {
  it('p1 declares no attackers: the game reaches p2\'s first main phase with few layer computations, quickly', () => {
    const s0 = act(game(), { type: 'pass', player: 'p1' });
    expect(s0.pending?.kind).toBe('declareAttackers');
    const noAttack = (s: GameState): GameState => act(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'declareAttackers', attacks: [] } });
    noAttack(s0); // warm-up (definitions, templates)
    CHARS_CACHE_STATS.misses = 0;
    const t0 = performance.now();
    const s = noAttack(s0);
    const ms = performance.now() - t0;
    expect(s.turn.activePlayer).toBe('p2');
    expect(s.turn.step).toBe('main1');
    expect(s.pending?.player).toBe('p2');
    // each of the other players is asked at p1's end step, and p1, p3 and p4 at p2's upkeep, whether they could cast one of their creature cards: the card is
    // turned away by its timing, without every object's characteristics computed again as though the card were a spell (82 such computations before)
    expect(CHARS_CACHE_STATS.misses).toBeLessThan(30);
    expect(ms).toBeLessThan(1500);
  }, 60_000);
});

describe('the check that something could grant an ability to a spell', () => {
  const SCHEMER = compileCard({ layout: 'normal', name: 'Test Schemer', mana_cost: '{2}{U}', type_line: 'Creature — Human', colors: ['U'], power: '2', toughness: '2',
    oracle_text: 'Each instant spell you cast has conspire.' } as OracleCard);
  it('a card that names the stack only in another ability grants nothing to spells', () => {
    const s = scenario(['Lightning Bolt'], { defs: [RHYTHM], p1: { battlefield: ['Rhythm of the Wild'], hand: ['Lightning Bolt'] } });
    expect(spellAbilityGrantsPossible(s, find(s, 'Lightning Bolt', 'hand'), 'p1')).toBe(false);
  });
  it('a granter whose definition only a library card holds (a copy of it keeps the grant) still counts', () => {
    const s = scenario(['Lightning Bolt'], { defs: [RHYTHM, SCHEMER], p1: { battlefield: ['Rhythm of the Wild'], hand: ['Lightning Bolt'], library: ['Test Schemer'] } });
    expect(spellAbilityGrantsPossible(s, find(s, 'Lightning Bolt', 'hand'), 'p1')).toBe(true);
  });
});
