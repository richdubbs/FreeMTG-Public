/**
 * edh-j-324 (Commander effort, part 324): the behavior of the round's engine pieces. Each test is named after the rule it checks and has its negative case.
 * CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { answer, find, pass, scenario } from '../../m3/scenario';
import { castWith, synthetic } from '../../m6/costs/support';
import { full, resolveAll } from '../cmd3/helpers';

const zoneOf = (s: GameState, name: string, player: 'p1' | 'p2'): string[] =>
  (['hand', 'graveyard'] as const).filter((z) => ((s.zones[z] as Record<string, ObjectId[]>)[player] ?? []).some((id) => s.defs[s.objects[id]!.defId]!.name === name));
const handNames = (s: GameState, p: 'p1' | 'p2'): string[] => (s.zones.hand[p] ?? []).map((id) => s.defs[s.objects[id]!.defId]!.name).sort();

// ---- Pure Intentions: "Whenever a spell or ability an opponent controls causes you to discard cards this turn, return those cards from your graveyard to your hand." ----
const INTENT = synthetic('Test Intentions', 'Instant — Arcane', '{0}', 'Whenever a spell or ability an opponent controls causes you to discard cards this turn, return those cards from your graveyard to your hand.\nWhen a spell or ability an opponent controls causes you to discard this card, return this card from your graveyard to your hand at the beginning of the next end step.');
const PROBE = synthetic('Test Probe', 'Instant', '{0}', 'Target player discards two cards.');
const A = synthetic('Test Alpha', 'Sorcery', '{0}', 'Draw a card.');
const B = synthetic('Test Beta', 'Sorcery', '{0}', 'Draw a card.');
const C = synthetic('Test Gamma', 'Sorcery', '{0}', 'Draw a card.');
const DEFS = [INTENT, PROBE, A, B, C];

/** p1 casts Test Intentions (when `armed`), p2 then casts Test Probe at `victim` and the victim discards Alpha and Beta. */
function probe(victim: 'p1' | 'p2', armed = true, caster: 'p1' | 'p2' = 'p2'): GameState {
  let s = scenario(['Forest'], { defs: DEFS, p1: { hand: [...(armed ? ['Test Intentions'] : []), 'Test Alpha', 'Test Beta', 'Test Gamma', ...(caster === 'p1' ? ['Test Probe'] : [])] }, p2: { hand: [...(caster === 'p2' ? ['Test Probe'] : []), 'Test Alpha', 'Test Beta'] } });
  if (armed) s = resolveAll(castWith(s, 'Test Intentions', [], undefined, 'p1'));
  if (caster === 'p2') s = pass(s); // p1 passes priority, p2 may cast the instant
  s = castWith(s, 'Test Probe', [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: victim }] }], undefined, caster);
  s = resolveAll(s);
  while (s.pending?.kind === 'chooseObjects') {
    const pend = s.pending as { options?: ObjectId[]; player?: string };
    const mine = (s.zones.hand[victim] ?? []).filter((id) => ['Test Alpha', 'Test Beta'].includes(s.defs[s.objects[id]!.defId]!.name));
    s = answer(s, { kind: 'chooseObjects', ids: mine.slice(0, 2) });
    void pend;
  }
  return resolveAll(s);
}

describe('CR 701.9a, 603.2c, 109.5: "Whenever a spell or ability an opponent controls causes you to discard cards this turn" (Pure Intentions)', () => {
  it('is automated', () => expect(full(INTENT)).toBe(true));
  it("returns the cards an opponent's spell made you discard, both of one discard together", () => {
    const s = probe('p1');
    expect(zoneOf(s, 'Test Alpha', 'p1')).toEqual(['hand']);
    expect(zoneOf(s, 'Test Beta', 'p1')).toEqual(['hand']);
    expect(handNames(s, 'p1')).toEqual(['Test Alpha', 'Test Beta', 'Test Gamma']);
  });
  it('negative: without the instant cast first, the discarded cards stay in the graveyard', () => {
    const s = probe('p1', false);
    expect(zoneOf(s, 'Test Alpha', 'p1')).toEqual(['graveyard']);
    expect(zoneOf(s, 'Test Beta', 'p1')).toEqual(['graveyard']);
  });
  it("negative: your own spell making you discard returns nothing (the spell's controller must be an opponent)", () => {
    const s = probe('p1', true, 'p1');
    expect(zoneOf(s, 'Test Alpha', 'p1')).toEqual(['graveyard']);
    expect(zoneOf(s, 'Test Beta', 'p1')).toEqual(['graveyard']);
  });
  it('negative: the cards YOU make an opponent discard are not returned to anyone ("causes you to discard")', () => {
    const s = probe('p2', true, 'p1');
    expect(zoneOf(s, 'Test Alpha', 'p2')).toEqual(['graveyard']);
    expect(zoneOf(s, 'Test Beta', 'p2')).toEqual(['graveyard']);
    expect(find(s, 'Test Gamma', 'hand', 'p1')).toBeDefined();
  });
});

// ---- Piracy: "Until end of turn, you may tap lands you don't control for mana. Spend this mana only to cast spells." ---------------------------------------------
import { legal } from '../../m3/scenario';
import { labels } from '../../m5/helpers';

const PIRACY = synthetic('Test Piracy', 'Sorcery', '{0}', "Until end of turn, you may tap lands you don't control for mana. Spend this mana only to cast spells.");
const BEAR = synthetic('Test Bear', 'Creature — Bear', '{1}{G}', '', { power: '2', toughness: '2' });
const PUMPER = synthetic('Test Pumper', 'Artifact', '{0}', '{1}: You gain 1 life.');
const PDEFS = [PIRACY, BEAR, PUMPER];
const onBf = (s: GameState, name: string, p?: 'p1' | 'p2'): ObjectId[] => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === name && (p === undefined || s.objects[id]!.controller === p));
const tappedForests = (s: GameState): number => onBf(s, 'Forest', 'p2').filter((id) => s.objects[id]!.tapped).length;

function piracyBoard(cast: boolean, p2Lands = ['Forest', 'Forest']): GameState {
  let s = scenario(['Forest'], { defs: PDEFS, p1: { hand: ['Test Piracy', 'Test Bear'], battlefield: ['Test Pumper'] }, p2: { battlefield: p2Lands } });
  if (cast) s = resolveAll(castWith(s, 'Test Piracy'));
  return s;
}

describe('CR 106.6, 605.1a, 609.4: "you may tap lands you don\'t control for mana" (Piracy)', () => {
  it('is automated', () => expect(full(PIRACY)).toBe(true));
  it("lets you pay for a spell with the opponent's lands, which become tapped", () => {
    let s = piracyBoard(true);
    expect(labels(s, 'p1')).toContain('Cast Test Bear');
    s = resolveAll(castWith(s, 'Test Bear'));
    expect(onBf(s, 'Test Bear', 'p1').length).toBe(1);
    expect(tappedForests(s)).toBe(2);
  });
  it('negative: without the sorcery the opponent\'s lands cannot be tapped (the spell is not castable)', () => {
    const s = piracyBoard(false);
    expect(labels(s, 'p1')).not.toContain('Cast Test Bear');
    expect(tappedForests(s)).toBe(0);
  });
  it('negative: one land is not enough for a {1}{G} spell', () => {
    const s = piracyBoard(true, ['Forest']);
    expect(labels(s, 'p1')).not.toContain('Cast Test Bear');
  });
  it('negative: the mana can be spent only to cast spells, never to activate an ability', () => {
    const s = piracyBoard(true);
    const pumper = onBf(s, 'Test Pumper', 'p1')[0]!;
    expect(legal(s, 'p1', 'activate').some((a) => a.object === pumper)).toBe(false);
  });
});

const PAINLAND = synthetic('Test Painland', 'Land', '', '{T}: Add {G}. ~ deals 1 damage to you.');
describe('CR 605.1a, 609.4: a land whose mana ability does more than add mana is not tapped for you (Piracy fails closed)', () => {
  it('negative: a land that deals damage to its controller with its mana is not offered, one plain Forest alone cannot pay {1}{G}', () => {
    let s = scenario(['Forest'], { defs: [...PDEFS, PAINLAND], p1: { hand: ['Test Piracy', 'Test Bear'] }, p2: { battlefield: ['Forest', 'Test Painland'] } });
    s = resolveAll(castWith(s, 'Test Piracy'));
    expect(labels(s, 'p1')).not.toContain('Cast Test Bear');
  });
});
