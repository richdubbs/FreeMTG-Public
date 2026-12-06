/**
 * Mixed costs whose mana part competes with a "remove counters" part (CR 601.2h, 118.3, 734.1): the automatic payment must not sacrifice for mana the
 * permanents whose counters a later part removes, a cost that can't be finished is not offered, and every choice inside the payment can be cancelled.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, legalActions, compileCard, type GameState, type OracleCard } from '../../src/index';
import { scenario } from '../m3/scenario';

const tayam = compileCard({
  name: 'Tayam, Luminous Enigma', layout: 'normal', mana_cost: '{1}{W}{B}{G}', type_line: 'Legendary Creature — Nightmare Beast', power: '3', toughness: '3', colors: ['W', 'B', 'G'],
  oracle_text: 'Each other creature you control enters with an additional vigilance counter on it.\n{3}, Remove three counters from among creatures you control: Mill three cards, then return a permanent card with mana value 3 or less from your graveyard to the battlefield.',
} as OracleCard);
const scion = compileCard({ name: 'Test Scion', layout: 'normal', type_line: 'Creature — Eldrazi Scion', power: '1', toughness: '1', colors: [], oracle_text: 'Sacrifice this creature: Add {C}.' } as OracleCard);
const selfScion = compileCard({
  name: 'Test Counter Scion', layout: 'normal', type_line: 'Creature — Eldrazi Scion', power: '1', toughness: '1', colors: [],
  oracle_text: 'Sacrifice this creature: Add {C}.\n{1}, Remove a +1/+1 counter from this creature: You gain 1 life.',
} as OracleCard);
const sacThenCounter = compileCard({
  name: 'Test Altar Keeper', layout: 'normal', type_line: 'Creature — Human', power: '1', toughness: '1', colors: [],
  oracle_text: 'Sacrifice a creature, Remove two +1/+1 counters from among creatures you control: You gain 3 life.',
} as OracleCard);

const ghave = compileCard({
  name: 'Test Spore Keeper', layout: 'normal', type_line: 'Legendary Creature \u2014 Fungus Shaman', power: '0', toughness: '0', colors: [],
  oracle_text: '{1}, Remove a +1/+1 counter from a creature you control: Create a 1/1 green Saproling creature token.',
} as OracleCard);

const c = { '+1/+1': 1 };
const answer = (s: GameState, a: unknown) => applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: a } as never);

/** Answers every decision with its first option (payCost: automatic) until the action is done. */
function finish(s: GameState): GameState {
  for (let k = 0; k < 20 && s.suspended; k++) {
    const d = s.pending as unknown as { kind: string; options?: unknown[]; min?: number };
    const a = d.kind === 'payCost' ? { kind: 'payCost', auto: true }
      : d.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: (d.options as string[]).slice(0, Math.max(1, d.min ?? 1)) }
        : d.kind === 'chooseOption' ? { kind: 'chooseOption', ids: [(d.options as { id: string }[])[0]!.id] } : null;
    if (!a) break;
    const r = answer(s, a);
    expect(r.error?.message).toBeUndefined();
    s = r.state;
  }
  return s;
}

describe('a "remove counters from among" cost with a mana part the counter holders could pay', () => {
  it('Tayam: the automatic payment keeps the creatures whose counters the cost needs, and the counter choice can be cancelled', () => {
    const s = scenario(['Grizzly Bears'], {
      defs: [tayam, scion], p1: {
        battlefield: [{ name: 'Tayam, Luminous Enigma', counters: c }, { name: 'Grizzly Bears', counters: c },
          { name: 'Test Scion', counters: c }, { name: 'Test Scion', counters: c }, { name: 'Test Scion', counters: c }, 'Plains', 'Plains'],
      },
    });
    const tay = legalActions(s, 'p1').find((a) => a.action.type === 'activate' && /Remove three counters/.test(a.label))!;
    expect(tay).toBeDefined();
    let t = applyAction(s, tay.action);
    expect(t.error).toBeUndefined();
    t = answer(t.state, { kind: 'payCost', auto: true });
    expect(t.error).toBeUndefined();
    const d = t.state.pending as unknown as { id: string; kind: string; options: string[] };
    expect(d.kind).toBe('chooseObjects');
    for (const o of d.options) expect(answer(t.state, { kind: 'chooseObjects', ids: [o] }).error).toBeUndefined();
    expect(applyAction(t.state, { type: 'cancel', player: 'p1' }).error).toBeUndefined(); // CR 734.1
    const done = finish(t.state);
    expect(done.suspended).toBeFalsy();
    const counters = done.zones.battlefield.reduce((n, id) => n + (done.objects[id]!.counters['+1/+1'] ?? 0), 0);
    expect(counters).toBe(1); // two Plains and one Scion paid {3}, three of the four counters left were removed
  });

  it('Tayam with only the Scions for mana and too few other counters: the ability is not offered', () => {
    const s = scenario(['Grizzly Bears'], {
      defs: [tayam, scion], p1: {
        battlefield: [{ name: 'Tayam, Luminous Enigma', counters: c }, { name: 'Grizzly Bears', counters: c },
          { name: 'Test Scion', counters: c }, { name: 'Test Scion', counters: c }, { name: 'Test Scion', counters: c }],
      },
    });
    // three mana from three Scions would leave two counters: no way to pay both parts
    expect(legalActions(s, 'p1').some((a) => a.action.type === 'activate' && /Remove three counters/.test(a.label))).toBe(false);
  });

  it('Tayam with three Scions without counters and one with: the three without pay {3}, the counters come from the others', () => {
    const s = scenario(['Grizzly Bears'], {
      defs: [tayam, scion], p1: {
        battlefield: [{ name: 'Tayam, Luminous Enigma', counters: c }, { name: 'Grizzly Bears', counters: c }, { name: 'Test Scion', counters: c },
          'Test Scion', 'Test Scion', 'Test Scion'],
      },
    });
    const tay = legalActions(s, 'p1').find((a) => a.action.type === 'activate' && /Remove three counters/.test(a.label))!;
    expect(tay).toBeDefined();
    const t = applyAction(s, tay.action);
    expect(t.error).toBeUndefined();
    const done = finish(t.state);
    expect(done.suspended).toBeFalsy();
    expect(done.zones.battlefield.filter((id) => done.objects[id]!.defId === 'Test Scion').length).toBe(1);
  });

  it('a self counter cost: the source is not sacrificed for its own mana part', () => {
    const s = scenario([], { defs: [selfScion], p1: { battlefield: [{ name: 'Test Counter Scion', counters: c }, 'Plains'] } });
    const act = legalActions(s, 'p1').find((a) => a.action.type === 'activate' && /gain 1 life/.test(a.label))!;
    expect(act).toBeDefined();
    const t = applyAction(s, act.action);
    expect(t.error).toBeUndefined();
    const done = finish(t.state);
    expect(done.suspended).toBeFalsy();
    expect(done.zones.battlefield.some((id) => done.objects[id]!.defId === 'Test Counter Scion')).toBe(true);
  });

  it('a self counter cost with no other mana: not offered', () => {
    const s = scenario([], { defs: [selfScion], p1: { battlefield: [{ name: 'Test Counter Scion', counters: c }] } });
    expect(legalActions(s, 'p1').some((a) => a.action.type === 'activate' && /gain 1 life/.test(a.label))).toBe(false);
  });

  it('sacrifice + remove counters from among: the sacrifice may take a counter holder, the counters are removed first (CR 601.2h)', () => {
    const s = scenario(['Grizzly Bears'], {
      defs: [sacThenCounter], p1: { battlefield: ['Test Altar Keeper', { name: 'Grizzly Bears', counters: { '+1/+1': 2 } }] },
    });
    const act = legalActions(s, 'p1').find((a) => a.action.type === 'activate' && /gain 3 life/.test(a.label))!;
    expect(act).toBeDefined();
    let t = applyAction(s, act.action);
    expect(t.error).toBeUndefined();
    // sacrifice the Bears themselves: their two counters are still removed first
    const bears = t.state.zones.battlefield.find((id) => t.state.objects[id]!.defId === 'Grizzly Bears')!;
    let st = t.state;
    for (let k = 0; k < 10 && st.suspended; k++) {
      const d = st.pending as unknown as { kind: string; options?: string[] };
      const r = d.kind === 'chooseObjects' ? answer(st, { kind: 'chooseObjects', ids: [d.options!.includes(bears) ? bears : d.options![0]!] }) : answer(st, { kind: 'chooseOption', ids: [(d.options as unknown as { id: string }[])[0]!.id] });
      expect(r.error?.message).toBeUndefined();
      st = r.state;
    }
    expect(st.suspended).toBeFalsy();
    expect(st.objects[bears]?.zone).not.toBe('battlefield');
    expect(st.zones.stack.length).toBe(1);
    t = { ...t, state: st };
    expect(t.error).toBeUndefined();
  });

  it('remove a counter from a chosen creature: the counter holder listed first may pay the mana, the counter comes from another (order does not matter)', () => {
    for (const first of [true, false]) {
      const scionAt = { name: 'Test Scion', counters: c };
      const keeper = { name: 'Test Spore Keeper', counters: { '+1/+1': 5 } };
      const s = scenario([], { defs: [ghave, scion], p1: { battlefield: first ? [scionAt, keeper] : [keeper, scionAt] } });
      const act = legalActions(s, 'p1').find((a) => a.action.type === 'activate' && /Saproling/.test(a.label));
      expect(act, first ? 'Scion first' : 'Keeper first').toBeDefined();
      const done = finish(applyAction(s, act!.action).state);
      expect(done.suspended).toBeFalsy();
      expect(done.zones.stack.length).toBe(1);
    }
  });

  it('Tayam with many Scions holding one counter each and no other mana: offered (three pay {3}, three others give the counters)', () => {
    for (const n of [6, 11, 14]) {
      const s = scenario([], { defs: [tayam, scion], p1: { battlefield: ['Tayam, Luminous Enigma', ...Array.from({ length: n }, () => ({ name: 'Test Scion', counters: c }))] } });
      const act = legalActions(s, 'p1').find((a) => a.action.type === 'activate' && /Remove three counters/.test(a.label));
      expect(act, `${n} Scions`).toBeDefined();
      const done = finish(applyAction(s, act!.action).state);
      expect(done.suspended).toBeFalsy();
      expect(done.zones.battlefield.filter((id) => done.objects[id]!.defId === 'Test Scion').length).toBe(n - 3);
    }
  });

  it('the refusal names the counters when only the mana could be paid', () => {
    const s = scenario([], { defs: [selfScion], p1: { battlefield: [{ name: 'Test Counter Scion', counters: c }] } });
    const id = s.zones.battlefield.find((x) => s.objects[x]!.defId === 'Test Counter Scion')!;
    const acts = legalActions(scenario([], { defs: [selfScion], p1: { battlefield: [{ name: 'Test Counter Scion', counters: c }, 'Plains'] } }), 'p1')
      .filter((a) => a.action.type === 'activate' && /gain 1 life/.test(a.label));
    expect(acts.length).toBe(1);
    const r = applyAction(s, { ...(acts[0]!.action as object), source: id } as never);
    expect(r.error?.message).toMatch(/without sacrificing the permanents whose counters this cost removes/);
  });
});

describe('the questions that choose which permanent loses a counter can be cancelled (CR 601.2, 734.1)', () => {
  it('Tayam with Grizzly Bears and Hill Giant: cancel at every counter question gives back the position before the activation', () => {
    const s = scenario(['Grizzly Bears', 'Hill Giant', 'Swamp'], {
      defs: [tayam], p1: {
        battlefield: [{ name: 'Tayam, Luminous Enigma', counters: c }, { name: 'Grizzly Bears', counters: c }, { name: 'Hill Giant', counters: c }, 'Swamp', 'Swamp', 'Swamp'],
      },
    });
    const tay = legalActions(s, 'p1').find((a) => a.action.type === 'activate' && /Remove three counters/.test(a.label))!;
    expect(tay).toBeDefined();
    const started = applyAction(s, tay.action);
    expect(started.error).toBeUndefined();
    const paid = answer(started.state, { kind: 'payCost', auto: true });
    expect(paid.error).toBeUndefined();
    let t = paid.state;
    let asked = 0;
    while ((t.pending as unknown as { kind: string } | undefined)?.kind === 'chooseObjects') {
      asked++;
      const d = t.pending as unknown as { kind: string; options: string[] };
      const back = applyAction(t, { type: 'cancel', player: 'p1' });
      expect(back.error).toBeUndefined();
      expect(back.state.suspended).toBeFalsy();
      expect(back.state.zones.battlefield).toEqual(s.zones.battlefield);
      for (const id of s.zones.battlefield) {
        expect(back.state.objects[id]!.tapped).toBe(s.objects[id]!.tapped);
        expect(back.state.objects[id]!.counters).toEqual(s.objects[id]!.counters);
      }
      expect(back.state.zones.stack).toEqual(s.zones.stack);
      const r = answer(t, { kind: 'chooseObjects', ids: [d.options[0]!] });
      expect(r.error).toBeUndefined();
      t = r.state;
    }
    expect(asked).toBeGreaterThanOrEqual(2);
    expect(t.suspended).toBeFalsy();
    expect(t.zones.stack.length).toBe(1);
  });
});
