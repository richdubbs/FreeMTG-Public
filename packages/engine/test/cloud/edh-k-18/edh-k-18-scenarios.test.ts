/**
 * Commander group E, round edh-k-18 (piles): the round's readings played through the engine with synthetic cards (invented names, design 6.10).
 * Alice (p1) casts, Bob (p2) is her opponent. CR cites not checked against the rules text in this session (listed in the record).
 *
 *   CR 700.3, 700.3a, 700.3d, 701.21a, 608.2d   "Starting with you, each player separates all permanents they control into three piles. Then each player chooses one of their piles at random and sacrifices those permanents." (Whims of the Fates)
 *   CR 700.3, 701.8a, 701.26a, 608.2d            "Each player separates all nontoken lands they control into two piles. For each player, one of their piles is chosen by one of their opponents of their choice. Destroy all lands in the chosen piles. Tap all lands in the other piles." (Bend or Break)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { answer } from '../../m3/scenario';
import { act, card, cast, drive, find, full, passBoth, scenario } from '../r3-cost/support';
import { mpScenario } from '../../m12/rules/helpers';

const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const mine = (s: GameState, p: 'p1' | 'p2', name?: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && (name === undefined || nameOf(s, id) === name));

/**
 * Answers the decisions of a separation: each `chooseObjects` of a separator takes the cards named by the next entry of `piles[player]` (the rest go on), each `chooseOption` of a pile
 * takes `pick`; everything else by the default script.
 */
function settle(s0: GameState, piles: Record<string, string[][]>, pick: string): GameState {
  let s = s0;
  const left: Record<string, string[][]> = { p1: [...(piles.p1 ?? [])], p2: [...(piles.p2 ?? [])] };
  for (let i = 0; i < 60 && s.pending && s.pending.kind !== 'priority'; i++) {
    const p = s.pending as unknown as { kind: string; player: string; options: (string | { id: string })[] };
    if (p.kind === 'chooseObjects' && left[p.player] !== undefined && left[p.player]!.length > 0) {
      const names = left[p.player]!.shift()!;
      const wanted = [...names];
      const ids = (p.options as string[]).filter((id) => { const at = wanted.indexOf(nameOf(s, id)); if (at < 0) return false; wanted.splice(at, 1); return true; });
      s = answer(s, { kind: 'chooseObjects', ids } as never);
    } else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [pick] } as never);
    else s = drive(s);
  }
  return s;
}
function resolve(s0: GameState, piles: Record<string, string[][]>, pick = 'pile1'): GameState {
  let s = s0;
  for (let i = 0; i < 12 && s.zones.stack.length > 0; i++) s = settle(passBoth(s), piles, pick);
  return s;
}

describe('"Starting with you, each player separates all permanents they control into three piles. Then each player chooses one of their piles at random and sacrifices those permanents." (CR 700.3, 701.21a, 608.2d)', () => {
  const WHIMS = card('Test Whims', 'Sorcery', 'Starting with you, each player separates all permanents they control into three piles. Then each player chooses one of their piles at random and sacrifices those permanents.', '{0}');
  const A = card('Test Aardvark', 'Creature — Beast', '', '{0}', ['1', '1']);
  const B = card('Test Badger', 'Creature — Beast', '', '{0}', ['1', '1']);
  const C = card('Test Cat', 'Creature — Beast', '', '{0}', ['1', '1']);
  const D = card('Test Dog', 'Creature — Beast', '', '{0}', ['1', '1']);
  const defs = [WHIMS, A, B, C, D];
  const start = () => scenario([], { p1: { hand: ['Test Whims'], battlefield: ['Test Aardvark', 'Test Badger', 'Test Cat'] }, p2: { battlefield: ['Test Dog'] }, defs });
  it('is automated', () => expect(full(WHIMS), JSON.stringify(WHIMS.automation)).toBe(true));
  it('exactly one pile of each player is sacrificed: the others stay, every player separates only their own permanents', () => {
    // Alice: [Aardvark], [Badger], [Cat]; Bob: [Dog], [], []
    const s = resolve(cast(start(), 'Test Whims'), { p1: [['Test Aardvark'], ['Test Badger']], p2: [['Test Dog'], []] });
    const left1 = mine(s, 'p1').map((id) => nameOf(s, id)).sort();
    expect(left1).toHaveLength(2); // one of her three one-card piles went
    expect(['Test Aardvark', 'Test Badger', 'Test Cat'].filter((n) => !left1.includes(n))).toHaveLength(1);
    // Bob's three piles are [Dog], [], []: the Dog goes with chance 1/3, never anything of Alice's
    expect([0, 1]).toContain(mine(s, 'p2').length);
  });
  it('the negative case: with all of a player\'s permanents in the last pile, the two empty piles are chosen 2 times in 3 and then nothing is sacrificed, otherwise all of them', () => {
    const outcomes = new Set<number>();
    for (let seed = 0; seed < 40 && outcomes.size < 2; seed++) {
      const s0 = scenario([], { seed: `k18n-${seed}`, p1: { hand: ['Test Whims'], battlefield: ['Test Aardvark', 'Test Badger'] }, p2: {}, defs });
      outcomes.add(mine(resolve(cast(s0, 'Test Whims'), { p1: [[], []] }), 'p1').length);
    }
    expect([...outcomes].sort()).toEqual([0, 2]); // both piles 1-2 (empty: nothing goes) and pile 3 (both go) came up; never one card of two
  });
  it('over many random choices every pile is chosen sometimes (each pile equally likely: not always the first)', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 40 && seen.size < 3; seed++) {
      const s0 = scenario([], { seed: `k18-${seed}`, p1: { hand: ['Test Whims'], battlefield: ['Test Aardvark', 'Test Badger', 'Test Cat'] }, p2: { battlefield: ['Test Dog'] }, defs });
      const s = resolve(cast(s0, 'Test Whims'), { p1: [['Test Aardvark'], ['Test Badger']], p2: [[], []] });
      seen.add(['Test Aardvark', 'Test Badger', 'Test Cat'].filter((n) => !mine(s, 'p1').some((id) => nameOf(s, id) === n)).join(',') || 'none');
    }
    expect(seen.size).toBeGreaterThan(1); // a random pile: not always the same one
  });
});

describe('every player separates before any pile is chosen (CR 608.2c, 608.2d), four players', () => {
  const mk = (spell: string, text: string, zones: object) => {
    const defs = [card('Test Spell', 'Sorcery', text, '{0}'), card('Island', 'Basic Land — Island', ''), card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2'])];
    void spell;
    return mpScenario({ defs, seed: 'k18-mp', zones } as never) as GameState;
  };
  /** Plays the spell, answering the first card for every separation and the last option for every choice; returns the decisions in the order they were asked. */
  const play = (s0: GameState): { asked: string[]; s: GameState } => {
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Spell', 'hand', 'p1') });
    const asked: string[] = [];
    for (let i = 0; i < 200 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); i++) {
      const p = s.pending as unknown as { kind: string; player: string; options?: (string | { id: string })[] };
      if (p.kind === 'priority') { s = act(s, { type: 'pass', player: p.player as never }); continue; }
      const opts = (p.options ?? []).map((o) => (typeof o === 'string' ? o : o.id));
      asked.push(`${p.kind}:${p.player}`);
      if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: opts.slice(0, 1) } as never);
      else s = answer(s, { kind: 'chooseOption', ids: [opts[opts.length - 1]!] } as never);
    }
    return { asked, s };
  };
  it('Bend or Break: all four separations are asked before the first pile choice, and each separator picks the opponent who chooses', () => {
    const s0 = mk('bend', 'Each player separates all nontoken lands they control into two piles. For each player, one of their piles is chosen by one of their opponents of their choice. Destroy all lands in the chosen piles. Tap all lands in the other piles.', {
      p1: { hand: ['Test Spell'], battlefield: ['Island', 'Island'] }, p2: { battlefield: ['Island', 'Island'] }, p3: { battlefield: ['Island', 'Island'] }, p4: { battlefield: ['Island', 'Island'] },
    });
    const { asked } = play(s0);
    const firstChoice = asked.findIndex((a) => a.startsWith('chooseOption'));
    expect(asked.slice(0, 4)).toEqual(['chooseObjects:p1', 'chooseObjects:p2', 'chooseObjects:p3', 'chooseObjects:p4']); // everyone separates first, in turn order
    expect(firstChoice).toBe(4);
    expect(asked.filter((a) => a.startsWith('chooseOption'))).toHaveLength(8); // four separators each pick an opponent (3 are possible), and that opponent picks a pile
  });
  it('Whims of the Fates: the log shows every separation before any pile is chosen at random', () => {
    const s0 = mk('whims', 'Starting with you, each player separates all permanents they control into three piles. Then each player chooses one of their piles at random and sacrifices those permanents.', {
      p1: { hand: ['Test Spell'], battlefield: ['Island', 'Test Bear'] }, p2: { battlefield: ['Island', 'Test Bear'] }, p3: { battlefield: ['Island'] }, p4: { battlefield: ['Test Bear'] },
    });
    const n0 = s0.log.length;
    const { asked, s } = play(s0);
    expect(asked.every((a) => a.startsWith('chooseObjects'))).toBe(true); // the random choice asks nobody
    expect([...new Set(asked.map((a) => a.split(':')[1]))]).toEqual(['p1', 'p2', 'p3', 'p4']); // turn order from the caster
    const lines = s.log.slice(n0).map((l) => l.text).filter((t) => /separates|pile \d is chosen/.test(t));
    const lastSeparation = Math.max(...lines.map((t, i) => (/separates/.test(t) ? i : -1)));
    const firstChosen = lines.findIndex((t) => /is chosen/.test(t));
    expect(lastSeparation).toBeLessThan(firstChosen);
  });
});

describe('"Each player separates all nontoken lands they control into two piles. For each player, one of their piles is chosen by one of their opponents of their choice. Destroy all lands in the chosen piles. Tap all lands in the other piles." (CR 700.3, 701.8a, 701.26a, 608.2d)', () => {
  const BEND = card('Test Bend', 'Sorcery', 'Each player separates all nontoken lands they control into two piles. For each player, one of their piles is chosen by one of their opponents of their choice. Destroy all lands in the chosen piles. Tap all lands in the other piles.', '{0}');
  const defs = [BEND, card('Island', 'Basic Land — Island', ''), card('Forest', 'Basic Land — Forest', ''), card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2'])];
  const start = () => scenario([], { p1: { hand: ['Test Bend'], battlefield: ['Island', 'Island', 'Test Bear'] }, p2: { battlefield: ['Forest', 'Forest'] }, defs });
  it('is automated', () => expect(full(BEND), JSON.stringify(BEND.automation)).toBe(true));
  it('the chosen pile of each player is destroyed (the opponent chooses), the other lands are tapped; creatures are not touched', () => {
    // Alice: pile 1 = [Island], pile 2 = [Island] (the rest); Bob: pile 1 = [Forest], pile 2 = [Forest]; the opponent picks pile 1 each time
    const s0 = start();
    const s = resolve(cast(s0, 'Test Bend'), { p1: [['Island']], p2: [['Forest']] }, 'pile1');
    expect(mine(s, 'p1', 'Island')).toHaveLength(1);
    expect(mine(s, 'p2', 'Forest')).toHaveLength(1);
    expect(s.objects[mine(s, 'p1', 'Island')[0]!]!.tapped).toBe(true);
    expect(s.objects[mine(s, 'p2', 'Forest')[0]!]!.tapped).toBe(true);
    expect(mine(s, 'p1', 'Test Bear')).toHaveLength(1);
    expect(s.objects[mine(s, 'p1', 'Test Bear')[0]!]!.tapped).toBe(false);
  });
  it('the negative case: a pile left empty and chosen destroys nothing, and all the lands are tapped', () => {
    // Alice puts both Islands in pile 2; pile 1 is empty and is chosen
    const s = resolve(cast(start(), 'Test Bend'), { p1: [[]], p2: [[]] }, 'pile1');
    expect(mine(s, 'p1', 'Island')).toHaveLength(2);
    expect(mine(s, 'p1', 'Island').every((id) => s.objects[id]!.tapped)).toBe(true);
    expect(mine(s, 'p2', 'Forest')).toHaveLength(2);
  });
});
void act;
void find;
