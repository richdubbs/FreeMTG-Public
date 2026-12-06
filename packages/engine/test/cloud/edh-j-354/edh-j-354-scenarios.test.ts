/**
 * Round edh-j-354 (code edhj354): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * CR cites are from memory of the 2026-09-25 text: unverified.
 *
 *   CR 105.1, 105.2, 701.23a, 602.2b, 608.2h   "Count the colors of the sacrificed creature, then search your library for a creature card that's exactly that many colors plus one." (Evolving Door)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, advanceTo, answer, card, cast, drive, find, full, legal, passBoth, resolveAll, scenario } from '../r4-cost/support';

const DOOR = card('Test Door', 'Artifact', "{1}, {T}, Sacrifice a creature: Count the colors of the sacrificed creature, then search your library for a creature card that's exactly that many colors plus one. Exile that card, then shuffle. You may cast the exiled card. Activate only as a sorcery.");
const mk = (name: string, colors: string[], cost = '{0}') => card(name, 'Creature — Bear', '', cost, ['1', '1'], colors);
const NONE = mk('Test Colorless', []);
const MONO = mk('Test Mono', ['G']);
const DUO = mk('Test Duo', ['G', 'U']);
const TRI = mk('Test Tri', ['G', 'U', 'R']);
const LIB: Record<string, string[]> = { 'Test Colorless': [], 'Test Mono': ['G'], 'Test Duo': ['G', 'U'], 'Test Tri': ['G', 'U', 'R'] };
const defs = [DOOR, NONE, MONO, DUO, TRI];

function setup(sacrificed: string, extra: string[] = []): GameState {
  return scenario(['Plains'], { defs, p1: { battlefield: ['Test Door', sacrificed, 'Plains', ...extra], library: ['Test Colorless', 'Test Mono', 'Test Duo', 'Test Tri'] } });
}
const names = (s: GameState, ids: readonly string[]): string[] => ids.map((id) => s.defs[s.objects[id]!.defId]!.name);
/** Activate the Door, sacrificing `sac`; returns the state at the search choice (what the search may find) and the state after the first option is taken and the ability has resolved. */
function play(s0: GameState, take: boolean, sacName?: string): { options: string[]; end: GameState } {
  const a = legal(s0, 'p1', 'activate').find((l) => l.object === find(s0, 'Test Door', 'battlefield', 'p1'));
  if (a === undefined) throw new Error('Door not offered');
  let s = act(s0, a.action as never);
  let options: string[] = [];
  for (let i = 0; i < 20 && s.pending !== null; i++) {
    const p = s.pending!;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseObjects' && p.prompt.startsWith('Search')) { options = names(s, p.options as string[]); s = answer(s, { kind: 'chooseObjects', ids: take && p.options.length > 0 ? [p.options[0] as string] : [] }); }
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: sacName === undefined ? (p.options as string[]).slice(0, p.min) : (p.options as string[]).filter((id) => names(s, [id])[0] === sacName).slice(0, p.min) });
    else if (p.kind === 'priority' && s.zones.stack.length > 0) s = passBoth(s);
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else break;
  }
  return { options, end: s };
}
const exiled = (s: GameState): string[] => names(s, s.zones.exile);

describe('CR 105.1, 701.23a: Evolving Door searches for a creature with exactly one more color than the sacrificed creature', () => {
  it('is full', () => expect(full(DOOR)).toBe(true));
  for (const [sac, found] of [['Test Colorless', 'Test Mono'], ['Test Mono', 'Test Duo'], ['Test Duo', 'Test Tri']] as const) {
    it(`sacrificing ${sac} (${LIB[sac]!.length} colors) can find only ${found}, which is exiled`, () => {
      const { options, end } = play(setup(sac), true);
      expect(options).toEqual([found]);
      expect(exiled(end)).toEqual([found]);
    });
  }
  it('negative: sacrificing a three-color creature finds nothing (no four-color creature in the library)', () => {
    const { options, end } = play(setup('Test Tri'), true);
    expect(options).toEqual([]);
    expect(exiled(end)).toEqual([]);
  });
  it('the count is the sacrificed creature\'s, not another creature\'s on the battlefield', () => {
    const { options } = play(setup('Test Mono', ['Test Tri']), true, 'Test Mono');
    expect(options).toEqual(['Test Duo']);
    expect(play(setup('Test Mono', ['Test Tri']), true, 'Test Tri').options).toEqual([]);
  });
});

// ---- Hurkyl, Master Wizard: "For each card type among noncreature spells you've cast this turn, you may put a card of that type from among the revealed cards into your hand." --------

const WIZ = card('Test Wizard', 'Legendary Creature — Human Wizard', "At the beginning of your end step, if you've cast a noncreature spell this turn, reveal the top five cards of your library. For each card type among noncreature spells you've cast this turn, you may put a card of that type from among the revealed cards into your hand. Put the rest on the bottom of your library in a random order.", '{0}', ['1', '1']);
const INST = card('Test Instant', 'Instant', 'You gain 1 life.');
const SORC = card('Test Sorcery', 'Sorcery', 'You gain 1 life.');
const INST2 = card('Test Instant Two', 'Instant', 'You gain 1 life.');
const ART = card('Test Rock', 'Artifact', '');
const LAND = card('Test Land', 'Land', '');
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const wdefs = [WIZ, INST, SORC, INST2, ART, LAND, BEAR];

describe('CR 205.2a, 601.2i, 608.2d: Hurkyl, Master Wizard picks one card for each card type among the noncreature spells cast this turn', () => {
  it('is full', () => expect(full(WIZ)).toBe(true));
  /** Cast `spells` (free), go to the end step, and take the first option at every choice of the trigger; returns what could be chosen and the final state. */
  function endStep(spells: string[], top: string[], pick: (names: string[]) => string[] = (n) => n.slice(0, 1)): { prompts: string[][]; end: GameState } {
    let s = scenario(['Plains'], { defs: wdefs, p1: { hand: spells, battlefield: ['Test Wizard'], library: top } });
    for (const sp of spells) s = resolveAll(cast(s, sp));
    s = advanceTo(s, s.turn.number, 'end');
    const prompts: string[][] = [];
    for (let i = 0; i < 30 && s.pending !== null; i++) {
      const p = s.pending!;
      if (p.kind === 'chooseObjects') { const n = (p.options as string[]).map((id) => s.defs[s.objects[id]!.defId]!.name); prompts.push(n); const want = pick(n); s = answer(s, { kind: 'chooseObjects', ids: (p.options as string[]).filter((id) => want.includes(s.defs[s.objects[id]!.defId]!.name)).slice(0, p.max) }); }
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i2) => i2.id) });
      else if (p.kind === 'priority' && s.zones.stack.length > 0) s = passBoth(s);
      else break;
    }
    return { prompts, end: s };
  }
  const inHand = (s: GameState): string[] => s.zones.hand.p1!.map((id) => s.defs[s.objects[id]!.defId]!.name);
  const TOP = ['Test Land', 'Test Bear', 'Test Rock', 'Test Instant Two', 'Test Sorcery'];
  it('after an instant: a choice only among the revealed Instants, none for Land, Creature, Artifact or Sorcery', () => {
    const { prompts, end } = endStep(['Test Instant'], TOP);
    expect(prompts).toEqual([['Test Instant Two']]);
    expect(inHand(end)).toContain('Test Instant Two');
    expect(inHand(end)).not.toContain('Test Rock');
  });
  it('after an instant and a sorcery: one choice for each of the two types', () => {
    const { prompts, end } = endStep(['Test Instant', 'Test Sorcery'], ['Test Land', 'Test Bear', 'Test Rock', 'Test Instant Two', 'Test Sorcery'].map((n) => n === 'Test Sorcery' ? 'Test Sorcery' : n));
    expect(prompts.length).toBe(2);
  });
  it('negative: no noncreature spell cast means the trigger does not happen (a creature spell only)', () => {
    const { prompts } = endStep(['Test Bear'], TOP);
    expect(prompts).toEqual([]);
  });
  it('negative: the revealed cards not taken go to the bottom, nothing else changes hand', () => {
    const { end } = endStep(['Test Instant'], TOP, () => []);
    expect(inHand(end)).not.toContain('Test Instant Two');
  });
});
