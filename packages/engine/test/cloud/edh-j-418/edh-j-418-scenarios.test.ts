/**
 * edh-j-418: the round's cards played through the engine with synthetic cards (invented names, the cards' own wordings). Each test is named after the rule it checks, with its negative case.
 *
 *   CR 707.2, 608.2d, 603.2c   "Whenever one or more cards leave your graveyard, put a +1/+1 counter on ~, then you may have ~ become a copy of an artifact or creature card from among those cards until end of turn." (Spirit of Resilience)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { scenario } from '../../m3/scenario';
import { getChars } from '../../../src/rules/characteristics';
import { card, counters, full } from '../cmd3/helpers';

const SPIRIT = card('Test Spirit', 'Creature — Spirit Warrior', 'Whenever one or more cards leave your graveyard, put a +1/+1 counter on ~, then you may have ~ become a copy of an artifact or creature card from among those cards until end of turn.', ['1', '1']);
const BEAR = card('Test Bear', 'Creature — Bear', 'Trample', ['2', '2'], '{1}');
const SPELL = card('Test Recall', 'Sorcery', 'Return up to two target cards from your graveyard to your hand.', undefined, '{1}');
const MOVE_ONE = card('Test Shuffle Back', 'Sorcery', 'Exile target card from your graveyard.', undefined, '{1}');
const ROCK = card('Test Charm Rock', 'Artifact', '{T}: Add {C}.', undefined, '{1}');
const INST = card('Test Visions', 'Instant', 'You gain 1 life.', undefined, '{1}');
const LANDS = ['Plains', 'Plains', 'Plains'];

interface Run { s: GameState; asked: ObjectId[][]; spirit: ObjectId }
function run(spell: string, graveyard: string[], pick: number | null, tnames: string[] = graveyard, opts: { yes?: boolean } = {}): Run {
  const s0 = scenario([], { defs: [SPIRIT, BEAR, SPELL, MOVE_ONE, ROCK, INST], p1: { hand: [spell], graveyard, battlefield: [...LANDS, 'Test Spirit'] } });
  const spirit = find(s0, 'Test Spirit', 'battlefield', 'p1');
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, spell, 'hand', 'p1') } as never);
  const asked: ObjectId[][] = [];
  for (let i = 0; i < 80 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (p.kind === 'priority') { s = act(s, { type: 'pass', player: p.player }); continue; }
    if (p.kind === 'chooseTargets') { s = answer(s, { kind: 'chooseTargets', targets: tnames.map((n) => ({ kind: 'object', id: find(s, n, 'graveyard', 'p1') })) } as unknown as DecisionAnswer); continue; }
    if (p.kind === 'chooseObjects') { const o = (p as unknown as { options: ObjectId[] }).options; asked.push(o); s = answer(s, { kind: 'chooseObjects', ids: [o[pick ?? 0]!] } as DecisionAnswer); continue; }
    if (p.kind === 'yesNo') { s = answer(s, { kind: 'yesNo', yes: opts.yes ?? true } as unknown as DecisionAnswer); continue; }
    if (p.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer); continue; }
    throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return { s, asked, spirit };
}

describe('CR 707.2, 608.2d: "become a copy of an artifact or creature card from among those cards" (Spirit of Resilience)', () => {
  it('is full', () => expect(full(SPIRIT)).toBe(true));
  const isBear = (r: Run): boolean => getChars(r.s, r.spirit).name === 'Test Bear';
  it('a creature card returned: the Spirit gets a counter and becomes a copy of it until end of turn', () => {
    const r = run('Test Recall', ['Test Bear'], null);
    expect(counters(r.s, r.spirit, '+1/+1')).toBe(1);
    expect(isBear(r)).toBe(true);
  });
  it('declining the "may": the counter is still put on it and it does not become a copy (negative case)', () => {
    const r = run('Test Recall', ['Test Bear'], null, undefined, { yes: false });
    expect(counters(r.s, r.spirit, '+1/+1')).toBe(1);
    expect(isBear(r)).toBe(false);
  });
  it('only an instant card left: the counter is put on it and there is nothing to copy (negative case)', () => {
    const r = run('Test Recall', ['Test Visions'], null);
    expect(counters(r.s, r.spirit, '+1/+1')).toBe(1);
    expect(isBear(r)).toBe(false);
  });
  it('an artifact card and a creature card left together: one trigger (one counter), and the choice is among the two, never the instant', () => {
    const r = run('Test Recall', ['Test Bear', 'Test Charm Rock'], 0);
    expect(counters(r.s, r.spirit, '+1/+1')).toBe(1);
    expect(r.asked.length).toBe(1);
    expect(r.asked[0]!.length).toBe(2);
  });
  it('a card exiled from the graveyard also leaves it: the copy is made of a card now in exile', () => {
    const r = run('Test Shuffle Back', ['Test Bear'], null);
    expect(counters(r.s, r.spirit, '+1/+1')).toBe(1);
    expect(isBear(r)).toBe(true);
  });
});
