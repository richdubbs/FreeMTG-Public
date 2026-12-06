/**
 * Round edh-j-361 scenarios (CR cites from memory, unverified). Synthetic cards (invented names, design 6.10).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, advanceTo, answer, find, legal, pass, pool, scenario, zoneNames } from '../../m3/scenario';

const CAVE = compileCard({ name: 'Test Murmur Cave', layout: 'normal', type_line: 'Land', oracle_text: '{T}: Choose a color. Add one mana of that color unless any player pays {1}. Activate only as an instant.', colors: [], keywords: [] } as unknown as OracleCard) as CardDef;

const SPELL = compileCard({ name: 'Test Pebble', layout: 'normal', mana_cost: '{1}', type_line: 'Artifact', oracle_text: '', colors: [], keywords: [] } as unknown as OracleCard) as CardDef;

describe('Rhystic Cave (synthetic): "{T}: Choose a color. Add one mana of that color unless any player pays {1}." (CR 605.3b, 118.12)', () => {
  it('is automated', () => expect(CAVE.automation.level, JSON.stringify(CAVE.automation)).toBe('full'));
  /** Activate the cave, choose `color`, and answer each payment offer from `pays` (player -> yes/no) until priority returns. */
  function run(bf: { p1: string[]; p2: string[] }, pays: Record<string, boolean>): { s: GameState; offers: string[] } {
    const s0 = scenario(['Forest', 'Mountain', 'Island'], { defs: [CAVE], p1: { battlefield: bf.p1 }, p2: { battlefield: bf.p2 } });
    let s: GameState = act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Murmur Cave', 'battlefield', 'p1'), ability: 'p:0:0' });
    const offers: string[] = [];
    for (let g = 0; g < 20 && s.pending !== null && s.pending.kind !== 'priority'; g++) {
      const d = s.pending;
      if (d.kind === 'chooseColor') s = answer(s, { kind: 'chooseColor', color: 'G' } as never);
      else if (d.kind === 'yesNo') { offers.push(d.player); s = answer(s, { kind: 'yesNo', yes: pays[d.player] === true } as never); }
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
      else throw new Error(`unexpected ${d.kind}: ${JSON.stringify(d).slice(0, 300)}`);
    }
    return { s, offers };
  }
  it('nobody pays: its controller adds one mana of the chosen color, chosen before anyone decides', () => {
    const { s, offers } = run({ p1: ['Test Murmur Cave'], p2: ['Mountain'] }, {});
    expect(offers).toEqual(['p2']);
    expect(pool(s, 'p1')).toBe('G');
  });
  it('an opponent pays {1}: no mana is added', () => {
    const { s } = run({ p1: ['Test Murmur Cave'], p2: ['Mountain'] }, { p2: true });
    expect(pool(s, 'p1')).toBe('');
    expect(s.objects[find(s, 'Mountain', 'battlefield', 'p2')]!.tapped).toBe(true);
  });
  it('the controller may pay it too ("any player"): with a second land of its own, paying stops the mana', () => {
    const { s, offers } = run({ p1: ['Test Murmur Cave', 'Forest'], p2: [] }, { p1: true });
    expect(offers).toEqual(['p1']);
    expect(pool(s, 'p1')).toBe('');
  });
  it('negative: a player with nothing to pay with is not asked, and the mana is added', () => {
    const { s, offers } = run({ p1: ['Test Murmur Cave'], p2: [] }, {});
    expect(offers).toEqual([]);
    expect(pool(s, 'p1')).toBe('G');
  });
  it('negative: declining adds the mana and leaves the land untapped', () => {
    const { s } = run({ p1: ['Test Murmur Cave'], p2: ['Mountain'] }, { p2: false });
    expect(pool(s, 'p1')).toBe('G');
    expect(s.objects[find(s, 'Mountain', 'battlefield', 'p2')]!.tapped).toBe(false);
  });
  it('negative: the automatic payer never counts it as a source (its mana is not sure), so a {1} spell is not castable with it alone', () => {
    const s0 = scenario(['Forest'], { defs: [CAVE, SPELL], p1: { hand: ['Test Pebble'], battlefield: ['Test Murmur Cave'] } });
    expect(legal(s0, 'p1', 'cast').length).toBe(0);
    const s1 = scenario(['Forest'], { defs: [CAVE, SPELL], p1: { hand: ['Test Pebble'], battlefield: ['Test Murmur Cave', 'Forest'] } });
    expect(legal(s1, 'p1', 'cast').length).toBe(1);
  });
});

const OYSTER = compileCard({ name: 'Test Pearl Clam', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Oyster', power: '1', toughness: '4', oracle_text: "You may choose not to untap this creature during your untap step.\n{T}: For as long as this creature remains tapped, target tapped creature doesn't untap during its controller's untap step, and at the beginning of each of your draw steps, put a -1/-1 counter on that creature. When this creature leaves the battlefield or becomes untapped, remove all -1/-1 counters from the creature.", colors: [], keywords: [] } as unknown as OracleCard) as CardDef;

describe('Giant Oyster (synthetic): "For as long as this creature remains tapped, target tapped creature doesn\'t untap ..., and at the beginning of each of your draw steps, put a -1/-1 counter on that creature." (CR 611.2b, 502.3, 603.7, 122.1)', () => {
  const counters = (s: GameState, id: string): number => s.objects[id]!.counters['-1/-1'] ?? 0;
  /** p1 controls the clam and activates it on p2's tapped bear in main phase of turn 1; returns the state and the ids. */
  function setup(): { s: GameState; clam: string; bear: string } {
    const s0 = scenario(['Grizzly Bears'], { defs: [OYSTER], p1: { battlefield: ['Test Pearl Clam'] }, p2: { battlefield: [{ name: 'Grizzly Bears', tapped: true }] } });
    const s1 = advanceTo(s0, 1, 'main1');
    const clam = find(s1, 'Test Pearl Clam', 'battlefield', 'p1');
    const bear = find(s1, 'Grizzly Bears', 'battlefield', 'p2');
    let s = act(s1, { type: 'activate', player: 'p1', source: clam, ability: 'p:0:1' } as never);
    for (let g = 0; g < 10 && s.pending !== null && s.pending.kind !== 'priority'; g++) {
      const d = s.pending as { kind: string; options?: { id: string }[] };
      if (d.kind === 'chooseTargets' || d.kind === 'target') s = answer(s, { kind: d.kind, targets: [{ kind: 'object', id: bear }] } as never);
      else throw new Error(`unexpected ${d.kind}: ${JSON.stringify(d).slice(0, 300)}`);
    }
    while (s.zones.stack.length > 0 && s.pending?.kind === 'priority') s = act(s, { type: 'pass', player: s.pending.player });
    return { s, clam, bear };
  }
  it('is automated', () => expect(OYSTER.automation.level, JSON.stringify(OYSTER.automation)).toBe('full'));
  /** Pass to the given turn and step; p1's "choose permanents not to untap" decision keeps `keep` tapped. */
  function advance(s0: GameState, turn: number, step: GameState['turn']['step'], keep: string[]): GameState {
    let s = s0;
    for (let g = 0; g < 500 && !(s.turn.number === turn && s.turn.step === step); g++) {
      const d = s.pending as { kind: string } | null;
      if (d?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: keep } as never);
      else if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else s = pass(s);
    }
    return s;
  }
  it('kept tapped: the target stays tapped through its controller\'s untap step and gets a -1/-1 counter at each of the Oyster controller\'s draw steps only', () => {
    const { s, clam, bear } = setup();
    expect(s.objects[clam]!.tapped).toBe(true);
    const s2 = advance(s, 2, 'main1', [clam]); // p2's turn: its untap step and draw step
    expect(s2.objects[bear]!.tapped, 'p2 untap step: the bear stays tapped').toBe(true);
    expect(counters(s2, bear), 'p2 draw step is not p1\'s').toBe(0);
    const s3 = advance(s2, 3, 'main1', [clam]); // p1's turn: the Oyster is kept tapped, the draw step puts a counter
    expect(s3.objects[clam]!.tapped).toBe(true);
    expect(counters(s3, bear)).toBe(1);
    const s5 = advance(s3, 5, 'main1', [clam]);
    expect(zoneNames(s5, 'graveyard', 'p2'), 'a second p1 draw step: a second counter, and the 2/2 dies (CR 704.5f)').toEqual(['Grizzly Bears']);
  });
  it('negative: once the Oyster untaps (not kept), the counters are removed, the draw-step trigger is over and the bear untaps in its next untap step', () => {
    const { s, clam, bear } = setup();
    const s3 = advance(s, 3, 'main1', []); // p1 untaps the Oyster: nothing was placed yet
    expect(s3.objects[clam]!.tapped).toBe(false);
    expect(counters(s3, bear)).toBe(0);
    const s4 = advance(s3, 4, 'main1', []);
    expect(s4.objects[bear]!.tapped, 'the restriction ended with the Oyster\'s tapped status').toBe(false);
  });
  it('negative: counters placed are removed when the Oyster becomes untapped later (kept tapped one turn, then untapped)', () => {
    const { s, clam, bear } = setup();
    const s3 = advance(s, 3, 'main1', [clam]);
    expect(counters(s3, bear)).toBe(1);
    // the Oyster untaps in p1's next untap step: its "becomes untapped" delayed trigger removes every -1/-1 counter from the bear
    const s5 = advance(s3, 5, 'main1', []);
    expect(s5.objects[clam]!.tapped).toBe(false);
    expect(counters(s5, bear)).toBe(0);
  });
});
