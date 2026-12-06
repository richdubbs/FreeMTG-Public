/**
 * Commander group F, part 4, round edh-f-44 (2026-11-10): the round's reading played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the card's wording, design 6.10), three-player games, with its negative cases. CR cites from memory (unverified and no network in this session).
 *
 *   CR 118.3, 122.1, 601.2b, 602.2b  "{1}{R}, Remove a +1/+1 counter or a charge counter from a permanent you control: ~ deals 2 damage to any target."  (Ion Storm)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const ctr = (s: GameState, id: ObjectId, kind: string): number => s.objects[id]?.counters[kind] ?? 0;

const STORM = card('Test Storm', 'Enchantment', '{1}, Remove a +1/+1 counter or a charge counter from a permanent you control: Test Storm deals 2 damage to any target.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const RELIC = card('Test Relic', 'Artifact', '');
type Spec = string | { name: string; counters: Record<string, number> };
const game = (p1: Spec[], p2: Spec[] = []): GameState => mpScenario({ players: 3, defs: [STORM, BEAR, RELIC], zones: { p1: { battlefield: ['Test Storm', 'Plains', 'Plains', ...p1] }, p2: { battlefield: p2 } } });
const ability = (s: GameState) => legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === on(s, 'Test Storm', 'p1')[0]);
/** Activate it at p2; `option` picks the kind of counter when the choice is asked (the label is matched), `from` the permanent when one is asked. Returns the state after it resolved and the decisions asked. */
function fire(s0: GameState, pick: { option?: RegExp; from?: ObjectId } = {}): { s: GameState; asked: string[] } {
  let s = act(s0, ability(s0)!.action as never);
  const asked: string[] = [];
  for (let guard = 0; guard < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
    const d = s.pending!;
    if (d.kind !== 'priority') asked.push(d.kind);
    if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(d.options.find((o) => (pick.option ?? /./).test(o.label)) ?? d.options[0]!).id] });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: pick.from !== undefined ? [pick.from] : d.options.slice(0, d.min) });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else s = pass(s);
  }
  return { s, asked };
}

describe('CR 118.3, 122.1, 602.2b: "{1}, Remove a +1/+1 counter or a charge counter from a permanent you control: ~ deals 2 damage to any target."', () => {
  it('is automated', () => expect(full(STORM)).toBe(true));
  it('with both kinds available the player chooses which removal to pay: the +1/+1 counter leaves the creature, the charge counter stays; 2 damage is dealt', () => {
    const s0 = game([{ name: 'Test Bear', counters: { '+1/+1': 2 } }, { name: 'Test Relic', counters: { charge: 1 } }]);
    const r = fire(s0, { option: /\+1\/\+1/ });
    expect(r.asked).toContain('chooseOption');
    expect(ctr(r.s, on(r.s, 'Test Bear', 'p1')[0]!, '+1/+1')).toBe(1);
    expect(ctr(r.s, on(r.s, 'Test Relic', 'p1')[0]!, 'charge')).toBe(1);
    expect(life(r.s, 'p2')).toBe(18);
  });
  it('choosing the charge counter removes that one instead', () => {
    const s0 = game([{ name: 'Test Bear', counters: { '+1/+1': 2 } }, { name: 'Test Relic', counters: { charge: 1 } }]);
    const r = fire(s0, { option: /charge/ });
    expect(ctr(r.s, on(r.s, 'Test Bear', 'p1')[0]!, '+1/+1')).toBe(2);
    expect(ctr(r.s, on(r.s, 'Test Relic', 'p1')[0]!, 'charge')).toBe(0);
    expect(life(r.s, 'p2')).toBe(18);
  });
  it('with only a charge counter among your permanents it can still be activated, by removing that one', () => {
    const s0 = game(['Test Bear', { name: 'Test Relic', counters: { charge: 2 } }]);
    expect(ability(s0)).toBeDefined();
    const r = fire(s0);
    expect(ctr(r.s, on(r.s, 'Test Relic', 'p1')[0]!, 'charge')).toBe(1);
    expect(life(r.s, 'p2')).toBe(18);
  });
  it('negative: with no such counter on a permanent YOU control it cannot be activated (another kind of counter, or an opponent\'s permanent with them, does not pay)', () => {
    expect(ability(game([{ name: 'Test Bear', counters: { '-1/-1': 1 } }, 'Test Relic'], [{ name: 'Test Bear', counters: { '+1/+1': 1 } }, { name: 'Test Relic', counters: { charge: 3 } }]))).toBeUndefined();
  });
});
