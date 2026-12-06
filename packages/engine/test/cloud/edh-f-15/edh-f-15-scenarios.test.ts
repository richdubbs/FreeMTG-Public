/**
 * Group F, round edh-f-15: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler, in
 * 4-player games (Alice, p1, is the active player of turn 1). Each group has its negative cases. CR cites are from memory (unverified).
 *
 *   CR 608.2d, 101.4, 404.1   "For each player, choose friend or foe. Each friend returns a creature card from their graveyard to their hand. Each foe sacrifices a creature of
 *                             their choice." (Virtus's Maneuver)
 *   CR 702.48a-c, 110.1, 700.4 "Rat offering"; "Whenever a permanent is put into an opponent's graveyard, that player loses 1 life." (Patron of the Nezumi)
 *   CR 608.2d, 101.4, 205.3m  "each player chooses a creature type and returns any number of cards of that type from their graveyard to their hand" (Grave Sifter)
 *   CR 608.2d, 101.4, 406.1   "Each player may exile any number of cards from their graveyard. Then each player loses 1 life for each card in their graveyard." (Grave Consequences)
 */
import { describe, expect, it } from 'vitest';
import { card, find, full } from '../r4-cost/support';
import type { GameState } from '../../../src/index';
import { act as mpAct, answer, mpScenario } from '../../m12/rules/helpers';
import { labels, scenario } from '../../m3/scenario';
import { advanceTo as advanceToStep } from '../../m5/helpers';
import { synthetic } from '../../m6/costs/support';

type Roles = Record<string, 'friend' | 'foe'>;
/** Resolve a four-player stack: each "choose friend or foe" prompt (it names the player it is for) is answered from `roles`; a choice of objects takes what `pick` says (the last option otherwise). */
function resolve(s0: GameState, roles: Roles, pick?: (s: GameState, options: string[]) => string[]): GameState {
  let s = s0;
  for (let i = 0; i < 300 && (s.zones.stack.length > 0 || (s.pending != null && s.pending.kind !== 'priority')); i++) {
    const p = s.pending!;
    if (p.kind === 'priority') { s = mpAct(s, { type: 'pass', player: p.player }); continue; }
    if (p.kind === 'chooseOption') {
      const who = Object.keys(roles).find((n) => p.prompt.includes(`(for ${n})`));
      const want = who === undefined ? undefined : roles[who];
      s = answer(s, { kind: 'chooseOption', ids: [(p.options.find((o) => o.label === want) ?? p.options[0]!).id] });
      continue;
    }
    if (p.kind === 'chooseObjects') { s = answer(s, { kind: 'chooseObjects', ids: pick !== undefined ? pick(s, p.options) : p.options.slice(-Math.max(p.min, 1)) }); continue; }
    if (p.kind === 'yesNo') { s = answer(s, { kind: 'yesNo', yes: true }); continue; }
    if (p.kind === 'order') { s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) }); continue; }
    throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
const named = (s: GameState, zone: 'hand' | 'graveyard', p: string, name: string): number => s.zones[zone][p]!.filter((id) => s.objects[id]!.defId === name).length;
const onBf = (s: GameState, p: string, name: string): number => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name && s.objects[id]!.controller === p).length;

describe('CR 608.2d, 101.4, 404.1: "Each friend returns a creature card from their graveyard to their hand." (Virtus\'s Maneuver, eff.edhf15.eachFriend.returnsCard.graveyard.hand)', () => {
  const MANEUVER = card('Test Maneuver', 'Sorcery', 'For each player, choose friend or foe. Each friend returns a creature card from their graveyard to their hand. Each foe sacrifices a creature of their choice.', '{0}');
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{1}', ['2', '2']);
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{3}', ['4', '4']);
  const TRINKET = card('Test Trinket', 'Artifact', '', '{1}');
  const defs = [MANEUVER, BEAR, OGRE, TRINKET];
  const board = (): GameState => mpScenario({ defs, zones: {
    p1: { hand: ['Test Maneuver'], graveyard: ['Test Bear', 'Test Ogre'], battlefield: ['Test Bear'] },
    p2: { graveyard: ['Test Ogre'], battlefield: ['Test Bear'] },
    p3: { graveyard: ['Test Trinket'], battlefield: ['Test Ogre'] },
    p4: { graveyard: ['Test Bear'], battlefield: ['Test Bear'] },
  } });
  const play = (roles: Roles, pick?: (s: GameState, o: string[]) => string[]): GameState => { const s0 = board(); return resolve(mpAct(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Maneuver', 'hand', 'p1') }), roles, pick); };
  it('is full, each friend choosing among the cards of their own graveyard', () => {
    expect(full(MANEUVER)).toBe(true);
    expect(JSON.stringify(MANEUVER.faces)).toContain('"perPlayer":{"ref":"chose","link":"friendOrFoe","value":"friend"},"from":{"ref":"each","filter":{"anyOf":[{"types":["Creature"]}],"zone":"graveyard","owner":{"ref":"iterating"},"isCard":true}}');
  });
  it('each friend returns a creature card of their choice from their own graveyard to their own hand; each foe sacrifices a creature; a friend sacrifices nothing', () => {
    const ogre = (s: GameState, o: string[]): string[] => [o.find((id) => s.objects[id]!.defId === 'Test Ogre') ?? o[0]!];
    const s = play({ Alice: 'friend', Bob: 'friend', Carol: 'foe', Dan: 'foe' }, ogre);
    expect([named(s, 'hand', 'p1', 'Test Ogre'), named(s, 'graveyard', 'p1', 'Test Bear'), named(s, 'graveyard', 'p1', 'Test Ogre')], 'Alice chose the Ogre, the Bear stays').toEqual([1, 1, 0]);
    expect([named(s, 'hand', 'p2', 'Test Ogre'), named(s, 'graveyard', 'p2', 'Test Ogre')]).toEqual([1, 0]);
    expect([onBf(s, 'p1', 'Test Bear'), onBf(s, 'p2', 'Test Bear')], 'friends keep their creatures').toEqual([1, 1]);
    expect([onBf(s, 'p3', 'Test Ogre'), onBf(s, 'p4', 'Test Bear')], 'foes sacrificed theirs').toEqual([0, 0]);
    expect(named(s, 'hand', 'p4', 'Test Bear'), 'a foe returns nothing').toBe(0);
  });
  it('negative: a friend with no creature card in their graveyard returns nothing (an artifact card stays); a foe returns nothing; nobody takes a card from another graveyard', () => {
    const s = play({ Alice: 'foe', Bob: 'foe', Carol: 'friend', Dan: 'friend' });
    expect([named(s, 'graveyard', 'p3', 'Test Trinket'), s.zones.hand['p3']!.filter((id) => s.objects[id]!.defId.startsWith('Test')).length]).toEqual([1, 0]);
    expect(named(s, 'hand', 'p4', 'Test Bear')).toBe(1);
    expect([named(s, 'hand', 'p1', 'Test Bear') + named(s, 'hand', 'p1', 'Test Ogre'), named(s, 'hand', 'p2', 'Test Ogre')], 'the foes Alice and Bob return nothing').toEqual([0, 0]);
    expect([onBf(s, 'p1', 'Test Bear'), onBf(s, 'p2', 'Test Bear'), onBf(s, 'p3', 'Test Ogre'), onBf(s, 'p4', 'Test Bear')]).toEqual([0, 0, 1, 1]);
  });
});

describe('CR 608.2d, 101.4, 406.1: "Each player may exile any number of cards from their graveyard. Then each player loses 1 life for each card in their graveyard." (Grave Consequences, eff.edhf15.eachPlayer.mayExileAny.graveyard)', () => {
  const TOLL = card('Test Toll', 'Instant', 'Each player may exile any number of cards from their graveyard. Then each player loses 1 life for each card in their graveyard.\nDraw a card.', '{0}');
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{1}', ['2', '2']);
  const board = (): GameState => mpScenario({ defs: [TOLL, BEAR], zones: {
    p1: { hand: ['Test Toll'], graveyard: ['Test Bear', 'Test Bear'] },
    p2: { graveyard: ['Test Bear', 'Test Bear', 'Test Bear'] },
    p3: { graveyard: ['Test Bear'] },
    p4: {},
  } });
  const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
  const play = (pick: (s: GameState, o: string[]) => string[]): [GameState, GameState] => { const s0 = board(); return [s0, resolve(mpAct(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Toll', 'hand', 'p1') }), {}, pick)]; };
  it('is full', () => expect(full(TOLL)).toBe(true));
  it('each player chooses among their own cards: Alice exiles both, Bob one of three, Carol none; each then loses 1 life for each card left (Test Toll itself is still on the stack)', () => {
    const [s0, s] = play((t, o) => { const owner = t.objects[o[0]!]!.owner; return owner === 'p1' ? o : owner === 'p2' ? o.slice(0, 1) : []; });
    expect(['p1', 'p2', 'p3', 'p4'].map((p) => s.zones.graveyard[p]!.filter((id) => s.objects[id]!.defId === 'Test Bear').length)).toEqual([0, 2, 1, 0]);
    expect(['p1', 'p2', 'p3', 'p4'].map((p) => lifeOf(s0, p) - lifeOf(s, p))).toEqual([0, 2, 1, 0]);
    expect(Object.values(s.objects).filter((o) => o.defId === 'Test Bear' && o.zone === 'exile').map((o) => o.owner).sort()).toEqual(['p1', 'p1', 'p2']);
  });
  it('negative: nobody exiles anything (it is a "may"): every card stays and counts; no player is offered another player\'s cards', () => {
    const offered: string[][] = [];
    const [s0, s] = play((t, o) => { offered.push([...new Set(o.map((id) => t.objects[id]!.owner))]); return []; });
    expect(offered.every((owners) => owners.length === 1)).toBe(true);
    expect(['p1', 'p2', 'p3', 'p4'].map((p) => lifeOf(s0, p) - lifeOf(s, p))).toEqual([2, 3, 1, 0]);
  });
});

describe('CR 702.48a-c, 110.1, 700.4: "Rat offering"; "Whenever a permanent is put into an opponent\'s graveyard, that player loses 1 life." (Patron of the Nezumi)', () => {
  const PATRON = card('Test Rat Patron', 'Legendary Creature — Spirit', "Whenever a permanent is put into an opponent's graveyard, that player loses 1 life.", '{0}', ['6', '6']);
  const RUIN = card('Test Ruin', 'Instant', 'Destroy target permanent.', '{0}');
  const SWARM = card('Test Swarm', 'Instant', 'Target opponent creates a 1/1 black Rat creature token.', '{0}');
  const TRINKET = card('Test Trinket', 'Artifact', '', '{1}');
  const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
  const castAt = (s0: GameState, name: string, target: { kind: 'object' | 'player'; id: string }): GameState => {
    let s = mpAct(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [target as never] });
    return resolve(s, {});
  };
  it('the trigger is full and reads the owner of the permanent', () => {
    expect(full(PATRON)).toBe(true);
    expect(JSON.stringify(PATRON.faces)).toContain('{"ev":"zoneChange","subject":{"owner":"opponent"},"from":"battlefield","to":"graveyard"}');
  });
  it("an opponent's destroyed artifact: that player loses 1 life; the other opponents lose none", () => {
    const s0 = mpScenario({ defs: [PATRON, RUIN, TRINKET], zones: { p1: { hand: ['Test Ruin'], battlefield: ['Test Rat Patron'] }, p2: { battlefield: ['Test Trinket'] } } });
    const s = castAt(s0, 'Test Ruin', { kind: 'object', id: find(s0, 'Test Trinket', 'battlefield', 'p2') });
    expect(['p1', 'p2', 'p3'].map((p) => lifeOf(s0, p) - lifeOf(s, p))).toEqual([0, 1, 0]);
  });
  it("negative: your own permanent put into your graveyard does not trigger it; a card put there from a hand or the stack (the spell itself) does not", () => {
    const s0 = mpScenario({ defs: [PATRON, RUIN, TRINKET], zones: { p1: { hand: ['Test Ruin'], battlefield: ['Test Rat Patron', 'Test Trinket'] } } });
    const s = castAt(s0, 'Test Ruin', { kind: 'object', id: find(s0, 'Test Trinket', 'battlefield', 'p1') });
    expect(['p1', 'p2', 'p3', 'p4'].map((p) => lifeOf(s0, p) - lifeOf(s, p))).toEqual([0, 0, 0, 0]);
  });
  it("an opponent's token that is destroyed is a permanent put into that opponent's graveyard (CR 111.7): that player loses 1 life", () => {
    const s0 = mpScenario({ defs: [PATRON, RUIN, SWARM], zones: { p1: { hand: ['Test Swarm', 'Test Ruin'], battlefield: ['Test Rat Patron'] } } });
    let s = castAt(s0, 'Test Swarm', { kind: 'player', id: 'p3' });
    const token = s.zones.battlefield.find((id) => s.objects[id]!.controller === 'p3')!;
    const before = lifeOf(s, 'p3');
    s = castAt(s, 'Test Ruin', { kind: 'object', id: token });
    expect(before - lifeOf(s, 'p3')).toBe(1);
  });
  describe('Rat offering', () => {
    const OFFER = synthetic('Test Offered Patron', 'Legendary Creature — Spirit', '{5}{B}{B}', 'Rat offering', { power: '6', toughness: '6' });
    const RAT = synthetic('Test Rat', 'Creature — Rat', '{1}{B}', '', { power: '1', toughness: '1' });
    const CUB = synthetic('Test Bear Cub', 'Creature — Bear', '{1}{B}', '', { power: '2', toughness: '2' });
    const board = (battlefield: string[]): GameState => scenario(['Swamp'], { defs: [OFFER, RAT, CUB], p1: { hand: ['Test Offered Patron'], battlefield: [...battlefield, ...Array(5).fill('Swamp')] } });
    it('is the offering keyword with the Rat quality, offered at instant speed with a Rat to sacrifice', () => {
      expect(full(OFFER)).toBe(true);
      expect(JSON.stringify(OFFER.faces)).toContain('"quality":"Rat"');
      expect(labels(advanceToStep(board(['Test Rat']), 1, 'beginCombat'), 'p1')).toContain('Cast Test Offered Patron (offering)');
    });
    it('negative: a creature that is no Rat cannot be sacrificed for it; with no Rat there is no offering cast', () => {
      expect(labels(advanceToStep(board(['Test Bear Cub']), 1, 'beginCombat'), 'p1')).not.toContain('Cast Test Offered Patron (offering)');
      expect(labels(advanceToStep(board([]), 1, 'beginCombat'), 'p1')).not.toContain('Cast Test Offered Patron (offering)');
    });
  });
});

describe('CR 608.2d, 101.4, 205.3m: "each player chooses a creature type and returns any number of cards of that type from their graveyard to their hand" (Grave Sifter)', () => {
  const SIFT = card('Test Sifter', 'Sorcery', 'Each player chooses a creature type and returns any number of cards of that type from their graveyard to their hand.', '{0}');
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{1}', ['2', '2']);
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{3}', ['4', '4']);
  const TRINKET = card('Test Trinket', 'Artifact', '', '{1}');
  const board = (): GameState => mpScenario({ defs: [SIFT, BEAR, OGRE, TRINKET], zones: {
    p1: { hand: ['Test Sifter'], graveyard: ['Test Bear', 'Test Bear', 'Test Ogre', 'Test Trinket'] },
    p2: { graveyard: ['Test Bear', 'Test Ogre'] },
    p3: { graveyard: ['Test Ogre'] },
    p4: { graveyard: ['Test Bear'] },
  } });
  /** Each player names the creature type `types` gives them; a choice of cards takes every card offered unless `keep` says otherwise. */
  function run(types: Record<string, string>, keep?: (s: GameState, o: string[]) => string[]): { s0: GameState; s: GameState; offered: Record<string, string[]> } {
    const s0 = board();
    const offered: Record<string, string[]> = {};
    let s = mpAct(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Sifter', 'hand', 'p1') });
    for (let i = 0; i < 300 && (s.zones.stack.length > 0 || (s.pending != null && s.pending.kind !== 'priority')); i++) {
      const p = s.pending!;
      if (p.kind === 'priority') { s = mpAct(s, { type: 'pass', player: p.player }); continue; }
      if (p.kind === 'chooseObjects') { offered[p.player] = p.options.map((id) => s.objects[id]!.defId); s = answer(s, { kind: 'chooseObjects', ids: keep !== undefined ? keep(s, p.options) : p.options }); continue; }
      if (p.kind === 'chooseOption') { s = answer(s, { kind: 'chooseOption', ids: [(p.options.find((o) => o.label === types[p.player] || o.id === types[p.player]) ?? p.options[0]!).id] }); continue; }
      s = answer(s, { kind: p.kind, value: types[p.player], text: types[p.player], name: types[p.player] } as never);
    }
    return { s0, s, offered };
  }
  it('is full: one type for each player, then each player\'s own cards of the type their owner chose', () => {
    expect(full(SIFT)).toBe(true);
    expect(JSON.stringify(SIFT.faces)).toContain('"creatureTypeChosenByOwner":"siftedType"');
  });
  it('each player is offered only the cards of their own graveyard that have the type they chose, and returns the ones they take', () => {
    const { s, offered } = run({ p1: 'Bear', p2: 'Ogre', p3: 'Ogre', p4: 'Ogre' });
    expect(offered['p1']).toEqual(['Test Bear', 'Test Bear']);
    expect(offered['p2']).toEqual(['Test Ogre']);
    expect(offered['p3']).toEqual(['Test Ogre']);
    expect(offered['p4'] ?? []).toEqual([]); // Dan chose Ogre and has only a Bear
    expect([named(s, 'hand', 'p1', 'Test Bear'), named(s, 'graveyard', 'p1', 'Test Ogre'), named(s, 'graveyard', 'p1', 'Test Trinket')]).toEqual([2, 1, 1]);
    expect([named(s, 'hand', 'p2', 'Test Ogre'), named(s, 'graveyard', 'p2', 'Test Bear')]).toEqual([1, 1]);
    expect(named(s, 'hand', 'p3', 'Test Ogre')).toBe(1);
    expect([named(s, 'hand', 'p4', 'Test Bear'), named(s, 'graveyard', 'p4', 'Test Bear')]).toEqual([0, 1]);
  });
  it('negative: "any number" may be none or some; a type chosen by another player does not open your graveyard to it', () => {
    const { s, offered } = run({ p1: 'Bear', p2: 'Bear', p3: 'Bear', p4: 'Ogre' }, (t, o) => (t.objects[o[0]!]!.owner === 'p1' ? o.slice(0, 1) : []));
    expect([named(s, 'hand', 'p1', 'Test Bear'), named(s, 'graveyard', 'p1', 'Test Bear')]).toEqual([1, 1]);
    expect(named(s, 'hand', 'p2', 'Test Bear'), 'Bob took none').toBe(0);
    expect(offered['p3'] ?? [], 'Carol chose Bear and has only an Ogre').toEqual([]);
    expect(offered['p4'] ?? [], 'Dan chose Ogre and has only a Bear, though three players chose Bear').toEqual([]);
  });
});
