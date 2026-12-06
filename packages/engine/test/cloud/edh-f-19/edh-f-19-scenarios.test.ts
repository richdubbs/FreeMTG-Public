/**
 * Commander group F, part 4, round edh-f-19 (2026-11-10): the round's reading played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the card's wording, design 6.10), three-player games, with its negative cases. CR cites from memory (unverified and no network in this session).
 *
 *   CR 702.27a, 601.2b, 601.2f, 118.8  "Buyback costs cost {2} less."  (Memory Crystal)
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, type CardDef, type GameState, type OracleCard, type PlayerId } from '../../../src/index';
import { answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, cost = '{0}', keywords: string[] = []): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const inZone = (s: GameState, zone: 'hand' | 'graveyard', p: PlayerId, name: string): boolean => (s.zones[zone][p] ?? []).some((id) => s.defs[s.objects[id]!.defId]!.name === name);
const untapped = (s: GameState, p: PlayerId): number => findAll(s, 'Plains', 'battlefield').filter((id) => s.objects[id]!.controller === p && !s.objects[id]!.tapped).length;

const CRYSTAL = card('Test Crystal', 'Artifact', 'Buyback costs cost {2} less.');
const BOON3 = card('Test Boon', 'Instant', 'Buyback {3} (You may pay an additional {3} as you cast this spell. If you do, put this card into your hand as it resolves.)\nYou gain 1 life.', '{0}', ['Buyback']);
const BOON1 = card('Test Small Boon', 'Instant', 'Buyback {1} (You may pay an additional {1} as you cast this spell. If you do, put this card into your hand as it resolves.)\nYou gain 1 life.', '{2}', ['Buyback']);
const defs = [CRYSTAL, BOON3, BOON1];

/** p1 casts `name`, paying the buyback cost whenever it is offered. Returns the state after it resolved, whether buyback was offered, or the error of the cast. */
function cast(s0: GameState, name: string): { s: GameState; offered: boolean; error?: string } {
  const r = applyAction(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
  if (r.error) return { s: s0, offered: false, error: r.error.message };
  let s = r.state;
  let offered = false;
  for (let guard = 0; guard < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
    const d = s.pending!;
    if (d.kind === 'yesNo') { offered = offered || /buyback/i.test(d.prompt); s = answer(s, { kind: 'yesNo', yes: true }); }
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else s = pass(s);
  }
  return { s, offered };
}
const lands = (n: number): string[] => Array(n).fill('Plains') as string[];

describe('CR 702.27a, 601.2b, 601.2f, 118.8: "Buyback costs cost {2} less."', () => {
  it('is automated', () => expect(full(CRYSTAL)).toBe(true));
  it('buyback {3} is paid with one mana: the spell resolves and returns to its owner\'s hand; only that one land is tapped', () => {
    const s0 = mpScenario({ players: 3, defs, zones: { p1: { hand: ['Test Boon'], battlefield: ['Test Crystal', ...lands(3)] } } });
    const r = cast(s0, 'Test Boon');
    expect(r.offered).toBe(true);
    expect(life(r.s, 'p1')).toBe(21);
    expect(inZone(r.s, 'hand', 'p1', 'Test Boon')).toBe(true);
    expect(untapped(r.s, 'p1')).toBe(2);
  });
  it('ANOTHER player\'s Crystal makes your buyback cheaper too, and two of them reduce it by {4} (to nothing, never below)', () => {
    const one = cast(mpScenario({ players: 3, defs, zones: { p1: { hand: ['Test Boon'], battlefield: lands(1) }, p2: { battlefield: ['Test Crystal'] } } }), 'Test Boon');
    expect(one.offered && inZone(one.s, 'hand', 'p1', 'Test Boon')).toBe(true);
    const two = cast(mpScenario({ players: 3, defs, zones: { p1: { hand: ['Test Boon'], battlefield: ['Test Crystal'] }, p2: { battlefield: ['Test Crystal'] } } }), 'Test Boon');
    expect(two.offered && inZone(two.s, 'hand', 'p1', 'Test Boon')).toBe(true);
  });
  it('negative: without it, buyback {3} cannot be paid with one land: it is not offered and the card goes to the graveyard', () => {
    const r = cast(mpScenario({ players: 3, defs, zones: { p1: { hand: ['Test Boon'], battlefield: lands(1) } } }), 'Test Boon');
    expect(r.offered).toBe(false);
    expect(life(r.s, 'p1')).toBe(21);
    expect(inZone(r.s, 'graveyard', 'p1', 'Test Boon')).toBe(true);
  });
  it('negative: a reduction of the spell itself is no reduction of its buyback cost: "the next spell you cast this turn costs {1} less" takes {1} off the spell once, and buyback {1} is still paid in full', () => {
    const PREP = card('Test Prep', 'Sorcery', 'The next spell you cast this turn costs {1} less to cast.');
    expect(full(PREP)).toBe(true);
    // {2} spell + buyback {1}, the rider: total {2}; with two lands both are tapped and the card returns; with the rider counted for the buyback too, one land would be enough
    const s0 = mpScenario({ players: 3, defs: [...defs, PREP], zones: { p1: { hand: ['Test Prep', 'Test Small Boon'], battlefield: lands(2) } } });
    const prepared = cast(s0, 'Test Prep').s;
    const r = cast(prepared, 'Test Small Boon');
    expect(r.offered && inZone(r.s, 'hand', 'p1', 'Test Small Boon')).toBe(true);
    expect(untapped(r.s, 'p1')).toBe(0);
  });
  it('negative: only the buyback cost is reduced, by at most what it is: a {2} spell with buyback {1} still costs {2} (the unused {1} of the reduction does not pay for the spell)', () => {
    const two = cast(mpScenario({ players: 3, defs, zones: { p1: { hand: ['Test Small Boon'], battlefield: ['Test Crystal', ...lands(2)] } } }), 'Test Small Boon');
    expect(two.offered && inZone(two.s, 'hand', 'p1', 'Test Small Boon')).toBe(true);
    expect(untapped(two.s, 'p1')).toBe(0);
    const oneLand = cast(mpScenario({ players: 3, defs, zones: { p1: { hand: ['Test Small Boon'], battlefield: ['Test Crystal', ...lands(1)] } } }), 'Test Small Boon');
    expect(oneLand.error).toBeDefined();
  });
});
