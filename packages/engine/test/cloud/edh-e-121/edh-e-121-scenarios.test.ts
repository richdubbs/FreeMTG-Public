/**
 * Commander group E, round edh-e-121: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler. Each test is
 * named after the rule it checks and the groups have their negative cases. CR cites are from the Comprehensive Rules text of 2026-09-25 (media.wizards.com), read in the session.
 *
 *   CR 118.12, 608.2d, 615.1, 615.7  "that player may pay any amount of mana. ~ deals 2 damage to that player. Prevent X of that damage, where X is the amount of mana that player paid this way." (Power Leak, Errant Minion)
 *   CR 506.2, 508.1b, 611.2c        "each creature you control attacking a player gets +1/+0 until end of turn for each creature that player controls" (Jurin) / "Each attacking creature gets +1/+0 ... for each nonbasic land defending player controls" (Mercadia's Downfall)
 *   CR 105.2, 120.3, 615.1a         "Prevent all damage that would be dealt to a creature by another creature if they share a color." (Well-Laid Plans)
 *   CR 115.1, 604.1, 615.1a         "As long as you control another creature, prevent all damage that would be dealt to ~ by spells that target it." (Bronze Horse)
 *   CR 113.6m, 603.4, 702.29a       "At the beginning of each end step, if you cycled two or more cards this turn, return this card from your graveyard to your hand." (Spellpyre Phoenix)
 *   CR 608.2c, 608.2d, 118.12       "Target opponent chooses a card in your graveyard. You may pay {B}. If you do, repeat this process except that opponent can't choose a card already chosen for ~. Then put the last chosen card into your hand." (Shrouded Lore)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type PlayerId, type TargetChoice } from '../../../src/index';
import { advanceTo, answer, legal, pass, scenario } from '../../m3/scenario';
import { card, full, resolveAll, cast, pt } from '../cmd3/helpers';
import { act, answer as manswer, find as mfind, mpScenario, pass as mpass } from '../../m12/rules/helpers';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';

const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const onField = (s: GameState, name: string, owner?: string): ObjectId | undefined => s.zones.battlefield.find((id) => nameOf(s, id) === name && (owner === undefined || s.objects[id]!.controller === owner));


const LEAK = card('Test Leak', 'Enchantment — Aura', "Enchant creature\nAt the beginning of the upkeep of enchanted creature's controller, that player may pay any amount of mana. ~ deals 2 damage to that player. Prevent X of that damage, where X is the amount of mana that player paid this way.");
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);

describe('CR 118.12, 608.2d, 615.1: "that player may pay any amount of mana. ~ deals 2 damage to that player. Prevent X of that damage, where X is the amount of mana that player paid this way."', () => {
  it('are automated', () => expect(full(LEAK)).toBe(true));
  /** p2's upkeep with the Aura on p2's creature; p2 pays `n` of their lands' mana. */
  const upkeep = (lands: number, n: number | null): GameState => {
    let s = scenario(['Plains'], { defs: [LEAK, BEAR], p1: { hand: ['Test Leak'] }, p2: { battlefield: ['Test Bear', ...Array<string>(lands).fill('Plains')] } });
    s = resolveAll(cast(s, 'Test Leak', { targets: [{ kind: 'object', id: onField(s, 'Test Bear')! }] }));
    s = advanceTo(s, 2, 'upkeep');
    for (let i = 0; i < 12 && s.pending && s.pending.kind === 'priority'; i++) s = pass(s);
    if (n === null) return s;
    expect(s.pending?.kind).toBe('chooseNumber');
    expect(s.pending?.player).toBe('p2'); // the enchanted creature's controller decides, not the Aura's controller
    s = answer(s, { kind: 'chooseNumber', n });
    for (let i = 0; i < 6 && s.pending && s.pending.kind === 'payCost'; i++) s = answer(s, { kind: 'payCost', auto: true });
    for (let i = 0; i < 6 && s.pending && s.pending.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
    return s;
  };
  it('CR 615.7: paying nothing, the 2 damage is dealt to the creature\'s controller', () => expect(lifeOf(upkeep(3, 0), 'p2')).toBe(18));
  it('CR 615.7: each mana paid prevents 1 of the damage: paying 1 leaves 1 damage', () => expect(lifeOf(upkeep(3, 1), 'p2')).toBe(19));
  it('CR 615.7: paying 2 prevents all of it, and the lands that paid are tapped', () => {
    const s = upkeep(3, 2);
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2' && nameOf(s, id) === 'Plains' && s.objects[id]!.tapped === true).length).toBe(2);
  });
  it('the negative case: paying more than the damage prevents no more than the damage (no life is gained)', () => expect(lifeOf(upkeep(3, 3), 'p2')).toBe(20));
  it('the negative case: the enchanted creature\'s controller can pay only the mana they have (they are offered at most their lands)', () => {
    const s = upkeep(1, null);
    expect(s.pending?.kind).toBe('chooseNumber');
    expect((s.pending as { max: number }).max).toBe(1);
  });
  it('the negative case: nothing happens on the Aura controller\'s own upkeep (the trigger is the enchanted creature controller\'s)', () => {
    let s = scenario(['Plains'], { defs: [LEAK, BEAR], p1: { hand: ['Test Leak'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Bear'] } });
    s = resolveAll(cast(s, 'Test Leak', { targets: [{ kind: 'object', id: onField(s, 'Test Bear', 'p2')! }] }));
    s = advanceTo(s, 3, 'upkeep');
    for (let i = 0; i < 6 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(s.pending?.kind).not.toBe('chooseNumber');
  });
});

const NOFOG = card('Test Nofog', 'Instant', "Damage can't be prevented this turn.");
const SQUIRE = card('Test Squire', 'Creature — Human', 'Whenever damage that would be dealt to you is prevented, put a +1/+1 counter on ~.', ['1', '1']);
describe('CR 615.12, 615.13: the damage the payment prevents is prevented like any other (rules that forbid it apply; the prevention is an event)', () => {
  const run = (hand: string[], n: number): GameState => {
    let s = scenario(['Plains'], { defs: [LEAK, BEAR, NOFOG, SQUIRE], p1: { hand: ['Test Leak'] }, p2: { hand, battlefield: ['Test Bear', 'Test Squire', 'Plains', 'Plains'] } });
    s = resolveAll(cast(s, 'Test Leak', { targets: [{ kind: 'object', id: onField(s, 'Test Bear')! }] }));
    s = advanceTo(s, 2, 'upkeep');
    if (hand.length > 0) s = settle(drive(act(s, { type: 'cast', player: 'p2', card: mfind(s, hand[0]!, 'hand', 'p2') })));
    return settle(s, { numbers: [n] });
  };
  it('"damage can\'t be prevented" makes the payment prevent nothing (CR 615.12): paying 2 still takes the 2 damage', () => {
    expect(lifeOf(run(['Test Nofog'], 2), 'p2')).toBe(18);
  });
  it('the negative case: without that rule paying 2 prevents all of it', () => expect(lifeOf(run([], 2), 'p2')).toBe(20));
  it('the prevented damage is a prevention event: "whenever damage that would be dealt to you is prevented" triggers (CR 615.13)', () => {
    const s = run([], 1);
    expect(s.objects[onField(s, 'Test Squire')!]!.counters['+1/+1'] ?? 0).toBe(1);
  });
});

// ---- group pumps by the player each creature attacks ---------------------------------------------------------------------------------------------------------
const JURIN = card('Test Warlord', 'Legendary Creature — Human Warrior', 'Whenever ~ attacks, each creature you control attacking a player gets +1/+0 until end of turn for each creature that player controls.', ['2', '2']);
const CHARGE = card('Test Rally', 'Instant', 'Each attacking creature gets +1/+0 until end of turn for each nonbasic land defending player controls.');
const NONBASIC = card('Test Stronghold', 'Land', '');
const RAIDER = card('Test Raider', 'Creature — Human', '', ['2', '2']);
const GUARD = card('Test Guard', 'Creature — Human', '', ['1', '1']);

describe('CR 506.2, 508.1b, 611.2c: a creature attacking a player gets +1/+0 for each creature (or nonbasic land) the player IT attacks controls', () => {
  it('are automated', () => { expect(full(JURIN)).toBe(true); expect(full(CHARGE)).toBe(true); });
  const attack = (hand: string[] = []): { s: GameState; a: ObjectId; b: ObjectId; home: ObjectId } => {
    let s = mpScenario({ defs: [JURIN, CHARGE, NONBASIC, RAIDER, GUARD], zones: {
      p1: { battlefield: ['Test Warlord', 'Test Raider', 'Test Raider'], hand },
      p2: { battlefield: ['Test Guard', 'Test Guard', 'Test Guard', 'Test Stronghold', 'Test Stronghold'] },
      p3: { battlefield: ['Test Guard', 'Plains'] },
      p4: { battlefield: [] },
    } });
    const [warlord, ra, rb] = [onField(s, 'Test Warlord')!, ...s.zones.battlefield.filter((id) => nameOf(s, id) === 'Test Raider')] as [ObjectId, ObjectId, ObjectId];
    s = toDeclareAttackers(s);
    s = declareAttackers(s, [[warlord, 'p2'], [ra, 'p2'], [rb, 'p3']]);
    return { s, a: ra, b: rb, home: warlord };
  };
  const settleStack = (s0: GameState): GameState => { let s = s0; for (let i = 0; i < 30 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; i++) s = mpass(s); return s; };
  it('Jurin: the creature attacking p2 gets +3 (p2 controls three creatures), the one attacking p3 gets +1 (p3 controls one)', () => {
    const { s: s0, a, b } = attack();
    const s = settleStack(s0);
    expect(pt(s, a)).toBe('5/2');
    expect(pt(s, b)).toBe('3/2');
  });
  it('Jurin: the attacking Jurin itself is among the creatures attacking a player (2 + 3)', () => {
    const { s: s0 } = attack();
    const s = settleStack(s0);
    expect(pt(s, onField(s, 'Test Warlord')!)).toBe('5/2');
  });
  it('the negative case: a creature that is not attacking gets nothing (the set is the creatures attacking when the ability resolves)', () => {
    let s = mpScenario({ defs: [JURIN, RAIDER, GUARD], zones: { p1: { battlefield: ['Test Warlord', 'Test Raider'] }, p2: { battlefield: ['Test Guard', 'Test Guard'] } } });
    const [w, r] = [onField(s, 'Test Warlord')!, onField(s, 'Test Raider')!];
    s = declareAttackers(toDeclareAttackers(s), [[w, 'p2']]);
    s = settleStack(s);
    expect(pt(s, r)).toBe('2/2');
    expect(pt(s, w)).toBe('4/2');
  });
  it("Mercadia's Downfall: each attacking creature gets +1/+0 for each nonbasic land of the player it attacks (p2 two, p3 none)", () => {
    const { s: s0, a, b } = attack(['Test Rally']);
    let s = settleStack(s0);
    // the pump of the trigger (Warlord) is on the creatures already; cast the instant now and compare what it adds
    const before = [pt(s, a), pt(s, b)];
    s = settleStack(act(s, { type: 'cast', player: 'p1', card: mfind(s, 'Test Rally', 'hand', 'p1') }));
    expect(before).toEqual(['5/2', '3/2']);
    expect(pt(s, a)).toBe('7/2');
    expect(pt(s, b)).toBe('3/2'); // p3 controls no nonbasic land
  });
  it("the negative case: Mercadia's Downfall outside combat gives nothing (no attacking creature)", () => {
    let s = mpScenario({ defs: [CHARGE, RAIDER, NONBASIC], zones: { p1: { battlefield: ['Test Raider'], hand: ['Test Rally'] }, p2: { battlefield: ['Test Stronghold'] } } });
    const r = onField(s, 'Test Raider')!;
    s = settleStack(act(s, { type: 'cast', player: 'p1', card: mfind(s, 'Test Rally', 'hand', 'p1') }));
    expect(pt(s, r)).toBe('2/2');
  });
});

// ---- shared driver for the groups below --------------------------------------------------------------------------------------------------------------------------
function ccard(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
interface Script { yes?: boolean[]; objects?: (ObjectId[] | ((options: ObjectId[], s: GameState) => ObjectId[]))[]; targets?: TargetChoice[][]; numbers?: number[]; options?: string[][]; asked?: { player: PlayerId; kind: string }[] }
function drive(s0: GameState, script: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 100 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    script.asked?.push({ player: p.player, kind: p.kind });
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'chooseObjects') { const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: typeof pick === 'function' ? pick(p.options, s) : pick ?? p.options.slice(0, p.min) }); }
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: script.options?.shift() ?? p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: script.numbers?.shift() ?? p.min });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
function settle(s0: GameState, script: Script = {}): GameState {
  let s = drive(s0, script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 60; guard++) s = drive(act(s, { type: 'pass', player: s.pending.player }), script);
  return s;
}
const castBy = (s: GameState, name: string, player: PlayerId, script: Script = {}): GameState => settle(drive(act(s, { type: 'cast', player, card: mfind(s, name, 'hand', player) }), script), script);
const inZone = (s: GameState, zone: 'battlefield' | 'exile', name: string): ObjectId[] => s.zones[zone].filter((id) => nameOf(s, id) === name);
const inYard = (s: GameState, p: PlayerId, name: string): ObjectId[] => (s.zones.graveyard[p] ?? []).filter((id) => nameOf(s, id) === name);
const inHand = (s: GameState, p: PlayerId, name: string): ObjectId[] => (s.zones.hand[p] ?? []).filter((id) => nameOf(s, id) === name);
const toMain = (s: GameState, turn: number, player: PlayerId): GameState => { let t = s; for (let i = 0; i < 200 && !(t.turn.number === turn && t.turn.step === 'main1' && t.pending?.kind === 'priority' && t.pending.player === player); i++) { if (t.pending?.kind === 'declareAttackers') t = answer(t, { kind: 'declareAttackers', attacks: [] }); else if (t.pending?.kind === 'declareBlockers') t = answer(t, { kind: 'declareBlockers', blocks: [] }); else t = act(t, { type: 'pass', player: t.pending!.player }); } return t; };

// ---- Well-Laid Plans ----------------------------------------------------------------------------------------------------------------------------------------------
const PLANS = ccard('Test Truce', 'Enchantment', 'Prevent all damage that would be dealt to a creature by another creature if they share a color.');
const DUEL = ccard('Test Duel', 'Instant', 'Target creature you control fights target creature you don\'t control.');
const REDBEAR = ccard('Test Red Bear', 'Creature — Bear', '', { pt: ['2', '2'], colors: ['R'], cost: '{R}' });
const REDOGRE = ccard('Test Red Ogre', 'Creature — Ogre', '', { pt: ['3', '3'], colors: ['R'], cost: '{R}' });
const BLUEDRAKE = ccard('Test Blue Drake', 'Creature — Drake', '', { pt: ['2', '2'], colors: ['U'], cost: '{U}' });
const GOLEM = ccard('Test Golem', 'Artifact Creature — Golem', '', { pt: ['2', '2'] });
const REDBLUE = ccard('Test Prism Drake', 'Creature — Drake', '', { pt: ['2', '2'], colors: ['U', 'R'], cost: '{U}{R}' });

describe('CR 105.2, 120.3, 615.1a: "Prevent all damage that would be dealt to a creature by another creature if they share a color."', () => {
  const defs = [PLANS, DUEL, REDBEAR, REDOGRE, BLUEDRAKE, GOLEM, REDBLUE];
  const fight = (mine: string, theirs: string, plans: boolean): GameState => {
    const s = mpScenario({ defs, zones: { p1: { battlefield: [mine, ...(plans ? ['Test Truce'] : [])], hand: ['Test Duel'] }, p2: { battlefield: [theirs] }, p3: {}, p4: {} } });
    return castBy(s, 'Test Duel', 'p1', { targets: [[{ kind: 'object', id: inZone(s, 'battlefield', mine)[0]! }], [{ kind: 'object', id: inZone(s, 'battlefield', theirs)[0]! }]] });
  };
  it('is automated', () => expect(full(PLANS)).toBe(true));
  it('two red creatures fight: all the damage is prevented, both survive', () => {
    const s = fight('Test Red Bear', 'Test Red Ogre', true);
    expect(inZone(s, 'battlefield', 'Test Red Bear').length).toBe(1);
    expect(inZone(s, 'battlefield', 'Test Red Ogre').length).toBe(1);
    expect(s.objects[inZone(s, 'battlefield', 'Test Red Bear')[0]!]!.damage).toBe(0);
  });
  it('the negative case: without the enchantment the red bear dies to the red ogre and the ogre takes 2', () => {
    const s = fight('Test Red Bear', 'Test Red Ogre', false);
    expect(inZone(s, 'battlefield', 'Test Red Bear').length).toBe(0);
    expect(s.objects[inZone(s, 'battlefield', 'Test Red Ogre')[0]!]!.damage).toBe(2);
  });
  it('the negative case: a red and a blue creature share no color, so their damage is dealt (both 2/2s die)', () => {
    const s = fight('Test Red Bear', 'Test Blue Drake', true);
    expect(inZone(s, 'battlefield', 'Test Red Bear').length).toBe(0);
    expect(inZone(s, 'battlefield', 'Test Blue Drake').length).toBe(0);
  });
  it('a two-colored creature shares a color with a creature of either of its colors (CR 105.2)', () => {
    const s = fight('Test Red Bear', 'Test Prism Drake', true);
    expect(inZone(s, 'battlefield', 'Test Red Bear').length).toBe(1);
    expect(inZone(s, 'battlefield', 'Test Prism Drake').length).toBe(1);
  });
  it('"by another creature": a creature that damages itself is not another creature, so that damage is dealt', () => {
    const PINGER2 = ccard('Test Red Pinger', 'Creature — Goblin', '{T}: ~ deals 1 damage to target creature.', { pt: ['2', '2'], colors: ['R'], cost: '{R}' });
    let s = mpScenario({ defs: [...defs, PINGER2], zones: { p1: { battlefield: ['Test Red Pinger', 'Test Truce'] }, p2: {}, p3: {}, p4: {} } });
    const id = inZone(s, 'battlefield', 'Test Red Pinger')[0]!;
    s = settle(drive(act(s, { type: 'activate', player: 'p1', source: id, ability: 'p:0:0' }), { targets: [[{ kind: 'object', id }]] }));
    expect(s.objects[id]!.damage).toBe(1);
  });
  it('the negative case: a colorless creature shares no color with anything (damage is dealt)', () => {
    const s = fight('Test Golem', 'Test Red Ogre', true);
    expect(inZone(s, 'battlefield', 'Test Golem').length).toBe(0);
    expect(s.objects[inZone(s, 'battlefield', 'Test Red Ogre')[0]!]!.damage).toBe(2);
  });
});

// ---- Bronze Horse ---------------------------------------------------------------------------------------------------------------------------------------------------
const HORSE = ccard('Test Horse', 'Artifact Creature — Horse', 'Trample\nAs long as you control another creature, prevent all damage that would be dealt to this creature by spells that target it.', { pt: ['2', '2'], cost: '{0}' });
const ZAP = ccard('Test Zap', 'Instant', '~ deals 3 damage to target creature.');
const SWEEP = ccard('Test Sweep', 'Sorcery', '~ deals 3 damage to each creature.');
const PINGER = ccard('Test Pinger', 'Artifact', '{T}: ~ deals 3 damage to target creature.');
const CUB = ccard('Test Cub', 'Creature — Bear', '', { pt: ['5', '5'] });

describe('CR 115.1, 604.1, 615.1a: "As long as you control another creature, prevent all damage that would be dealt to ~ by spells that target it."', () => {
  const defs = [HORSE, ZAP, SWEEP, PINGER, CUB];
  const setup = (cub: boolean, p2hand: string[], p2bf: string[] = []): GameState => toMain(mpScenario({ defs, zones: { p1: { battlefield: ['Test Horse', ...(cub ? ['Test Cub'] : [])] }, p2: { hand: p2hand, battlefield: p2bf }, p3: {}, p4: {} } }), 2, 'p2');
  const horse = (s: GameState): ObjectId[] => inZone(s, 'battlefield', 'Test Horse');
  it('is automated', () => expect(full(HORSE)).toBe(true));
  it('a spell that targets it deals no damage while its controller controls another creature', () => {
    let s = setup(true, ['Test Zap']);
    s = castBy(s, 'Test Zap', 'p2', { targets: [[{ kind: 'object', id: horse(s)[0]! }]] });
    expect(horse(s).length).toBe(1);
    expect(s.objects[horse(s)[0]!]!.damage).toBe(0);
  });
  it('the negative case: with no other creature the damage is dealt', () => {
    let s = setup(false, ['Test Zap']);
    s = castBy(s, 'Test Zap', 'p2', { targets: [[{ kind: 'object', id: horse(s)[0]! }]] });
    expect(horse(s).length).toBe(0);
  });
  it('the negative case: a spell that does not target it (damage to each creature) is not prevented', () => {
    let s = setup(true, ['Test Sweep']);
    s = castBy(s, 'Test Sweep', 'p2');
    expect(horse(s).length).toBe(0);
  });
  it('the negative case: an ability that targets it is not a spell, so its damage is dealt', () => {
    let s = setup(true, [], ['Test Pinger']);
    const id = inZone(s, 'battlefield', 'Test Pinger')[0]!;
    s = settle(drive(act(s, { type: 'activate', player: 'p2', source: id, ability: 'p:0:0' }), { targets: [[{ kind: 'object', id: horse(s)[0]! }]] }));
    expect(horse(s).length).toBe(0);
  });
});

// ---- Spellpyre Phoenix --------------------------------------------------------------------------------------------------------------------------------------------
const PHOENIX = ccard('Test Phoenix', 'Creature — Phoenix', 'Flying\nWhen ~ enters, you may return target instant or sorcery card with a cycling ability from your graveyard to your hand.\nAt the beginning of each end step, if you cycled two or more cards this turn, return this card from your graveyard to your hand.', { pt: ['3', '3'], cost: '{0}' });
const CYCLER = ccard('Test Cycler', 'Creature — Bird', 'Cycling {0}', { pt: ['1', '1'], cost: '{5}' });
const SPELLCYCLER = ccard('Test Spell Cycler', 'Instant', 'Draw a card.\nCycling {0}', { cost: '{5}' });
const PLAIN = ccard('Test Plain Spell', 'Instant', 'Draw a card.', { cost: '{5}' });

describe('CR 113.6m, 603.4, 702.29a: "At the beginning of each end step, if you cycled two or more cards this turn, return this card from your graveyard to your hand." / "... target instant or sorcery card with a cycling ability ..."', () => {
  const defs = [PHOENIX, CYCLER, SPELLCYCLER, PLAIN];
  const cycle = (s0: GameState, name: string, player: PlayerId = 'p1'): GameState => {
    const id = mfind(s0, name, 'hand', player);
    const la = legal(s0, player, 'activate').find((a) => a.object === id)!;
    return settle(drive(act(s0, la.action)));
  };
  const toEnd = (s0: GameState): GameState => { let s = s0; for (let i = 0; i < 100 && !(s.turn.step === 'end' && s.zones.stack.length === 0 && s.pending?.kind === 'priority'); i++) { if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] }); else s = drive(act(s, { type: 'pass', player: s.pending!.player })); } return s; };
  const base = (hand: string[], graveyard: string[] = ['Test Phoenix']): GameState => mpScenario({ defs, zones: { p1: { hand, graveyard }, p2: {}, p3: {}, p4: {} } });
  it('is automated', () => expect(full(PHOENIX)).toBe(true));
  it('two cards cycled this turn: at the beginning of the end step it returns from the graveyard to its owner\'s hand', () => {
    let s = cycle(cycle(base(['Test Cycler', 'Test Spell Cycler']), 'Test Cycler'), 'Test Spell Cycler');
    s = toEnd(s);
    expect(inHand(s, 'p1', 'Test Phoenix').length).toBe(1);
    expect(inYard(s, 'p1', 'Test Phoenix').length).toBe(0);
  });
  it('the negative case: one card cycled is not enough', () => {
    let s = cycle(base(['Test Cycler', 'Test Spell Cycler']), 'Test Cycler');
    s = toEnd(s);
    expect(inYard(s, 'p1', 'Test Phoenix').length).toBe(1);
  });
  it("the negative case: it triggers only from the graveyard (in the hand it does nothing, the card stays in the hand)", () => {
    let s = cycle(cycle(base(['Test Phoenix', 'Test Cycler', 'Test Spell Cycler'], []), 'Test Cycler'), 'Test Spell Cycler');
    s = toEnd(s);
    expect(inHand(s, 'p1', 'Test Phoenix').length).toBe(1);
  });
  it('when it enters: the instant or sorcery card WITH a cycling ability can be returned; a plain instant and a cycling creature card cannot be chosen', () => {
    let s = mpScenario({ defs, zones: { p1: { hand: ['Test Phoenix'], graveyard: ['Test Spell Cycler', 'Test Plain Spell', 'Test Cycler'] }, p2: {}, p3: {}, p4: {} } });
    s = castBy(s, 'Test Phoenix', 'p1', { yes: [true], targets: [[{ kind: 'object', id: inYard(s, 'p1', 'Test Spell Cycler')[0]! }]] });
    expect(inHand(s, 'p1', 'Test Spell Cycler').length).toBe(1);
    const t = mpScenario({ defs, zones: { p1: { hand: ['Test Phoenix'], graveyard: ['Test Plain Spell', 'Test Cycler'] }, p2: {}, p3: {}, p4: {} } });
    const u = castBy(t, 'Test Phoenix', 'p1', { yes: [true] });
    expect(inHand(u, 'p1', 'Test Plain Spell').length).toBe(0);
    expect(inHand(u, 'p1', 'Test Cycler').length).toBe(0);
  });
});

// ---- Shrouded Lore ------------------------------------------------------------------------------------------------------------------------------------------------
const LORE = ccard('Test Lore', 'Sorcery', "Target opponent chooses a card in your graveyard. You may pay {W}. If you do, repeat this process except that opponent can't choose a card already chosen for ~. Then put the last chosen card into your hand.", { cost: '{0}' });
const A = ccard('Test Card A', 'Sorcery', 'Draw a card.');
const B = ccard('Test Card B', 'Sorcery', 'Draw two cards.');
const C = ccard('Test Card C', 'Sorcery', 'Draw three cards.');

describe('CR 608.2c, 608.2d, 118.12, 400.3: "Target opponent chooses a card in your graveyard. You may pay {W}. If you do, repeat this process except that opponent can\'t choose a card already chosen for ~. Then put the last chosen card into your hand."', () => {
  const defs = [LORE, A, B, C];
  const play = (lands: number, graveyard: string[], script: Script): GameState => {
    const s = mpScenario({ defs, zones: { p1: { hand: ['Test Lore'], graveyard, battlefield: Array<string>(lands).fill('Plains') }, p2: {}, p3: {}, p4: {} } });
    return castBy(s, 'Test Lore', 'p1', { ...script, targets: [[{ kind: 'player', id: 'p2' }]] });
  };
  const spells = (s: GameState): string[] => (s.zones.hand.p1 ?? []).map((id) => nameOf(s, id)).filter((n) => n !== 'Plains'); // (a Plains or two may have been drawn by the scenario)
  const pickNth = (n: number) => (options: ObjectId[]): ObjectId[] => [options[Math.min(n, options.length - 1)]!];
  it('is automated', () => expect(full(LORE)).toBe(true));
  it('paying nothing: the card the opponent chose goes to your hand, and it was the OPPONENT (p2) who chose', () => {
    const asked: Script['asked'] = [];
    const s = play(2, ['Test Card A', 'Test Card B', 'Test Card C'], { asked, objects: [pickNth(1)], yes: [false] });
    expect(asked.some((a) => a.kind === 'chooseObjects' && a.player === 'p2')).toBe(true);
    expect(asked.some((a) => a.kind === 'chooseObjects' && a.player === 'p1')).toBe(false);
    expect(spells(s)).toEqual(['Test Card B']);
    expect((s.zones.graveyard.p1 ?? []).length).toBe(3); // two in the graveyard plus the resolved spell
  });
  it('paying {W} once: the opponent chooses again, never the card already chosen; the LAST chosen card goes to your hand', () => {
    const picks: ObjectId[][] = [];
    const names: string[][] = [];
    const record = (n: number) => (options: ObjectId[], st: GameState): ObjectId[] => { picks.push(options); names.push(options.map((id) => nameOf(st, id))); return [options[Math.min(n, options.length - 1)]!]; };
    const s = play(2, ['Test Card A', 'Test Card B', 'Test Card C'], { objects: [record(0), record(0)], yes: [true, false] });
    expect(picks.length).toBe(2);
    expect(picks[0]!.length).toBe(3);
    expect(picks[1]!.length).toBe(2); // the first choice is no longer an option
    const first = picks[0]![0]!;
    expect(picks[1]!.includes(first)).toBe(false);
    expect(spells(s)).toEqual([names[1]![0]!]); // the second choice, not the first
    expect(names[0]![0]).not.toBe(names[1]![0]);
  });
  it('paying {W} each time: after every card has been chosen once there is nothing to choose (that part is skipped) and the last chosen card is still the one you get', () => {
    const s = play(5, ['Test Card A', 'Test Card B'], { objects: [pickNth(0), pickNth(0)], yes: [true, true, false] });
    expect(spells(s).length).toBe(1);
    expect(spells(s)[0]).not.toBe('Test Card A'); // the first card chosen stays in the graveyard; the second (the last chosen) is taken
  });
  it('the negative case: a payer with no {W} cannot repeat (only one card is chosen and taken)', () => {
    const s = play(0, ['Test Card A', 'Test Card B'], { objects: [pickNth(0)], yes: [true] });
    expect(spells(s).length).toBe(1);
  });
  it('the negative case: with an empty graveyard nothing is chosen and nothing goes to your hand', () => {
    const s = play(1, [], { yes: [false] });
    expect(spells(s)).toEqual([]);
  });
});
