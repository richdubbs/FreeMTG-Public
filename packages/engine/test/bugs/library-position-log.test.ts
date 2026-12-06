/**
 * CR 401.4, 400.2: a log line for a card put into a library says where it went (top, bottom, Nth from the top) when the effect names a place; "shuffle it into"
 * keeps the plain words (the shuffle line follows). A card from a hidden hand is still "a card" to the other player. Real Oracle wordings, compiled as synthetic cards.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type DecisionAnswer, type GameState, type OracleCard, type PlayerId } from '../../src/index';
import { answer, find, pass, scenario } from '../m3/scenario';
import { cast, target } from '../m5/cr-examples/helpers';

const card = (name: string, type: string, text: string, pt?: [string, string]): CardDef => compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const CONDEMN = card('Test Condemn', 'Instant', "Put target attacking creature on the bottom of its owner's library. Its controller gains life equal to its toughness.");
const CONDEMN_ANY = card('Test Condemn Any', 'Instant', "Put target creature on the bottom of its owner's library. Its controller gains life equal to its toughness.");
const OUST = card('Test Oust', 'Sorcery', "Put target creature into its owner's library second from the top. Its controller gains 3 life.");
const GRIPTIDE = card('Test Griptide', 'Instant', "Put target creature on top of its owner's library.");
const BURIAL = card('Test Burial', 'Sorcery', "Put all creatures on the bottom of their owners' libraries.");
const CHAOS = card('Test Chaos', 'Instant', "The owner of target permanent shuffles it into their library, then reveals the top card of their library. If it's a permanent card, they put it onto the battlefield.");
const APPROACH = card('Test Approach', 'Sorcery', "If this spell was cast from your hand and you've cast another spell named Test Approach this game, you win the game. Otherwise, put Test Approach into its owner's library seventh from the top and you gain 7 life.");
const BRAINSTORM = card('Test Brainstorm', 'Instant', 'Draw three cards, then put two cards from your hand on top of your library in any order.');
const IMPULSE = card('Test Impulse', 'Instant', 'Look at the top four cards of your library. Put one of them into your hand and the rest on the bottom of your library in any order.');

function settle(s: GameState): GameState {
  for (let i = 0; i < 80; i++) {
    const d = s.pending as unknown as { kind: string; items?: { id: string }[]; options?: (string | { id: string })[]; min?: number } | null;
    if (!d) return s;
    if (d.kind === 'priority') { if (s.zones.stack.length === 0) return s; s = pass(s); continue; }
    if (d.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
    if (d.kind === 'order') { s = answer(s, { kind: 'order', ids: d.items!.map((x) => x.id) } as DecisionAnswer); continue; }
    if (d.kind === 'chooseObjects') { s = answer(s, { kind: 'chooseObjects', ids: d.options!.slice(0, Math.max(1, d.min ?? 0)).map((o) => (typeof o === 'string' ? o : o.id)) } as DecisionAnswer); continue; }
    throw new Error(`unexpected ${d.kind}`);
  }
  return s;
}

/** Alice casts `def` (aimed at Bob's Test Bear when `aimed`); the new log lines each player reads. */
function run(def: CardDef, aimed: boolean): { p1: string[]; p2: string[] } {
  let s = scenario(['Island'], { defs: [def, BEAR], p1: { hand: [def.name, 'Test Bear', 'Test Bear'], library: Array(10).fill('Island') }, p2: { battlefield: ['Test Bear'], library: Array(10).fill('Island') } });
  const at = s.log.length;
  s = settle(cast(s, def.name, aimed ? [target(find(s, 'Test Bear', 'battlefield', 'p2'))] : []));
  const lines = (p: PlayerId) => viewFor(s, p).log.slice(at).map((l) => l.text);
  return { p1: lines('p1'), p2: lines('p2') };
}

describe('log lines say where in the library a card went (CR 401.4)', () => {
  it('Condemn-style "on the bottom of its owner\'s library"', () => {
    const { p1, p2 } = run(CONDEMN_ANY, true);
    for (const l of [p1, p2]) expect(l).toContain("Test Bear is put on the bottom of its owner's library.");
    expect(CONDEMN.automation.level).toBe('full');
  });
  it('Griptide "on top of its owner\'s library"', () => {
    expect(run(GRIPTIDE, true).p2).toContain("Test Griptide resolves: Test Bear is put on top of its owner's library.");
  });
  it('Oust "second from the top"', () => {
    expect(run(OUST, true).p2).toContain("Test Bear is put into its owner's library second from the top.");
  });
  it('Approach of the Second Sun "seventh from the top"', () => {
    expect(run(APPROACH, false).p2).toContain("Test Approach is put into its owner's library seventh from the top.");
  });
  it('Hallowed Burial "on the bottom of their owners\' libraries"', () => {
    expect(run(BURIAL, false).p1).toContain("Test Burial resolves: Test Bear is put on the bottom of its owner's library.");
  });
  it('Chaos Warp: no place named, the shuffle line follows', () => {
    const { p2 } = run(CHAOS, true);
    const i = p2.indexOf("Test Bear is put into its owner's library.");
    expect(i).toBeGreaterThanOrEqual(0);
    expect(p2[i + 1]).toBe('Bob shuffles their library.');
  });
  it('Brainstorm: the opponent reads "a card ... on top", never its name', () => {
    const { p1, p2 } = run(BRAINSTORM, false);
    expect(p1.filter((l) => l === "Test Bear is put on top of its owner's library." || l === "Island is put on top of its owner's library.")).toHaveLength(2);
    expect(p2.filter((l) => l === "A card is put on top of Alice's library.")).toHaveLength(2);
    expect(p2.some((l) => /Test Bear|Island/.test(l) && /library/.test(l))).toBe(false);
  });
  it('Impulse: the rest go "on the bottom", unnamed to the opponent', () => {
    const { p2 } = run(IMPULSE, false);
    expect(p2.filter((l) => l === "A card is put on the bottom of Alice's library.")).toHaveLength(3);
    expect(p2.some((l) => /Island/.test(l))).toBe(false);
  });
});
