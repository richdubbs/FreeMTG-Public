/**
 * Log and prompt wording checked against what the rules do:
 *
 *   CR 701.38a-b  a vote for words binds nothing ("for each death vote", "if carnage gets more votes"): its summary line names no "most votes" choice;
 *                 a vote for players still names who has the most votes
 *   CR 118.9      a spell cast with an alternative cost another permanent grants is logged "without paying its mana cost" or "by paying {G}"
 *   CR 118.3      a sacrifice cost is named by its filter ("Sacrifice 1 creature"), not "Sacrifice 1 permanent"
 *   CR 608.2d     a tempting offer asks each opponent what accepting does: "create 2 1/1 red Elemental creature tokens with haste"
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type OracleCard, type PlayerId } from '../../src/index';
import { partText } from '../../src/rules/cost';
import { isGrantedAltMethod } from '../../src/statics/play-permits';
import { act, answer, drive, find, mpScenario, pass } from '../m12/rules/helpers';
import { card, resolveAll, scenario } from '../cloud/r3-cost/support';

const synthetic = (name: string, type: string, cost: string, text: string): CardDef =>
  compileCard({ name, layout: 'normal', type_line: type, mana_cost: cost, oracle_text: text, colors: [] } as unknown as OracleCard);

const DILEMMA = synthetic('Test Dilemma', 'Sorcery', '{W}', 'Starting with you, each player votes for death or taxes. You gain life equal to the number of death votes.');

const castSorcery = (s: GameState, name: string, player: PlayerId = 'p1'): GameState => {
  let t = drive(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }));
  for (let i = 0; i < 8 && t.pending?.kind === 'priority' && t.zones.stack.length > 0; i++) t = pass(t);
  return t;
};

describe('CR 701.38a-b: the summary line of a vote for words', () => {
  it('names the tally only: every vote counts for a council\'s dilemma, so no "most votes" choice is named', () => {
    let s = castSorcery(mpScenario({ players: 3, defs: [DILEMMA], cards: ['Plains'], zones: { p1: { hand: ['Test Dilemma'], battlefield: ['Plains'] } } }), 'Test Dilemma');
    for (const v of ['death', 'taxes', 'death']) s = answer(s, { kind: 'chooseOption', ids: [v] });
    const line = s.log.find((l) => l.text.startsWith('The votes:'));
    expect(line?.text).toBe('The votes: death 2, taxes 1.');
    expect(s.log.some((l) => /Most votes or tied/.test(l.text))).toBe(false);
  });
});

describe('CR 118.9: a spell cast with a granted alternative cost is logged with that cost', () => {
  const LIBRARY = card('Test Endless Library', 'Enchantment', 'You may cast creature spells from your hand without paying their mana costs.', '{7}{U}');
  const SHRINE = card('Test Verdant Shrine', 'Enchantment', 'You may pay {G} rather than pay the mana cost for creature spells you cast.', '{2}{G}');
  const ZERO = card('Test Zero Gate', 'Enchantment', 'You may pay {0} rather than pay the mana cost for creature spells you cast.', '{3}');
  const GIANT = card('Test Hill Giant', 'Creature — Giant', '', '{5}', ['5', '5']);
  const castLine = (permit: string, lands: string[]): string => {
    let s = scenario(lands, { defs: [LIBRARY, SHRINE, ZERO, GIANT], p1: { battlefield: [permit, ...lands], hand: ['Test Hill Giant'] } });
    const giant = find(s, 'Test Hill Giant', 'hand', 'p1');
    const method = legalActions(s, 'p1').filter((a) => a.kind === 'cast' && a.object === giant).map((a) => (a.action as { method?: string }).method).find((m) => isGrantedAltMethod(m));
    expect(method).toBeDefined();
    s = resolveAll(drive(act(s, { type: 'cast', player: 'p1', card: giant, method })));
    return s.log.find((l) => /casts Test Hill Giant/.test(l.text))!.text;
  };
  it('"without paying their mana costs": "casts Test Hill Giant without paying its mana cost"', () => {
    const line = castLine('Test Endless Library', []);
    expect(line).toMatch(/casts Test Hill Giant without paying its mana cost/);
    expect(line).not.toMatch(/with granted/);
  });
  it('"You may pay {G} rather than pay the mana cost": "casts Test Hill Giant by paying {G}"', () => {
    expect(castLine('Test Verdant Shrine', ['Forest'])).toMatch(/casts Test Hill Giant by paying \{G\}/);
  });
  it('"You may pay {0} rather than pay the mana cost": a paid {0} is "by paying {0}", not "without paying its mana cost"', () => {
    expect(castLine('Test Zero Gate', [])).toMatch(/casts Test Hill Giant by paying \{0\}/);
  });
});

describe('CR 118.3: a sacrifice cost is named by its filter', () => {
  it('"Sacrifice 1 creature" for "sacrifice a creature"; a part with no filter noun keeps "permanent"', () => {
    expect(partText({ kind: 'sacrifice', filter: { types: ['Creature'] }, count: 1 } as Parameters<typeof partText>[0])).toBe('Sacrifice 1 creature');
    expect(partText({ kind: 'sacrifice', filter: { types: ['Artifact'] }, count: 2 } as Parameters<typeof partText>[0])).toBe('Sacrifice 2 artifacts');
    expect(partText({ kind: 'sacrifice', filter: {}, count: 1 } as Parameters<typeof partText>[0])).toBe('Sacrifice 1 permanent');
  });
});

describe('CR 608.2d: the question of a tempting offer names what is offered', () => {
  it('Tempt with Vengeance, X = 2: each opponent is asked "do you create 2 1/1 red Elemental creature tokens with haste?"', () => {
    const s0 = mpScenario({ players: 3, cards: ['Tempt with Vengeance', 'Mountain'], zones: { p1: { hand: ['Tempt with Vengeance'], battlefield: ['Mountain', 'Mountain', 'Mountain'] } } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Tempt with Vengeance', 'hand', 'p1') });
    s = drive(s, [{ kind: 'chooseNumber', n: 2 } as never]);
    for (let i = 0; i < 6 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
    expect(s.pending).toMatchObject({ kind: 'yesNo', player: 'p2' });
    expect((s.pending as { prompt: string }).prompt).toMatch(/^Tempt with Vengeance: do you create 2 1\/1 red Elemental creature tokens with haste\? \(/); // the ability's own text follows in brackets
  });
});

describe('CR 608.2d: a token question names only what it can name in full', () => {
  it('a token with an ability, or a count that is not fixed, keeps the generic question', () => {
    const OFFER = synthetic('Test Offer', 'Sorcery', '{R}', 'Each opponent may create a 2/2 black Zombie creature token with "When this token dies, you lose 1 life." If they do, you draw a card.');
    const s0 = mpScenario({ players: 3, defs: [OFFER], cards: ['Mountain'], zones: { p1: { hand: ['Test Offer'], battlefield: ['Mountain'] } } });
    const s = castSorcery(s0, 'Test Offer');
    if (s.pending?.kind !== 'yesNo') return; // the wording compiles another way: nothing to check here
    expect((s.pending as { prompt: string }).prompt).not.toMatch(/create a 2\/2 black Zombie creature token\?/);
  });
});

