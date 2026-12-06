/**
 * Round edh-j-318: Alrund, God of the Cosmos's wording played through the engine with synthetic cards (invented names, design 6.10) compiled by the default compiler.
 *   "~ gets +1/+1 for each card in your hand and each foretold card you own in exile." (CR 702.143a, 400.7, 613.4c)
 *   "At the beginning of your end step, choose a card type, then reveal the top two cards of your library. Put all cards of the chosen type revealed this way into your hand and the
 *    rest on the bottom of your library in any order." (CR 205.2a, 607.2d, 701.20a, 401.4)
 * Rulings (Scryfall, 2021-02-05): the foretold cards are the face-down cards you own in exile that were foretold; a card exiled face down by another effect does not count; Alrund counts
 * the cards in hand, itself not among them. CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, legalActions, type Action, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, advanceTo, answer, pass, scenario } from '../../m3/scenario';
import { drive, until, lands } from '../../m6/dfc/support';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;

const COSMOS = card('Test Star Titan', 'Legendary Creature — God', 'Test Star Titan gets +1/+1 for each card in your hand and each foretold card you own in exile.\nAt the beginning of your end step, choose a card type, then reveal the top two cards of your library. Put all cards of the chosen type revealed this way into your hand and the rest on the bottom of your library in any order.', { pt: ['1', '1'], cost: '{2}{U}' });
const HOUND = card('Test Sky Hound', 'Creature — Hound', '', { pt: ['2', '2'] });
const OWL = card('Test Night Owl', 'Creature — Bird', '', { pt: ['1', '1'] });
const GLEAM = card('Test Gleam', 'Instant', 'You gain 1 life.');
const PEBBLE = card('Test Pebble', 'Artifact', '');
const COMET = card('Test Foretold Comet', 'Sorcery', 'You gain 5 life.\nForetell {1}{R}', { cost: '{3}{R}{R}' });
const PLAIN = card('Test Hand Card', 'Sorcery', 'You gain 1 life.');
const DEFS = [COSMOS, HOUND, OWL, GLEAM, PEBBLE, COMET, PLAIN];

const titan = (s: GameState): string => s.zones.battlefield.find((id) => nameOf(s, id) === 'Test Star Titan')!;
const pt = (s: GameState): string => `${getChars(s, titan(s))!.power}/${getChars(s, titan(s))!.toughness}`;
const handNames = (s: GameState, who = 'p1'): string[] => s.zones.hand[who]!.map((id) => nameOf(s, id)).sort();
const libNames = (s: GameState, who = 'p1'): string[] => s.zones.library[who]!.map((id) => nameOf(s, id));
/** Settle the end step trigger: choose `type` when asked, take the rest of the decisions in their default order. */
function endStep(s0: GameState, type: string): GameState {
  let s = advanceTo(s0, 1, 'end');
  for (let g = 0; g < 40 && (s.pending?.kind !== 'priority' || s.zones.stack.length > 0 || s.turn.step === 'end' && g === 0); g++) {
    const d = s.pending;
    if (d?.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: type } as never);
    else if (d?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.min) });
    else if (d?.kind === 'order') s = answer(s, { kind: 'order', ids: (d as unknown as { items: { id: string }[] }).items.map((i) => i.id) });
    else if (d?.kind === 'priority') s = pass(s);
    else throw new Error(`unexpected ${d?.kind}`);
  }
  return s;
}

describe('Alrund, God of the Cosmos: "gets +1/+1 for each card in your hand and each foretold card you own in exile" (CR 702.143a, 613.4c)', () => {
  it('is full', () => expect(full(COSMOS), JSON.stringify(COSMOS.automation)).toBe(true));
  const board = (): GameState => scenario([], { defs: DEFS, p1: { hand: ['Test Hand Card', 'Test Hand Card'], battlefield: ['Test Star Titan'] } });
  it('counts the cards in its controller\'s hand (1/1 + 2)', () => expect(pt(board())).toBe('3/3'));
  it('counts a foretold card its controller owns in exile; not a card exiled but not foretold, not an opponent\'s foretold card', () => {
    const s = board();
    const mine = s.zones.exile.length;
    expect(mine).toBe(0);
    const put = (owner: string, foretold: boolean): void => {
      const id = `x${s.counters.object++}`;
      s.objects[id] = { id, kind: 'card', cardId: `cx${s.counters.card++}`, defId: 'Test Foretold Comet', owner, controller: owner, zone: 'exile', timestamp: s.counters.timestamp++, tapped: false, flipped: false, faceDown: true, phasedOut: false, face: 0, controlledSinceTurn: 0, counters: {}, damage: 0, deathtouchDamaged: false, ...(foretold ? { chosen: { foretold: 1 } } : {}) } as never;
      s.zones.exile.push(id);
    };
    put('p2', true); // an opponent's foretold card
    put('p1', false); // exiled face down, not foretold
    expect(pt(s)).toBe('3/3');
    put('p1', true);
    expect(pt(s)).toBe('4/4');
  });
  it('really foretelling a card from the hand: one card leaves the hand and one foretold card appears in exile, so the size is the same', () => {
    const FIELD = lands('Mountain', 3);
    let s = scenario(['Mountain'], { defs: DEFS, p1: { hand: ['Test Foretold Comet'], battlefield: ['Test Star Titan', ...FIELD] } });
    expect(pt(s)).toBe('2/2'); // 1/1 and one card in hand
    const a = legalActions(s, 'p1').find((x) => x.kind === 'special' && nameOf(s, x.object!) === 'Test Foretold Comet')?.action as Action;
    expect(a).toBeDefined();
    s = drive(act(s, a));
    s = until(s, (t) => t.zones.stack.length === 0 && t.pending?.kind === 'priority');
    expect(s.zones.exile.some((id) => nameOf(s, id) === 'Test Foretold Comet')).toBe(true);
    expect(pt(s)).toBe('2/2'); // out of the hand, into exile foretold
  });
});

describe('Alrund, God of the Cosmos: the end step trigger (CR 205.2a, 607.2d, 701.20a, 401.4)', () => {
  const lib = (...names: string[]) => names;
  const board = (top: string[]): GameState => scenario([], { defs: DEFS, p1: { library: top, battlefield: ['Test Star Titan'] } });
  it('is full', () => expect(full(COSMOS), JSON.stringify(COSMOS.automation)).toBe(true));
  it('takes the cards of the chosen type from the top two into the hand, the other revealed card goes to the bottom, and the third card stays on top', () => {
    const s = endStep(board(lib('Test Sky Hound', 'Test Gleam', 'Test Pebble')), 'Creature');
    expect(handNames(s)).toContain('Test Sky Hound');
    expect(handNames(s)).not.toContain('Test Gleam');
    expect(libNames(s)[0]).toBe('Test Pebble');
    expect(libNames(s).slice(-1)[0]).toBe('Test Gleam');
  });
  it('takes ALL the cards of the chosen type (both creatures), and the third card is not revealed', () => {
    const s = endStep(board(lib('Test Sky Hound', 'Test Night Owl', 'Test Pebble')), 'Creature');
    expect(handNames(s).filter((n) => n.startsWith('Test Sky') || n.startsWith('Test Night'))).toEqual(['Test Night Owl', 'Test Sky Hound']);
    expect(libNames(s)[0]).toBe('Test Pebble');
  });
  it('negative: when neither revealed card has the chosen type, both go to the bottom of the library and the hand is unchanged', () => {
    const before = handNames(board(lib('Test Gleam', 'Test Pebble')));
    const s = endStep(board(lib('Test Gleam', 'Test Pebble', 'Test Sky Hound')), 'Land');
    expect(handNames(s)).toEqual(before);
    expect(libNames(s)[0]).toBe('Test Sky Hound');
    expect(libNames(s).slice(-2).sort()).toEqual(['Test Gleam', 'Test Pebble']);
  });
  it('another type of the same card: choosing Artifact takes the artifact and leaves the creature at the bottom', () => {
    const s = endStep(board(lib('Test Sky Hound', 'Test Pebble', 'Test Gleam')), 'Artifact');
    expect(handNames(s)).toContain('Test Pebble');
    expect(handNames(s)).not.toContain('Test Sky Hound');
    expect(libNames(s).slice(-1)[0]).toBe('Test Sky Hound');
  });
});
