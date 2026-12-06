/**
 * Round edh-e-73 (Commander group E, less-played cards): the behaviour it added, played through the engine with synthetic cards (invented names, design 6.10), compiled by the
 * game's default compiler. CR cites are from the Comprehensive Rules of 2026-09-25 (media.wizards.com .../MagicCompRules 20260925.txt).
 *
 *   CR 702.24a, 118.12a, 601.2b   "Cumulative upkeep {G} or {W}" (Arctic Nishoba): a choice between two mana costs, made separately for each age counter
 *   CR 611.2a, 613.1f, 702.1      "you may have target creature lose flying until end of turn" (Kinscaer Harpoonist), "When ~ blocks, it loses defender." (Elder Land Wurm)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { attackWith } from '../cmd3/helpers';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';
import { act, advanceTo, answer, find, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}),
  } as OracleCard);
}
const rolled = (s: GameState): number[] => s.log.flatMap((l) => { const m = /rolls a d\d+: (\d+)\./.exec(l.text); return m ? [Number(m[1])] : []; });
function settle(s0: GameState, yes = true): GameState {
  let s = s0;
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 80; guard++) {
    const p = s.pending as unknown as { kind: string; options: { id: string }[] & string[]; min: number; max: number; items: { id: string }[] };
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: (s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Flyer'))! }] } as never);
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [p.options[0]!.id] });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (p.options as unknown as string[]).slice(0, p.min) });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
const resolveAll = (s0: GameState, yes = true): GameState => {
  let s = settle(s0, yes);
  for (let guard = 0; s.zones.stack.length > 0 && guard < 40; guard++) s = settle(s.pending?.kind === 'priority' ? pass(s) : s, yes);
  return s;
};
const cast = (s: GameState, name: string): GameState => resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }));
const full = (d: CardDef): boolean => d.automation.level === 'full';
const life = (s: GameState, p = 'p1'): number => s.players.find((x) => x.id === p)!.life;

// ---- Cumulative upkeep {G} or {W} -----------------------------------------------------------------------------------------------------------------------
const MOSS = card('Test Moss Beast', 'Creature — Beast', 'Cumulative upkeep {G} or {W}', { pt: ['3', '3'] });
describe('CR 702.24a, 118.12a: "Cumulative upkeep {G} or {W}" (Arctic Nishoba): one choice of the two costs for each age counter', () => {
  it('is fully automated', () => { expect(full(MOSS), JSON.stringify(MOSS.automation)).toBe(true); });
  const forest = card('Forest', 'Basic Land — Forest', '{T}: Add {G}.');
  const plains = card('Plains', 'Basic Land — Plains', '{T}: Add {W}.');
  const board = (lands: string[]): GameState => scenario([], { defs: [MOSS, forest, plains], p1: { battlefield: ['Test Moss Beast', ...lands] } });
  const onField = (s: GameState): boolean => s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Moss Beast');
  it('a land of either color pays the cost of the first age counter; the creature stays and has one age counter', () => {
    for (const land of ['Forest', 'Plains']) {
      let s = advanceTo(board([land]), 3, 'upkeep');
      s = resolveAll(s);
      expect(onField(s), land).toBe(true);
      expect(s.objects[find(s, 'Test Moss Beast', 'battlefield')]!.counters['age'], land).toBe(1);
    }
  });
  it('two age counters ask for two payments: one land is not enough and the creature is sacrificed; a Forest and a Plains pay for both', () => {
    let s = advanceTo(board(['Forest']), 3, 'upkeep');
    s = resolveAll(s);
    s = advanceTo(s, 5, 'upkeep');
    s = resolveAll(s);
    expect(onField(s)).toBe(false);
    let t = advanceTo(board(['Forest', 'Plains']), 3, 'upkeep');
    t = resolveAll(t);
    t = advanceTo(t, 5, 'upkeep');
    t = resolveAll(t);
    expect(onField(t)).toBe(true);
    expect(t.objects[find(t, 'Test Moss Beast', 'battlefield')]!.counters['age']).toBe(2);
  });
  it('negative: no land at all, the creature is sacrificed at the first upkeep', () => {
    let s = advanceTo(board([]), 3, 'upkeep');
    s = resolveAll(s);
    expect(onField(s)).toBe(false);
  });
});

// ---- loses a keyword -----------------------------------------------------------------------------------------------------------------------------------------
const FLYER = card('Test Flyer', 'Creature — Bird', 'Flying', { pt: ['2', '2'] });
const HARP = card('Test Harpoonist', 'Creature — Human', 'Whenever this creature attacks, you may have target creature lose flying until end of turn.', { pt: ['1', '1'] });
const WURM = card('Test Land Wurm', 'Creature — Wurm', 'Defender\nWhen this creature blocks, it loses defender.', { pt: ['4', '4'] });
const kws = (s: GameState, id: ObjectId): string[] => getChars(s, id)!.keywords.map((k) => (typeof k === 'string' ? k : (k as { keyword: string }).keyword));
describe('CR 611.2a, 613.1f: "you may have target creature lose flying until end of turn" (Kinscaer Harpoonist), "When ~ blocks, it loses defender." (Elder Land Wurm)', () => {
  it('are fully automated', () => { expect(full(HARP), JSON.stringify(HARP.automation)).toBe(true); expect(full(WURM), JSON.stringify(WURM.automation)).toBe(true); });
  it('the Harpoonist attacking: the chosen creature loses flying until the end of the turn; declining leaves it flying', () => {
    for (const yes of [true, false]) {
      let s = scenario([], { defs: [FLYER, HARP], p1: { battlefield: ['Test Harpoonist', 'Test Flyer'] } });
      s = attackWith(s, [find(s, 'Test Harpoonist', 'battlefield', 'p1')]);
      s = resolveAll(s, yes);
      const flyer = find(s, 'Test Flyer', 'battlefield', 'p1');
      expect(kws(s, flyer).includes('flying'), `yes=${yes}`).toBe(!yes);
    }
  });
});

describe('CR 509.1, 611.2a, 613.1f: Elder Land Wurm loses defender when it blocks (ruling 2004-10-04)', () => {
  const RAIDER = card('Test Raider', 'Creature — Orc', '', { pt: ['2', '2'] });
  it('has defender before blocking and no longer has it after it blocks; a Wurm that does not block keeps it', () => {
    for (const block of [true, false]) {
      let s = scenario([], { defs: [WURM, RAIDER], p1: { battlefield: ['Test Raider'] }, p2: { battlefield: ['Test Land Wurm'] } });
      const wurm = find(s, 'Test Land Wurm', 'battlefield', 'p2');
      expect(kws(s, wurm), 'before').toContain('defender');
      s = declareAttackers(toDeclareAttackers(s), [[find(s, 'Test Raider', 'battlefield', 'p1'), 'p2']]);
      s = toDeclareBlockers(s);
      s = declareBlockers(s, block ? [[wurm, find(s, 'Test Raider', 'battlefield', 'p1')]] : []);
      s = resolveAll(s);
      expect(kws(s, wurm).includes('defender'), `block=${block}`).toBe(!block);
    }
  });
});

describe('CR 702.24a, 118.12a: cumulative upkeep with many age counters is paid in a short time', () => {
  const forest = card('Forest', 'Basic Land — Forest', '{T}: Add {G}.');
  const plains = card('Plains', 'Basic Land — Plains', '{T}: Add {W}.');
  it('twelve age counters: twelve Plains pay them ({G} or {W} each time); eleven Plains do not and the creature is sacrificed', () => {
    for (const lands of [12, 11]) {
      let s = scenario([], { defs: [MOSS, forest, plains], p1: { battlefield: [{ name: 'Test Moss Beast', counters: { age: 11 } }, ...Array(lands).fill('Plains')] } });
      const t = Date.now();
      s = advanceTo(s, 3, 'upkeep');
      s = resolveAll(s);
      expect(Date.now() - t).toBeLessThan(20_000);
      expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Moss Beast'), `${lands} lands`).toBe(lands === 12);
    }
  });
});
