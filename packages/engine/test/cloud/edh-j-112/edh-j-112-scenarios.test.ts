/**
 * Commander worker edh-j-112: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * CR cites from memory, unverified.
 *
 *   CR 701.21a, 702.119c, 601.2h, 603.2   "When you sacrifice ~ while casting a spell with emerge, ..." (Foul Emissary): the permanent was sacrificed to pay the emerge cost of a spell
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { act, answer, legal, pass, scenario } from '../../m3/scenario';
import { labels } from '../../m5/helpers';
import { castCard } from '../../m5/announce/support';
import { drive } from '../../m5/cr-examples/helpers';
import { synthetic } from '../../m6/costs/support';
import { full, resolveAll } from '../cmd3/helpers';

const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const onField = (s: GameState, name: string): ObjectId | undefined => s.zones.battlefield.find((id) => nameOf(s, id) === name);
const count = (s: GameState, name: string): number => s.zones.battlefield.filter((id) => nameOf(s, id) === name).length;

const EMERGER = synthetic('Test Emerger', 'Creature — Eldrazi', '{9}', 'Emerge {2}{G}', { power: '7', toughness: '7' });
const SACRIFICER = synthetic('Test Husk', 'Creature — Eldrazi', '{2}{G}', 'When you sacrifice ~ while casting a spell with emerge, create a 3/2 colorless Eldrazi Horror creature token.', { power: '3', toughness: '3' });
const BEAR = synthetic('Test Bear', 'Creature — Bear', '{2}{G}', '', { power: '2', toughness: '2' });
const ALTAR = synthetic('Test Altar', 'Artifact', '{0}', 'Sacrifice a creature: You gain 1 life.');
const DEFS = [EMERGER, SACRIFICER, BEAR, ALTAR];

const board = (battlefield: string[]): GameState => scenario(['Forest'], { defs: DEFS, p1: { hand: ['Test Emerger'], battlefield: [...battlefield, 'Forest'] } });
const tokens = (s: GameState): number => s.zones.battlefield.filter((id) => nameOf(s, id).includes('Eldrazi Horror')).length;

describe('CR 701.21a, 702.119c, 601.2h: "When you sacrifice ~ while casting a spell with emerge"', () => {
  it('is automated', () => {
    expect(full(SACRIFICER)).toBe(true);
  });
  it('sacrificing it to pay for an emerge cost makes the token', () => {
    let s = board(['Test Husk']);
    expect(labels(s, 'p1')).toContain('Cast Test Emerger (emerge)');
    s = castCard(s, 'Test Emerger', { method: 'emerge' });
    s = answer(s, { kind: 'chooseObjects', ids: [onField(s, 'Test Husk')!] });
    s = drive(s);
    s = resolveAll(s);
    expect(onField(s, 'Test Husk')).toBeUndefined();
    expect(tokens(s)).toBe(1);
  });
  it('negative: sacrificing another creature to emerge does not trigger it (the trigger is about ~)', () => {
    let s = board(['Test Husk', 'Test Bear']);
    s = castCard(s, 'Test Emerger', { method: 'emerge' });
    s = answer(s, { kind: 'chooseObjects', ids: [onField(s, 'Test Bear')!] });
    s = drive(s);
    s = resolveAll(s);
    expect(onField(s, 'Test Husk')).toBeDefined();
    expect(tokens(s)).toBe(0);
  });
  it('negative: sacrificing it to another cost (not casting a spell with emerge) does not trigger it', () => {
    let s = board(['Test Husk', 'Test Altar']);
    const altar = onField(s, 'Test Altar')!;
    const a = legal(s, 'p1', 'activate').find((x) => x.object === altar)!;
    s = act(s, a.action);
    if (s.pending?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [onField(s, 'Test Husk')!] });
    s = drive(s);
    s = resolveAll(s);
    expect(onField(s, 'Test Husk')).toBeUndefined();
    expect(tokens(s)).toBe(0);
  });
  it('negative: a plain cast of the same spell sacrifices nothing', () => {
    let s = scenario(['Forest'], { defs: DEFS, p1: { hand: ['Test Emerger'], battlefield: ['Test Husk', ...Array(9).fill('Forest')] } });
    s = drive(castCard(s, 'Test Emerger'));
    s = resolveAll(s);
    expect(count(s, 'Test Husk')).toBe(1);
    expect(tokens(s)).toBe(0);
  });
});

// ---- "remove a counter from another target permanent or opponent" (Etched Slith) -----------------------------------------------------------------------------
import { compileCard, type CardDef, type OracleCard, type TargetChoice } from '../../../src/index';
import { find } from '../../m3/scenario';
import { declareAttackers, passUntil, toDeclareAttackers } from '../../m4/helpers';

const leech = (): CardDef => compileCard({
  name: 'Test Leech', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Leech', colors: [], keywords: [], power: '2', toughness: '2',
  oracle_text: 'Whenever Test Leech deals combat damage to a player, put a +1/+1 counter on it. When you do, you may remove a counter from another target permanent or opponent.',
} as OracleCard);
const LEECH = leech();
const IDOL = synthetic('Test Idol', 'Artifact', '{0}', '');

/** p1 attacks with Test Leech; the reflexive trigger's target is `pick(s)` (or none), the "may" is answered `yes`; returns the state after combat damage resolves. */
function attackWith(opts: { pick?: (s: GameState) => TargetChoice | undefined; yes?: boolean; poison?: number; idolCounters?: number }): GameState {
  const s0 = scenario([], { defs: [LEECH, IDOL], p1: { battlefield: ['Test Leech'] }, p2: { battlefield: [{ name: 'Test Idol', counters: { charge: opts.idolCounters ?? 0 } } as never] } });
  if (opts.poison) s0.players.find((p) => p.id === 'p2')!.poison = opts.poison;
  const id = find(s0, 'Test Leech', 'battlefield', 'p1');
  let s = declareAttackers(toDeclareAttackers(s0), [[id]]);
  for (let guard = 0; guard < 60 && !(s.turn.step === 'combatDamage' && s.zones.stack.length === 0 && s.pending?.kind === 'priority' && (s.objects[id]!.counters['+1/+1'] ?? 0) > 0); guard++) {
    const p = s.pending;
    if (p?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (p?.kind === 'chooseTargets') { const t = opts.pick?.(s); s = answer(s, { kind: 'chooseTargets', targets: t ? [t] : [] }); }
    else if (p?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: opts.yes !== false });
    else if (p?.kind === 'priority') s = pass(s);
    else break;
  }
  return s;
}
const idolOf = (s: GameState): ObjectId => find(s, 'Test Idol', 'battlefield', 'p2');
const poisonOf = (s: GameState): number => s.players.find((p) => p.id === 'p2')!.poison;

describe('CR 122.1, 603.12, 115.1, 608.2d: "When you do, you may remove a counter from another target permanent or opponent" (Etched Slith)', () => {
  it('is automated', () => expect(full(LEECH)).toBe(true));
  it('removes one counter from a target permanent (the creature gets its own +1/+1 counter first)', () => {
    const s = attackWith({ idolCounters: 2, pick: (x) => ({ kind: 'object', id: idolOf(x) }) });
    expect(s.objects[idolOf(s)]!.counters['charge']).toBe(1);
  });
  it('removes one poison counter from a target opponent', () => {
    const s = attackWith({ poison: 3, pick: () => ({ kind: 'player', id: 'p2' }) });
    expect(poisonOf(s)).toBe(2);
  });
  it('negative: answering no to the "may" removes nothing', () => {
    const s = attackWith({ idolCounters: 2, yes: false, pick: (x) => ({ kind: 'object', id: idolOf(x) }) });
    expect(s.objects[idolOf(s)]!.counters['charge']).toBe(2);
  });
  it('negative: the creature itself is not a legal target ("another"): choosing it is refused', () => {
    expect(() => attackWith({ pick: (x) => ({ kind: 'object', id: find(x, 'Test Leech', 'battlefield', 'p1') }) })).toThrow(/not a legal target/);
  });
  it('negative: a permanent with no counters loses nothing and the game goes on', () => {
    const s = attackWith({ idolCounters: 0, pick: (x) => ({ kind: 'object', id: idolOf(x) }) });
    expect(Object.values(s.objects[idolOf(s)]!.counters).reduce((a, b) => a + b, 0)).toBe(0);
  });
});

