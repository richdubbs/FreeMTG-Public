/**
 * edh-h-77 (Commander group F, round edh-h-77): the round's reading played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10), with its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (cited from memory: unverified).
 *
 *   CR 701.24a, 603.2, 109.5   "Whenever a spell or ability causes its controller to shuffle their library, that player puts a card from their hand on top of their library."
 *                               (Widespread Panic)
 *   CR 702.30a, 603.2          "When this creature's echo cost is paid, each opponent may draw up to three cards." (Shah of Naar Isle)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, TargetChoice } from '../../../src/index';
import { activatedAbilities } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { card, full } from '../cmd3/helpers';

type Pending = NonNullable<GameState['pending']>;
const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const hand = (s: GameState, p: string): string[] => s.zones.hand[p]!.map((id) => defOf(s, id)).sort();
const top = (s: GameState, p: string): string => defOf(s, s.zones.library[p]![0]!);
/** Runs until the stack is empty and a player has priority; `on` answers a decision, else the default (pay automatically, keep the order, say no, take the fewest objects). */
function drive(s0: GameState, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): { s: GameState; asked: string[] } {
  let s = s0;
  const asked: string[] = [];
  for (let i = 0; i < 200 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (p.kind === 'priority') { s = pass(s); continue; }
    if (p.kind === 'chooseObjects') asked.push(`${p.player}:${(p as { prompt?: string }).prompt ?? ''}`);
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return { s, asked };
}
const target = (id: string) => (p: Pending): DecisionAnswer | undefined => (p.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'player', id }] as TargetChoice[] } : undefined);

describe('CR 701.24a, 603.2, 109.5: "Whenever a spell or ability causes its controller to shuffle their library, that player puts a card from their hand on top of their library."', () => {
  const PANIC = card('Test Panic', 'Enchantment', 'Whenever a spell or ability causes its controller to shuffle their library, that player puts a card from their hand on top of their library.', undefined, '{2}{R}');
  const RIFFLE = card('Test Riffle', 'Sorcery', 'Target player shuffles their library.', undefined, '{0}');
  const DECK = card('Test Deck', 'Artifact', '{0}: Shuffle your library.', undefined, '{0}');
  const TOKEN = card('Test Keepsake', 'Artifact', '', undefined, '{5}');
  const defs = [PANIC, RIFFLE, DECK, TOKEN];
  it('is full; the helper cards are too', () => { for (const d of [PANIC, RIFFLE, DECK]) expect(full(d), d.name).toBe(true); });
  it('a spell that makes its own controller shuffle: that player puts a card from their hand on top of their library', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Panic'], hand: ['Test Riffle', 'Test Keepsake'] } });
    const { s } = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Riffle', 'hand', 'p1') }), target('p1'));
    expect(hand(s, 'p1')).toEqual([]);
    expect(top(s, 'p1')).toBe('Test Keepsake');
  });
  it('a spell that makes ANOTHER player shuffle does not trigger it: nobody puts a card back', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Panic'], hand: ['Test Riffle', 'Test Keepsake'] }, p2: { hand: ['Test Keepsake'] } });
    const { s } = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Riffle', 'hand', 'p1') }), target('p2'));
    expect(hand(s, 'p1')).toEqual(['Test Keepsake']);
    expect(hand(s, 'p2')).toEqual(['Test Keepsake']);
  });
  it('an opponent\'s own ability makes them shuffle: the opponent, not the enchantment\'s controller, puts a card back', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Panic'], hand: ['Test Keepsake'] }, p2: { battlefield: ['Test Deck'], hand: ['Test Keepsake'] } });
    const s1 = pass(s0);
    expect(s1.pending?.player).toBe('p2');
    const deck = find(s1, 'Test Deck', 'battlefield', 'p2');
    const { s } = drive(act(s1, { type: 'activate', player: 'p2', source: deck, ability: activatedAbilities(s1, s1.objects[deck]!)[0]!.key }));
    expect(hand(s, 'p2')).toEqual([]);
    expect(top(s, 'p2')).toBe('Test Keepsake');
    expect(hand(s, 'p1')).toEqual(['Test Keepsake']);
  });
  it('one instruction, one shuffle (CR 701.24a): "Shuffle this artifact and your graveyard into their owner\'s library." shuffles that library once and triggers it once: one card is put back (review)', () => {
    const ELIXIR = card('Test Elixir', 'Artifact', "{0}: Shuffle this artifact and your graveyard into their owner's library.", undefined, '{0}');
    expect(full(ELIXIR)).toBe(true);
    const s0 = scenario([], { defs: [...defs, ELIXIR], p1: { battlefield: ['Test Panic', 'Test Elixir'], hand: ['Test Keepsake', 'Test Keepsake', 'Test Keepsake'], graveyard: ['Test Riffle'] } });
    const elixir = find(s0, 'Test Elixir', 'battlefield', 'p1');
    const { s } = drive(act(s0, { type: 'activate', player: 'p1', source: elixir, ability: activatedAbilities(s0, s0.objects[elixir]!)[0]!.key }));
    expect(s.log.filter((l) => /shuffles their library/.test(l.text)).length).toBe(1);
    expect(hand(s, 'p1')).toEqual(['Test Keepsake', 'Test Keepsake']);
    expect(top(s, 'p1')).toBe('Test Keepsake');
  });
  it('with an empty hand nothing is put back (and the game goes on)', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Panic', 'Test Deck'] } });
    const deck = find(s0, 'Test Deck', 'battlefield', 'p1');
    const { s } = drive(act(s0, { type: 'activate', player: 'p1', source: deck, ability: activatedAbilities(s0, s0.objects[deck]!)[0]!.key }));
    expect(hand(s, 'p1')).toEqual([]);
    expect(s.zones.stack.length).toBe(0);
  });
});

describe('CR 702.30a, 603.2: "Echo {0}. When ~\'s echo cost is paid, each opponent may draw up to three cards."', () => {
  const SHAH = card('Test Shah', 'Creature — Efreet', "Trample\nEcho {0}\nWhen this creature's echo cost is paid, each opponent may draw up to three cards.", ['6', '6'], '{0}');
  /** p1 casts the Shah on turn 1; the game runs to p1's next first main phase. `pay`: whether p1 pays the echo; `draws`: what the opponent answers when asked how many to draw. */
  const run = (pay: boolean, draws: number): { s: GameState; before: number; asked: number } => {
    const s0 = scenario([], { defs: [SHAH], p1: { hand: ['Test Shah'] } });
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Shah', 'hand', 'p1') })).s;
    let before = -1;
    let asked = 0;
    for (let i = 0; i < 400 && s.pending && !(s.turn.number >= 3 && s.turn.step === 'main1' && s.zones.stack.length === 0); i++) {
      const p = s.pending;
      if (p.kind === 'priority') { s = pass(s); continue; }
      if (s.turn.number >= 3 && before < 0) before = s.zones.hand['p2']!.length;
      if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: p.player === 'p1' ? pay : draws > 0 });
      else if (p.kind === 'chooseNumber') { asked++; s = answer(s, { kind: 'chooseNumber', n: Math.min(draws, p.max) }); }
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
      else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
      else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
    }
    return { s, before, asked };
  };
  it('is full', () => expect(full(SHAH)).toBe(true));
  it('the echo is paid at its controller\'s next upkeep: the opponent may draw up to three cards and draws the three they choose; the creature stays', () => {
    const { s, before } = run(true, 3);
    expect(s.zones.battlefield.some((id) => defOf(s, id) === 'Test Shah')).toBe(true);
    expect(s.zones.hand['p2']!.length).toBe(before + 3);
  });
  it('the echo is not paid: the creature is sacrificed and nobody draws', () => {
    const { s, before, asked } = run(false, 3);
    expect(s.zones.battlefield.some((id) => defOf(s, id) === 'Test Shah')).toBe(false);
    expect(asked).toBe(0);
    expect(before).toBeGreaterThanOrEqual(0);
    expect(s.zones.hand['p2']!.length).toBe(before);
  });
});
