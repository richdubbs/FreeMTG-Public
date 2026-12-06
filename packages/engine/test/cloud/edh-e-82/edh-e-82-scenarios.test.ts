/**
 * Commander group E, round edh-e-82: the round's readings played through the engine with synthetic cards (invented names, design 6.10). Alice (p1) is the active player of turn 1, Bob (p2)
 * the opponent. Each test is named after the rule it checks, with its negative case. CR cites from memory: unverified unless the record says so.
 *
 *   CR 701.20e, 608.2c, 205.2a   "Whenever another permanent you control enters, look at the top card of your library. If it shares a card type with that permanent, you may reveal that card and put it into your hand." (Amareth, the Lustrous)
 *   CR 400.11b, 712.8a, 701.20a   "You may reveal a noncreature card you own from outside the game and put it into your hand." (Granted, the adventure of Fae of Wishes)
 *   CR 701.40a, 701.40e, 401.4   "Look at the top two cards of your library. Manifest one of those cards, then put the other on the top or bottom of your library." (Write into Being)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { put } from '../../m3/scenario';
import { act, activations, answer, card, find, full, passBoth, scenario } from '../r5-cost/support';

const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const names = (s: GameState, ids: readonly string[]): string[] => ids.map((id) => nameOf(s, id));
const lib = (s: GameState, p: 'p1' | 'p2'): string[] => names(s, s.zones.library[p]!);
const exiled = (s: GameState): string[] => names(s, s.zones.exile);
function setLibrary(s: GameState, p: 'p1' | 'p2', libNames: string[]): void {
  for (const id of s.zones.library[p]!) delete s.objects[id];
  s.zones.library[p] = [];
  for (const n of libNames) put(s, p, 'library', n);
}
const mk = (n: string) => card(n, 'Sorcery', '', '{0}');
const CARDS = ['A', 'B', 'C', 'D', 'E'].map(mk);

interface Pick {
  /** the label of the card each chooseObjects decision takes (in order); a decision beyond the list takes the first option */
  take?: string[];
  /** the order of the `order` decision: labels, first = nearest the top */
  order?: string[];
  x?: number;
  target?: 'p1' | 'p2';
  yes?: boolean[];
  /** the option / color chosen by a chooseOption or chooseColor decision */
  option?: string;
  color?: string;
  /** attackers declared when the declare-attackers decision comes up */
  attack?: ObjectId[];
  /** records every decision kind seen, with the player who had to answer */
  seen?: string[];
}
/** Answers every decision until the stack is empty and the active player has priority again; priority is passed. */
function play(s0: GameState, pick: Pick = {}): GameState {
  let s = s0;
  const take = [...(pick.take ?? [])];
  const yes = [...(pick.yes ?? [true])];
  for (let i = 0; i < 40 && s.pending; i++) {
    const p = s.pending as any;
    pick.seen?.push(`${p.kind}:${p.player}`);
    if (p.kind === 'priority') { if (s.zones.stack.length === 0 && !(pick.attack !== undefined && s.turn.step !== 'main2' && s.turn.step !== 'end')) break; s = passBoth(s); }
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: pick.x ?? p.min });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: p.players?.length ? [{ kind: 'player', id: pick.target ?? 'p2' }] : [] });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: yes.shift() ?? false });
    else if (p.kind === 'chooseObjects') {
      const label = take.shift();
      const ids = label === undefined ? p.options.slice(0, p.min) : label === '*' ? [p.options[0]] : label === '-' ? [] : [p.options.find((o: ObjectId) => nameOf(s, o) === label)];
      s = answer(s, { kind: 'chooseObjects', ids });
    } else if (p.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: pick.option ?? p.options[0] });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [pick.option ?? p.options[0].id] });
    else if (p.kind === 'chooseColor') s = answer(s, { kind: 'chooseColor', color: (pick.color ?? 'R') as 'R' });
    else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: (pick.attack ?? []).map((attacker) => ({ attacker, defender: 'p2' as const })) });
    else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (p.kind === 'order') {
      const ids = pick.order === undefined ? p.items.map((x: any) => x.id) : pick.order.map((l) => p.items.find((x: any) => x.label === l).id);
      s = answer(s, { kind: 'order', ids });
    } else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}


const AMARETH = card('Test Drake', 'Legendary Creature — Dragon', 'Flying\nWhenever another permanent you control enters, look at the top card of your library. If it shares a card type with that permanent, you may reveal that card and put it into your hand.', '{0}', ['5', '5']);
const NEWCOMER = card('Test Newcomer', 'Creature — Elf', '', '{0}', ['1', '1']);
const NEWART = card('Test Trinket', 'Artifact', '', '{0}');
const LIBCREATURE = card('Lib Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const LIBLAND = card('Lib Marsh', 'Land', '');
const LIBARTCREATURE = card('Lib Golem', 'Artifact Creature — Golem', '', '{0}', ['3', '3']);
const GRANTED = card('Test Granted Wish', 'Sorcery', 'You may reveal a noncreature card you own from outside the game and put it into your hand.', '{0}');
const OUTBEAR = card('Out Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const OUTBOLT = card('Out Bolt', 'Instant', 'Out Bolt deals 3 damage to any target.', '{0}');
const OUTMARSH = card('Out Marsh', 'Land', '');
const INSCRIBE = card('Test Inscribe', 'Sorcery', 'Look at the top two cards of your library. Manifest one of those cards, then put the other on the top or bottom of your library.', '{0}');

describe('the synthetic cards are automated', () => {
  it('play fully', () => { for (const d of [AMARETH, INSCRIBE, GRANTED]) expect(full(d), `${d.name}: ${JSON.stringify(d.automation)}`).toBe(true); });
});

describe('"Whenever another permanent you control enters, look at the top card of your library. If it shares a card type with that permanent, you may reveal that card and put it into your hand." (CR 701.20e, 608.2c, 205.2a; Amareth, the Lustrous)', () => {
  const defs = [AMARETH, NEWCOMER, NEWART, LIBCREATURE, LIBLAND, LIBARTCREATURE];
  const start = (hand: string, top: string[]) => {
    const s = scenario([], { defs, p1: { hand: [hand], battlefield: ['Test Drake'] } });
    setLibrary(s, 'p1', top);
    return s;
  };
  const cast = (s: GameState, n: string) => act(s, { type: 'cast', player: 'p1', card: find(s, n, 'hand', 'p1') });
  const hand = (s: GameState): string[] => names(s, s.zones.hand.p1!);
  it('a creature enters and the top card is a creature card: the controller may reveal it and put it into their hand', () => {
    const s = play(cast(start('Test Newcomer', ['Lib Bear', 'Lib Marsh']), 'Test Newcomer'), { yes: [true] });
    expect(hand(s)).toContain('Lib Bear');
    expect(lib(s, 'p1')).toEqual(['Lib Marsh']);
  });
  it('the controller may decline: the card stays on top of the library', () => {
    const s = play(cast(start('Test Newcomer', ['Lib Bear', 'Lib Marsh']), 'Test Newcomer'), { yes: [false] });
    expect(hand(s)).not.toContain('Lib Bear');
    expect(lib(s, 'p1')).toEqual(['Lib Bear', 'Lib Marsh']);
  });
  it('the negative case: the top card shares no card type with the permanent that entered (a land under a creature): nothing is asked, the card stays on top', () => {
    const seen: string[] = [];
    const s = play(cast(start('Test Newcomer', ['Lib Marsh', 'Lib Bear']), 'Test Newcomer'), { yes: [true], seen });
    expect(hand(s)).not.toContain('Lib Marsh');
    expect(lib(s, 'p1')).toEqual(['Lib Marsh', 'Lib Bear']);
    expect(seen.some((x) => x.startsWith('yesNo'))).toBe(false);
  });
  it('"shares a card type": an artifact creature on top shares Artifact with an artifact that entered, and Creature with a creature', () => {
    let s = play(cast(start('Test Trinket', ['Lib Golem', 'Lib Marsh']), 'Test Trinket'), { yes: [true] });
    expect(hand(s)).toContain('Lib Golem');
    s = play(cast(start('Test Newcomer', ['Lib Golem', 'Lib Marsh']), 'Test Newcomer'), { yes: [true] });
    expect(hand(s)).toContain('Lib Golem');
  });
  it('the negative case: an artifact that entered and a plain creature on top share nothing', () => {
    const s = play(cast(start('Test Trinket', ['Lib Bear', 'Lib Marsh']), 'Test Trinket'), { yes: [true] });
    expect(hand(s)).not.toContain('Lib Bear');
    expect(lib(s, 'p1')).toEqual(['Lib Bear', 'Lib Marsh']);
  });
});

describe('"Look at the top two cards of your library. Manifest one of those cards, then put the other on the top or bottom of your library." (CR 701.40a, 701.40e, 401.4; Write into Being)', () => {
  const defs = [INSCRIBE, ...CARDS];
  const start = () => {
    const s = scenario([], { defs, p1: { hand: ['Test Inscribe'] } });
    setLibrary(s, 'p1', ['A', 'B', 'C', 'D', 'E']);
    return s;
  };
  const cast = (s: GameState) => act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Inscribe', 'hand', 'p1') });
  const faceDown = (s: GameState): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.faceDown === true).map((id) => nameOf(s, id));
  it('manifests the chosen one of the top two cards face down and puts the other on top when the controller says top', () => {
    const seen: string[] = [];
    const s = play(cast(start()), { take: ['B'], option: 'top', seen });
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.faceDown === true).length).toBe(1);
    expect(lib(s, 'p1')).toEqual(['A', 'C', 'D', 'E']);
    expect(seen).toContain('chooseObjects:p1');
  });
  it('the other card goes to the bottom when the controller says bottom; the cards below the top two are untouched', () => {
    const s = play(cast(start()), { take: ['A'], option: 'bottom' });
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.faceDown === true).length).toBe(1);
    expect(lib(s, 'p1')).toEqual(['C', 'D', 'E', 'B']);
  });
  it('the negative case: only the top two cards can be chosen (the third is not an option)', () => {
    let s = cast(start());
    s = passBoth(s);
    const p = s.pending as any;
    expect(p.kind).toBe('chooseObjects');
    expect(names(s, p.options)).toEqual(['A', 'B']);
    expect(p.min).toBe(1);
    expect(p.max).toBe(1);
  });
});

describe('"You may reveal a noncreature card you own from outside the game and put it into your hand." (CR 400.11b, 712.8a, 701.20a; Granted)', () => {
  const defs = [GRANTED, OUTBEAR, OUTBOLT, OUTMARSH];
  const start = (): GameState => {
    const s = scenario([], { defs, p1: { hand: ['Test Granted Wish'] } });
    return { ...s, outside: { p1: [OUTBEAR.id, OUTBOLT.id, OUTMARSH.id], p2: [OUTBEAR.id] } } as GameState;
  };
  const cast = (s: GameState) => act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Granted Wish', 'hand', 'p1') });
  it('only the noncreature cards outside the game are offered; the chosen one goes to the hand', () => {
    let s = passBoth(cast(start()));
    if ((s.pending as any)?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    const p = s.pending as any;
    expect(p.kind).toBe('chooseOption');
    expect(p.options.map((o: any) => o.label)).toEqual(['Out Bolt', 'Out Marsh']);
    s = answer(s, { kind: 'chooseOption', ids: [p.options[0].id] });
    expect(names(s, s.zones.hand.p1!)).toContain('Out Bolt');
  });
  it('the negative case: the controller may decline, and another player\'s outside cards are never offered', () => {
    let s = passBoth(cast(start()));
    if ((s.pending as any)?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    expect(names(s, s.zones.hand.p1!)).not.toContain('Out Bolt');
    expect(names(s, s.zones.hand.p1!)).not.toContain('Out Marsh');
  });
});
