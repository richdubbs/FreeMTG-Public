/**
 * edh-j-304: the round's reading played through the engine with a synthetic card compiled by the game's default compiler (invented name and wording, design 6.10). Alice (p1)
 * controls the card under test. CR cites: Comprehensive Rules of 2026-09-25 (cited from memory: unverified).
 *
 *   CR 608.2c, 122.1b, 702.1   "When ~ enters, put a flying counter on any creature you control if a creature card in your graveyard has flying. Repeat this process for first strike, ...
 *                               Then put a +1/+1 counter on ~ for each counter put on a creature this way." (Kathril, Aspect Warper)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { card, full } from '../cmd3/helpers';

type Pending = NonNullable<GameState['pending']>;
const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
function drive(s0: GameState, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.min });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}

const TEXT = 'When this creature enters, put a flying counter on any creature you control if a creature card in your graveyard has flying. Repeat this process for first strike, double strike, deathtouch, hexproof, indestructible, lifelink, menace, reach, trample, and vigilance. Then put a +1/+1 counter on this creature for each counter put on a creature this way.';
const WARPER = card('Test Warper', 'Creature — Shapeshifter', TEXT, ['1', '1'], '{1}');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
const SPRITE = card('Test Sprite', 'Creature — Faerie', 'Flying', ['1', '1'], '{U}');
const GUARD = card('Test Guard', 'Creature — Soldier', 'Vigilance\nLifelink', ['2', '2'], '{W}');
const ELF = card('Test Elf', 'Creature — Elf', 'Trample', ['2', '2'], '{G}');
const CHARM = card('Test Charm', 'Instant', 'Draw a card.', undefined, '{U}');
const BLIMP = card('Test Blimp', 'Artifact', 'Flying', undefined, '{1}'); // a noncreature card with flying text

const play = (graveyard: string[], battlefield: string[], on?: (p: Pending, s: GameState) => DecisionAnswer | undefined): GameState => {
  const s0 = scenario([], { defs: [WARPER, BEAR, SPRITE, GUARD, ELF, CHARM, BLIMP], p1: { hand: ['Test Warper'], graveyard, battlefield: [...battlefield, 'Plains', 'Plains'] } });
  return drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Warper', 'hand', 'p1') }), on);
};
const counters = (s: GameState, name: string): Record<string, number>[] => s.zones.battlefield.filter((id) => defOf(s, id) === name).map((id) => ({ ...(s.objects[id]!.counters ?? {}) } as Record<string, number>));

describe('CR 608.2c, 122.1b: Kathril-style "put a flying counter on any creature you control if a creature card in your graveyard has flying. Repeat this process for ..."', () => {
  it('is full', () => expect(full(WARPER)).toBe(true));
  it('a flying creature card and a vigilance, lifelink creature card in the graveyard: three counters go on the creature you choose, and the source gets three +1/+1 counters', () => {
    const s = play(['Test Sprite', 'Test Guard'], ['Test Bear']);
    expect(counters(s, 'Test Bear')).toEqual([{ flying: 1, vigilance: 1, lifelink: 1 }]);
    expect(counters(s, 'Test Warper')).toEqual([{ '+1/+1': 3 }]);
  });
  it('each keyword is a separate choice: you may give the counters to different creatures', () => {
    const s = play(['Test Sprite', 'Test Guard'], ['Test Bear'], (p, g) => (p.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: [p.options.find((id) => defOf(g, id) === 'Test Warper')!] } : undefined));
    expect(counters(s, 'Test Warper')[0]).toEqual({ flying: 1, vigilance: 1, lifelink: 1, '+1/+1': 3 });
    expect(counters(s, 'Test Bear')).toEqual([{}]);
  });
  it('a noncreature card with the keyword, an opponent\'s graveyard and a keyword nobody has give nothing: no counters at all', () => {
    const s0 = scenario([], { defs: [WARPER, BEAR, BLIMP, ELF], p1: { hand: ['Test Warper'], graveyard: ['Test Blimp'], battlefield: ['Test Bear', 'Plains', 'Plains'] }, p2: { graveyard: ['Test Elf'] } });
    const s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Warper', 'hand', 'p1') }));
    expect(counters(s, 'Test Bear')).toEqual([{}]);
    expect(counters(s, 'Test Warper')).toEqual([{}]);
  });
  it('one card with two keywords counts for both; trample (the last listed keyword group but one) is read too', () => {
    const s = play(['Test Elf', 'Test Guard'], ['Test Bear']);
    expect(counters(s, 'Test Bear')).toEqual([{ trample: 1, vigilance: 1, lifelink: 1 }]);
    expect(counters(s, 'Test Warper')).toEqual([{ '+1/+1': 3 }]);
  });
});
