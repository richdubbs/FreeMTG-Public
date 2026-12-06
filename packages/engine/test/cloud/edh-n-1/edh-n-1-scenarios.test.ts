/**
 * edh-n-1: Struggle for Sanity's reading played through the engine with a synthetic card compiled by the game's default compiler (invented name, design 6.10), in
 * four-player games. Each test is named after the rule it checks, with its negative case. CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const pl = (id: PlayerId): TargetChoice => ({ kind: 'player', id }) as TargetChoice;
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const inZone = (s: GameState, name: string, zone: 'hand' | 'graveyard', p: PlayerId): number => s.zones[zone][p]!.filter((id) => nameOf(s, id) === name).length;

const TEXT = 'Target opponent reveals their hand. That player exiles a card from it, then you exile a card from it. Repeat this process until all cards in that hand have been exiled. '
  + 'That player returns the cards they exiled this way to their hand and puts the rest into their graveyard.';
const SPELL = card('Test Pickings', 'Sorcery', TEXT);
const A = card('Test Alpha', 'Sorcery', '');
const B = card('Test Beta', 'Sorcery', '');
const C = card('Test Gamma', 'Sorcery', '');
const D = card('Test Delta', 'Sorcery', '');

/** Cast the spell at p2 and answer what comes up: the object choices take the named cards in order. */
function play(s0: GameState, picks: string[], target: PlayerId = 'p2'): { s: GameState; asked: string[][] } {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Pickings', 'hand', 'p1') });
  const asked: string[][] = [];
  for (let guard = 0; guard < 60 && s.pending && (s.pending.kind !== 'priority' || s.zones.stack.length > 0); guard++) {
    const p = s.pending;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [pl(target)] });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseObjects') {
      const opts = p.options as string[];
      asked.push(opts.map((o) => nameOf(s, o)));
      const want = picks.shift()!;
      s = answer(s, { kind: 'chooseObjects', ids: [opts.find((o) => nameOf(s, o) === want)!] });
    } else if (p.kind === 'priority') s = act(s, { type: 'pass', player: p.player });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return { s, asked };
}
const setup = (hand: string[]): GameState => mpScenario({ defs: [SPELL, A, B, C, D], zones: { p1: { hand: ['Test Pickings'] }, p2: { hand }, p3: { hand: ['Test Delta'] } } });

describe('CR 701.20a, 608.2c, 608.2d, 406.1 (Struggle for Sanity): the opponent and you exile in turn until the hand is empty; the opponent gets their own picks back, your picks go to the graveyard', () => {
  it('is automated', () => expect(full(SPELL)).toBe(true));
  it('with an even hand: the opponent picks first, then you, from the hand that is left', () => {
    const { s, asked } = play(setup(['Test Alpha', 'Test Beta', 'Test Gamma', 'Test Delta']), ['Test Alpha', 'Test Beta', 'Test Gamma', 'Test Delta']);
    expect(asked.map((a) => a.length)).toEqual([4, 3, 2]) // the last card is the only option, so it is taken without a question;
    expect(inZone(s, 'Test Alpha', 'hand', 'p2')).toBe(1);
    expect(inZone(s, 'Test Gamma', 'hand', 'p2')).toBe(1);
    expect(inZone(s, 'Test Beta', 'graveyard', 'p2')).toBe(1);
    expect(inZone(s, 'Test Delta', 'graveyard', 'p2')).toBe(1);
    expect(s.zones.exile.length).toBe(0);
    expect(s.zones.hand.p2!.length).toBe(2);
  });
  it("with an odd hand: the last card is the opponent's pick, and nobody is asked for it", () => {
    const { s, asked } = play(setup(['Test Alpha', 'Test Beta', 'Test Gamma']), ['Test Alpha', 'Test Beta', 'Test Gamma']);
    expect(asked.map((a) => a.length)).toEqual([3, 2]) // the last card is the only option, so it is taken without a question;
    expect(inZone(s, 'Test Alpha', 'hand', 'p2')).toBe(1);
    expect(inZone(s, 'Test Gamma', 'hand', 'p2')).toBe(1);
    expect(inZone(s, 'Test Beta', 'graveyard', 'p2')).toBe(1);
    expect(s.zones.hand.p2!.length).toBe(2);
  });
  it('an empty hand does nothing (the negative case): no choice is asked and nothing is exiled', () => {
    const { s, asked } = play(setup([]), []);
    expect(asked).toEqual([]);
    expect(s.zones.exile.length).toBe(0);
    expect(s.zones.hand.p2!.length).toBe(0);
  });
  it("another player's hand is not touched (the negative case)", () => {
    const { s } = play(setup(['Test Alpha', 'Test Beta']), ['Test Alpha', 'Test Beta']);
    expect(inZone(s, 'Test Delta', 'hand', 'p3')).toBe(1);
    expect(s.zones.graveyard.p3!.length).toBe(0);
  });
  it('two cards of one name: the opponent keeps exactly one and one goes to the graveyard (the negative case: cards are tracked, not names)', () => {
    const s0 = mpScenario({ defs: [SPELL, A], zones: { p1: { hand: ['Test Pickings'] }, p2: { hand: ['Test Alpha', 'Test Alpha'] } } });
    const { s } = play(s0, ['Test Alpha', 'Test Alpha']);
    expect(s.zones.hand.p2!.length).toBe(1);
    expect(s.zones.graveyard.p2!.length).toBe(1);
  });
});
