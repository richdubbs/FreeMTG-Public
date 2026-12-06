/**
 * Commander worker edh-k-29: the round's readings played through the engine with synthetic cards (invented names), compiled by the game's default compiler.
 * CR cites from memory (unverified).
 *
 *   CR 106.1, 106.6, 602.2b, 607.2a, 607.2d   "{X}, {T}: You may exile a nonland card from your hand. You may cast that card for as long as it remains exiled. Put a charge counter on this artifact and
 *     note the type and amount of mana spent to pay this activation cost. Activate only if there are no charge counters on this artifact. / {T}, Remove a charge counter from this artifact: Add this
 *     artifact's last noted type and amount of mana. Spend this mana only to cast the last card exiled with this artifact." (Ice Cauldron)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { act, answer, find, legal, pool } from '../../m3/scenario';
import { card, full } from '../cmd3/helpers';

const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const activateOf = (s: GameState, name: string, n = 0) => legal(s, 'p1', 'activate').filter((a) => a.object !== undefined && nameOf(s, a.object) === name)[n];

const POT = card('Test Pot', 'Artifact', "{X}, {T}: You may exile a nonland card from your hand. You may cast that card for as long as it remains exiled. Put a charge counter on this artifact and note the type and amount of mana spent to pay this activation cost. Activate only if there are no charge counters on this artifact.\n{T}, Remove a charge counter from this artifact: Add this artifact's last noted type and amount of mana. Spend this mana only to cast the last card exiled with this artifact.", undefined, '{4}');
const BOLT = card('Test Red Spell', 'Sorcery', 'You gain 2 life.', undefined, '{R}{R}');
const OTHER = card('Test Other Spell', 'Sorcery', 'You gain 1 life.', undefined, '{R}');

/** Answer every decision until a player has priority again. X, the object to exile and the payment are the first/automatic choices. */
function run(s0: GameState, x = 2): GameState {
  let s = s0;
  for (let g = 0; g < 40 && s.pending && s.pending.kind !== 'priority'; g++) {
    const p = s.pending as unknown as { kind: string; options?: ObjectId[]; min?: number };
    if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: x } as never);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (p.options ?? []).slice(0, Math.max(p.min ?? 0, 1)) });
    else throw new Error(`unexpected ${JSON.stringify(s.pending)}`);
  }
  return s;
}
const resolveTop = (s0: GameState): GameState => {
  let s = s0;
  for (let g = 0; g < 8 && s.zones.stack.length > 0; g++) { s = act(s, { type: 'pass', player: s.pending!.player }); s = run(s); }
  return s;
};
const potId = (s: GameState): ObjectId => find(s, 'Test Pot', 'battlefield');
const board = (hand: string[]): GameState => scenario(['Mountain'], { defs: [POT, BOLT, OTHER], p1: { hand, battlefield: ['Test Pot', 'Mountain', 'Mountain', 'Mountain', 'Mountain'] } });
import { scenario } from '../../m3/scenario';

describe('CR 106.1, 106.6, 607.2d: "note the type and amount of mana spent ... Add this artifact\'s last noted type and amount of mana. Spend this mana only to cast the last card exiled with this artifact." (Ice Cauldron)', () => {
  it('the card is fully automated and its second ability is a mana ability', () => {
    expect(full(POT), JSON.stringify(POT.automation)).toBe(true);
    const s = board([]);
    s.objects[potId(s)]!.counters = { charge: 1 };
    expect(activateOf(s, 'Test Pot')?.isMana).toBe(true);
  });
  it('X = 2 paid with two red: the exiled card is cast with the noted {R}{R}, and that mana pays for nothing else', () => {
    let s = board(['Test Red Spell', 'Test Other Spell']);
    const a = legal(s, 'p1', 'activate').find((x) => x.object === potId(s) && !x.isMana)!;
    s = run(act(s, a.action));
    s = resolveTop(s);
    expect(s.objects[potId(s)]!.counters['charge']).toBe(1);
    expect(s.zones.exile.map((id) => nameOf(s, id))).toContain('Test Red Spell');
    // untap, empty the pool of the activation's leftovers, take the noted mana
    s.objects[potId(s)]!.tapped = false;
    s.players[0]!.manaPool = [];
    s = run(act(s, activateOf(s, 'Test Pot')!.action));
    expect(pool(s, 'p1')).toBe('RR');
    expect(s.objects[potId(s)]!.counters['charge'] ?? 0).toBe(0);
    // negative: the other card of the hand can't be cast with it (and no land is untapped: all four were tapped paying X and... )
    for (const id of s.zones.battlefield) if (nameOf(s, id) === 'Mountain') s.objects[id]!.tapped = true;
    expect(legal(s, 'p1', 'cast').some((c) => c.object !== undefined && nameOf(s, c.object) === 'Test Other Spell')).toBe(false);
    // the exiled card: castable with the noted mana only
    const castable = legal(s, 'p1', 'cast').find((c) => c.object !== undefined && nameOf(s, c.object) === 'Test Red Spell');
    expect(castable).toBeDefined();
    s = run(act(s, castable!.action));
    expect(s.zones.stack.some((id) => nameOf(s, id) === 'Test Red Spell')).toBe(true);
    expect(pool(s, 'p1')).toBe('');
  });
});

describe('Ice Cauldron: the other readings', () => {
  const use = (s0: GameState, x: number): GameState => {
    const a = legal(s0, 'p1', 'activate').find((y) => y.object === potId(s0) && !y.isMana)!;
    return resolveTop(run(act(s0, a.action), x));
  };
  const untap = (s: GameState): void => { s.objects[potId(s)]!.tapped = false; for (const id of s.zones.battlefield) if (nameOf(s, id) === 'Mountain' || nameOf(s, id) === 'Forest') s.objects[id]!.tapped = false; };
  it('mana of two types: both are noted (type AND amount) and added again', () => {
    const FOREST = card('Forest', 'Basic Land — Forest', '{T}: Add {G}.', undefined, '');
    const s0 = scenario(['Mountain'], { defs: [POT, BOLT, FOREST], p1: { hand: ['Test Red Spell'], battlefield: ['Test Pot', 'Mountain', 'Forest'] } });
    let s = use(s0, 2);
    expect(s.objects[potId(s)]!.counters['charge']).toBe(1);
    untap(s); s.players[0]!.manaPool = [];
    s = run(act(s, activateOf(s, 'Test Pot')!.action));
    expect(pool(s, 'p1')).toBe('GR');
  });
  it('negative: X = 0 notes no mana at all, and replaces the earlier note (nothing is added later)', () => {
    let s = use(board(['Test Red Spell', 'Test Other Spell']), 2);
    untap(s); s.players[0]!.manaPool = [];
    s = run(act(s, activateOf(s, 'Test Pot')!.action)); // takes RR, counter gone
    s.players[0]!.manaPool = [];
    untap(s);
    s = use(s, 0);
    expect(s.objects[potId(s)]!.counters['charge']).toBe(1);
    untap(s);
    s = run(act(s, activateOf(s, 'Test Pot')!.action));
    expect(pool(s, 'p1')).toBe('');
  });
  it('negative: it can be activated again only when it has no charge counter', () => {
    const s = use(board(['Test Red Spell']), 1);
    untap(s);
    expect(legal(s, 'p1', 'activate').some((y) => y.object === potId(s) && !y.isMana)).toBe(false);
  });
  it('negative: with two cards exiled, the noted mana is for the last one only', () => {
    let s = use(board(['Test Red Spell', 'Test Other Spell']), 2);
    untap(s); s.players[0]!.manaPool = [];
    s = run(act(s, activateOf(s, 'Test Pot')!.action)); // counter removed, the first card stays exiled
    s.players[0]!.manaPool = [];
    untap(s);
    // a second use exiles the other card; the noted mana of THIS use is {R}{R} again (X = 2)
    s = use(s, 2);
    untap(s); s.players[0]!.manaPool = [];
    s = run(act(s, activateOf(s, 'Test Pot')!.action));
    for (const id of s.zones.battlefield) if (nameOf(s, id) === 'Mountain') s.objects[id]!.tapped = true;
    const castable = (n: string) => legal(s, 'p1', 'cast').some((c) => c.object !== undefined && nameOf(s, c.object) === n);
    expect(castable('Test Other Spell')).toBe(true); // the last card exiled
    expect(castable('Test Red Spell')).toBe(false); // exiled earlier: its cost {R}{R} can't be paid (the lands are tapped, the noted mana is not for it)
  });
  it('mana already in the pool stays good for the last card exiled after the Cauldron has left the battlefield (its restriction was fixed when the mana was made)', () => {
    let s = use(board(['Test Red Spell']), 2);
    untap(s); s.players[0]!.manaPool = [];
    s = run(act(s, activateOf(s, 'Test Pot')!.action));
    expect(pool(s, 'p1')).toBe('RR');
    for (const id of s.zones.battlefield) if (nameOf(s, id) === 'Mountain') s.objects[id]!.tapped = true;
    const id = potId(s);
    s.lki[id] = { object: structuredClone(s.objects[id]!), leftZone: 'battlefield', newId: 'gone' } as never;
    s.zones.battlefield = s.zones.battlefield.filter((x) => x !== id);
    delete s.objects[id];
    expect(legal(s, 'p1', 'cast').some((c) => c.object !== undefined && nameOf(s, c.object) === 'Test Red Spell')).toBe(true);
  });
});
