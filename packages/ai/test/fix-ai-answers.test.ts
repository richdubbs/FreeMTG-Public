/**
 * The bot's answers to the decisions of single cards, each played by the bot on both seats from the same opening: every answer is one the engine
 * accepts, and no "may" loop runs without end.
 *  - a card name of the kind asked for when no card of that kind is known (CR 201.3; Dispossess);
 *  - "You may repeat this process any number of times" ends (CR 608.2c-d; Dance with Calamity, Lim-Dûl's Vault, Forbidden Ritual, Ad Nauseam);
 *  - modes within a pawprint budget (CR 700.2i; Season of Gathering);
 *  - a bid of life with a ceiling (CR 608.2d, 119.3; Illicit Auction, Mages' Contest);
 *  - delve that leaves a cost the bot can pay (CR 702.66a; Hogaak, Arisen Necropolis);
 *  - targets controlled by different players (CR 115.1, 601.2c; Modify Memory, Chaos Mutation);
 *  - collect evidence: cards with the total mana value asked for (CR 701.59a; Detective's Phoenix);
 *  - an X for which a target with mana value X exists (CR 601.2c, 107.3a; Lullmage's Domination).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, viewFor, type GameState } from '@openmtg/engine';
import { scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

const lands = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'];
const P2H = ['Serra Angel', 'Shivan Dragon', 'Hill Giant', 'Air Elemental'];
const P2L = ['Craw Wurm', 'Giant Spider', 'Prodigal Pyromancer', 'Flametongue Kavu', 'Typhoid Rats', 'Vampire Nighthawk'];
const P1H = ['White Knight', 'Black Knight', 'Llanowar Elves'];
const P1L = ['Soul Warden', 'Raging Goblin', 'Colossal Dreadmaw', 'Elvish Visionary'];

interface Run { s: GameState; steps: number; refused: string[]; log: string[] }

/** The card in p1's hand with three of each basic land; both seats answer with the bot; a refused answer is recorded and the step skipped. */
function run(card: string, steps = 300): Run {
  let s = scenario([card, ...lands, ...P2H, ...P2L, ...P1H, ...P1L, 'Grizzly Bears'], {
    stops: AI_STOPS, seed: 'ai-' + card,
    p1: { hand: [card, ...P1H], library: P1L, battlefield: [...lands, ...lands, ...lands, 'Grizzly Bears', 'Grizzly Bears'] },
    p2: { hand: P2H, library: P2L, battlefield: ['Grizzly Bears', 'Grizzly Bears', ...lands, ...lands] },
  });
  const refused: string[] = [];
  let n = 0;
  for (; n < steps && s.pending && !s.result; n++) {
    const d = s.pending;
    const v = viewFor(s, d.player);
    const r = applyAction(s, chooseAction(v, v.pending!, 'k' + n));
    if (r.error) { refused.push(`${d.kind}: ${r.error.message}`); if (refused.length > 3) break; continue; }
    s = r.state;
  }
  return { s, steps: n, refused, log: s.log.map((e) => e.text) };
}

/** The game moved on: it ended, or it left the first turns within the step budget (no loop held it in one phase). */
const movedOn = (r: Run): boolean => r.s.result !== null && r.s.result !== undefined ? true : r.s.turn.number >= 3;

describe('the bot answers single-card decisions the engine accepts', () => {
  it('Dispossess: names an artifact card although none is known (CR 201.3)', () => {
    const r = run('Dispossess');
    expect(r.refused).toEqual([]);
    expect(r.log.some((t) => /Dispossess/.test(t))).toBe(true);
  });

  for (const card of ["Dance with Calamity", "Lim-Dûl's Vault", 'Forbidden Ritual', 'Ad Nauseam']) {
    it(`${card}: "repeat this process?" ends (CR 608.2c-d)`, () => {
      const r = run(card);
      expect(r.refused).toEqual([]);
      expect(movedOn(r)).toBe(true);
      const repeats = r.log.filter((t) => t.includes(`repeats the process (${card})`)).length;
      expect(repeats).toBeLessThanOrEqual(4);
    });
  }

  it('Season of Gathering: modes within the pawprint budget (CR 700.2i)', () => {
    const r = run('Season of Gathering', 80);
    expect(r.refused).toEqual([]);
    expect(r.log.some((t) => /Season of Gathering/.test(t) && /resolves|casts/.test(t))).toBe(true);
  });

  for (const card of ['Illicit Auction', "Mages' Contest"]) {
    it(`${card}: the bidding stops well short of the bot's life (CR 608.2d, 119.3)`, () => {
      const r = run(card);
      expect(r.refused).toEqual([]);
      expect(movedOn(r)).toBe(true);
      const bids = r.log.flatMap((t) => { const m = /bids (\d+)\.$/.exec(t); return m ? [Number(m[1])] : []; });
      expect(Math.max(0, ...bids)).toBeLessThanOrEqual(10);
    });
  }

  it('Hogaak, Arisen Necropolis: convoke and delve pay the whole cost (CR 702.51a, 702.66a)', () => {
    const r = run('Hogaak, Arisen Necropolis');
    expect(r.refused).toEqual([]);
  });

  for (const card of ['Modify Memory', 'Chaos Mutation']) {
    it(`${card}: targets controlled by different players (CR 115.1, 601.2c)`, () => {
      expect(run(card).refused).toEqual([]);
    });
  }

  it("Detective's Phoenix: collect evidence 6 with cards of total mana value 6 or more (CR 701.59a)", () => {
    expect(run("Detective's Phoenix").refused).toEqual([]);
  });

  it("Lullmage's Domination: an X some creature has as its mana value (CR 601.2c, 107.3a)", () => {
    const r = run("Lullmage's Domination", 120);
    expect(r.refused).toEqual([]);
  });
});
