/**
 * edh-b-19 (Commander group B, EDHREC ranks 10,001-30,000): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names, the cards' wordings, design 6.10), in four-player games. Scryfall rulings (fetched 2026-11-10): Roots of Life (2004-10-04) "It affects all opponents in a
 * multiplayer game."; Joust (2019-10-04) "The target creature you control gets +2/+1 only if it's a Knight as Joust resolves. It'll still fight if it doesn't get +2/+1." and "If
 * either target is an illegal target as Joust tries to resolve, neither creature will deal or be dealt damage."; Magnigoth Treefolk (2021-06-18) "Land types other than basic land
 * types (such as Desert) don't contribute to domain abilities."; Antagonism, Feast of Worms, Pledge of Loyalty: none.
 *
 *   CR 120.1, 102.2, 806.1            "... deals 2 damage to that player unless one of their opponents was dealt damage this turn."            (Antagonism)
 *   CR 701.21a, 109.2, 608.2c         "If that land was legendary, its controller sacrifices another land of their choice."                    (Feast of Worms)
 *   CR 614.12a, 607.2d, 205.3i        "As ~ enters, choose Island or Swamp." + "a land of the chosen type an opponent controls becomes tapped" (Roots of Life)
 *   CR 701.14a, 608.2b, 608.2c        "The creature you control gets +2/+1 until end of turn if it's a Knight. Then those creatures fight ..."  (Joust)
 *   CR 702.16a, 702.16c, 105.1, 611.3a "Enchanted creature has protection from each color among permanents you control."                        (Pledge of Loyalty)
 *   CR 702.14a, 702.14c, 305.6        "For each basic land type among lands you control, ~ has landwalk of that type."                         (Magnigoth Treefolk)
 *   CR 113.6k, 400.7a, 611.2c         "When you cast this spell, exile up to one target ... If you do, ~ gains \"When this creature leaves ...\"" (Thief of Existence; rulings
 *                                     2024-06-07: the trigger resolves before the spell; with an illegal target nothing happens and it gains no ability)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, advanceTo, answer, find, findAll, legal, pass } from '../../m3/scenario';
import { lifeOf, mpScenario } from '../../m12/rules/helpers';
import { declareAttackers, passUntil, toDeclareAttackers } from '../../m4/helpers';
import { charsOfObject } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

type Target = { kind: 'object'; id: ObjectId } | { kind: 'player'; id: PlayerId };
interface Script { targets?: Target[][]; objects?: ((options: ObjectId[], s: GameState) => ObjectId[])[]; names?: string[]; seen?: { names: string[][]; objects: { player: PlayerId; options: ObjectId[] }[] } }
/** Answer every decision that is not a priority decision: targets, object choices and option choices from the script (in order), costs paid automatically. */
function drive(s0: GameState, script: Script): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] } as unknown as DecisionAnswer);
    else if (p.kind === 'chooseObjects') { script.seen?.objects.push({ player: p.player, options: [...p.options] }); const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: pick ? pick(p.options, s) : p.options.slice(0, p.min) }); }
    else if (p.kind === 'chooseName') { script.seen?.names.push([...(p.options ?? [])]); s = answer(s, { kind: 'chooseName', name: script.names?.shift() ?? p.options![0]! } as unknown as DecisionAnswer); }
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
/** Everyone passes until the stack is empty. */
function settle(s0: GameState, script: Script = {}): GameState {
  let s = drive(s0, script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 120; guard++) s = drive(pass(s), script);
  return s;
}
/** `player` casts `name` as soon as they have priority (the players before them pass, CR 117.3d), and everything resolves. */
function cast(s0: GameState, name: string, script: Script = {}, player: PlayerId = 'p1'): GameState {
  let s = s0;
  for (let g = 0; g < 4 && s.pending?.kind === 'priority' && s.pending.player !== player; g++) s = pass(s);
  return settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), script);
}
const mine = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const toPlayer = (id: PlayerId): Target[] => [{ kind: 'player', id }];

// ---- Antagonism -------------------------------------------------------------------------------------------------------------------------------------------------

const GRUDGE = card('Test Grudge', 'Enchantment', "At the beginning of each player's end step, ~ deals 2 damage to that player unless one of their opponents was dealt damage this turn.");
const ZAP = card('Test Zap', 'Instant', '~ deals 1 damage to target player.');

describe('CR 120.1, 102.2, 806.1 (Antagonism): "~ deals 2 damage to that player unless one of their opponents was dealt damage this turn."', () => {
  const defs = [GRUDGE, ZAP];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Zap', 'Test Zap'], battlefield: ['Test Grudge'] } } });
  const endOf = (s: GameState, turn: number): GameState => settle(advanceTo(s, turn, 'end'));
  it('is automated', () => expect(full(GRUDGE)).toBe(true));
  it('nobody was dealt damage this turn: the player whose end step it is takes 2 (and only that player)', () => {
    const s = endOf(start(), 1);
    expect(lifeOf(s, 'p1')).toBe(18);
    for (const p of ['p2', 'p3', 'p4'] as const) expect(lifeOf(s, p), p).toBe(20);
  });
  it('one of that player\'s opponents was dealt damage this turn: no damage', () => {
    const s = endOf(cast(start(), 'Test Zap', { targets: [toPlayer('p3')] }), 1);
    expect(lifeOf(s, 'p3')).toBe(19);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('only that player was dealt damage (the negative case): a player is not their own opponent, they still take 2', () => {
    const s = endOf(cast(start(), 'Test Zap', { targets: [toPlayer('p1')] }), 1);
    expect(lifeOf(s, 'p1')).toBe(20 - 1 - 2);
  });
  it('the opponents are THAT player\'s, not the controller\'s: on p2\'s turn, damage to p1 (the controller, an opponent of p2) saves p2; damage to p2 alone does not', () => {
    const t2 = advanceTo(endOf(start(), 1), 2, 'main1');
    expect(t2.turn.activePlayer).toBe('p2');
    const saved = endOf(cast(t2, 'Test Zap', { targets: [toPlayer('p1')] }), 2);
    expect(lifeOf(saved, 'p2')).toBe(20);
    const hurt = endOf(cast(t2, 'Test Zap', { targets: [toPlayer('p2')] }), 2);
    expect(lifeOf(hurt, 'p2')).toBe(20 - 1 - 2);
  });
  it('damage of an earlier turn does not count ("this turn"): p3 dealt damage on turn 1, p2 takes 2 at the end of turn 2', () => {
    const s = endOf(endOf(cast(start(), 'Test Zap', { targets: [toPlayer('p3')] }), 1), 2);
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(lifeOf(s, 'p2')).toBe(18);
  });
});

// ---- Feast of Worms ---------------------------------------------------------------------------------------------------------------------------------------------

const FEAST = card('Test Feast', 'Sorcery', 'Destroy target land. If that land was legendary, its controller sacrifices another land of their choice.');
const CITADEL = card('Test Citadel', 'Legendary Land', '');
const BASTION = card('Test Bastion', 'Legendary Land', 'Indestructible');
const FIELD = card('Test Field', 'Land', '');
const MEADOW = card('Test Meadow', 'Land', '');

describe('CR 701.21a, 109.2, 608.2c (Feast of Worms): "Destroy target land. If that land was legendary, its controller sacrifices another land of their choice."', () => {
  const defs = [FEAST, CITADEL, BASTION, FIELD, MEADOW];
  const start = (p2: string[]): GameState => mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Feast'], battlefield: ['Test Field'] }, p2: { battlefield: p2 }, p3: { battlefield: ['Test Field'] } } });
  const landsOf = (s: GameState, p: PlayerId): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => s.defs[s.objects[id]!.defId]!.name).sort();
  it('is automated', () => expect(full(FEAST)).toBe(true));
  it('a legendary land: it is destroyed and ITS controller chooses and sacrifices one of their other lands (nobody else sacrifices)', () => {
    const s0 = start(['Test Citadel', 'Test Field', 'Test Meadow']);
    const seen = { names: [], objects: [] as { player: PlayerId; options: ObjectId[] }[] };
    const s = cast(s0, 'Test Feast', { targets: [[{ kind: 'object', id: find(s0, 'Test Citadel', 'battlefield', 'p2') }]], objects: [(o, g) => o.filter((id) => g.defs[g.objects[id]!.defId]!.name === 'Test Meadow')], seen });
    expect(landsOf(s, 'p2')).toEqual(['Test Field']);
    expect(seen.objects.map((x) => x.player)).toEqual(['p2']);
    expect(landsOf(s, 'p1')).toEqual(['Test Field']);
    expect(landsOf(s, 'p3')).toEqual(['Test Field']);
  });
  it('a land that was not legendary (the negative case): destroyed, nothing is sacrificed', () => {
    const s0 = start(['Test Citadel', 'Test Field', 'Test Meadow']);
    const s = cast(s0, 'Test Feast', { targets: [[{ kind: 'object', id: find(s0, 'Test Field', 'battlefield', 'p2') }]] });
    expect(landsOf(s, 'p2')).toEqual(['Test Citadel', 'Test Meadow']);
  });
  it('"another": a legendary land that was not destroyed (indestructible) is not the land sacrificed; with no other land nothing is sacrificed', () => {
    const s0 = start(['Test Bastion', 'Test Field']);
    const seen = { names: [], objects: [] as { player: PlayerId; options: ObjectId[] }[] };
    const s = cast(s0, 'Test Feast', { targets: [[{ kind: 'object', id: find(s0, 'Test Bastion', 'battlefield', 'p2') }]], seen });
    expect(landsOf(s, 'p2')).toEqual(['Test Bastion']);
    for (const d of seen.objects) expect(d.options).not.toContain(find(s0, 'Test Bastion', 'battlefield', 'p2'));
    const a0 = start(['Test Bastion']);
    const a = cast(a0, 'Test Feast', { targets: [[{ kind: 'object', id: find(a0, 'Test Bastion', 'battlefield', 'p2') }]] });
    expect(landsOf(a, 'p2')).toEqual(['Test Bastion']);
  });
});

// ---- Roots of Life ----------------------------------------------------------------------------------------------------------------------------------------------

const ROOTS = card('Test Roots', 'Enchantment', 'As ~ enters, choose Island or Swamp.\nWhenever a land of the chosen type an opponent controls becomes tapped, you gain 1 life.');

describe('CR 614.12a, 607.2d, 205.3i (Roots of Life): "As ~ enters, choose Island or Swamp." and "Whenever a land of the chosen type an opponent controls becomes tapped, you gain 1 life."', () => {
  const zones = { p1: { hand: ['Test Roots'], battlefield: ['Swamp'] }, p2: { battlefield: ['Swamp', 'Island'] }, p3: { battlefield: ['Swamp'] } };
  const entered = (pick: string): { s: GameState; offered: string[][] } => {
    const seen = { names: [] as string[][], objects: [] };
    const s0 = mpScenario({ players: 4, cards: ['Swamp', 'Island'], defs: [ROOTS], zones });
    const s = cast(s0, 'Test Roots', { names: [pick], seen });
    return { s, offered: seen.names };
  };
  /** `who` taps their land `name` for mana (with priority at once, or as soon as they get it); the trigger, if any, resolves. */
  const tapLand = (s0: GameState, who: PlayerId, name: string): GameState => {
    let s = s0;
    for (let g = 0; g < 8 && s.pending?.player !== who; g++) s = pass(s);
    const id = find(s, name, 'battlefield', who);
    const a = legal(s, who, 'activate').find((x) => (x.action as { source?: ObjectId }).source === id);
    if (a === undefined) throw new Error(`${who} cannot tap ${name}`);
    return settle(act(s, a.action));
  };
  it('is automated', () => expect(full(ROOTS)).toBe(true));
  it('the choice offers exactly Island and Swamp', () => {
    const { offered } = entered('Swamp');
    expect(offered.map((o) => o.map((l) => l.toLowerCase()).sort())).toEqual([['island', 'swamp']]);
  });
  it('Swamp chosen: any opponent tapping a Swamp gains you 1 life (ruling: all opponents); an Island does not, nor does your own Swamp (the negative cases)', () => {
    let { s } = entered('Swamp');
    s = tapLand(s, 'p1', 'Swamp');
    expect(lifeOf(s, 'p1')).toBe(20);
    s = tapLand(s, 'p2', 'Island');
    expect(lifeOf(s, 'p1')).toBe(20);
    s = tapLand(s, 'p2', 'Swamp');
    expect(lifeOf(s, 'p1')).toBe(21);
    s = tapLand(s, 'p3', 'Swamp');
    expect(lifeOf(s, 'p1')).toBe(22);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('Island chosen: the Swamps gain nothing, the Island does', () => {
    let { s } = entered('Island');
    s = tapLand(s, 'p2', 'Swamp');
    expect(lifeOf(s, 'p1')).toBe(20);
    s = tapLand(s, 'p2', 'Island');
    expect(lifeOf(s, 'p1')).toBe(21);
  });
});

// ---- Joust ------------------------------------------------------------------------------------------------------------------------------------------------------

const TILT = card('Test Tilt', 'Sorcery', "Choose target creature you control and target creature you don't control. The creature you control gets +2/+1 until end of turn if it's a Knight. Then those creatures fight each other.");
const KNIGHT = card('Test Knight', 'Creature — Human Knight', '', { pt: ['2', '2'] });
const SQUIRE = card('Test Squire', 'Creature — Human Soldier', '', { pt: ['2', '2'] });
const OGRE = card('Test Ogre', 'Creature — Ogre', '', { pt: ['2', '4'] });
const OGRE_KNIGHT = card('Test Ogre Knight', 'Creature — Ogre Knight', '', { pt: ['2', '4'] });

describe('CR 701.14a, 608.2c (Joust): "The creature you control gets +2/+1 until end of turn if it\'s a Knight. Then those creatures fight each other."', () => {
  const defs = [TILT, KNIGHT, SQUIRE, OGRE, OGRE_KNIGHT];
  const run = (my: string, theirs: string): { s: GameState; me: ObjectId; them: ObjectId } => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Tilt'], battlefield: [my] }, p2: { battlefield: [theirs] } } });
    const me = find(s0, my, 'battlefield', 'p1');
    const them = find(s0, theirs, 'battlefield', 'p2');
    return { s: cast(s0, 'Test Tilt', { targets: [[{ kind: 'object', id: me }], [{ kind: 'object', id: them }]] }), me, them };
  };
  const onField = (s: GameState, id: ObjectId): boolean => s.zones.battlefield.includes(id);
  it('is automated', () => expect(full(TILT)).toBe(true));
  it('a Knight of yours gets +2/+1 before the fight: 4/3 against a 2/4, it kills the 2/4 and survives 2 damage', () => {
    const { s, me, them } = run('Test Knight', 'Test Ogre');
    expect(onField(s, them)).toBe(false);
    expect(onField(s, me)).toBe(true);
    expect([charsOfObject(s, s.objects[me]!).power, charsOfObject(s, s.objects[me]!).toughness]).toEqual(['4', '3']);
    expect(s.objects[me]!.damage).toBe(2);
  });
  it('a creature of yours that is no Knight gets nothing but still fights (ruling 2019-10-04): the 2/2 dies, the 2/4 survives with 2 damage', () => {
    const { s, me, them } = run('Test Squire', 'Test Ogre');
    expect(onField(s, me)).toBe(false);
    expect(onField(s, them)).toBe(true);
    expect(s.objects[them]!.damage).toBe(2);
  });
  it('"it" is the creature you control, not the other target (the negative case): the other creature being a Knight gives your non-Knight nothing', () => {
    const { s, me, them } = run('Test Squire', 'Test Ogre Knight');
    expect(onField(s, me)).toBe(false);
    expect(onField(s, them)).toBe(true);
    expect(charsOfObject(s, s.objects[them]!).power).toBe('2');
  });
});

// ---- Pledge of Loyalty ------------------------------------------------------------------------------------------------------------------------------------------

const OATH = card('Test Oath', 'Enchantment — Aura', "Enchant creature\nEnchanted creature has protection from each color among permanents you control. This effect doesn't remove ~.", { colors: ['W'] });
const HALO = card('Test Halo', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.', { colors: ['W'] });
const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '', { pt: ['2', '2'] });
const G_BEAST = card('Test Green Beast', 'Creature — Beast', '', { pt: ['1', '1'], colors: ['G'] });
const U_DRAKE = card('Test Blue Drake', 'Creature — Drake', '', { pt: ['1', '1'], colors: ['U'] });
const R_IMP = card('Test Red Imp', 'Creature — Imp', '', { pt: ['1', '1'], colors: ['R'] });

describe('CR 702.16a, 702.16c, 105.1, 611.3a (Pledge of Loyalty): "Enchanted creature has protection from each color among permanents you control. This effect doesn\'t remove ~."', () => {
  const defs = [OATH, GOLEM, G_BEAST, U_DRAKE, R_IMP];
  const start = (p1: string[], hand: string[] = []): { s: GameState; golem: ObjectId } => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Oath', ...hand], battlefield: ['Test Golem', ...p1] }, p2: { battlefield: ['Test Red Imp'] } } });
    const golem = find(s0, 'Test Golem', 'battlefield', 'p1');
    return { s: cast(s0, 'Test Oath', { targets: [[{ kind: 'object', id: golem }]] }), golem };
  };
  /** The colors the creature has protection from (the layer 6 change protectionFromColorsAmong of edh-e-61, here with protectionKeepsAttached). */
  const protections = (s: GameState, id: ObjectId): string[] => charsOfObject(s, s.objects[id]!).keywords.filter((k) => k.keyword === 'protection').map((k) => String(k.quality)).sort();
  it('is automated', () => expect(full(OATH)).toBe(true));
  it('one protection per color among YOUR permanents (the white Aura itself and a green creature); an opponent\'s red permanent and the colorless creature add none', () => {
    const { s, golem } = start(['Test Green Beast']);
    expect(protections(s, golem)).toEqual(['color:G', 'color:W']);
  });
  it('the white Aura stays on the creature it gives protection from white to ("This effect doesn\'t remove ~", CR 702.16c)', () => {
    const { s, golem } = start([]);
    const aura = mine(s, 'Test Oath', 'p1')[0]!;
    expect(s.objects[aura]!.attachedTo).toBe(golem);
    expect(protections(s, golem)).toEqual(['color:W']);
  });
  it('another white Aura on the same creature is put into its owner\'s graveyard (CR 702.16c, 704.5m); only the Aura that gives the protection stays', () => {
    const s0 = mpScenario({ players: 4, defs: [...defs, HALO], zones: { p1: { hand: ['Test Halo', 'Test Oath'], battlefield: ['Test Golem'] } } });
    const golem = find(s0, 'Test Golem', 'battlefield', 'p1');
    let s = cast(s0, 'Test Halo', { targets: [[{ kind: 'object', id: golem }]] });
    expect(mine(s, 'Test Halo', 'p1')).toHaveLength(1);
    s = cast(s, 'Test Oath', { targets: [[{ kind: 'object', id: golem }]] });
    s = settle(pass(s));
    expect(mine(s, 'Test Halo', 'p1')).toEqual([]);
    expect(s.objects[mine(s, 'Test Oath', 'p1')[0]!]!.attachedTo).toBe(golem);
  });
  it('"you" is the Aura\'s controller: on an opponent\'s creature the colors are those of YOUR permanents (white Aura, green creature), not of its controller\'s (red)', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Oath'], battlefield: ['Test Green Beast'] }, p2: { battlefield: ['Test Golem', 'Test Red Imp'] } } });
    const golem = find(s0, 'Test Golem', 'battlefield', 'p2');
    const s = cast(s0, 'Test Oath', { targets: [[{ kind: 'object', id: golem }]] });
    expect(protections(s, golem)).toEqual(['color:G', 'color:W']);
  });
  it('not locked in (CR 611.3a): a blue permanent that comes under your control later adds protection from blue', () => {
    const { s: s1, golem } = start([], ['Test Blue Drake']);
    expect(protections(s1, golem)).toEqual(['color:W']);
    const s = cast(s1, 'Test Blue Drake');
    expect(protections(s, golem)).toEqual(['color:U', 'color:W']);
  });
});

// ---- Magnigoth Treefolk -----------------------------------------------------------------------------------------------------------------------------------------

const TREE = card('Test Elder Tree', 'Creature — Treefolk', 'For each basic land type among lands you control, ~ has landwalk of that type.', { pt: ['2', '6'] });
const DUNES = card('Test Dunes', 'Land — Desert', '');
const GUARD = card('Test Guard', 'Creature — Human', '', { pt: ['2', '2'] });

describe('CR 702.14a, 702.14c, 305.6 (Magnigoth Treefolk): "For each basic land type among lands you control, ~ has landwalk of that type."', () => {
  const defs = [TREE, DUNES, GUARD];
  const start = (p1: string[], p2: string[]): { s: GameState; tree: ObjectId; guard: ObjectId } => {
    const s = mpScenario({ players: 4, cards: ['Forest', 'Island', 'Swamp'], defs, zones: { p1: { battlefield: ['Test Elder Tree', ...p1] }, p2: { battlefield: ['Test Guard', ...p2] } } });
    return { s, tree: find(s, 'Test Elder Tree', 'battlefield', 'p1'), guard: find(s, 'Test Guard', 'battlefield', 'p2') };
  };
  const walks = (s: GameState, id: ObjectId): string[] => charsOfObject(s, s.objects[id]!).keywords.filter((k) => k.keyword === 'landwalk').map((k) => String(k.quality)).sort();
  /** Attack p2 with `attacker` and report whether `blocker` is offered as a possible blocker of it (CR 509.1a-b). */
  const canBlock = (s0: GameState, attacker: ObjectId, blocker: ObjectId): boolean => {
    let s = declareAttackers(toDeclareAttackers(s0), [[attacker, 'p2']]);
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers' || x.turn.step === 'combatDamage', 'blockers', 10);
    return s.pending?.kind === 'declareBlockers' && s.pending.candidates.some((c) => c.id === blocker && c.attackers.length > 0);
  };
  it('is automated', () => expect(full(TREE)).toBe(true));
  it('one landwalk per basic land type among YOUR lands: two Forests and an Island give forestwalk and islandwalk; a Desert adds none (ruling), an opponent\'s Swamp adds none', () => {
    const { s, tree } = start(['Forest', 'Forest', 'Island', 'Test Dunes'], ['Swamp']);
    expect(walks(s, tree)).toEqual(['forest', 'island']);
  });
  it('with no land of a basic land type (the negative case): no landwalk at all', () => {
    const { s, tree } = start(['Test Dunes'], ['Forest']);
    expect(walks(s, tree)).toEqual([]);
  });
  it('it can\'t be blocked while the defending player controls a land of one of those types (CR 702.14c), and can be when they control none', () => {
    const a = start(['Forest'], ['Forest']);
    expect(canBlock(a.s, a.tree, a.guard)).toBe(false);
    const b = start(['Forest'], ['Island']);
    expect(canBlock(b.s, b.tree, b.guard)).toBe(true);
  });
});

// ---- Thief of Existence -----------------------------------------------------------------------------------------------------------------------------------------

const TAKER = card('Test Taker', 'Creature — Eldrazi', 'When you cast this spell, exile up to one target noncreature, nonland permanent an opponent controls with mana value 4 or less. If you do, ~ gains "When this creature leaves the battlefield, target opponent draws a card."', { pt: ['2', '2'] });
const TRINKET = card('Test Trinket', 'Artifact', '', { cost: '{2}' });
const SWEEP = card('Test Sweep', 'Sorcery', 'Destroy all creatures.');

describe('CR 113.6k, 400.7a, 611.2c (Thief of Existence): "When you cast this spell, exile up to one target ... If you do, ~ gains \"When this creature leaves the battlefield, target opponent draws a card.\""', () => {
  const defs = [TAKER, TRINKET, SWEEP];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Taker', 'Test Sweep'] }, p2: { battlefield: ['Test Trinket'] } } });
  const gained = (s: GameState, id: ObjectId): number => charsOfObject(s, s.objects[id]!).abilities.filter((a) => a.def.kind === 'triggered' && a.def.trigger.on.some((e) => e.ev === 'zoneChange' && e.from === 'battlefield')).length;
  it('is automated', () => expect(full(TAKER)).toBe(true));
  it('the trigger resolves while the spell is on the stack: the permanent is exiled, and the creature the spell becomes has the gained ability (CR 400.7a); when it leaves, the opponent draws', () => {
    const s0 = start();
    const trinket = find(s0, 'Test Trinket', 'battlefield', 'p2');
    let s = cast(s0, 'Test Taker', { targets: [[{ kind: 'object', id: trinket }]] });
    expect(s.zones.battlefield).not.toContain(trinket);
    expect(s.zones.exile.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Trinket')).toBe(true);
    const taker = mine(s, 'Test Taker', 'p1')[0]!;
    expect(gained(s, taker)).toBe(1);
    const before = s.zones.hand.p3!.length;
    s = cast(s, 'Test Sweep', { targets: [toPlayer('p3')] });
    expect(mine(s, 'Test Taker', 'p1')).toEqual([]);
    expect(s.zones.hand.p3!.length).toBe(before + 1);
  });
  it('"up to one" with no target (the negative case): nothing is exiled, so the creature gains nothing and nobody draws when it leaves', () => {
    const s0 = start();
    let s = cast(s0, 'Test Taker', { targets: [[]] });
    expect(mine(s, 'Test Trinket', 'p2')).toHaveLength(1);
    const taker = mine(s, 'Test Taker', 'p1')[0]!;
    expect(gained(s, taker)).toBe(0);
    const hands = (['p2', 'p3', 'p4'] as const).map((p) => s.zones.hand[p]!.length);
    s = cast(s, 'Test Sweep');
    expect((['p2', 'p3', 'p4'] as const).map((p) => s.zones.hand[p]!.length)).toEqual(hands);
  });
});
