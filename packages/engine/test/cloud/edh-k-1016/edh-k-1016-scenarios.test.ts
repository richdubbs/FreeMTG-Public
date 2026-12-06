/**
 * edh-k-1016: Chaos Orb and Falling Star (the dexterity flips) played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * The flip is the game's random generator (a fair coin for "turns over completely", one to three random permanents for what it lands on); each test runs many seeds and checks
 * what must hold whatever the flip does, with its negative case. CR 705 cites and the Scryfall rulings of both cards are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act, answer } from '../../m3/scenario';
import { find, mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const onField = (s: GameState, name: string): ObjectId[] => s.zones.battlefield.filter((x) => nameOf(s, x) === name);
function settle(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; guard < 60 && s.pending; guard++) {
    if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (s.pending.kind === 'priority' && s.zones.stack.length > 0) s = act(s, { type: 'pass', player: s.pending.player });
    else break;
  }
  return s;
}
const activate = (s: GameState, id: ObjectId, player: PlayerId = 'p1'): GameState => {
  const hit = legalActions(s, player).find((l) => l.kind === 'activate' && l.object === id);
  if (!hit) throw new Error('no ability offered');
  return settle(act(s, { type: 'activate', player, source: id, ability: (hit.action as { ability: string }).ability } as never));
};

const ORB = card('Test Wobble Orb', 'Artifact', '{T}: If Test Wobble Orb is on the battlefield, flip it onto the battlefield from a height of at least one foot. If Test Wobble Orb turns over completely at least once during the flip, destroy all nontoken permanents it touches. Then destroy Test Wobble Orb.');
const STAR = card('Test Dropped Star', 'Sorcery', "Flip Test Dropped Star onto the playing area from a height of at least one foot. Test Dropped Star deals 3 damage to each creature it lands on. Tap all creatures dealt damage by Test Dropped Star. If Test Dropped Star doesn't turn completely over at least once during the flip, it has no effect.");
const BEAR = card('Test Bruin', 'Creature — Bear', '', { pt: ['2', '4'] });
const WALL = card('Test Bulwark', 'Artifact', '');

const SEEDS = Array.from({ length: 40 }, (_, i) => `k1016-${i}`);
const turned = (s: GameState): boolean => s.log.some((l) => /; it turns over completely\./.test(l.text));
const landedOn = (s: GameState): string[] => { const m = s.log.map((l) => /lands on (.*?);/.exec(l.text)).find((x) => x); return m ? m[1]!.split(', ') : []; };

describe('CR 705 (unverified): Chaos Orb', () => {
  const setup = (seed: string, tokenName?: string): GameState => mpScenario({
    seed, defs: [ORB, BEAR, WALL],
    zones: { p1: { battlefield: [{ name: 'Test Wobble Orb' }, { name: 'Test Bulwark' }] }, p2: { battlefield: [{ name: 'Test Bruin' }, { name: 'Test Bruin' }, { name: 'Test Bulwark' }] } },
    setup: tokenName ? (s) => { for (const id of s.zones.battlefield) if (nameOf(s, id) === tokenName) (s.objects[id] as { kind: string }).kind = 'token'; } : undefined,
  });
  it('is automated', () => expect(full(ORB) && full(STAR)).toBe(true));
  it('whatever the flip does, the orb is destroyed afterwards; when it turned over, what it landed on (nontoken) is destroyed, otherwise nothing but the orb is (negative case)', () => {
    let sawTurn = false; let sawMiss = false;
    for (const seed of SEEDS) {
      const s0 = setup(seed);
      const before = s0.zones.battlefield.length;
      const s = activate(s0, onField(s0, 'Test Wobble Orb')[0]!);
      expect(onField(s, 'Test Wobble Orb')).toHaveLength(0);
      const lost = before - s.zones.battlefield.length;
      const hit = landedOn(s).length;
      if (turned(s)) { sawTurn = true; expect(lost).toBe(1 + hit); } else { sawMiss = true; expect(lost).toBe(1); }
      expect(hit).toBeGreaterThanOrEqual(1);
      expect(hit).toBeLessThanOrEqual(3);
    }
    expect(sawTurn && sawMiss).toBe(true);
  });
  it('tokens it touches are not destroyed (nontoken only)', () => {
    for (const seed of SEEDS) {
      const s0 = setup(seed, 'Test Bruin');
      const s = activate(s0, onField(s0, 'Test Wobble Orb')[0]!);
      expect(onField(s, 'Test Bruin')).toHaveLength(2);
    }
  });
});

describe('Chaos Orb: off the battlefield and replacement effects', () => {
  it('an indestructible permanent it landed on survives (destroy is the ordinary step)', () => {
    const ROCK = card('Test Boulder', 'Artifact Creature — Golem', 'Indestructible', { pt: ['1', '1'] });
    for (const seed of SEEDS) {
      const s0 = mpScenario({ seed, defs: [ORB, ROCK], zones: { p1: { battlefield: [{ name: 'Test Wobble Orb' }] }, p2: { battlefield: [{ name: 'Test Boulder' }] } } });
      const s = activate(s0, onField(s0, 'Test Wobble Orb')[0]!);
      expect(onField(s, 'Test Boulder')).toHaveLength(1);
      expect(onField(s, 'Test Wobble Orb')).toHaveLength(0);
    }
  });
});

describe('CR 705, 120 (unverified): Falling Star', () => {
  const setup = (seed: string): GameState => mpScenario({
    seed, defs: [STAR, BEAR, WALL],
    zones: { p1: { hand: [{ name: 'Test Dropped Star' }] }, p2: { battlefield: [{ name: 'Test Bruin' }, { name: 'Test Bruin' }, { name: 'Test Bulwark' }] } },
  });
  it('when it turned over, each creature it landed on has 3 damage and is tapped; when it did not, no creature is damaged or tapped (negative case)', () => {
    let sawTurn = false; let sawMiss = false;
    for (const seed of SEEDS) {
      const s0 = setup(seed);
      const s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Dropped Star', 'hand', 'p1') }));
      const bears = onField(s, 'Test Bruin');
      const hurt = bears.filter((id) => s.objects[id]!.damage > 0);
      const tapped = bears.filter((id) => s.objects[id]!.tapped);
      expect(hurt.every((id) => s.objects[id]!.damage === 3)).toBe(true);
      expect(tapped.sort()).toEqual(hurt.sort());
      if (turned(s)) sawTurn = true; else { sawMiss = true; expect(hurt).toHaveLength(0); }
    }
    expect(sawTurn && sawMiss).toBe(true);
  });
});
