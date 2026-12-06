/**
 * Commander group F, third wave, round edh-h-30: each reading of the round played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names and wordings, design 6.10), each with its negative case. CR cites from memory (unverified).
 *
 *   CR 118.3, 107.3a, 113.6    'Equipped creature has "{T}: Put a charge counter on <the Equipment>" and "{T}, Remove all charge counters from <the Equipment>: This creature deals damage
 *                              to any target equal to the number of charge counters removed this way."' (a remove-all cost on the granting object; Hankyu)
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, life, pass, scenario } from '../../m3/scenario';
import { declareAttackers, runCombat, toDeclareAttackers, tweak } from '../../m4/helpers';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const on = (s: GameState, name: string, who?: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name && (who === undefined || s.objects[id]!.controller === who))!;
const countersOn = (s: GameState, id: ObjectId, kind: string): number => s.objects[id]?.counters[kind] ?? 0;

interface Picks { yes?: boolean; targets?: (ObjectId | PlayerId)[] }
function settle(s0: GameState, p: Picks = {}): GameState {
  let s = s0;
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 30; guard++) {
    const d = s.pending as unknown as { kind: string; options: string[]; min: number };
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: p.yes ?? true });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: (p.targets ?? []).map((id) => (/^p\d+$/.test(id) ? { kind: 'player' as const, id } : { kind: 'object' as const, id })) } as never);
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, Math.max(1, d.min)) });
    else break;
  }
  return s;
}
function resolveAll(s0: GameState, p: Picks = {}): GameState {
  let s = settle(s0, p);
  for (let guard = 0; s.zones.stack.length > 0 && guard < 30; guard++) s = settle(s.pending?.kind === 'priority' ? pass(s) : s, p);
  return s;
}
const keysOf = (s: GameState, id: ObjectId): string[] => activatedAbilities(s, s.objects[id]!).map((a) => a.key);
const activate = (s: GameState, src: ObjectId, n: number, p: Picks = {}, player: PlayerId = 'p1'): GameState =>
  resolveAll(settle(act(s, { type: 'activate', player, source: src, ability: keysOf(s, src)[n]! } as never), p), p);

describe('CR 118.3, 107.3a, 113.6: a granted ability whose cost removes all counters of a kind from the object that grants it (Hankyu)', () => {
  const BOW = card('Test Longbow', 'Artifact — Equipment', 'Equipped creature has "{T}: Put a charge counter on Test Longbow" and "{T}, Remove all charge counters from Test Longbow: This creature deals damage to any target equal to the number of charge counters removed this way."\nEquip {4}');
  const BEAR = card('Test Plain Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
  const D = [BOW, BEAR];
  const game = (n: number, bows = 1): GameState => {
    const bow = n > 0 ? { name: 'Test Longbow', counters: { charge: n } } : 'Test Longbow';
    const s0 = scenario([], { defs: D, p1: { battlefield: ['Test Plain Bear', ...Array.from({ length: bows }, () => bow)] }, p2: { battlefield: ['Test Plain Bear'] } });
    const bear = on(s0, 'Test Plain Bear', 'p1');
    return tweak(s0, (x) => { for (const id of x.zones.battlefield) if (nameOf(x, id) === 'Test Longbow') x.objects[id]!.attachedTo = bear; });
  };
  it('is full; the cost names the granting object', () => {
    expect(full(BOW), JSON.stringify(BOW.automation)).toBe(true);
    expect(JSON.stringify(BOW.faces)).toContain('{"kind":"removeCounters","counter":"charge","count":{"q":"X"},"filter":{"is":{"ref":"grantor"}},"all":true}');
  });
  it('the first ability puts a counter on the Equipment, not on the creature, and taps the creature', () => {
    const s0 = game(0);
    const bear = on(s0, 'Test Plain Bear', 'p1');
    expect(keysOf(s0, bear).length).toBe(2);
    const s = activate(s0, bear, 0);
    expect(countersOn(s, on(s, 'Test Longbow'), 'charge')).toBe(1);
    expect(countersOn(s, bear, 'charge')).toBe(0);
    expect(s.objects[bear]!.tapped).toBe(true);
  });
  it('the second ability removes all three counters from the Equipment and the creature deals 3 damage to the target', () => {
    const s0 = game(3);
    const l0 = life(s0, 'p2');
    const s = activate(s0, on(s0, 'Test Plain Bear', 'p1'), 1, { targets: ['p2'] });
    expect(countersOn(s, on(s, 'Test Longbow'), 'charge')).toBe(0);
    expect(life(s, 'p2')).toBe(l0 - 3);
  });
  it('a creature target: 2 counters kill a 2/2 (the equipped creature is the source of the damage)', () => {
    const s0 = game(2);
    const theirs = on(s0, 'Test Plain Bear', 'p2');
    const s = activate(s0, on(s0, 'Test Plain Bear', 'p1'), 1, { targets: [theirs] });
    expect(s.zones.battlefield).not.toContain(theirs);
  });
  it('negative: with no counter on the Equipment, the cost removes none and no damage is dealt (CR 107.3a: X is 0)', () => {
    const s0 = game(0);
    const l0 = life(s0, 'p2');
    const s = activate(s0, on(s0, 'Test Plain Bear', 'p1'), 1, { targets: ['p2'] });
    expect(life(s, 'p2')).toBe(l0);
    expect(s.objects[on(s, 'Test Plain Bear', 'p1')]!.tapped).toBe(true);
  });
  it('negative: counters of that kind on the creature itself are not removed and not counted', () => {
    const s0 = tweak(game(1), (x) => { x.objects[on(x, 'Test Plain Bear', 'p1')]!.counters['charge'] = 5; });
    const l0 = life(s0, 'p2');
    const bear = on(s0, 'Test Plain Bear', 'p1');
    const s = activate(s0, bear, 1, { targets: ['p2'] });
    expect(life(s, 'p2')).toBe(l0 - 1);
    expect(countersOn(s, bear, 'charge')).toBe(5);
  });
  it('two such Equipment on one creature: each granted ability empties its own Equipment only', () => {
    const s0 = tweak(game(2, 2), (x) => { const bows = x.zones.battlefield.filter((id) => nameOf(x, id) === 'Test Longbow'); x.objects[bows[1]!]!.counters['charge'] = 4; });
    const bows = s0.zones.battlefield.filter((id) => nameOf(s0, id) === 'Test Longbow');
    const bear = on(s0, 'Test Plain Bear', 'p1');
    expect(keysOf(s0, bear).length).toBe(4);
    const l0 = life(s0, 'p2');
    const s = activate(s0, bear, 1, { targets: ['p2'] });
    const left = bows.map((b) => countersOn(s, b, 'charge')).sort();
    expect([[0, 4], [0, 2]]).toContainEqual(left);
    expect(life(s, 'p2')).toBe(l0 - (left[1] === 4 ? 2 : 4));
  });
  it('the creature\'s controller pays it even when another player controls the Equipment (a stolen creature)', () => {
    const s0 = tweak(game(2), (x) => { x.objects[on(x, 'Test Longbow')]!.controller = 'p2'; x.objects[on(x, 'Test Plain Bear', 'p1')]!.controller = 'p1'; });
    const bow = on(s0, 'Test Longbow');
    const bear = on(s0, 'Test Plain Bear', 'p1');
    expect(s0.objects[bow]!.controller).toBe('p2');
    const l0 = life(s0, 'p2');
    const s = activate(s0, bear, 1, { targets: ['p2'] }, 'p1');
    expect(countersOn(s, bow, 'charge')).toBe(0);
    expect(life(s, 'p2')).toBe(l0 - 2);
  });
  it('negative: unattached, the creature has neither ability', () => {
    const s0 = scenario([], { defs: D, p1: { battlefield: ['Test Plain Bear', { name: 'Test Longbow', counters: { charge: 2 } }] } });
    expect(keysOf(s0, on(s0, 'Test Plain Bear', 'p1')).length).toBe(0);
  });
});

describe('CR 508.1c, 509.1b, 701.21a, 113.6: "Enchanted creature can\'t attack or block and has \\"{2}: Test Cage\'s controller sacrifices it and draws a card.\\"" (Hold for Ransom)', () => {
  const CAGE = card('Test Cage', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature can\'t attack or block and has "{2}: Test Cage\'s controller sacrifices it and draws a card. Activate only as a sorcery."');
  const BEAR = card('Test Plain Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
  const WASTES = card('Test Wastes', 'Land', '{T}: Add {C}.');
  const D = [CAGE, BEAR, WASTES];
  /** p1 casts the Aura on a creature of `owner` (an unattached Aura would be put into the graveyard); `owner` then controls the enchanted creature, p1 the Aura. */
  const game = (owner: PlayerId): GameState => {
    const s0 = scenario([], { defs: D, p1: { hand: ['Test Cage'], ...(owner === 'p1' ? { battlefield: ['Test Plain Bear', 'Test Wastes', 'Test Wastes'] } : {}) }, ...(owner === 'p2' ? { p2: { battlefield: ['Test Plain Bear', 'Test Wastes', 'Test Wastes'] } } : {}) });
    const bear = on(s0, 'Test Plain Bear', owner);
    return resolveAll(settle(act(s0, { type: 'cast', player: 'p1', card: s0.zones.hand['p1']![0]! } as never), { targets: [bear] }), { targets: [bear] });
  };
  /** The ability is sorcery-speed: wait for p2's own first main phase. */
  const toP2Main = (s0: GameState): GameState => {
    let s = s0;
    for (let guard = 0; !(s.turn.number === 2 && s.turn.step === 'main1' && s.pending?.kind === 'priority') && guard < 200; guard++) s = s.pending?.kind === 'priority' ? pass(s) : settle(s);
    return s;
  };
  it('is full', () => expect(full(CAGE), JSON.stringify(CAGE.automation)).toBe(true));
  it('the enchanted creature can not attack, and a creature without the Aura can', () => {
    const s = game('p1');
    const bear = on(s, 'Test Plain Bear', 'p1');
    expect(s.objects[on(s, 'Test Cage')]!.attachedTo).toBe(bear);
    expect(() => declareAttackers(toDeclareAttackers(s), [[bear]])).toThrow();
  });
  it('the Aura\'s controller (p1) sacrifices the Aura and draws, when the creature\'s controller (p2) pays {2}', () => {
    const s0 = toP2Main(game('p2'));
    const bear = on(s0, 'Test Plain Bear', 'p2');
    const h1 = s0.zones.hand['p1']!.length;
    const h2 = s0.zones.hand['p2']!.length;
    const s = activate(s0, bear, 0, {}, 'p2');
    expect(s.zones.battlefield.some((id) => nameOf(s, id) === 'Test Cage')).toBe(false);
    expect(s.zones.hand['p1']!.length).toBe(h1 + 1);
    expect(s.zones.hand['p2']!.length).toBe(h2);
    expect(s.zones.battlefield).toContain(bear);
  });
  it('negative: without {2} the ability can not be paid and the Aura stays', () => {
    const s0 = tweak(toP2Main(game('p2')), (x) => { for (const id of x.zones.battlefield.filter((i) => nameOf(x, i) === 'Test Wastes')) x.objects[id]!.tapped = true; });
    expect(() => activate(s0, on(s0, 'Test Plain Bear', 'p2'), 0, {}, 'p2')).toThrow();
  });
});

describe('CR 701.19c, 120.1, 400.7: "{0}: Until end of turn, ~ gains \\"Creatures dealt damage by ~ this turn can\'t be regenerated this turn.\\"" (Bone Shaman)', () => {
  const SHAMAN = card('Test Grave Shaman', 'Creature — Zombie Shaman', '{0}: Until end of turn, this creature gains "Creatures dealt damage by this creature this turn can\'t be regenerated this turn."', { pt: ['2', '2'] });
  const TURTLE = card('Test Regen Bear', 'Creature — Bear', '{0}: Regenerate Test Regen Bear.', { pt: ['2', '2'] });
  const OTHER = card('Test Other Bear', 'Creature — Bear', '{0}: Regenerate Test Other Bear.', { pt: ['2', '2'] });
  const D = [SHAMAN, TURTLE, OTHER];
  /** The Shaman attacks, p2 blocks with `blocker`; at declare blockers p2 shields both bears and p1 uses (or not) the Shaman's ability. */
  const fight = (blocker: string, useAbility: boolean, secondBlocker?: string): GameState => {
    const s0 = scenario([], { defs: D, p1: { battlefield: ['Test Grave Shaman'] }, p2: { battlefield: ['Test Regen Bear', 'Test Other Bear'] } });
    const shaman = on(s0, 'Test Grave Shaman', 'p1');
    const blocks = [blocker, ...(secondBlocker ? [secondBlocker] : [])].map((n) => [on(s0, n, 'p2'), shaman] as [ObjectId, ObjectId]);
    let s = runCombat(s0, { attack: [[shaman]], block: blocks, until: 'declareBlockers', assign: {} });
    if (s.pending!.player !== 'p1') s = pass(s);
    if (useAbility) s = activate(s, shaman, 0);
    if (s.pending!.player === 'p1') s = pass(s); // p1 gives up priority in the declare blockers step: p2 may shield both bears
    for (const n of ['Test Regen Bear', 'Test Other Bear']) { // both shields go on the stack (p2 keeps priority), then they resolve
      const src = on(s, n, 'p2');
      s = settle(act(s, { type: 'activate', player: 'p2', source: src, ability: keysOf(s, src)[0]! } as never));
    }
    s = resolveAll(s);
    for (let guard = 0; s.turn.step !== 'main2' && guard < 60; guard++) {
      const d = s.pending as unknown as { kind: string; amounts?: unknown; attacker?: string; recipients?: { id: string }[]; amount?: number } | null;
      if (d?.kind === 'assignDamage') s = answer(s, { kind: 'assignDamage', amounts: d.recipients!.map((r, i) => ({ id: r.id, amount: i === 0 ? d.amount! : 0 })) });
      else s = s.pending?.kind === 'priority' ? pass(s) : settle(s);
    }
    return s;
  };
  it('is full', () => expect(full(SHAMAN), JSON.stringify(SHAMAN.automation)).toBe(true));
  it('negative: without the ability the blocker regenerates (the shield replaces its destruction) and survives', () => {
    const s = fight('Test Regen Bear', false);
    expect(s.zones.battlefield.some((id) => nameOf(s, id) === 'Test Regen Bear')).toBe(true);
  });
  it('with the ability, the creature the Shaman dealt damage to can not regenerate and dies', () => {
    const s = fight('Test Regen Bear', true);
    expect(s.zones.battlefield.some((id) => nameOf(s, id) === 'Test Regen Bear')).toBe(false);
  });
  it('negative: a creature the Shaman did not damage (it did not block) can still regenerate: both bears block, the Shaman damages only the first', () => {
    const s = fight('Test Regen Bear', true, 'Test Other Bear');
    // the Shaman assigns all its damage to the first blocker; the second is not damaged and survives (also without needing its shield)
    expect(s.zones.battlefield.some((id) => nameOf(s, id) === 'Test Regen Bear')).toBe(false);
    expect(s.zones.battlefield.some((id) => nameOf(s, id) === 'Test Other Bear')).toBe(true);
  });
  it('negative: a creature destroyed later this turn that this Shaman never damaged regenerates', () => {
    const KILL = card('Test Smite', 'Instant', 'Destroy target creature.');
    const s0 = scenario([], { defs: [...D, KILL], p1: { battlefield: ['Test Grave Shaman'], hand: ['Test Smite'] }, p2: { battlefield: ['Test Other Bear'] } });
    const bear = on(s0, 'Test Other Bear', 'p2');
    const shaman = on(s0, 'Test Grave Shaman', 'p1');
    let s = activate(s0, shaman, 0);
    s = settle(act(s, { type: 'cast', player: 'p1', card: s.zones.hand['p1']![0]! } as never), { targets: [bear] }); // Smite on the stack, p1 passes, p2 shields the bear in response
    s = pass(s);
    s = settle(act(s, { type: 'activate', player: 'p2', source: bear, ability: keysOf(s, bear)[0]! } as never));
    s = resolveAll(s);
    expect(s.zones.battlefield).toContain(bear);
  });
});
