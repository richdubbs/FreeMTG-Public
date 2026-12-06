/**
 * Bug W4-1: a spell cast while an effect resolves ("cast it without paying its mana cost") with escalate is offered only as many modes as its caster can pay
 * the escalate cost for: its decisions can't be cancelled, so modes beyond what can be paid would leave the game with no legal answer (CR 702.120a, 700.2h,
 * 601.2b, 601.2f, 601.2h, 118.9d, 608.2g).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, advanceTo, answer, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as OracleCard);
}
const TAP_ESC = card('Test Tap Escalate', 'Sorcery', 'Escalate--Tap an untapped creature you control.\nChoose one or more --\n• You gain 2 life.\n• Each opponent loses 1 life.\n• Draw a card.', { cost: '{2}{W}{W}' });
const DISCARD_ESC = card('Test Discard Escalate', 'Sorcery', 'Escalate--Discard a card.\nChoose one or more --\n• You gain 2 life.\n• Each opponent loses 1 life.\n• Draw a card.', { cost: '{1}{B}{B}' });
const MANA_ESC = card('Test Mana Escalate', 'Sorcery', 'Escalate {1}\nChoose one or more --\n• You gain 2 life.\n• Each opponent loses 1 life.\n• Draw a card.', { cost: '{2}{R}{R}' });
const ELF = card('Test Elf', 'Creature — Elf', '', { pt: ['1', '1'], cost: '{G}' });
const defs = [TAP_ESC, DISCARD_ESC, MANA_ESC, ELF];

type Opt = { kind: string; max: number; min: number; options: { id: string; disabled?: string }[] };
/** Wild Evocation reveals the only card in hand at the upkeep and casts it for free; the state at its mode choice. */
function freeCast(spell: string, battlefield: string[], tapped: string[] = []): GameState {
  let s = scenario(['Wild Evocation', 'Forest', 'Mountain'], { defs, p1: { battlefield: ['Wild Evocation', ...battlefield, ...tapped], hand: [spell] } });
  s = advanceTo(s, 3, 'upkeep');
  s = structuredClone(s);
  for (const name of tapped) s.objects[find(s, name, 'battlefield', 'p1')]!.tapped = true; // tapped after the untap step
  for (let i = 0; i < 6 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}

describe('W4-1: free cast during a resolution with an escalate cost', () => {
  it('escalate "tap an untapped creature" with only a tapped creature: one mode', () => {
    const s = freeCast('Test Tap Escalate', [], ['Test Elf']);
    expect(s.pending?.kind).toBe('chooseOption');
    expect((s.pending as unknown as Opt).max).toBe(1);
    const d = s.pending as unknown as { id: string };
    const two = applyAction(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseOption', ids: ['0', '2'] } as never });
    expect(two.error).toBeDefined();
    const one = answer(s, { kind: 'chooseOption', ids: ['0'] } as never);
    expect(one.pending?.kind).toBe('priority');
    expect(one.zones.stack.length).toBe(1); // the free spell is on the stack
  });

  it('escalate "tap an untapped creature" with one untapped creature: two modes, and they are paid', () => {
    const s = freeCast('Test Tap Escalate', ['Test Elf']);
    expect((s.pending as unknown as Opt).max).toBe(2);
    let t = answer(s, { kind: 'chooseOption', ids: ['0', '1'] } as never);
    for (let i = 0; i < 4 && t.pending && t.pending.kind !== 'priority'; i++) {
      const d = t.pending as unknown as { kind: string; options?: string[]; min?: number };
      t = d.kind === 'payCost' ? answer(t, { kind: 'payCost', auto: true }) : answer(t, { kind: 'chooseObjects', ids: (d.options ?? []).slice(0, d.min ?? 1) } as never);
    }
    expect(t.pending?.kind).toBe('priority');
    expect(t.objects[find(t, 'Test Elf', 'battlefield', 'p1')]!.tapped).toBe(true);
  });

  it('escalate "discard a card" with an empty hand: one mode', () => {
    const s = freeCast('Test Discard Escalate', []);
    expect(s.pending?.kind).toBe('chooseOption');
    expect((s.pending as unknown as Opt).max).toBe(1);
  });

  it('escalate {1} with no mana: one mode; with one Mountain: two', () => {
    const none = freeCast('Test Mana Escalate', []);
    expect((none.pending as unknown as Opt).max).toBe(1);
    const one = freeCast('Test Mana Escalate', ['Mountain']);
    expect((one.pending as unknown as Opt).max).toBe(2);
  });

  it('an ordinary cast still offers every mode (it can be cancelled at the payment)', () => {
    let s = scenario(['Forest', 'Mountain'], { defs, p1: { battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain'], hand: ['Test Mana Escalate'] } });
    s = advanceTo(s, 1, 'main1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Mana Escalate', 'hand', 'p1') });
    expect(s.pending?.kind).toBe('chooseOption');
    expect((s.pending as unknown as Opt).max).toBe(3);
  });

  it("spree (each mode's own cost): a set of modes that can't be paid together is refused, one mode is accepted", () => {
    let s = scenario(['Wild Evocation', "Smuggler's Surprise", 'Forest'], { p1: { battlefield: ['Wild Evocation', 'Forest', 'Forest'], hand: ["Smuggler's Surprise"] } });
    s = advanceTo(s, 3, 'upkeep');
    for (let i = 0; i < 6 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
    expect(s.pending?.kind).toBe('chooseOption');
    const d = s.pending as unknown as Opt & { id: string };
    const usable = d.options.filter((o) => o.disabled === undefined).map((o) => o.id);
    expect(usable.length).toBe(2);
    const both = applyAction(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseOption', ids: usable } as never });
    expect(both.error).toBeDefined();
    const one = answer(s, { kind: 'chooseOption', ids: [usable[0]!] } as never);
    expect(one.pending?.kind).toBe('payCost');
  });
});
