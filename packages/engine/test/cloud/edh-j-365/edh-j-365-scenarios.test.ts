/**
 * edh-j-365: the round's cards played through the engine with synthetic cards (invented names, the cards' own wordings). Each test is named after the rule it checks, with its negative case.
 *
 *   CR 702.138c, 607.2q, 614.12   "~ escapes with \"<an ability that reads the cards exiled with it>\"" (Skyway Robber)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { card, full } from '../cmd3/helpers';

type Pending = NonNullable<GameState['pending']>;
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
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const FODDER = card('Test Fodder', 'Sorcery', 'You gain 1 life.');
const mine = (s: GameState, name: string): ObjectId => s.zones.battlefield.find((id) => getChars(s, id).name === name)!;

describe('CR 702.138c, 607.2q: "~ escapes with \\"... cards exiled with ~ ...\\"" (Skyway Robber)', () => {
  const THIEF = card(
    'Test Sky Thief',
    'Creature — Bird Rogue',
    'Flying\nEscape--{0}, Exile two other cards from your graveyard.\n~ escapes with "Whenever ~ deals combat damage to a player, you may cast an artifact, instant, or sorcery spell from among cards exiled with ~ without paying its mana cost."',
    ['2', '2'],
  );
  const run = (method: 'escape' | 'hand'): { s: GameState; thief: ObjectId | undefined; fodder: ObjectId[] } => {
    const s0 = scenario([], { defs: [THIEF, FODDER], p1: method === 'escape' ? { graveyard: ['Test Sky Thief', 'Test Fodder', 'Test Fodder'] } : { hand: ['Test Sky Thief'], graveyard: ['Test Fodder'] } });
    const fodder = s0.zones.graveyard['p1']!.filter((id) => s0.objects[id]!.defId === 'Test Fodder');
    const from = method === 'escape' ? 'graveyard' : 'hand';
    const cast = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Sky Thief', from, 'p1'), ...(method === 'escape' ? { method: 'escape' } : {}) } as never);
    const s = drive(cast, (p) => (p.kind === 'chooseObjects' && method === 'escape' ? { kind: 'chooseObjects', ids: fodder } : undefined));
    return { s, thief: s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Sky Thief'), fodder };
  };
  it('is full', () => expect(full(THIEF)).toBe(true));
  it('escaped: it has the granted triggered ability and the two exiled cards are linked to it (CR 607.2q)', () => {
    const { s, thief, fodder } = run('escape');
    expect(thief).toBeDefined();
    const hand = run('hand');
    expect(getChars(s, thief!).abilities.length).toBe(getChars(hand.s, hand.thief!).abilities.length + 1);
    const link = s.objects[thief!]!.links?.['exiled'] as { objects?: { id: string }[] } | undefined;
    expect(link?.objects?.length).toBe(2);
    for (const o of link!.objects!) expect(s.zones.exile.includes(o.id as ObjectId) || Object.values(s.zones.exile as unknown as Record<string, string[]>).some((z) => Array.isArray(z) && z.includes(o.id))).toBe(true);
  });
  it('cast from the hand: it has no such ability (negative case, CR 702.138c)', () => {
    const { s, thief } = run('hand');
    expect(thief).toBeDefined();
    expect(s.objects[thief!]!.links?.['exiled']).toBeUndefined();
  });
});

describe('CR 607.2a: the escape cost is one more source of the link, so "the exiled card" beside another exiling ability stays manual', () => {
  const AMBIGUOUS = card(
    'Test Ambiguous Keeper',
    'Creature — Bird',
    'Escape--{0}, Exile five other cards from your graveyard.\nWhen ~ enters, exile target nonland permanent an opponent controls.\nWhen ~ leaves the battlefield, return the exiled card to the battlefield under its owner\'s control.',
    ['2', '2'],
  );
  it('is not fully automated (negative case)', () => expect(full(AMBIGUOUS)).toBe(false));
});
