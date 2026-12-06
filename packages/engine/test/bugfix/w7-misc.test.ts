import { describe, expect, it } from 'vitest';
import { applyAction, getChars, legalActions, viewFor, withViewSummary, type GameState } from '../../src/index';
import { answer, pass } from '../m3/scenario';
import { RULE_CONTEXT_STATS } from '../../src/statics/rule-sources';
import { act, find, scenario, toDeclareAttackers, toDeclareBlockers, declareAttackers } from '../m4/helpers';

const declare = (s: GameState, attacks: { attacker: string; defender: string }[]) =>
  applyAction(s, { type: 'answer', player: s.pending!.player, decisionId: (s.pending as { id: string }).id, answer: { kind: 'declareAttackers', attacks } } as never);

describe('a refused declaration names the card instead of "~" (CR 201.5)', () => {
  it('Trusty Companion attacking alone', () => {
    const s = toDeclareAttackers(scenario(['Trusty Companion'], { p1: { battlefield: ['Trusty Companion'] } }));
    const r = declare(s, [{ attacker: find(s, 'Trusty Companion', 'battlefield', 'p1'), defender: 'p2' }]);
    expect(r.error?.message).toContain('Trusty Companion');
    expect(r.error!.message).not.toMatch(/[~¤]/);
  }, 30000);
  it('Pipsqueak, Rebel Strongarm attacking alone', () => {
    const s = toDeclareAttackers(scenario(['Pipsqueak, Rebel Strongarm'], { p1: { battlefield: ['Pipsqueak, Rebel Strongarm'] } }));
    const r = declare(s, [{ attacker: find(s, 'Pipsqueak, Rebel Strongarm', 'battlefield', 'p1'), defender: 'p2' }]);
    expect(r.error?.message).toBeDefined();
    expect(r.error!.message).not.toMatch(/[~¤]/);
  }, 30000);
  it('Craven Hulk blocking alone', () => {
    let s = scenario(['Craven Hulk', 'Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Craven Hulk'] } });
    s = toDeclareAttackers(s);
    s = declareAttackers(s, [[find(s, 'Grizzly Bears', 'battlefield', 'p1')]]);
    s = toDeclareBlockers(s);
    const r = applyAction(s, { type: 'answer', player: 'p2', decisionId: (s.pending as { id: string }).id, answer: { kind: 'declareBlockers', blocks: [{ blocker: find(s, 'Craven Hulk', 'battlefield', 'p2'), attacker: find(s, 'Grizzly Bears', 'battlefield', 'p1') }] } } as never);
    expect(r.error?.message).toContain('Craven Hulk');
    expect(r.error!.message).not.toMatch(/[~¤]/);
  }, 30000);
});

describe("an additional cost's label keeps the filter's modified qualifier (CR 700.9)", () => {
  it('Lethal Throwdown offers "Sacrifice a creature" and "Sacrifice a modified creature"', () => {
    let s = scenario(['Lethal Throwdown', 'Grizzly Bears', 'Hill Giant', 'Swamp'], {
      p1: { hand: ['Lethal Throwdown'], battlefield: ['Swamp', 'Swamp', 'Swamp', { name: 'Grizzly Bears', counters: { '+1/+1': 1 } }] }, p2: { battlefield: ['Hill Giant'] } } as never);
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Lethal Throwdown', 'hand', 'p1') });
    for (let i = 0; i < 4 && s.pending?.kind !== 'chooseOption'; i++) {
      const d = s.pending as { kind: string; id: string; targets?: { id: string }[]; choices?: unknown[] };
      if (d.kind !== 'chooseTargets') break;
      s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'targets', targets: [find(s, 'Hill Giant', 'battlefield', 'p2')] } } as never);
    }
    const labels = ((s.pending as { options?: { label: string }[] }).options ?? []).map((o) => o.label);
    expect(labels).toEqual(['Sacrifice a creature', 'Sacrifice a modified creature']);
  }, 30000);
});

describe('declaring attackers with many "attacks each combat if able" creatures is not quadratic (CR 508.1d)', () => {
  const run = (n: number) => {
    const s0 = scenario(['Goblin Brigand'], { p1: { battlefield: Array(n).fill('Goblin Brigand') } });
    const built0 = RULE_CONTEXT_STATS.built;
    const t0 = Date.now();
    const s = toDeclareAttackers(s0);
    const r = declare(s, []);
    return { ms: Date.now() - t0, built: RULE_CONTEXT_STATS.built - built0, r };
  };
  it('the rule effects are collected a bounded number of times, whatever the number of creatures', () => {
    const small = run(20), big = run(200);
    expect(big.r.error?.message).toMatch(/obeys 0 of the requirements, but 200 can be obeyed/);
    expect(big.built).toBeLessThan(small.built + 20); // was one collection per creature and hook (hundreds more for 200)
  }, 60000);
  it('declaring every creature as an attacker is checked with a bounded number of collections too', () => {
    const count = (n: number) => {
      const s = toDeclareAttackers(scenario(['Goblin Brigand'], { p1: { battlefield: Array(n).fill('Goblin Brigand') } }));
      const ids = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
      const built0 = RULE_CONTEXT_STATS.built;
      const r = declare(s, ids.map((attacker) => ({ attacker, defender: 'p2' })));
      expect(r.error).toBeUndefined();
      return RULE_CONTEXT_STATS.built - built0;
    };
    const small = count(20), big = count(200);
    expect(big - small).toBeLessThan(2 * 180 + 20); // the checks of the answer: once; the taps change the state, so at most about two per creature remain (was four)
  }, 60000);
  it('800 creatures declare nothing in well under the old 6 seconds', () => {
    expect(run(800).ms).toBeLessThan(2500); // was about 6 s for the decision and the answer
  }, 60000);
});

describe('a copy of an impending spell becomes a token that is not a creature while it has a time counter (CR 707.10, 702.176a)', () => {
  /** Answer every decision until p1 has priority with an empty stack. */
  const run = (s0: GameState, spell?: string): GameState => {
    let s = s0;
    for (let i = 0; i < 80 && !s.result && s.pending; i++) {
      const d: any = s.pending;
      if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); continue; }
      if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: !/new targets/i.test(d.prompt) });
      else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: d.options.filter((o: any) => !o.disabled).slice(0, Math.max(1, d.min)).map((o: any) => o.id) });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: spell !== undefined && d.objects.includes(spell) ? [{ kind: 'object', id: spell }] : [...d.objects.map((id: string) => ({ kind: 'object', id })), ...d.players.map((id: string) => ({ kind: 'player', id }))].slice(0, Math.max(1, d.min)) });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.min) });
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x: any) => x.id) });
      else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
    }
    return s;
  };
  it('Overlord of the Floodpits cast for impending, copied by See Double', () => {
    let s = scenario(['Overlord of the Floodpits', 'See Double', 'Island'], { p1: { hand: ['Overlord of the Floodpits', 'See Double'], battlefield: Array(7).fill('Island'), library: Array(10).fill('Island') } } as never);
    const imp = legalActions(s, 'p1').find((a) => a.kind === 'cast' && /Overlord of the Floodpits/.test(a.label) && /impending/i.test(a.label))!;
    expect(imp).toBeDefined();
    s = act(s, imp.action);
    for (let i = 0; i < 4 && s.pending?.kind === 'payCost'; i++) s = answer(s, { kind: 'payCost', auto: true });
    const ov = s.zones.stack.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Overlord of the Floodpits')!;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'See Double', 'hand', 'p1') });
    s = run(s, ov);
    const tok = s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token')!;
    const card = s.zones.battlefield.find((id) => s.objects[id]!.kind !== 'token' && s.defs[s.objects[id]!.defId]!.name === 'Overlord of the Floodpits')!;
    expect(tok).toBeDefined();
    expect(s.objects[tok]!.counters.time).toBe(4);
    expect(getChars(s, card).types).not.toContain('Creature');
    expect(getChars(s, tok).types).not.toContain('Creature');
  }, 60000);
});

describe('characteristics worked out from a view take the public values the engine summarized from the whole game (CR 109.3, 402.3, 613)', () => {
  const asState = (v: any): GameState => { const { viewer: _a, midAction: _b, ...rest } = v; return { ...rest, seed: '', rng: [0, 0, 0, 0], suspended: null } as any; };
  const fromView = (s: GameState, viewer: 'p1' | 'p2', id: string) => { const v = viewFor(s, viewer); return withViewSummary(getChars(asState(v), id), v.chars?.[id]); };
  const ALRUND = 'Alrund, God of the Cosmos // Hakka, Whispering Raven';
  it('Alrund with two cards in hand is 3/3 for both players', () => {
    const s = scenario([ALRUND, 'Skull Raid', 'Island'], { p1: { hand: ['Skull Raid', 'Island'], battlefield: [ALRUND] } });
    const al = find(s, ALRUND, 'battlefield');
    expect([getChars(s, al).power, getChars(s, al).toughness]).toEqual(['3', '3']);
    expect(getChars(asState(viewFor(s, 'p2')), al).power).toBe('1'); // what the view alone gives (hidden hand cards are blank)
    for (const p of ['p1', 'p2'] as const) expect([fromView(s, p, al).power, fromView(s, p, al).toughness]).toEqual(['3', '3']);
  }, 30000);
  it('Living Conundrum with a full library is a 2/5 without flying for both players', () => {
    const s = scenario(['Living Conundrum', 'Island'], { p1: { battlefield: ['Living Conundrum'], library: Array(20).fill('Island') } } as never);
    const lc = find(s, 'Living Conundrum', 'battlefield');
    expect(getChars(asState(viewFor(s, 'p1')), lc).power).toBe('10'); // the view alone: no library cards
    for (const p of ['p1', 'p2'] as const) {
      const c = fromView(s, p, lc);
      expect([c.power, c.toughness]).toEqual(['2', '5']);
      expect(c.keywords.map((k) => k.keyword)).not.toContain('flying');
      expect(c.keywords.map((k) => k.keyword)).toContain('hexproof');
    }
  }, 30000);
  it('Stingerback Terror reads the hand size of its controller', () => {
    const s = scenario(['Stingerback Terror', 'Island'], { p1: { hand: ['Island', 'Island'], battlefield: ['Stingerback Terror'] } } as never);
    const st = find(s, 'Stingerback Terror', 'battlefield');
    expect(getChars(asState(viewFor(s, 'p2')), st).power).not.toBe(getChars(s, st).power); // the view alone counts no hand cards
    for (const p of ['p1', 'p2'] as const) expect([fromView(s, p, st).power, fromView(s, p, st).toughness]).toEqual([getChars(s, st).power, getChars(s, st).toughness]);
  }, 30000);
  it('a view without a summary (a recorded schema-1 view) is read as before', () => {
    const s = scenario([ALRUND, 'Island'], { p1: { hand: ['Island'], battlefield: [ALRUND] } });
    const al = find(s, ALRUND, 'battlefield');
    const c = getChars(asState(viewFor(s, 'p2')), al);
    expect(withViewSummary(c, undefined)).toBe(c);
  }, 30000);
});
