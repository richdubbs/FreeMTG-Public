/**
 * edh-b-22 (Commander group B, round 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the cards' wordings, design 6.10). Scryfall rulings read 2026-11-10 are named at each test; CR cites checked against the 2026-09-25 text.
 *
 *   CR 301.5, 303.4, 603.4        "At the beginning of your upkeep, if enchanted Equipment is attached to a creature, destroy that creature." (Artificer's Hex)
 *   CR 704.5j, 604.1, 201.2       "If there are exactly two permanents named N on the battlefield, the "legend rule" doesn't apply to them." (Brothers Yamazaki)
 *   CR 601.3b, 702.8a, 303.4a     "You may cast Aura spells with enchant creature as though they had flash." (Rootwater Shaman)
 *   CR 702.43a, 702.44a, 702.44c  "Modular--Sunburst" (Arcbound Wanderer)
 *   CR 702.164b, 608.2d, 603.4    "... choose a creature you control, then draw cards equal to its total toxic value." (Goliath Hatchery)
 *   CR 603.2, 603.2c, 120.1       "Whenever a red creature or spell deals damage, ~ deals that much damage to that creature's or spell's controller." (Justice)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { lifeOf, mpScenario } from '../../m12/rules/helpers';
import { getChars } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; colors?: string[]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [...(/^Enchant /.test(text) ? ['Enchant'] : []), ...(/^Soulbond/.test(text) ? ['Soulbond'] : [])], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who?: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => who === undefined || s.objects[id]!.controller === who);
const dbg = (s: GameState): string => JSON.stringify(s.pending).slice(0, 700);

const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '4'] });

/** Answer every decision that is not a priority with `how` (costs are paid automatically, an order is kept) until a priority decision or the end of the answers. */
function settle(s0: GameState, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null): GameState {
  let s = s0;
  for (let i = 0; i < 40 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
    if (d.kind === 'order') { s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) }); continue; }
    const a = how(d, s);
    if (a === null) throw new Error(`unexpected decision: ${dbg(s)}`);
    s = answer(s, a);
  }
  return s;
}
/** Everyone passes until the stack is empty; decisions on the way are answered with `how`. */
function resolveAll(s0: GameState, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null = () => null): GameState {
  let s = settle(s0, how);
  for (let i = 0; i < 60 && s.zones.stack.length > 0 && !s.result; i++) s = settle(pass(s), how);
  return s;
}
/** Everyone passes (no attacks, no blocks) until `done`; other decisions are answered with `how`. */
function until(s0: GameState, done: (s: GameState) => boolean, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null = () => null): GameState {
  let s = s0;
  for (let i = 0; i < 600; i++) {
    if (done(s)) return s;
    const d = s.pending;
    if (!d || s.result) throw new Error('the game ended');
    if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (d.kind === 'priority') s = pass(s);
    else s = settle(s, how);
  }
  throw new Error('never reached the state asked for');
}
const target = (kind: 'object' | 'player', id: string): DecisionAnswer => ({ kind: 'chooseTargets', targets: [{ kind, id }] } as DecisionAnswer);
const cast = (s: GameState, name: string, player: PlayerId, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null): GameState =>
  settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), how);

// ---- Artificer's Hex ------------------------------------------------------------------------------------------------------------------------------------------------

const HEX = card('Test Hex', 'Enchantment — Aura', 'Enchant Equipment\nAt the beginning of your upkeep, if enchanted Equipment is attached to a creature, destroy that creature.');
const BLADE = card('Test Blade', 'Artifact — Equipment', 'Equip {1}');
const OGRE = card('Test Ogre', 'Creature — Ogre', '', { pt: ['3', '3'] });

describe('CR 301.5, 303.4, 603.4: "At the beginning of your upkeep, if enchanted Equipment is attached to a creature, destroy that creature."', () => {
  /** p1's Aura on p2's Equipment, which is attached to p2's Bear when `equipped`; p2 also controls an Ogre. */
  const start = (equipped: boolean): GameState => mpScenario({
    players: 3, defs: [HEX, BLADE, BEAR, OGRE], zones: { p1: { battlefield: ['Test Hex'] }, p2: { battlefield: ['Test Blade', 'Test Bear', 'Test Ogre'] } },
    setup: (s) => {
      s.objects[find(s, 'Test Hex', 'battlefield')]!.attachedTo = find(s, 'Test Blade', 'battlefield');
      if (equipped) s.objects[find(s, 'Test Blade', 'battlefield')]!.attachedTo = find(s, 'Test Bear', 'battlefield');
    },
  });
  /** The state with the Hex's trigger on the stack in p1's next upkeep (turn 4), or at that turn's draw step when it did not trigger. */
  const upkeepOfP1 = (s0: GameState): GameState => until(s0, (s) => s.turn.number === 4 && (s.zones.stack.length > 0 || s.turn.step === 'draw'));
  it('is automated: the condition and the destruction name the permanent the enchanted Equipment is attached to', () => {
    expect(full(HEX)).toBe(true);
    const a = JSON.stringify(HEX.faces[0]!.abilities[1]);
    expect(a).toContain('"interveningIf":{"cond":"matches","object":{"ref":"attachedTo","of":{"ref":"attachedTo"}},"filter":{"types":["Creature"]}}');
    expect(a).toContain('"steps":[{"op":"destroy","what":{"ref":"attachedTo","of":{"ref":"attachedTo"}}}]');
  });
  it('the equipped creature is destroyed in the upkeep of the Aura\'s controller; the Equipment, the Aura and the other creature stay', () => {
    const s = resolveAll(upkeepOfP1(start(true)));
    expect(on(s, 'Test Bear', 'p2').length).toBe(0);
    expect(findAll(s, 'Test Bear', 'graveyard', 'p2').length).toBe(1);
    expect(on(s, 'Test Ogre', 'p2').length).toBe(1);
    expect(on(s, 'Test Blade', 'p2').length).toBe(1);
    expect(on(s, 'Test Hex', 'p1').length).toBe(1);
  });
  it('Scryfall ruling 2013-07-01: it triggers in the upkeep of the Aura\'s controller, not of the Equipment\'s or the creature\'s controller (turn 2 is p2\'s)', () => {
    const s = until(start(true), (x) => x.turn.number === 2 && x.turn.step === 'main1');
    expect(on(s, 'Test Bear', 'p2').length).toBe(1);
  });
  it('the negative case, ruling 2013-07-01: the Equipment is attached to nothing as the upkeep begins: the ability does not trigger', () => {
    const s = upkeepOfP1(start(false));
    expect(s.zones.stack.length).toBe(0);
    expect(on(s, 'Test Bear', 'p2').length).toBe(1);
  });
  it('ruling 2013-07-01: the condition is checked again on resolution: the Equipment came off in response, nothing is destroyed (CR 603.4)', () => {
    const t = structuredClone(upkeepOfP1(start(true)));
    expect(t.zones.stack.length).toBe(1);
    delete t.objects[find(t, 'Test Blade', 'battlefield')]!.attachedTo;
    const s = resolveAll(t);
    expect(on(s, 'Test Bear', 'p2').length).toBe(1);
    expect(on(s, 'Test Ogre', 'p2').length).toBe(1);
  });
  it('ruling 2013-07-01: the Equipment moved to another creature in response: the creature it is attached to as the ability resolves is destroyed', () => {
    const t = structuredClone(upkeepOfP1(start(true)));
    t.objects[find(t, 'Test Blade', 'battlefield')]!.attachedTo = find(t, 'Test Ogre', 'battlefield');
    const s = resolveAll(t);
    expect(on(s, 'Test Bear', 'p2').length).toBe(1);
    expect(on(s, 'Test Ogre', 'p2').length).toBe(0);
  });
});

// ---- Justice ----------------------------------------------------------------------------------------------------------------------------------------------------------

const JUSTICE = card('Test Verdict', 'Enchantment', "Whenever a red creature or spell deals damage, ~ deals that much damage to that creature's or spell's controller.", { colors: ['W'], cost: '{W}' });
const RED_ZAP = card('Test Red Zap', 'Instant', '~ deals 3 damage to target creature.', { colors: ['R'], cost: '{R}' });
const RED_SWEEP = card('Test Red Sweep', 'Instant', '~ deals 1 damage to each creature.', { colors: ['R'], cost: '{R}' });
const BLUE_ZAP = card('Test Blue Zap', 'Instant', '~ deals 3 damage to target creature.', { colors: ['U'], cost: '{U}' });
const RED_PINGER = card('Test Red Pinger', 'Creature — Goblin', '{T}: ~ deals 1 damage to target player.', { pt: ['1', '5'], colors: ['R'], cost: '{R}' });
const RED_TOTEM = card('Test Red Totem', 'Enchantment', '{0}: ~ deals 1 damage to target player.', { colors: ['R'], cost: '{R}' });

describe('CR 603.2, 603.2c, 120.1: "Whenever a red creature or spell deals damage, ~ deals that much damage to that creature\'s or spell\'s controller."', () => {
  const start = (): GameState => mpScenario({
    players: 3, defs: [JUSTICE, RED_ZAP, RED_SWEEP, BLUE_ZAP, RED_PINGER, RED_TOTEM, BEAR],
    cards: ['Mountain', 'Island'],
    zones: {
      p1: { hand: ['Test Red Zap', 'Test Red Sweep', 'Test Blue Zap'], battlefield: ['Test Verdict', 'Test Red Pinger', 'Test Red Totem', 'Test Bear', 'Mountain', 'Mountain', 'Island'] },
      p2: { battlefield: ['Test Bear', 'Test Bear'] }, p3: { battlefield: ['Test Verdict'] },
    },
  });
  const zap = (name: string): GameState => {
    const s0 = start();
    return resolveAll(cast(s0, name, 'p1', (d) => (d.kind === 'chooseTargets' ? target('object', on(s0, 'Test Bear', 'p2')[0]!) : null)));
  };
  it('is automated: damage by a red creature and damage by a red spell; the amount is the damage dealt, to the controller of its source', () => {
    expect(full(JUSTICE)).toBe(true);
    const a = JSON.stringify(JUSTICE.faces[0]!.abilities[0]);
    expect(a).toContain('"on":[{"ev":"damage","source":{"colors":["R"],"types":["Creature"]},"sourcePermanent":true},{"ev":"damage","source":{"colors":["R"],"stackKind":"spell","zone":"stack"}}]');
    expect(a).toContain('"to":{"ref":"controllerOf","object":{"ref":"event","role":"source"}},"amount":{"q":"eventAmount"}');
  });
  it('a red spell deals 3 damage: each such enchantment (of two players) deals 3 damage to the spell\'s controller', () => {
    const s = zap('Test Red Zap');
    expect(lifeOf(s, 'p1')).toBe(14);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('the negative case: a blue spell deals damage: nothing', () => {
    const s = zap('Test Blue Zap');
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('Scryfall ruling 2004-10-04: one source that deals damage to several creatures at once: the damage is added up and dealt at one time (one trigger of each enchantment, 4 damage each)', () => {
    const s0 = start();
    let s = cast(s0, 'Test Red Sweep', 'p1', () => null);
    // everyone passes once: the spell resolves, the triggers go on the stack
    for (let i = 0; i < 6 && findAll(s, 'Test Red Sweep', 'stack').length > 0; i++) s = settle(pass(s), () => null);
    expect(s.zones.stack.length).toBe(2); // one trigger of each of the two enchantments, not one for each creature dealt damage
    s = resolveAll(s);
    expect(lifeOf(s, 'p1')).toBe(12); // four creatures were dealt 1 damage: 4 damage from each enchantment
  });
  it('a red creature\'s ability deals damage: the creature is the source, its controller is dealt that much damage', () => {
    const s0 = start();
    let s = act(s0, { type: 'activate', player: 'p1', source: on(s0, 'Test Red Pinger', 'p1')[0]!, ability: 'p:0:0' });
    s = resolveAll(s, (d) => (d.kind === 'chooseTargets' ? target('player', 'p2') : null));
    expect(lifeOf(s, 'p2')).toBe(19);
    expect(lifeOf(s, 'p1')).toBe(18);
  });
  it('the negative case, CR 109.2: a red creature CARD in a hand deals damage (its own discard ability): it is no creature and no spell: nothing', () => {
    const RAIDER = card('Test Raider', 'Creature — Spirit', 'Channel — {R}, Discard this card: It deals 4 damage to target player.', { pt: ['2', '1'], colors: ['R'], cost: '{2}{R}' });
    const s0 = mpScenario({ players: 3, defs: [JUSTICE, RAIDER], cards: ['Mountain'], zones: { p1: { hand: ['Test Raider'], battlefield: ['Mountain'] }, p2: { battlefield: ['Test Verdict'] } } });
    let s = act(s0, { type: 'activate', player: 'p1', source: findAll(s0, 'Test Raider', 'hand')[0]!, ability: 'p:0:0' });
    s = resolveAll(s, (d) => (d.kind === 'chooseTargets' ? target('player', 'p2') : null));
    expect(lifeOf(s, 'p2')).toBe(16);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('the negative case: a red permanent that is not a creature deals damage: nothing (neither a creature nor a spell)', () => {
    const s0 = start();
    let s = act(s0, { type: 'activate', player: 'p1', source: on(s0, 'Test Red Totem', 'p1')[0]!, ability: 'p:0:0' });
    s = resolveAll(s, (d) => (d.kind === 'chooseTargets' ? target('player', 'p2') : null));
    expect(lifeOf(s, 'p2')).toBe(19);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
});

// ---- Brothers Yamazaki ------------------------------------------------------------------------------------------------------------------------------------------------

const TWINS = card('Twin Guards', 'Legendary Creature — Human Samurai', 'If there are exactly two permanents named Twin Guards on the battlefield, the "legend rule" doesn\'t apply to them.\nEach other creature named Twin Guards gets +2/+2 and has haste.', { pt: ['2', '1'] });

const PLAIN_LEGEND = card('Test Legend', 'Legendary Creature — Human', '', { pt: ['2', '2'] });

describe('CR 704.5j, 604.1, 201.2: "If there are exactly two permanents named Twin Guards on the battlefield, the "legend rule" doesn\'t apply to them."', () => {
  const start = (mine: number, theirs: number, hand: string[] = []): GameState =>
    mpScenario({ players: 3, defs: [TWINS, PLAIN_LEGEND], zones: { p1: { hand, battlefield: Array(mine).fill('Twin Guards') as string[] }, p2: { battlefield: Array(theirs).fill('Twin Guards') as string[] } } });
  /** p1 casts `name` from hand and everyone passes until it has resolved; a legend rule decision, if one comes, is left pending. */
  const castIt = (s0: GameState, name: string): GameState => {
    let s = cast(s0, name, 'p1', () => null);
    for (let i = 0; i < 8 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; i++) s = pass(s);
    return s;
  };
  it('is automated: the legend rule does not count the permanents of that name while exactly two of them are on the battlefield', () => {
    expect(full(TWINS)).toBe(true);
    expect(JSON.stringify(TWINS.faces[0]!.abilities[0])).toContain('"condition":{"cond":"compare","left":{"q":"count","of":{"ref":"each","filter":{"name":"Twin Guards","zone":"battlefield"}}},"op":"==","right":2},"effects":[{"s":"rule","rule":"legendRuleExempt","of":{"name":"Twin Guards"}}]');
  });
  it('one player controls exactly two: both stay (no legend rule decision), and each gives the other +2/+2', () => {
    const s = start(2, 0);
    expect(s.pending?.kind).toBe('priority');
    expect(on(s, 'Twin Guards', 'p1').length).toBe(2);
    expect(on(s, 'Twin Guards', 'p1').map((id) => [Number(getChars(s, id).power), Number(getChars(s, id).toughness)])).toEqual([[4, 3], [4, 3]]);
  });
  it('Scryfall ruling 2004-12-01: the two could be controlled by different players (each still gives the other +2/+2)', () => {
    const s = start(1, 1);
    expect(on(s, 'Twin Guards').length).toBe(2);
    expect(Number(getChars(s, on(s, 'Twin Guards', 'p2')[0]!).power)).toBe(4);
  });
  it('Scryfall ruling 2013-07-01: a third one enters: the legend rule applies; the player who controls two chooses one and the rest go to the graveyard; the other player keeps theirs', () => {
    let s = castIt(start(1, 1, ['Twin Guards']), 'Twin Guards');
    expect(s.pending?.kind).not.toBe('priority');
    expect(s.pending?.player).toBe('p1');
    expect(s.pending?.prompt).toMatch(/Legend rule/);
    const d = s.pending as { kind: string; options?: unknown[] };
    const mine = on(s, 'Twin Guards', 'p1');
    expect(mine.length).toBe(2);
    s = answer(s, (d.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: [mine[0]!] } : { kind: d.kind, ids: [mine[0]!] }) as DecisionAnswer);
    expect(on(s, 'Twin Guards', 'p1')).toEqual([mine[0]!]);
    expect(findAll(s, 'Twin Guards', 'graveyard', 'p1').length).toBe(1);
    expect(on(s, 'Twin Guards', 'p2').length).toBe(1);
  });
  it('the negative case: a second legendary permanent of another name with no such ability: the legend rule applies as always', () => {
    const s0 = mpScenario({ players: 3, defs: [TWINS, PLAIN_LEGEND], zones: { p1: { hand: ['Test Legend'], battlefield: ['Test Legend'] } } });
    const s = castIt(s0, 'Test Legend');
    expect(s.pending?.prompt).toMatch(/Legend rule/);
  });
});

// ---- Rootwater Shaman -------------------------------------------------------------------------------------------------------------------------------------------------

const SHAMAN = card('Test Shaman', 'Creature — Merfolk Shaman', 'You may cast Aura spells with enchant creature as though they had flash.', { pt: ['2', '2'] });
const CREATURE_AURA = card('Test Boon', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.');
const LAND_AURA = card('Test Growth', 'Enchantment — Aura', 'Enchant land\nEnchanted land has "{T}: Add {G}{G}."');
const PLAIN_ENCHANTMENT = card('Test Seal', 'Enchantment', '');

describe('CR 601.3b, 702.8a, 303.4a: "You may cast Aura spells with enchant creature as though they had flash."', () => {
  /** p1's hand holds the three enchantments; the state when p1 has priority in p2's upkeep (not p1's turn: only a spell with flash can be cast). */
  const inOpponentsTurn = (withShaman: boolean): GameState => {
    const s0 = mpScenario({ players: 3, defs: [SHAMAN, CREATURE_AURA, LAND_AURA, PLAIN_ENCHANTMENT, BEAR], zones: { p1: { hand: ['Test Boon', 'Test Growth', 'Test Seal'], battlefield: [...(withShaman ? ['Test Shaman'] : []), 'Test Bear'] } } });
    return until(s0, (s) => s.turn.number === 2 && s.turn.step === 'upkeep' && s.pending?.kind === 'priority' && s.pending.player === 'p1');
  };
  const castable = (s: GameState): string[] => legalActions(s, 'p1').filter((a) => a.kind === 'cast').map((a) => a.label).sort();
  it('is automated: the permission is for Aura spells whose enchant ability says "creature"', () => {
    expect(full(SHAMAN)).toBe(true);
    expect(JSON.stringify(SHAMAN.faces[0]!.abilities[0])).toContain('"action":"haveFlash","of":{"subtypes":["Aura"],"enchantsType":"Creature","stackKind":"spell","zone":"stack"}');
  });
  it('in an opponent\'s turn the Aura with enchant creature can be cast; the Aura with enchant land and the enchantment that is no Aura cannot (the negative cases)', () => {
    expect(castable(inOpponentsTurn(true))).toEqual(['Cast Test Boon']);
  });
  it('without the permission none of them can be cast then', () => {
    expect(castable(inOpponentsTurn(false))).toEqual([]);
  });
  it('the Aura cast this way resolves and is attached', () => {
    const s0 = inOpponentsTurn(true);
    const s = resolveAll(cast(s0, 'Test Boon', 'p1', (d) => (d.kind === 'chooseTargets' ? target('object', on(s0, 'Test Bear', 'p1')[0]!) : null)));
    expect(s.objects[on(s, 'Test Boon', 'p1')[0]!]!.attachedTo).toBe(on(s, 'Test Bear', 'p1')[0]!);
    expect(Number(getChars(s, on(s, 'Test Bear', 'p1')[0]!).power)).toBe(3);
  });
});

// ---- Arcbound Wanderer ------------------------------------------------------------------------------------------------------------------------------------------------

const WANDERER = card('Test Wanderer', 'Artifact Creature — Golem', 'Modular--Sunburst', { pt: ['0', '0'], cost: '{6}' });
const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '', { pt: ['1', '1'] });
const KILL = card('Test Kill', 'Instant', 'Destroy target creature.');

describe('CR 702.43a, 702.44a, 702.44c: "Modular--Sunburst": modular whose number is the number of colors of mana spent to cast it', () => {
  const start = (lands: string[]): GameState => mpScenario({
    players: 3, defs: [WANDERER, GOLEM, KILL, BEAR], cards: ['Island', 'Mountain', 'Forest'],
    zones: { p1: { hand: ['Test Wanderer', 'Test Kill'], battlefield: ['Test Golem', 'Test Bear', ...lands] } },
  });
  const entered = (lands: string[]): GameState => resolveAll(cast(start(lands), 'Test Wanderer', 'p1', () => null));
  const counters = (s: GameState, name: string): number => s.objects[on(s, name, 'p1')[0]!]!.counters['+1/+1'] ?? 0;
  it('is automated: the keyword modular with the sunburst number', () => {
    expect(full(WANDERER)).toBe(true);
    expect(JSON.stringify(WANDERER.faces[0]!.abilities[0])).toContain('"keyword":"modular","amount":{"q":"colorsSpent"}');
  });
  it('cast with mana of three colors: it enters with three +1/+1 counters', () => {
    expect(counters(entered(['Plains', 'Island', 'Mountain', 'Plains', 'Plains', 'Plains']), 'Test Wanderer')).toBe(3);
  });
  it('cast with mana of one color (the negative case): one counter', () => {
    expect(counters(entered(['Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains']), 'Test Wanderer')).toBe(1);
  });
  it('when it dies, you may put its +1/+1 counters on target artifact creature (a creature that is no artifact is no target)', () => {
    let s = entered(['Plains', 'Island', 'Mountain', 'Forest', 'Plains', 'Plains']);
    expect(counters(s, 'Test Wanderer')).toBe(4);
    const wanderer = on(s, 'Test Wanderer', 'p1')[0]!;
    s = cast(s, 'Test Kill', 'p1', (d) => (d.kind === 'chooseTargets' ? target('object', wanderer) : null));
    let asked: string[] = [];
    s = resolveAll(s, (d) => {
      if (d.kind === 'chooseTargets') { asked = [...d.objects]; return target('object', on(s, 'Test Golem', 'p1')[0]!); }
      return d.kind === 'yesNo' ? { kind: 'yesNo', yes: true } : null;
    });
    expect(asked).toEqual([on(s, 'Test Golem', 'p1')[0]!]);
    expect(counters(s, 'Test Golem')).toBe(4);
    expect(findAll(s, 'Test Wanderer', 'graveyard', 'p1').length).toBe(1);
  });
});

// ---- Goliath Hatchery -------------------------------------------------------------------------------------------------------------------------------------------------

const HATCHERY = card('Test Hatchery', 'Enchantment', 'Corrupted — At the beginning of your upkeep, if an opponent has three or more poison counters, choose a creature you control, then draw cards equal to its total toxic value.');
const TOXIC_TWO = compileCard({ name: 'Test Viper', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Snake', oracle_text: 'Toxic 2', colors: [], keywords: ['Toxic'], power: '1', toughness: '1' } as unknown as OracleCard);
const TOXIC_BOTH = compileCard({ name: 'Test Hydra', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Hydra', oracle_text: 'Toxic 2\nToxic 1', colors: [], keywords: ['Toxic'], power: '1', toughness: '1' } as unknown as OracleCard);

describe('CR 702.164b, 608.2d, 603.4: "... if an opponent has three or more poison counters, choose a creature you control, then draw cards equal to its total toxic value."', () => {
  /** p2 controls the enchantment and three creatures; p3 has `poison` poison counters. The state at the choice of p2's upkeep (turn 2), or at its draw step when nothing triggered. */
  const atUpkeep = (poison: number): GameState => {
    const s0 = mpScenario({
      players: 3, defs: [HATCHERY, TOXIC_TWO, TOXIC_BOTH, BEAR], zones: { p2: { battlefield: ['Test Hatchery', 'Test Viper', 'Test Hydra', 'Test Bear'] } },
      setup: (s) => { s.players.find((p) => p.id === 'p3')!.poison = poison; },
    });
    return until(s0, (s) => s.turn.number === 2 && ((s.pending !== null && s.pending.kind === 'chooseObjects') || s.turn.step === 'draw'));
  };
  const handAfter = (s0: GameState, name: string): number => {
    const before = s0.zones.hand['p2']!.length;
    const s = resolveAll(s0, (d) => (d.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: [on(s0, name, 'p2')[0]!] } : null));
    return s.zones.hand['p2']!.length - before;
  };
  it('is automated: the number of cards is the chosen creature\'s total toxic value', () => {
    expect(full(HATCHERY)).toBe(true);
    expect(JSON.stringify(HATCHERY.faces[0]!.abilities[0])).toContain('"count":{"q":"stat","stat":"toxic","of":{"ref":"bound","name":"chosen"}}');
  });
  it('a creature with toxic 2 is chosen (as the ability resolves, not a target): two cards', () => {
    const s0 = atUpkeep(3);
    expect(s0.pending?.kind).toBe('chooseObjects');
    expect(handAfter(s0, 'Test Viper')).toBe(2);
  });
  it('Scryfall ruling 2023-02-04: a creature with toxic 2 and toxic 1 has a total toxic value of 3: three cards', () => {
    expect(handAfter(atUpkeep(3), 'Test Hydra')).toBe(3);
  });
  it('ruling 2023-02-04: a creature without toxic may be chosen: no card', () => {
    expect(handAfter(atUpkeep(3), 'Test Bear')).toBe(0);
  });
  it('the negative case: no opponent has three poison counters: the ability does not trigger (CR 603.4)', () => {
    const s = atUpkeep(2);
    expect(s.turn.step).toBe('draw');
    expect(s.pending?.kind).toBe('priority');
  });
});
