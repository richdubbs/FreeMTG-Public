/**
 * CR 608.2c: a step resolved by hand (a token copy of a double-faced, modal double-faced or flip object the engine can't make) binds no object, so the later
 * steps of the same resolution and the delayed triggers it creates ("It gains haste", "Sacrifice it / Exile it at the beginning of the next end step") find
 * nothing to act on and do nothing; a legal answer never throws.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { act, answer, find, legal, pass, scenario } from '../m3/scenario';

const MILA = 'Mila, Crafty Companion // Lukka, Wayward Bonder';
const DELVER = 'Delver of Secrets // Insectile Aberration';
const BUSHI = 'Bushi Tenderfoot // Kenzo the Hardhearted';
const PUG = 'Augmenter Pugilist // Echoing Equation';
const LANDS = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'];

function tokens(s: GameState): number { return s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token').length; }

/** First legal choice for every question, no operations for by-hand ones; `attackers` attack p2. Returns the game and how many by-hand questions came. */
function drive(s0: GameState, turns: number, attackers: string[] = []): { s: GameState; byHand: number; maxTokens: number } {
  let s = s0;
  let byHand = 0;
  let maxTokens = 0;
  for (let i = 0; i < 400 && s.turn.number < turns && !s.result; i++) {
    maxTokens = Math.max(maxTokens, tokens(s));
    const d = s.pending as any;
    if (d === null) break;
    if (d.kind === 'manualResolve') { byHand++; s = answer(s, { kind: 'manualResolve', ops: [] }); }
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: d.objects[0] }] });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, Math.max(d.min, 1)) });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x: any) => x.id) });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: attackers.filter((a) => s.objects[a]?.zone === 'battlefield').map((a) => ({ attacker: a, defender: 'p2' })) });
    else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else s = pass(s);
  }
  return { s, byHand, maxTokens };
}

describe('a by-hand token copy binds nothing: the later steps and delayed triggers do nothing', () => {
  it('Echoing Assault on a double-faced creature: the delayed sacrifice finds nothing', () => {
    const s = scenario(['Echoing Assault', MILA, 'Plains'], { p1: { battlefield: ['Echoing Assault', { name: MILA, since: 0 }] } });
    const r = drive(s, 2, [find(s, MILA, 'battlefield')]);
    expect(r.byHand).toBeGreaterThan(0);
    expect(r.s.turn.number).toBe(2);
    expect(find(r.s, MILA, 'battlefield')).toBeDefined(); // the original is not sacrificed
  });

  it('Echoing Assault on a modal double-faced creature', () => {
    const s = scenario(['Echoing Assault', PUG, ...LANDS], { p1: { battlefield: ['Echoing Assault', { name: PUG, since: 0 }] } });
    const r = drive(s, 2, [find(s, PUG, 'battlefield')]);
    expect(r.byHand).toBeGreaterThan(0);
    expect(r.s.turn.number).toBe(2);
  });

  it('Séance with a double-faced creature card in the graveyard: the delayed exile finds nothing', () => {
    const s = scenario(['Séance', MILA, 'Plains'], { p1: { graveyard: [MILA], battlefield: ['Séance', 'Plains'] } });
    const r = drive(s, 4);
    expect(r.byHand).toBeGreaterThan(0);
    expect(r.s.turn.number).toBe(4);
  });

  it("God-Pharaoh's Gift copying a modal double-faced creature card: \"It gains haste\" finds nothing", () => {
    const s = scenario(["God-Pharaoh's Gift", PUG, ...LANDS], { p1: { battlefield: ["God-Pharaoh's Gift"], graveyard: [PUG] } });
    const r = drive(s, 2);
    expect(r.byHand).toBeGreaterThan(0);
    expect(r.s.turn.number).toBe(2);
    expect(tokens(r.s)).toBe(0);
  });

  it("CR 707.8a: God-Pharaoh's Gift copying a transforming double-faced creature card makes the token (no question by hand)", () => {
    const s = scenario(["God-Pharaoh's Gift", DELVER, ...LANDS], { p1: { battlefield: ["God-Pharaoh's Gift"], graveyard: [DELVER] } });
    const r = drive(s, 2);
    expect(r.byHand).toBe(0);
    expect(r.maxTokens).toBe(1);
    // CR 707.9b: "except it's a 4/4 black Zombie" is part of both faces' copiable values
    const def = Object.values(r.s.defs).find((d) => d.layout === 'double_faced_token' && d.faces[0]!.name === 'Delver of Secrets')!;
    expect(def.faces.map((f) => [f.power, f.toughness, f.colors.join(''), f.subtypes.includes('Zombie')])).toEqual([['4', '4', 'B', true], ['4', '4', 'B', true]]);
  });

  it('CR 707.8a: Mishra, Eminent One copying a transforming double-faced artifact makes the token', () => {
    const s = scenario(['Mishra, Eminent One', 'Treasure Map // Treasure Cove', ...LANDS], { p1: { battlefield: [{ name: 'Mishra, Eminent One', since: 0 }, 'Treasure Map // Treasure Cove'] } });
    const r = drive(s, 2);
    expect(r.byHand).toBe(0);
    expect(r.maxTokens).toBe(1);
    expect(r.s.turn.number).toBe(2);
  });

  it('CR 707.2, 110.5b: Rionya, Fire Dancer copying a flip creature makes the token, and the delayed exile exiles it', () => {
    const s = scenario(['Rionya, Fire Dancer', BUSHI, ...LANDS], { p1: { battlefield: [{ name: 'Rionya, Fire Dancer', since: 0 }, { name: BUSHI, since: 0 }] } });
    const r = drive(s, 2);
    expect(r.byHand).toBe(0);
    expect(r.maxTokens).toBe(1);
    expect(r.s.turn.number).toBe(2);
    expect(tokens(r.s)).toBe(0);
  });

  it('CR 707.2, 110.5b: Echo Chamber copying a flip creature (no exception) makes the token, and the delayed exile exiles it, not the original', () => {
    let s = scenario(['Echo Chamber', BUSHI, ...LANDS], { p1: { battlefield: [...LANDS, 'Echo Chamber'] }, p2: { battlefield: [{ name: BUSHI, since: 0 }] } });
    s = act(s, legal(s, 'p1', 'activate').find((a) => /Create a token/.test(a.label))!.action);
    const r = drive(s, 2);
    expect(r.byHand).toBe(0);
    expect(r.maxTokens).toBe(1);
    expect(r.s.turn.number).toBe(2);
    expect(tokens(r.s)).toBe(0);
    expect(find(r.s, BUSHI, 'battlefield')).toBeDefined();
  });

  it('CR 707.8a: Helm of the Host equipped to a transforming double-faced creature makes the token', () => {
    let s = scenario(['Helm of the Host', DELVER, ...LANDS], { p1: { battlefield: [...LANDS, ...LANDS, ...LANDS, 'Helm of the Host', { name: DELVER, since: 0 }] } });
    s = act(s, legal(s, 'p1', 'activate').find((a) => /Equip/.test(a.label))!.action);
    const r = drive(s, 3);
    expect(r.byHand).toBe(0);
    expect(r.maxTokens).toBeGreaterThan(0);
    expect(r.s.turn.number).toBe(3);
  });

  it('CR 707.2, 110.5b: Satya, Aetherflux Genius attacking with a flip creature makes the token; paying {E} equal to its mana value (1) keeps it', () => {
    const s = scenario(['Satya, Aetherflux Genius', BUSHI, ...LANDS], { p1: { battlefield: [...LANDS, { name: 'Satya, Aetherflux Genius', since: 0 }, { name: BUSHI, since: 0 }] } });
    const r = drive(s, 2, [find(s, 'Satya, Aetherflux Genius', 'battlefield')]);
    expect(r.byHand).toBe(0);
    expect(r.maxTokens).toBe(1);
    expect(r.s.turn.number).toBe(2);
    expect(tokens(r.s)).toBe(1);
    expect(r.s.players.find((p) => p.id === 'p1')!.counters?.['energy']).toBe(1);
  });

  it('Echoing Assault: a token the player makes by hand is the "it" the delayed sacrifice sacrifices', () => {
    let s = scenario(['Echoing Assault', DELVER, 'Plains'], { p1: { battlefield: ['Echoing Assault', { name: DELVER, since: 0 }] } });
    const mila = find(s, DELVER, 'battlefield');
    let made = 0;
    for (let i = 0; i < 400 && s.turn.number < 2 && !s.result; i++) {
      made = Math.max(made, tokens(s));
      const d = s.pending as any;
      if (d.kind === 'manualResolve') s = answer(s, { kind: 'manualResolve', ops: [{ op: 'tokenCopy', object: mila, player: 'p1' }] });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: d.objects[0] }] });
      else if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: mila, defender: 'p2' }] });
      else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x: any) => x.id) });
      else s = pass(s);
    }
    expect(made).toBe(1);
    expect(s.turn.number).toBe(2);
    expect(tokens(s)).toBe(0);
    expect(find(s, DELVER, 'battlefield')).toBeDefined();
  });

  it('Reflection of Kiki-Jiki copying a modal double-faced creature: the delayed sacrifice finds nothing', () => {
    const FABLE = 'Fable of the Mirror-Breaker // Reflection of Kiki-Jiki';
    let s = scenario([FABLE, PUG, ...LANDS], { p1: { battlefield: ['Plains', 'Island', 'Swamp', { name: FABLE, since: 0, face: 1 }, { name: PUG, since: 0 }] } });
    s = act(s, legal(s, 'p1', 'activate').find((a) => /copy of another target nonlegendary/i.test(a.label))!.action);
    const r = drive(s, 2);
    expect(r.byHand).toBeGreaterThan(0);
    expect(r.s.turn.number).toBe(2);
  });

  it('CR 707.8a: Reflection of Kiki-Jiki copying a transforming double-faced creature: the token is made and sacrificed at the next end step', () => {
    const FABLE = 'Fable of the Mirror-Breaker // Reflection of Kiki-Jiki';
    let s = scenario([FABLE, DELVER, ...LANDS], { p1: { battlefield: ['Plains', 'Island', 'Swamp', { name: FABLE, since: 0, face: 1 }, { name: DELVER, since: 0 }] } });
    s = act(s, legal(s, 'p1', 'activate').find((a) => /copy of another target nonlegendary/i.test(a.label))!.action);
    const r = drive(s, 2);
    expect(r.byHand).toBe(0);
    expect(r.maxTokens).toBe(1);
    expect(r.s.turn.number).toBe(2);
    expect(tokens(r.s)).toBe(0);
  });

  it('CR 707.2, 110.5b: Nahiri, the Unforgiving 0 copying a flip creature card makes the token, and the delayed exile exiles it', () => {
    let s = scenario(['Nahiri, the Unforgiving', BUSHI, ...LANDS], { p1: { battlefield: [{ name: 'Nahiri, the Unforgiving', since: 0, counters: { loyalty: 5 } } as any], graveyard: [BUSHI] } });
    const zero = legal(s, 'p1', 'activate').find((a) => /^.*0:|Exile target creature card/i.test(a.label) && /token/i.test(a.label));
    expect(zero).toBeDefined();
    s = act(s, zero!.action);
    const r = drive(s, 2);
    expect(r.byHand).toBe(0);
    expect(r.maxTokens).toBe(1);
    expect(r.s.turn.number).toBe(2);
    expect(tokens(r.s)).toBe(0);
  });

  it('a single-faced creature is still copied and sacrificed (Echoing Assault on Grizzly Bears)', () => {
    const s = scenario(['Echoing Assault', 'Grizzly Bears'], { p1: { battlefield: ['Echoing Assault', { name: 'Grizzly Bears', since: 0 }] } });
    const r = drive(s, 2, [find(s, 'Grizzly Bears', 'battlefield')]);
    expect(r.byHand).toBe(0);
    expect(r.maxTokens).toBe(1);
    expect(tokens(r.s)).toBe(0);
  });
});
