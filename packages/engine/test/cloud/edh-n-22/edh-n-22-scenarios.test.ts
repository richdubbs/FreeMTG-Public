/**
 * Commander group E, worker K=7, round edh-n-22: scenarios with synthetic cards (invented names, design 6.10), compiled by the default compiler.
 * CR cites are from memory unless a test says otherwise (listed as unverified in the round record).
 *
 *   CR 105.1, 609.7, 702.16  "Black and/or red permanents and spells are colorless sources of damage" (rule colorlessDamageSources)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type Color, type GameState, type OracleCard } from '../../../src/index';
import { act, advanceTo, answer, find, legal, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; cost?: string; colors?: Color[] } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [],
    ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}),
  } as OracleCard);
}
const noManual = (d: CardDef): string[] => d.faces.flatMap((f) => f.abilities.filter((a) => a.kind === 'manual').map((a) => a.text));
const damage = (s: GameState, name: string): number => s.objects[find(s, name, 'battlefield', 'p2')]!.damage;

const FLAME = card('Test Pale Flame', 'Enchantment', 'Green and/or red permanents and spells are colorless sources of damage.', { cost: '{0}', colors: ['G'] });
const SWEEP_R = card('Test Red Sweep', 'Sorcery', 'Test Red Sweep deals 2 damage to each creature.', { colors: ['R'] });
const SWEEP_U = card('Test Blue Sweep', 'Sorcery', 'Test Blue Sweep deals 2 damage to each creature.', { colors: ['U'] });
const WARD_R = card('Test Red Ward', 'Creature — Wall', 'Protection from red', { pt: ['0', '5'], colors: ['W'] });
const WARD_U = card('Test Blue Ward', 'Creature — Wall', 'Protection from blue', { pt: ['0', '5'], colors: ['W'] });

const cast = (s0: GameState, name: string): GameState => {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
  for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = pass(pass(s));
  return s;
};

describe('CR 105.1, 609.7: colorless sources of damage', () => {
  it('is automated', () => expect(noManual(FLAME)).toEqual([]));
  it('a red spell is a colorless source: protection from red does not stop its damage', () => {
    const s0 = scenario([], { defs: [FLAME, SWEEP_R, WARD_R], p1: { hand: ['Test Red Sweep'], battlefield: ['Test Pale Flame'] }, p2: { battlefield: ['Test Red Ward'] } });
    expect(damage(cast(s0, 'Test Red Sweep'), 'Test Red Ward')).toBe(2);
  });
  it('without the enchantment protection from red prevents the same damage', () => {
    const s0 = scenario([], { defs: [FLAME, SWEEP_R, WARD_R], p1: { hand: ['Test Red Sweep'] }, p2: { battlefield: ['Test Red Ward'] } });
    expect(damage(cast(s0, 'Test Red Sweep'), 'Test Red Ward')).toBe(0);
  });
  it('a color the rule does not name keeps its color: protection from blue still prevents a blue spell', () => {
    const s0 = scenario([], { defs: [FLAME, SWEEP_U, WARD_U], p1: { hand: ['Test Blue Sweep'], battlefield: ['Test Pale Flame'] }, p2: { battlefield: ['Test Blue Ward'] } });
    expect(damage(cast(s0, 'Test Blue Sweep'), 'Test Blue Ward')).toBe(0);
  });
});

describe('Ghostly Flame: sources that have left, and triggers that look at the color', () => {
  const FLAME2 = card('Test Pale Flame', 'Enchantment', 'Green and/or red permanents and spells are colorless sources of damage.', { colors: ['G'] });
  const FANATIC = card('Test Fanatic', 'Creature — Goblin', 'Sacrifice this creature: It deals 2 damage to each creature your opponents control.', { pt: ['1', '1'], colors: ['R'] });
  const WATCH = card('Test Watcher', 'Enchantment', 'Whenever a red source deals damage to you, you gain 3 life.', { colors: ['W'] });
  const WARD = card('Test Red Ward', 'Creature — Wall', 'Protection from red', { pt: ['0', '5'], colors: ['W'] });
  const POKE = card('Test Poke', 'Sorcery', 'Test Poke deals 2 damage to each opponent.', { colors: ['R'] });
  it('a red permanent sacrificed for its damage ability is still a colorless source (last known information): protection from red does not stop it', () => {
    let s = scenario([], { defs: [FLAME2, FANATIC, WARD], p1: { battlefield: ['Test Pale Flame', 'Test Fanatic'] }, p2: { battlefield: ['Test Red Ward'] } });
    const hit = legal(s, 'p1', 'activate')[0] as unknown as { action: never };
    s = act(s, hit.action);
    for (let g = 0; g < 6 && s.pending && s.pending.kind !== 'priority'; g++) s = answer(s, { kind: 'payCost', auto: true });
    for (let g = 0; g < 6 && s.zones.stack.length > 0; g++) s = pass(s);
    expect(damage(s, 'Test Red Ward')).toBe(2);
  });
  it('a trigger on a red source dealing damage still triggers (the permanent keeps its color), with and without the Flame', () => {
    for (const flame of [false, true]) {
      let s = scenario([], { defs: [FLAME2, POKE, WATCH], p2: { hand: [], battlefield: ['Test Watcher'] }, p1: { hand: ['Test Poke'], battlefield: flame ? ['Test Pale Flame'] : [] } });
      const life = s.players.find((x) => x.id === 'p2')!.life;
      s = cast(s, 'Test Poke');
      expect(s.players.find((x) => x.id === 'p2')!.life).toBe(life - 2 + 3);
    }
  });
});

describe('CR 201.2, 702.47b, 701.9a: "That spell\'s controller reveals their hand, then discards each card with the same name as a card spliced onto that spell."', () => {
  const MEDDLE = card('Test Meddle', 'Instant', 'Counter target spell. That spell\'s controller reveals their hand, then discards each card with the same name as a card spliced onto that spell.', { colors: ['U'] });
  const ARCANE = card('Test Arcane Gain', 'Instant — Arcane', 'You gain 2 life.', { colors: [] });
  const SPLICE = card('Test Splice Gain', 'Instant — Arcane', 'You gain 5 life.\nSplice onto Arcane {0}');
  const OTHER = card('Test Other Card', 'Sorcery', 'You gain 1 life.');
  const PLAIN = card('Test Plain Spell', 'Instant', 'You gain 1 life.');
  const defs = [MEDDLE, ARCANE, SPLICE, OTHER, PLAIN];
  const handNames = (s: GameState, p: 'p1' | 'p2'): string[] => s.zones.hand[p]!.map((id) => s.defs[s.objects[id]!.defId]?.name ?? '?').sort();

  /** p1 casts `spell` (splicing when offered), p2 answers with Test Meddle on it; everything is played out. */
  const play = (spell: string, hand: string[]): GameState => {
    let s = scenario([], { defs, p1: { hand }, p2: { hand: ['Test Meddle'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') });
    for (let g = 0; g < 12 && s.pending && s.pending.kind !== 'priority'; g++) {
      const d = s.pending;
      if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [(d as unknown as { options: string[] }).options[0]!] });
      else throw new Error(`unexpected decision ${d.kind}`);
    }
    const spellId = s.zones.stack[s.zones.stack.length - 1]!;
    s = pass(s); // p1 passes; p2 answers
    s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Meddle', 'hand', 'p2') });
    for (let g = 0; g < 12 && s.pending && s.pending.kind !== 'priority'; g++) {
      const d = s.pending;
      if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: spellId }] as never });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected decision ${d.kind}`);
    }
    for (let g = 0; g < 12 && s.zones.stack.length > 0; g++) s = pass(s);
    return s;
  };

  it('is automated', () => expect(noManual(MEDDLE)).toEqual([]));
  it('the spliced card, and every copy of it in the hand, is discarded; other cards stay (the negative case)', () => {
    const s = play('Test Arcane Gain', ['Test Arcane Gain', 'Test Splice Gain', 'Test Splice Gain', 'Test Other Card']);
    expect(handNames(s, 'p1')).toEqual(['Test Other Card']);
  });
  it('a spell with nothing spliced onto it discards nothing (the negative case)', () => {
    const s = play('Test Plain Spell', ['Test Plain Spell', 'Test Splice Gain', 'Test Other Card']);
    expect(handNames(s, 'p1')).toEqual(['Test Other Card', 'Test Splice Gain']);
  });
});

describe('CR 113.6, 604.1, 615.7, 609.7: "As long as ~ is on the stack, each creature has \"{T}: Prevent the next 1 damage that would be dealt to this creature by ~ this turn.\""', () => {
  const TORRENT = card('Test Torrent', 'Sorcery', 'Test Torrent deals X damage to each creature without flying.\nAs long as Test Torrent is on the stack, each creature has "{T}: Prevent the next 1 damage that would be dealt to this creature by Test Torrent this turn."', { cost: '{X}', colors: ['R'] });
  const POKE = card('Test Poke', 'Instant', 'Test Poke deals 2 damage to target creature.', { colors: ['R'] });
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', { pt: ['2', '5'] });
  const BIRD = card('Test Bird', 'Creature — Bird', 'Flying', { pt: ['2', '5'] });
  const defs = [TORRENT, POKE, OGRE, BIRD];
  const dmg = (s: GameState, name: string, p: 'p1' | 'p2' = 'p1'): number => s.objects[find(s, name, 'battlefield', p)]!.damage;
  /** p1 casts Test Torrent for X = 2 and may respond with the granted ability of their own Test Ogre (when `respond`). */
  const play = (respond: boolean, poke = false): GameState => {
    let s = scenario(['Island'], { defs, p1: { hand: poke ? ['Test Torrent', 'Test Poke'] : ['Test Torrent'], battlefield: ['Island', 'Island', 'Test Ogre', 'Test Bird'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Torrent', 'hand', 'p1') });
    for (let g = 0; g < 8 && s.pending && s.pending.kind !== 'priority'; g++) {
      const d = s.pending;
      if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: 2 } as never);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected decision ${d.kind}`);
    }
    if (respond) { // p1 still has priority with Test Torrent on the stack: every creature has the ability
      const ogre = find(s, 'Test Ogre', 'battlefield', 'p1');
      const hit = legal(s, 'p1', 'activate').find((a) => (a as { object?: string }).object === ogre);
      expect(hit, 'the granted ability is offered to the creature while the spell is on the stack').toBeDefined();
      s = act(s, (hit as unknown as { action: never }).action);
      for (let g = 0; g < 6 && s.pending && s.pending.kind !== 'priority'; g++) s = answer(s, { kind: 'payCost', auto: true });
    }
    if (poke) { // another source's damage to the same creature is not prevented: the shield is up (the ability resolved) before the second source deals damage
      s = pass(s); s = pass(s); // the granted ability resolves, Test Torrent stays below
      const before = dmg(s, 'Test Ogre');
      s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Poke', 'hand', 'p1') });
      for (let g = 0; g < 6 && s.pending && s.pending.kind !== 'priority'; g++) {
        const d = s.pending;
        s = d.kind === 'chooseTargets' ? answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Test Ogre', 'battlefield', 'p1') }] as never }) : answer(s, { kind: 'payCost', auto: true });
      }
      s = pass(s); s = pass(s); // Test Poke resolves first
      expect(dmg(s, 'Test Ogre') - before).toBe(2);
    }
    for (let g = 0; g < 12 && s.zones.stack.length > 0; g++) s = pass(s);
    return s;
  };
  it('is automated', () => expect(noManual(TORRENT)).toEqual([]));
  it('tapping the creature in response prevents 1 of the 2 damage from the spell; the flier takes none', () => {
    const s = play(true);
    expect(dmg(s, 'Test Ogre')).toBe(1);
    expect(dmg(s, 'Test Bird')).toBe(0);
  });
  it('the shield is for damage from this spell only: a second source still deals its 2 (the negative case)', () => {
    expect(dmg(play(true, true), 'Test Ogre')).toBe(3); // 2 from Test Poke, 1 of Test Torrent's 2 after the prevention
  });
  it('without a response the creature takes all of it (the negative case)', () => {
    expect(dmg(play(false), 'Test Ogre')).toBe(2);
  });
  it('the ability is not there once the spell has left the stack (the negative case)', () => {
    const s = play(false);
    expect(legal(s, 'p1', 'activate').filter((a) => (a as { object?: string }).object === find(s, 'Test Ogre', 'battlefield', 'p1'))).toEqual([]);
  });
});

describe('CR 502.3, 611.2b-c, 122.1: Dread Wight\'s end-of-combat paralysis', () => {
  const WIGHT = card('Test Wight', 'Creature — Zombie', 'At end of combat, put a paralyzation counter on each creature blocking or blocked by this creature and tap those creatures. Each of those creatures doesn\'t untap during its controller\'s untap step for as long as it has a paralyzation counter on it. Each of those creatures gains "{4}: Remove a paralyzation counter from this creature."', { pt: ['2', '2'] });
  const WALL = card('Test Wall', 'Creature — Wall', '', { pt: ['0', '6'] });
  const BYSTANDER = card('Test Bystander', 'Creature — Bear', '', { pt: ['2', '2'] });
  const defs = [WIGHT, WALL, BYSTANDER];
  const wall = (s: GameState): string => find(s, 'Test Wall', 'battlefield', 'p2');
  const counters = (s: GameState, id: string): number => s.objects[id]!.counters['paralyzation'] ?? 0;
  /** p1 attacks with the Wight; p2's Wall blocks it (when `block`); play on to the end of combat triggers resolving. */
  const combat = (block: boolean, mana = false): GameState => {
    let s = scenario(['Island'], { defs, p1: { battlefield: ['Test Wight'] }, p2: { battlefield: mana ? ['Test Wall', 'Test Bystander', 'Island', 'Island', 'Island', 'Island'] : ['Test Wall', 'Test Bystander'] } });
    for (let g = 0; g < 40 && s.pending?.kind !== 'declareAttackers'; g++) s = pass(s);
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Test Wight', 'battlefield', 'p1'), defender: 'p2' }] } as never);
    for (let g = 0; g < 60 && s.turn.step !== 'endCombat' && s.turn.step !== 'end'; g++) {
      s = s.pending?.kind === 'declareBlockers'
        ? answer(s, { kind: 'declareBlockers', blocks: block ? [{ blocker: wall(s), attacker: find(s, 'Test Wight', 'battlefield', 'p1') }] : [] } as never)
        : pass(s);
    }
    for (let g = 0; g < 10 && (s.zones.stack.length > 0 || s.turn.step === 'endCombat') && s.turn.step !== 'end'; g++) s = pass(s);
    return s;
  };
  it('is automated', () => expect(noManual(WIGHT)).toEqual([]));
  it('the blocker gets a paralyzation counter and is tapped; the creature that did not block is untouched (the negative case)', () => {
    const s = combat(true);
    expect(counters(s, wall(s))).toBe(1);
    expect(s.objects[wall(s)]!.tapped).toBe(true);
    expect(counters(s, find(s, 'Test Bystander', 'battlefield', 'p2'))).toBe(0);
  });
  it('it stays tapped through its controller\'s untap step while it has the counter', () => {
    let s = combat(true);
    s = advanceTo(s, 2, 'upkeep');
    expect(s.objects[wall(s)]!.tapped).toBe(true);
  });
  it('without a block nothing happens to the Wall (the negative case)', () => {
    const s = combat(false);
    expect(counters(s, wall(s))).toBe(0);
  });
  it('the paralyzed creature has "{4}: Remove a paralyzation counter" (the other creature does not); paying it frees the creature at its next untap step', () => {
    let s = combat(true, true);
    if (s.pending?.player !== 'p2') s = pass(s); // p1 passes priority, p2 may act
    const abil = (st: GameState, id: string): unknown[] => legal(st, 'p2', 'activate').filter((a) => (a as { object?: string }).object === id);
    // p2 may act once p1 passes: the end of combat has passed priority on to the next step
    expect(abil(s, wall(s)).length).toBeGreaterThanOrEqual(1);
    expect(abil(s, find(s, 'Test Bystander', 'battlefield', 'p2'))).toEqual([]);
    s = act(s, (abil(s, wall(s))[0] as { action: never }).action);
    for (let g = 0; g < 6 && s.pending && s.pending.kind !== 'priority'; g++) s = answer(s, { kind: 'payCost', auto: true });
    for (let g = 0; g < 6 && s.zones.stack.length > 0; g++) s = pass(s);
    expect(counters(s, wall(s))).toBe(0);
    s = advanceTo(s, 2, 'upkeep');
    expect(s.objects[wall(s)]!.tapped).toBe(false);
  });
});
