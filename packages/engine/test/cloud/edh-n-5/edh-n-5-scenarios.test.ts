/**
 * edh-n-5: Guardian Beast's reading (template sta.edhn5.aslong.cantBeEnchantedGrantCantGainControl) and the `gainControl` restriction played through the engine with synthetic
 * cards compiled by the game's default compiler (invented names, design 6.10), in four-player games. CR cites are from memory.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { controllerOf } from '../../../src/rules/characteristics';
import { allChars } from '../../../src/rules/characteristics';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const obj = (id: string): TargetChoice => ({ kind: 'object', id }) as TargetChoice;
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const idOn = (s: GameState, name: string): string => s.zones.battlefield.find((x) => nameOf(s, x) === name)!;

const WARDEN = card('Test Warden', 'Creature — Beast', "As long as this creature is untapped, noncreature artifacts you control can't be enchanted, they have indestructible, and other players can't gain control of them. This effect doesn't remove Auras already attached to those artifacts.", { pt: ['2', '2'] });
const RELIC = card('Test Relic', 'Artifact', '');
const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '', { pt: ['1', '1'] });
const STEAL = card('Test Steal', 'Sorcery', 'Gain control of target artifact.');
const SWAP = card('Test Swap', 'Sorcery', 'Exchange control of target artifact you control and target artifact an opponent controls.');
const SWEEP = card('Test Sweep', 'Sorcery', 'Destroy all artifacts.');
const HALO = card('Test Halo', 'Enchantment — Aura', 'Enchant artifact');
const full = (d: CardDef): boolean => d.automation.level === 'full' && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

/** Answer decisions until someone has priority again; everyone passes until the stack is empty. */
function settle(s0: GameState, targets: TargetChoice[][] = []): GameState {
  let s = s0;
  for (let guard = 0; guard < 120; guard++) {
    const p = s.pending;
    if (!p) break;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: targets.shift() ?? [] });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = act(s, { type: 'pass', player: p.player }); }
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
const setup = (tapped = false): GameState => {
  const s = mpScenario({ defs: [WARDEN, RELIC, GOLEM, STEAL, HALO, SWAP, SWEEP], zones: { p2: { battlefield: ['Test Warden', 'Test Relic', 'Test Golem'] }, p1: { hand: ['Test Steal', 'Test Halo', 'Test Swap', 'Test Sweep'], battlefield: ['Test Relic'] } } });
  s.objects[idOn(s, 'Test Warden')]!.tapped = tapped;
  return s;
};
const steal = (s: GameState, target: string): GameState => settle(act(s, { type: 'cast', player: 'p1' as PlayerId, card: find(s, 'Test Steal', 'hand', 'p1') }), [[obj(target)]]);
const relicOf = (s: GameState, p: PlayerId): string => s.zones.battlefield.find((x) => nameOf(s, x) === 'Test Relic' && s.objects[x]!.owner === p)!;

describe('CR 613.1b, 101.2 (Guardian Beast): other players can not gain control of the noncreature artifacts its controller controls while it is untapped', () => {
  it('is automated', () => { expect(full(WARDEN)).toBe(true); expect(full(RELIC)).toBe(true); });
  it('an untapped Warden: p1 steals nothing, the artifact stays with its controller', () => {
    const s0 = setup();
    const s = steal(s0, relicOf(s0, 'p2'));
    expect(s.objects[relicOf(s, 'p2')]!.controller).toBe('p2');
  });
  it('negative: a tapped Warden does not protect the artifact', () => {
    const s0 = setup(true);
    const s = steal(s0, relicOf(s0, 'p2'));
    expect(s.objects[relicOf(s, 'p2')]!.controller).toBe('p1');
  });
  it("negative: the Warden's controller's own artifacts are the only ones protected (the opponent's artifact can be stolen by the Warden's controller's effect, and an artifact creature by anyone)", () => {
    const s0 = setup();
    const s = steal(s0, idOn(s0, 'Test Golem'));
    expect(s.objects[idOn(s, 'Test Golem')]!.controller).toBe('p1');
  });
  it('the protected artifacts have indestructible (only while the Warden is untapped)', () => {
    const has = (s: GameState, id: string): boolean => JSON.stringify(allChars(s).get(id)!.abilities).includes('indestructible');
    const s0 = setup();
    expect(has(s0, relicOf(s0, 'p2'))).toBe(true);
    expect(has(s0, relicOf(s0, 'p1'))).toBe(false); // negative: the other player's artifact
    const t0 = setup(true);
    expect(has(t0, relicOf(t0, 'p2'))).toBe(false); // negative: tapped
  });
  it('an Aura can not enchant a protected artifact: it is put into its owner\'s graveyard (CR 303.4i), and one that is already attached stays (the rider)', () => {
    const s0 = setup();
    const s = settle(act(s0, { type: 'cast', player: 'p1' as PlayerId, card: find(s0, 'Test Halo', 'hand', 'p1') }), [[obj(relicOf(s0, 'p2'))]]);
    expect(s.zones.battlefield.some((x) => nameOf(s, x) === 'Test Halo')).toBe(false);
    // negative: the same Aura enchants the other player's artifact
    const s1 = settle(act(s0, { type: 'cast', player: 'p1' as PlayerId, card: find(s0, 'Test Halo', 'hand', 'p1') }), [[obj(relicOf(s0, 'p1'))]]);
    expect(s1.zones.battlefield.some((x) => nameOf(s1, x) === 'Test Halo')).toBe(true);
  });
  it('a refused steal leaves no effect behind: the layered controller, indestructible and "Destroy all artifacts" agree (review finding 1)', () => {
    const s0 = setup();
    let s = steal(s0, relicOf(s0, 'p2'));
    const r = relicOf(s, 'p2');
    expect(controllerOf(s, r)).toBe('p2');
    expect(allChars(s).get(r)!.controller).toBe('p2');
    expect(JSON.stringify(allChars(s).get(r)!.abilities)).toContain('indestructible');
    s = settle(act(s, { type: 'cast', player: 'p1' as PlayerId, card: find(s, 'Test Sweep', 'hand', 'p1') }));
    expect(s.zones.battlefield.includes(r)).toBe(true); // survives; p1's own relic is destroyed
    expect(s.zones.battlefield.some((x) => nameOf(s, x) === 'Test Relic' && s.objects[x]!.owner === 'p1')).toBe(false);
  });
  it('a refused steal does not come back when the Warden taps later (no effect was created); negative: a steal made while it was tapped stays', () => {
    const s0 = setup();
    const s = steal(s0, relicOf(s0, 'p2'));
    s.objects[idOn(s, 'Test Warden')]!.tapped = true;
    expect(controllerOf(s, relicOf(s, 'p2'))).toBe('p2');
    const t = steal(setup(true), relicOf(setup(true), 'p2'));
    expect(controllerOf(t, relicOf(t, 'p2'))).toBe('p1');
  });
  it('CR 701.12a: an exchange with a protected artifact does not happen at all (neither side moves); negative: with a tapped Warden it does', () => {
    const swap = (s: GameState): GameState => settle(act(s, { type: 'cast', player: 'p1' as PlayerId, card: find(s, 'Test Swap', 'hand', 'p1') }), [[obj(relicOf(s, 'p1'))], [obj(relicOf(s, 'p2'))]]);
    const s = swap(setup());
    expect(controllerOf(s, relicOf(s, 'p1'))).toBe('p1');
    expect(controllerOf(s, relicOf(s, 'p2'))).toBe('p2');
    const t = swap(setup(true));
    expect(controllerOf(t, relicOf(t, 'p1'))).toBe('p2');
    expect(controllerOf(t, relicOf(t, 'p2'))).toBe('p1');
  });
  it("an artifact whose owner is another player but that the Warden's controller controls is protected too: its owner can not take it back (review finding 3)", () => {
    const s0 = setup();
    const r = relicOf(setup(), 'p2');
    s0.objects[r]!.owner = 'p1'; // controlled by p2 (the Warden's controller), owned by p1
    const s = steal(s0, r);
    expect(controllerOf(s, r)).toBe('p2');
  });
});
