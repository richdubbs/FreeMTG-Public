/**
 * Commander group E, round edh-e-93 (leftovers of edh-e-55, -63 and -69): the round's readings played through the engine with synthetic cards (invented names and wordings, design 6.10),
 * compiled by the game's default compiler, in four-player games. Each test is named after the rule it checks, with its negative case. CR cites from memory:
 * unverified unless the record says so.
 *
 *   CR 509.1d, 509.1b   "~ can't block creatures with power 3 or greater unless you pay {1}." / "Enchanted creature can't be blocked unless defending player pays {3} for each creature they control that's blocking it."
 *   CR 607.2a, 305.1, 601.3   "You may play lands from among cards exiled with ~." / "You may cast spells from among cards exiled with ~. You can't cast more than one spell this way each turn."
 *   CR 205.1b, 201.5   "This artifact becomes a 1/2 ... creature until end of turn." with "This creature gets +3/+3 until end of turn. You skip your next turn." (a noncreature permanent calls itself "this creature")
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find, legal } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { put } from '../../m3/scenario';
import { tweak } from '../../m4/helpers';
import { blockTaxes } from '../../../src/statics/combat-tax';
import { getChars } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const castable = (s: GameState, p: PlayerId): ObjectId[] => legal(s, p, 'cast').map((a) => a.object!);
const landable = (s: GameState, p: PlayerId): ObjectId[] => legal(s, p, 'playLand').map((a) => a.object!);
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const named = (s: GameState, zone: 'exile' | 'battlefield' | 'graveyard', name: string, p?: PlayerId): ObjectId[] =>
  (zone === 'graveyard' ? Object.values(s.zones.graveyard).flat() : s.zones[zone]).filter((id) => nameOf(s, id) === name && (p === undefined || s.objects[id]!.controller === p));

interface Script { yes?: boolean[]; objects?: ObjectId[][]; targets?: TargetChoice[][] }
function drive(s0: GameState, script: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 100 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: script.objects?.shift() ?? p.options.slice(0, p.min) });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
function settle(s0: GameState, script: Script = {}): GameState {
  let s = drive(s0, script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 60; guard++) s = drive(act(s, { type: 'pass', player: s.pending.player }), script);
  return s;
}
const castFrom = (s: GameState, id: ObjectId, player: PlayerId, script: Script = {}): GameState => {
  const offered = legal(s, player, 'cast').filter((a) => a.object === id);
  const pick = offered.find((a) => (a.action as { method?: string }).method !== undefined) ?? offered[0];
  return settle(drive(act(s, pick?.action ?? { type: 'cast', player, card: id }), script), script);
};
const playLand = (s: GameState, id: ObjectId, player: PlayerId): GameState => settle(act(s, legal(s, player, 'playLand').find((a) => a.object === id)!.action));

// ---- Hipparion / Awesome Presence: the block tax with a filter on the attacker ------------------------------------------------------------------------------------------
describe('CR 509.1d, 509.1b: "~ can\'t block creatures with power 3 or greater unless you pay {1}." (a tax for blocking the creatures the filter describes, on the blocker itself)', () => {
  const HIPPO = card('Test Hippo', 'Creature — Horse', "This creature can't block creatures with power 3 or greater unless you pay {1}.", { pt: ['2', '3'] });
  const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', { pt: ['3', '3'] });
  const board = (): GameState => mpScenario({ defs: [HIPPO, BEAR, OGRE], zones: { p1: { battlefield: ['Test Bear', 'Test Ogre'] }, p2: { battlefield: ['Test Hippo', 'Test Bear'] } } });
  const one = [{ mana: [{ kind: 'generic', amount: 1 }] }];
  it('is full', () => expect(full(HIPPO)).toBe(true));
  it('blocking a power 3 creature costs {1}; blocking a power 2 creature costs nothing', () => {
    const s = board();
    const hippo = find(s, 'Test Hippo', 'battlefield', 'p2');
    expect(blockTaxes(s, [{ blocker: hippo, attacker: find(s, 'Test Ogre', 'battlefield', 'p1') }]).map((x) => x.cost)).toEqual(one);
    expect(blockTaxes(s, [{ blocker: hippo, attacker: find(s, 'Test Bear', 'battlefield', 'p1') }])).toEqual([]);
  });
  it('negative: another creature of the same player blocks the power 3 creature free', () => {
    const s = board();
    expect(blockTaxes(s, [{ blocker: find(s, 'Test Bear', 'battlefield', 'p2'), attacker: find(s, 'Test Ogre', 'battlefield', 'p1') }])).toEqual([]);
  });
  it('the power is judged as the creature is now: with a +1/+1 counter a power 2 attacker is taxed', () => {
    const s = tweak(board(), (t) => { t.objects[find(t, 'Test Bear', 'battlefield', 'p1')]!.counters['+1/+1'] = 1; });
    expect(blockTaxes(s, [{ blocker: find(s, 'Test Hippo', 'battlefield', 'p2'), attacker: find(s, 'Test Bear', 'battlefield', 'p1') }]).map((x) => x.cost)).toEqual(one);
  });
});

describe('CR 509.1d, 509.1b, 303.4: "Enchanted creature can\'t be blocked unless defending player pays {3} for each creature they control that\'s blocking it."', () => {
  const MASK = card('Test Mask', 'Enchantment — Aura', "Enchant creature\nEnchanted creature can't be blocked unless defending player pays {3} for each creature they control that's blocking it.");
  const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
  const board = (): { s: GameState; a: ObjectId; b: ObjectId } => {
    const s0 = mpScenario({ defs: [MASK, BEAR], zones: { p1: { battlefield: ['Test Bear', 'Test Bear'] }, p2: { battlefield: ['Test Bear', 'Test Bear'] } } });
    const [a, b] = s0.zones.battlefield.filter((id) => s0.objects[id]!.controller === 'p1' && nameOf(s0, id) === 'Test Bear') as [ObjectId, ObjectId];
    const s = tweak(s0, (t) => { t.objects[put(t, 'p1', 'battlefield', 'Test Mask')]!.attachedTo = a; });
    return { s, a, b };
  };
  const three = { mana: [{ kind: 'generic', amount: 3 }] };
  it('is full', () => expect(full(MASK)).toBe(true));
  it('each blocker of the enchanted creature costs {3}: two blockers cost {3} each; a blocker of another creature is free', () => {
    const { s, a, b } = board();
    const [x, y] = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2');
    expect(blockTaxes(s, [{ blocker: x!, attacker: a }, { blocker: y!, attacker: a }]).map((t) => t.cost)).toEqual([three, three]);
    expect(blockTaxes(s, [{ blocker: x!, attacker: b }])).toEqual([]);
    expect(blockTaxes(s, [{ blocker: x!, attacker: a }, { blocker: y!, attacker: b }]).map((t) => t.cost)).toEqual([three]);
  });
});

// ---- Hedonist's Trove --------------------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 607.2a, 305.1, 601.3: "You may play lands from among cards exiled with ~." and "You may cast spells from among cards exiled with ~. You can\'t cast more than one spell this way each turn."', () => {
  const TROVE = card('Test Trove', 'Enchantment',
    "When this enchantment enters, exile target opponent's graveyard.\nYou may play lands from among cards exiled with this enchantment.\nYou may cast spells from among cards exiled with this enchantment. You can't cast more than one spell this way each turn.");
  const BEAR = card('Test Bear', 'Creature — Bear', '', { cost: '{1}', pt: ['2', '2'] });
  const ELK = card('Test Elk', 'Creature — Elk', '', { cost: '{1}', pt: ['1', '1'] });
  const OAK = card('Test Oak', 'Land', '{T}: Add {G}.');
  const FEN = card('Test Fen', 'Land', '{T}: Add {B}.');
  const entered = (): GameState => {
    const s0 = mpScenario({ defs: [TROVE, BEAR, ELK, OAK, FEN], zones: { p1: { hand: ['Test Trove'], battlefield: ['Plains', 'Plains', 'Plains'] }, p2: { graveyard: ['Test Bear', 'Test Elk', 'Test Oak', 'Test Fen'] } } });
    return settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Trove', 'hand', 'p1') }), { targets: [[{ kind: 'player', id: 'p2' } as TargetChoice]] });
  };
  it('is full', () => expect(full(TROVE)).toBe(true));
  it('plays two lands (no limit on lands: one land play a turn applies, so exactly one), and casts only ONE spell this turn', () => {
    const s0 = entered();
    const ex = s0.zones.exile;
    expect(ex.length).toBe(4);
    const bear = ex.find((id) => nameOf(s0, id) === 'Test Bear')!;
    const elk = ex.find((id) => nameOf(s0, id) === 'Test Elk')!;
    const oak = ex.find((id) => nameOf(s0, id) === 'Test Oak')!;
    expect(castable(s0, 'p1')).toEqual(expect.arrayContaining([bear, elk]));
    expect(castable(s0, 'p1')).not.toContain(oak); // a land is not a spell
    expect(landable(s0, 'p1')).toContain(oak);
    expect(landable(s0, 'p1')).not.toContain(bear); // a creature card is not a land
    const s = castFrom(s0, bear, 'p1');
    expect(named(s, 'battlefield', 'Test Bear', 'p1').length).toBe(1); // paid with the Plains: not free
    expect(castable(s, 'p1')).not.toContain(elk); // the second spell this turn
    expect(landable(s, 'p1')).toContain(oak); // the land permission has no such limit
  });
  it('negative: another player gets nothing from the exiled cards', () => {
    const s0 = entered();
    for (const p of ['p2', 'p3', 'p4'] as PlayerId[]) { expect(castable(s0, p).filter((id) => s0.objects[id]!.zone === 'exile')).toEqual([]); expect(landable(s0, p).filter((id) => s0.objects[id]!.zone === 'exile')).toEqual([]); }
  });
});

// ---- Chronatog Totem: "this creature" on a noncreature permanent -----------------------------------------------------------------------------------------------------------
describe('CR 205.1b, 201.5, 500.7: "{0}: This creature gets +3/+3 until end of turn. You skip your next turn. Activate only once each turn and only if this permanent is a creature." on an artifact', () => {
  const TOTEM = card('Test Totem', 'Artifact',
    '{0}: This artifact becomes a 1/2 blue Atog artifact creature until end of turn.\n{0}: This creature gets +3/+3 until end of turn. You skip your next turn. Activate only once each turn and only if this permanent is a creature.');
  const pt = (s: GameState, id: ObjectId): string => { const c = getChars(s, id)!; return `${c.power}/${c.toughness}`; };
  it('is full', () => expect(full(TOTEM)).toBe(true));
  it('negative: while it is not a creature the pump cannot be activated; once it is, the pump gives +3/+3, it can be activated only once each turn, and you skip your next turn', () => {
    const s0 = mpScenario({ defs: [TOTEM], zones: { p1: { battlefield: ['Test Totem'] } } });
    const totem = find(s0, 'Test Totem', 'battlefield', 'p1');
    const acts = (s: GameState) => legal(s, 'p1', 'activate').filter((a) => a.object === totem).map((a) => (a.action as { ability: string }).ability);
    expect(acts(s0)).toEqual(['p:0:0']); // only the animation: it is not a creature
    const s1 = settle(act(s0, legal(s0, 'p1', 'activate').find((a) => a.object === totem)!.action));
    expect(getChars(s1, totem)!.types).toContain('Creature');
    expect(acts(s1)).toContain('p:0:1');
    const pump = legal(s1, 'p1', 'activate').find((a) => a.object === totem && (a.action as { ability: string }).ability === 'p:0:1')!;
    const s2 = settle(act(s1, pump.action));
    expect(pt(s2, totem)).toBe('4/5');
    expect(acts(s2)).not.toContain('p:0:1'); // once each turn
    // the turns after this one: p2, p3, p4, then p1's turn is skipped (CR 500.11): p2 plays again
    let s = s2;
    const order: string[] = [];
    for (let guard = 0; guard < 400 && order.length < 5; guard++) {
      if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (s.pending?.kind === 'priority') { const t = s.turn.number; s = act(s, { type: 'pass', player: s.pending.player }); if (s.turn.number !== t) order.push(s.turn.activePlayer); } else break;
    }
    expect(order.slice(0, 4)).toEqual(['p2', 'p3', 'p4', 'p2']);
  });
});

// ---- Aether Web --------------------------------------------------------------------------------------------------------------------------------------------------------------
import { scenario, put as put3 } from '../../m3/scenario';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';
describe('CR 509.1b, 609.4, 702.28b: "Enchanted creature gets +1/+1, has reach, and can block creatures with shadow as though they didn\'t have shadow." (the Aura gives the blocking permission to the enchanted creature only)', () => {
  const WEB = card('Test Web', 'Enchantment — Aura', "Enchant creature\nEnchanted creature gets +1/+1, has reach, and can block creatures with shadow as though they didn't have shadow.");
  const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
  const SHADE = card('Test Shade', 'Creature — Spirit', 'Shadow', { pt: ['2', '2'] });
  const on = (s: GameState, name: string, p: PlayerId): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name && s.objects[id]!.controller === p)!;
  const run = (enchanted: boolean, blockerIs: 'enchanted' | 'other'): string | undefined => {
    let s = scenario([], { defs: [WEB, BEAR, SHADE], p1: { battlefield: ['Test Shade'] }, p2: { battlefield: ['Test Bear', 'Test Bear'] } });
    const bears = s.zones.battlefield.filter((id) => nameOf(s, id) === 'Test Bear' && s.objects[id]!.controller === 'p2');
    if (enchanted) s = tweak(s, (t) => { t.objects[put3(t, 'p2', 'battlefield', 'Test Web')]!.attachedTo = bears[0]!; });
    s = declareAttackers(toDeclareAttackers(s), [[on(s, 'Test Shade', 'p1')]]);
    for (let i = 0; i < 40 && s.pending?.kind !== 'declareBlockers' && s.turn.step !== 'combatDamage'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
    if (s.pending?.kind !== 'declareBlockers') return 'no creature may block (shadow)';
    try { answer(s, { kind: 'declareBlockers', blocks: [{ blocker: blockerIs === 'enchanted' ? bears[0]! : bears[1]!, attacker: on(s, 'Test Shade', 'p1') }] }); return undefined; } catch (e) { return (e as Error).message; }
  };
  it('is full', () => expect(full(WEB)).toBe(true));
  it('the enchanted creature may block a creature with shadow', () => expect(run(true, 'enchanted')).toBeUndefined());
  it('negative: another creature of the same player may not (CR 702.28b), nor may the creature without the Aura', () => {
    expect(run(true, 'other')).toMatch(/shadow/i);
    expect(run(false, 'enchanted')).toMatch(/shadow|no creature/i);
  });
});
