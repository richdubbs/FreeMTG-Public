/**
 * Commander group F, round edh-f-18: the round's reading played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10),
 * with its negative cases, and the parser change.
 *
 *   CR 400.7, 603.7c, 608.2c   "Exile target nonlegendary creature, then return it to the battlefield under its owner's control. If it entered under your control, put a +1/+1
 *                              counter on it. Otherwise, tap it." (Hallowed Respite): the test reads the permanent that came back, not the target as it last existed.
 */
import { describe, expect, it } from 'vitest';
import { type GameState, type ObjectId } from '../../../src/index';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import { act, scenario } from '../../m3/scenario';
import { card, counters, full, resolveAll, settle } from '../cmd3/helpers';
import { tweak } from '../../m4/helpers';
import { card as synthetic, fullyAutomated } from '../../m5/templates/support';

const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const on = (s: GameState, name: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name)!;

describe('CR 400.7, 603.7c, 608.2c: "If it entered under your control, put a +1/+1 counter on it. Otherwise, tap it." after a flicker (Hallowed Respite)', () => {
  const RESPITE = card('Test Short Rest', 'Sorcery', "Exile target nonlegendary creature, then return it to the battlefield under its owner's control. If it entered under your control, put a +1/+1 counter on it. Otherwise, tap it.");
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  it('is full', () => expect(full(RESPITE), JSON.stringify(RESPITE.automation)).toBe(true));
  /** `owner` owns the Bear, `controller` controls it as the spell is cast by p1. */
  const run = (owner: 'p1' | 'p2', controller: 'p1' | 'p2'): { s: GameState; bear: ObjectId } => {
    let s = scenario([], { defs: [RESPITE, BEAR], p1: { hand: ['Test Short Rest'], ...(owner === 'p1' ? { battlefield: ['Test Bear'] } : {}) }, ...(owner === 'p2' ? { p2: { battlefield: ['Test Bear'] } } : {}) });
    if (controller !== owner) s = tweak(s, (t) => { t.objects[on(t, 'Test Bear')]!.controller = controller; });
    const old = on(s, 'Test Bear');
    s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: s.zones.hand.p1!.find((id) => nameOf(s, id) === 'Test Short Rest')! }), { targets: [{ kind: 'object', id: old }] }));
    const bear = on(s, 'Test Bear');
    expect(bear).not.toBe(old); // a new object (CR 400.7)
    return { s, bear };
  };
  it('your own creature comes back under your control: a +1/+1 counter, untapped', () => {
    const { s, bear } = run('p1', 'p1');
    expect(s.objects[bear]!.controller).toBe('p1');
    expect(counters(s, bear, '+1/+1')).toBe(1);
    expect(s.objects[bear]!.tapped).toBe(false);
  });
  it('negative: an opponent\'s creature comes back under their control: tapped, no counter', () => {
    const { s, bear } = run('p2', 'p2');
    expect(s.objects[bear]!.controller).toBe('p2');
    expect(counters(s, bear, '+1/+1')).toBe(0);
    expect(s.objects[bear]!.tapped).toBe(true);
  });
  it('a creature you OWN that an opponent controlled comes back under your control: the counter (the test reads the permanent that came back, not who controlled the target)', () => {
    const { s, bear } = run('p1', 'p2');
    expect(s.objects[bear]!.controller).toBe('p1');
    expect(counters(s, bear, '+1/+1')).toBe(1);
    expect(s.objects[bear]!.tapped).toBe(false);
  });
  it('negative: a creature you CONTROLLED that an opponent owns comes back under its owner\'s control: tapped, no counter', () => {
    const { s, bear } = run('p2', 'p1');
    expect(s.objects[bear]!.controller).toBe('p2');
    expect(counters(s, bear, '+1/+1')).toBe(0);
    expect(s.objects[bear]!.tapped).toBe(true);
  });
});

describe('edh-f-18 parser: the object of "if it entered under your control" after a move is the move\'s binding (parser/lower/anaphora.ts)', () => {
  const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
  const face = (text: string) => parseCard(synthetic('Test Card', 'Sorcery', text), OPTS).faces[0]!;
  it('reads the binding of the exile, for the test and for both branches', () => {
    const f = face("Exile target creature, then return it to the battlefield under its owner's control. If it entered under your control, draw a card. Otherwise, tap it.");
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"cond":{"cond":"matches","object":{"ref":"bound","name":"moved"},"filter":{"controller":"you"}}');
  });
  it('negative (review): "if you controlled it / that permanent" after a move that does not put it onto the battlefield keeps the object as it last existed (CR 608.2h)', () => {
    for (const text of ["Return target nonland permanent to its owner's hand. If you controlled that permanent, draw a card.", 'Destroy target artifact. If you controlled it, draw a card.']) {
      const f = face(text);
      expect(fullyAutomated(f), text).toBe(true);
      expect(JSON.stringify(f.abilities), text).toContain('"cond":{"cond":"matches","object":{"ref":"target","id":"t0"},"filter":{"controller":"you"}}');
    }
  });
  it('negative: without a move before it, "if it entered under your control" on a target is not read as this test', () => {
    expect(JSON.stringify(face('Tap target creature. If it entered under your control, draw a card.').abilities)).not.toContain('"ref":"bound"');
  });
});
