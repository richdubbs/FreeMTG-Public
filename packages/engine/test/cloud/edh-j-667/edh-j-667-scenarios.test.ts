/**
 * Commander round edh-j-667: Space Beleren's three sector abilities ("Creatures in each sector can be blocked this turn only by creatures in the same sector.", "Put a +1/+1 counter on each
 * creature in the sector of your choice.", "Destroy all creatures in the sector of your choice.") played through the engine with synthetic cards (invented names, design 6.10), compiled by the
 * game's default compiler. CR cites are from memory: unverified.
 *
 *   CR 702.158   space sculptor: creatures not in a sector are assigned to one by their controllers, the opponents first
 *   CR 509.1b    blocking restrictions are checked as blockers are declared
 *   CR 400.7     a creature that changes zones is a new object and is in no sector
 */
import { describe, expect, it } from 'vitest';
import { applyAction, type GameState, type ObjectId } from '../../../src/index';
import { act, answer, find, put, scenario } from '../../m3/scenario';
import { tweak } from '../../m4/helpers';
import { attackWith, card, cast, full, named, resolveAll } from '../cmd3/helpers';

const WALL = card('Test Sector Wall', 'Sorcery', 'Creatures in each sector can be blocked this turn only by creatures in the same sector.');
const PULSE = card('Test Sector Pulse', 'Sorcery', 'Put a +1/+1 counter on each creature in the sector of your choice.');
const BLAST = card('Test Sector Blast', 'Sorcery', 'Destroy all creatures in the sector of your choice.');
const mk = (n: string): ReturnType<typeof card> => card(n, 'Creature — Beast', '', ['2', '2']);
const BEAR = mk('Test Sector Bear'), MATE = mk('Test Sector Mate'), WOLF = mk('Test Sector Wolf'), OWL = mk('Test Sector Owl');
const BOUNCE = card('Test Sector Bounce', 'Sorcery', 'Return target creature to its owner\'s hand.');
const IDOL = card('Test Sculpting Idol', 'Artifact', 'Space sculptor');
const DEFS = [IDOL, WALL, PULSE, BLAST, BEAR, MATE, WOLF, OWL];

const game = (spell: string): GameState =>
  tweak(scenario([], { defs: DEFS, p1: { hand: [spell] } }), (t) => {
    put(t, 'p1', 'battlefield', IDOL.name); put(t, 'p1', 'battlefield', BEAR.name); put(t, 'p1', 'battlefield', MATE.name); put(t, 'p2', 'battlefield', WOLF.name); put(t, 'p2', 'battlefield', OWL.name);
  });

/** Resolve the spell: every sector assignment is answered from `sectors` (by creature name), a choice of a sector (prompt without "Assign") by `choice`. Returns the state and the order of the prompts. */
function play(s0: GameState, sectors: Record<string, string>, choice = 'alpha'): { s: GameState; asked: string[] } {
  const asked: string[] = [];
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, [WALL, PULSE, BLAST].find((d) => s0.zones.hand['p1']!.some((id) => s0.objects[id]!.defId === d.name))!.name, 'hand', 'p1') });
  for (let guard = 0; guard < 80 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
    const d = s.pending!;
    if (d.kind === 'chooseOption') {
      const prompt = (d as { prompt: string }).prompt;
      asked.push(`${d.player}: ${prompt}`);
      const m = /^Assign (.*) to a sector$/.exec(prompt);
      const want = m ? sectors[m[1]!]! : choice;
      const opt = (d as { options: { id: string; label: string }[] }).options.find((o) => o.label === want)!;
      s = answer(s, { kind: 'chooseOption', ids: [opt.id] });
    } else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else s = act(s, { type: 'pass', player: d.player });
  }
  return { s, asked };
}
/** Answer the pending sector assignments (by creature name) until another decision comes up. */
function assignAll(s0: GameState, sectors: Record<string, string>): GameState {
  let s = s0;
  for (let guard = 0; guard < 40 && s.pending?.kind === 'chooseOption' && /^Assign /.test((s.pending as { prompt: string }).prompt); guard++) {
    const d = s.pending as unknown as { prompt: string; options: { id: string; label: string }[] };
    const name = /^Assign (.*) to a sector$/.exec(d.prompt)![1]!;
    s = answer(s, { kind: 'chooseOption', ids: [d.options.find((o) => o.label === sectors[name])!.id] });
  }
  return s;
}
const SEC = { 'Test Sector Bear': 'alpha', 'Test Sector Mate': 'beta', 'Test Sector Wolf': 'alpha', 'Test Sector Owl': 'beta' };
const sectorOf = (s: GameState, defId: string): unknown => s.objects[named(s, defId)[0]!]!.chosen?.['sector'];
const counters = (s: GameState, defId: string): number => s.objects[named(s, defId)[0]!]!.counters['+1/+1'] ?? 0;

describe('space sculptor assignment (CR 702.158)', () => {
  it('the three cards are full', () => { for (const d of [WALL, PULSE, BLAST]) expect(full(d), d.name).toBe(true); });
  it('the opponent assigns their creatures first, then the controller; every creature ends up in the sector its controller named', () => {
    const { s, asked } = play(game('Test Sector Pulse'), SEC);
    expect(asked.slice(0, 2).every((a) => a.startsWith('p2:'))).toBe(true);
    expect(asked.slice(2, 4).every((a) => a.startsWith('p1:'))).toBe(true);
    expect(asked[4]!.startsWith('p1: Choose') || !asked[4]!.includes('Assign')).toBe(true);
    for (const [n, sec] of Object.entries(SEC)) expect(sectorOf(s, n), n).toBe(sec);
  });
  it('a creature already in a sector is not asked about again', () => {
    const s0 = tweak(game('Test Sector Pulse'), (t) => { t.objects[named(t, 'Test Sector Bear')[0]!]!.chosen = { sector: 'gamma' }; });
    const { s, asked } = play(s0, SEC);
    expect(asked.some((a) => a.includes('Assign Test Sector Bear'))).toBe(false);
    expect(sectorOf(s, 'Test Sector Bear')).toBe('gamma');
  });
});

describe('"Put a +1/+1 counter on each creature in the sector of your choice."', () => {
  it('only the creatures in the chosen sector, whoever controls them, get a counter', () => {
    const { s } = play(game('Test Sector Pulse'), SEC, 'alpha');
    expect(counters(s, 'Test Sector Bear')).toBe(1); expect(counters(s, 'Test Sector Wolf')).toBe(1);
    expect(counters(s, 'Test Sector Mate')).toBe(0); expect(counters(s, 'Test Sector Owl')).toBe(0);
  });
  it('negative: choosing the empty sector puts no counter anywhere', () => {
    const { s } = play(game('Test Sector Pulse'), SEC, 'gamma');
    for (const n of Object.keys(SEC)) expect(counters(s, n), n).toBe(0);
  });
});

describe('"Destroy all creatures in the sector of your choice."', () => {
  it('destroys the creatures in the chosen sector only', () => {
    const { s } = play(game('Test Sector Blast'), SEC, 'beta');
    expect(named(s, 'Test Sector Mate')).toHaveLength(0); expect(named(s, 'Test Sector Owl')).toHaveLength(0);
    expect(named(s, 'Test Sector Bear')).toHaveLength(1); expect(named(s, 'Test Sector Wolf')).toHaveLength(1);
  });
  it('a creature that is returned to its owner\'s hand loses its sector (CR 400.7)', () => {
    const s0 = tweak(scenario([], { defs: [...DEFS, BOUNCE], p1: { hand: [BOUNCE.name] } }), (t) => { const id = put(t, 'p1', 'battlefield', BEAR.name); t.objects[id]!.chosen = { sector: 'alpha' }; });
    const bear = named(s0, 'Test Sector Bear')[0]!;
    const s = resolveAll(cast(s0, 'Test Sector Bounce', { targets: [{ kind: 'object', id: bear }] }));
    const inHand = (s.zones.hand['p1'] ?? []).filter((id) => s.objects[id]!.defId === 'Test Sector Bear');
    expect(inHand).toHaveLength(1);
    expect(s.objects[inHand[0]!]!.chosen?.['sector']).toBeUndefined();
  });
});

describe('"Creatures in each sector can be blocked this turn only by creatures in the same sector."', () => {
  const blockOk = (s: GameState, attacker: ObjectId, blocker: ObjectId): boolean => {
    const d = s.pending!;
    return applyAction(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareBlockers', blocks: [{ blocker, attacker }] } }).error === undefined;
  };
  const combat = (): { s: GameState; bear: ObjectId; wolf: ObjectId; owl: ObjectId } => {
    const { s: s1 } = play(game('Test Sector Wall'), SEC);
    const bear = named(s1, 'Test Sector Bear')[0]!;
    const s2 = attackWith(s1, [bear]);
    expect(s2.pending?.kind).toBe('declareBlockers');
    return { s: s2, bear, wolf: named(s2, 'Test Sector Wolf')[0]!, owl: named(s2, 'Test Sector Owl')[0]! };
  };
  it('a blocker in the attacker\'s sector may block it', () => { const c = combat(); expect(blockOk(c.s, c.bear, c.wolf)).toBe(true); });
  it('negative: a blocker in another sector may not', () => { const c = combat(); expect(blockOk(c.s, c.bear, c.owl)).toBe(false); });
  it('negative: without the ability any creature may block', () => {
    const s0 = assignAll(act(game('Test Sector Pulse'), { type: 'pass', player: 'p1' }), SEC);
    const bear = named(s0, 'Test Sector Bear')[0]!;
    const s2 = attackWith(s0, [bear]);
    expect(s2.pending?.kind).toBe('declareBlockers');
    expect(blockOk(s2, bear, named(s2, 'Test Sector Owl')[0]!)).toBe(true);
  });
});


describe('rulings 2022-10-07: sectors are assigned as a state-based action and lost with the last space sculptor permanent', () => {
  const NEW = mk('Test Sector Newcomer');
  const SMITE = card('Test Sector Smite', 'Sorcery', 'Destroy target artifact.');
  it('a creature that enters after the +1 resolved is assigned to a sector by its controller before anyone can act, and then follows the restriction', () => {
    const { s: s1 } = play(tweak(game('Test Sector Wall'), (t) => { t.defs[NEW.name] = NEW; }), SEC);
    const s2 = tweak(s1, (t) => { put(t, 'p1', 'battlefield', NEW.name); });
    // the next state-based check asks p1 about the newcomer
    const s3 = assignAll(act(s2, { type: 'pass', player: 'p1' }), { 'Test Sector Newcomer': 'alpha' });
    expect(s3.objects[named(s3, 'Test Sector Newcomer')[0]!]!.chosen?.['sector']).toBe('alpha');
    const nc = named(s3, 'Test Sector Newcomer')[0]!;
    const s4 = attackWith(s3, [nc]);
    expect(s4.pending?.kind).toBe('declareBlockers'); // not unblockable: the creatures of its sector can block it
    const d = s4.pending!;
    const ok = (b: string): boolean => applyAction(s4, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareBlockers', blocks: [{ blocker: named(s4, b)[0]!, attacker: nc }] } }).error === undefined;
    expect(ok('Test Sector Wolf')).toBe(true);
    expect(ok('Test Sector Owl')).toBe(false);
  });
  it('when the last space sculptor permanent leaves, every sector is lost and the +1 no longer restricts blocks (negative: while it is there the sectors stay)', () => {
    const { s: s1 } = play(tweak(game('Test Sector Wall'), (t) => { t.defs[SMITE.name] = SMITE; put(t, 'p2', 'hand', SMITE.name); }), SEC);
    expect(sectorOf(s1, 'Test Sector Owl')).toBe('beta');
    const idol = named(s1, 'Test Sculpting Idol')[0]!;
    const gone = tweak(s1, (t) => { const o = t.objects[idol]!; o.zone = 'graveyard'; t.zones.battlefield = t.zones.battlefield.filter((x) => x !== idol); (t.zones.graveyard['p1'] ??= []).push(idol); });
    const s2 = act(gone, { type: 'pass', player: gone.pending!.player });
    for (const n of Object.keys(SEC)) expect(sectorOf(s2, n), n).toBeUndefined();
    const s3 = attackWith(s2, [named(s2, 'Test Sector Bear')[0]!]);
    expect(s3.pending?.kind).toBe('declareBlockers');
    const d = s3.pending!;
    const owlBlocks = applyAction(s3, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareBlockers', blocks: [{ blocker: named(s3, 'Test Sector Owl')[0]!, attacker: named(s3, 'Test Sector Bear')[0]! }] } });
    expect(owlBlocks.error).toBeUndefined(); // no restriction without a space sculptor permanent
  });
});
