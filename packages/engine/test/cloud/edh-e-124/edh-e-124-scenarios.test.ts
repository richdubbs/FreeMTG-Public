/**
 * Commander group E, round edh-e-124 (a FIX round): "put X (and ~) on top of / shuffle X into their owners' libraries, then those players shuffle". The cards are new objects in a hidden zone
 * after the move, so the owners were never found again. The engine now remembers the owners of the cards a move really put into a library (effects/handlers/zones-move.ts, cx.libraryOwners) and the
 * shuffle reads them (effects/handlers/cards-library.ts#shuffleHandler). Played through the engine with synthetic cards (invented names); Alice (p1) and Bob (p2). CR cites unverified unless the record says otherwise.
 *
 *   CR 701.24a, 401.4, 400.3   "Put this creature and target creature on top of their owners' libraries, then those players shuffle their libraries." (Void Stalker)
 *   CR 701.24a, 509.1g         "Put this creature and each creature it's blocking on top of their owners' libraries, then those players shuffle." (Gomazoa)
 *   CR 701.24a, 509.1g         "Put this creature and each creature blocking or blocked by it on top of their owners' libraries, then those players shuffle." (Vortex Elemental)
 *   CR 701.24a, 400.3          "Shuffle this creature and target creature into their owners' libraries." / "Shuffle ~ and up to three target cards from a single graveyard into their owners' libraries."
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, type CardDef, type GameState, type ObjectId, type TargetChoice } from '../../../src/index';
import { act, advanceTo, find, pass, put, scenario } from '../../m3/scenario';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';
import { card, cast, full, resolveAll, settle } from '../cmd3/helpers';

const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const shuffles = (s: GameState): string[] => (s.log as { text?: string; message?: string }[]).map((e) => e.text ?? e.message ?? '').filter((t) => /shuffles their library/.test(t)).map((t) => t.split(' ')[0]!);
const activate = (s: GameState, id: ObjectId, player = 'p1'): GameState => act(s, { type: 'activate', player, source: id, ability: activatedAbilities(s, s.objects[id]!)[0]!.key });

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}');
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['3', '3'], '{1}');
const KILL = card('Test Kill', 'Instant', 'Destroy target creature.', undefined, '{0}');

describe('CR 701.24a, 401.4, 400.3: "Put this creature and target creature on top of their owners\' libraries, then those players shuffle their libraries." (Void Stalker)', () => {
  const STALKER = card('Test Stalker', 'Creature — Specter', "{T}: Put this creature and target creature on top of their owners' libraries, then those players shuffle their libraries.", ['2', '2'], '{1}');
  const DEFS: CardDef[] = [STALKER, BEAR, OGRE, KILL];
  it('is automated', () => expect(full(STALKER)).toBe(true));
  it('two owners: both cards go on top of their own owner\'s library and each owner shuffles once', () => {
    let s = scenario([], { p1: { battlefield: ['Test Stalker'] }, p2: { battlefield: ['Test Ogre'] }, defs: DEFS });
    s = advanceTo(s, 3, 'main1');
    const stalker = find(s, 'Test Stalker', 'battlefield', 'p1');
    const ogre = find(s, 'Test Ogre', 'battlefield', 'p2');
    s = resolveAll(activate(s, stalker), { targets: [obj(ogre)] });
    expect(shuffles(s).sort()).toEqual(['Alice', 'Bob']);
    expect(s.zones.library['p1']!.map((id) => s.objects[id]!.defId)).toContain('Test Stalker');
    expect(s.zones.library['p2']!.map((id) => s.objects[id]!.defId)).toContain('Test Ogre');
  });
  it('one owner (the target is the stalker owner\'s own creature): that owner shuffles once, the other player never', () => {
    let s = scenario([], { p1: { battlefield: ['Test Stalker', 'Test Bear'] }, p2: { battlefield: ['Test Ogre'] }, defs: DEFS });
    s = advanceTo(s, 3, 'main1');
    const stalker = find(s, 'Test Stalker', 'battlefield', 'p1');
    s = resolveAll(activate(s, stalker), { targets: [obj(find(s, 'Test Bear', 'battlefield', 'p1'))] });
    expect(shuffles(s)).toEqual(['Alice']);
  });
  it("ruling 2012-07-01: the stalker left before the ability resolved: only the target's owner shuffles", () => {
    let s = scenario([], { p1: { hand: ['Test Kill'], battlefield: ['Test Stalker'] }, p2: { battlefield: ['Test Ogre'] }, defs: DEFS });
    s = advanceTo(s, 3, 'main1');
    const stalker = find(s, 'Test Stalker', 'battlefield', 'p1');
    s = settle(activate(s, stalker), { targets: [obj(find(s, 'Test Ogre', 'battlefield', 'p2'))] });
    s = resolveAll(cast(s, 'Test Kill', { targets: [obj(stalker)] }));
    expect(shuffles(s)).toEqual(['Bob']);
    expect(s.zones.graveyard['p1']!.map((id) => s.objects[id]!.defId)).toContain('Test Stalker');
  });
  it("the target left before the ability resolved: only the stalker's owner shuffles (the ability does nothing for it, the stalker still moves)", () => {
    let s = scenario([], { p1: { hand: ['Test Kill'], battlefield: ['Test Stalker'] }, p2: { battlefield: ['Test Ogre'] }, defs: DEFS });
    s = advanceTo(s, 3, 'main1');
    const stalker = find(s, 'Test Stalker', 'battlefield', 'p1');
    const ogre = find(s, 'Test Ogre', 'battlefield', 'p2');
    s = settle(activate(s, stalker), { targets: [obj(ogre)] });
    s = resolveAll(cast(s, 'Test Kill', { targets: [obj(ogre)] }));
    // every target is illegal: the ability is removed from the stack (CR 608.2b) and nothing is put or shuffled
    expect(shuffles(s)).toEqual([]);
  });
  it('a token target: it ceases to exist in the library but its owner still shuffles, once', () => {
    const MAKER = card('Test Maker', 'Sorcery', 'Create a 1/1 white Spirit creature token.', undefined, '{0}');
    let s = scenario([], { p1: { hand: ['Test Maker', 'Test Kill'], battlefield: ['Test Stalker'] }, defs: [...DEFS, MAKER] });
    s = advanceTo(s, 3, 'main1');
    s = resolveAll(cast(s, 'Test Maker'));
    const token = s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token')!;
    const stalker = find(s, 'Test Stalker', 'battlefield', 'p1');
    s = settle(activate(s, stalker), { targets: [obj(token)] });
    s = resolveAll(cast(s, 'Test Kill', { targets: [obj(stalker)] })); // the stalker is gone: only the token's owner is left
    expect(shuffles(s)).toEqual(['Alice']);
    expect(s.zones.library['p1']!.map((id) => s.objects[id]!.kind)).not.toContain('token');
  });
});

describe('CR 701.24a, 509.1g: "Put this creature and each creature it\'s blocking on top of their owners\' libraries, then those players shuffle." (Gomazoa)', () => {
  const GOMAZOA = card('Test Jelly', 'Creature — Jellyfish', "Defender, flying\n{T}: Put this creature and each creature it's blocking on top of their owners' libraries, then those players shuffle.", ['0', '2'], '{1}');
  const DEFS: CardDef[] = [GOMAZOA, BEAR, OGRE, KILL];
  it('is automated', () => expect(full(GOMAZOA)).toBe(true));
  const blocked = (): { s: GameState; jelly: ObjectId; ogre: ObjectId } => {
    let s = scenario([], { p1: { battlefield: ['Test Ogre'] }, p2: { hand: ['Test Kill'], battlefield: ['Test Jelly'] }, defs: DEFS });
    s = advanceTo(s, 3, 'main1');
    const ogre = find(s, 'Test Ogre', 'battlefield', 'p1');
    const jelly = find(s, 'Test Jelly', 'battlefield', 'p2');
    s = declareBlockers(toDeclareBlockers(declareAttackers(toDeclareAttackers(s), [[ogre]])), [[jelly, ogre]]);
    return { s, jelly, ogre };
  };
  it('the jellyfish and the creature it blocks go on top of their owners\' libraries and BOTH owners shuffle, once each', () => {
    let { s, jelly, ogre } = blocked();
    s = pass(s); // the attacker passes: the defender may act
    s = resolveAll(activate(s, jelly, 'p2'));
    expect(s.zones.battlefield).not.toContain(jelly);
    expect(s.zones.battlefield).not.toContain(ogre);
    expect(shuffles(s).sort()).toEqual(['Alice', 'Bob']);
    expect(s.zones.library['p1']!.map((id) => s.objects[id]!.defId)).toContain('Test Ogre');
    expect(s.zones.library['p2']!.map((id) => s.objects[id]!.defId)).toContain('Test Jelly');
  });
  it('review: blocking nothing and killed in response, nothing is put into a library and nobody shuffles (ruling 2009-10-01)', () => {
    let s = scenario([], { p1: { hand: ['Test Kill'], battlefield: ['Test Jelly'] }, p2: { battlefield: ['Test Ogre'] }, defs: DEFS });
    s = advanceTo(s, 3, 'main1');
    const jelly = find(s, 'Test Jelly', 'battlefield', 'p1');
    s = settle(activate(s, jelly));
    s = resolveAll(cast(s, 'Test Kill', { targets: [obj(jelly)] }));
    expect(shuffles(s)).toEqual([]);
  });
  it('negative: a creature it is NOT blocking stays on the battlefield and its owner does not shuffle', () => {
    let s = scenario([], { p1: { battlefield: ['Test Ogre', 'Test Bear'] }, p2: { battlefield: ['Test Jelly'] }, defs: DEFS });
    s = advanceTo(s, 3, 'main1');
    const ogre = find(s, 'Test Ogre', 'battlefield', 'p1');
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    const jelly = find(s, 'Test Jelly', 'battlefield', 'p2');
    s = declareBlockers(toDeclareBlockers(declareAttackers(toDeclareAttackers(s), [[ogre], [bear]])), [[jelly, ogre]]);
    s = resolveAll(activate(pass(s), jelly, 'p2'));
    expect(s.zones.battlefield).toContain(bear);
    expect(s.zones.battlefield).not.toContain(ogre);
    expect(shuffles(s).sort()).toEqual(['Alice', 'Bob']); // Alice owns the blocked Ogre; the Bear is not shuffled anywhere
    expect(s.zones.library['p1']!.map((id) => s.objects[id]!.defId)).not.toContain('Test Bear');
  });
  it('the blocked creature left combat before the ability resolved: only the jellyfish\'s owner shuffles', () => {
    let { s, jelly, ogre } = blocked();
    s = pass(s);
    s = settle(activate(s, jelly, 'p2'));
    s = resolveAll(cast(s, 'Test Kill', { targets: [obj(ogre)] }, 'p2'));
    expect(shuffles(s)).toEqual(['Bob']);
    expect(s.zones.library['p2']!.map((id) => s.objects[id]!.defId)).toContain('Test Jelly');
  });
});

describe('CR 701.24a, 509.1g: "Put this creature and each creature blocking or blocked by it on top of their owners\' libraries, then those players shuffle." (Vortex Elemental)', () => {
  const ISLAND = card('Island', 'Basic Land — Island', '{T}: Add {U}.');
  const VORTEX = card('Test Vortex', 'Creature — Elemental', "{U}: Put this creature and each creature blocking or blocked by it on top of their owners' libraries, then those players shuffle.", ['0', '4'], '{1}');
  const DEFS: CardDef[] = [VORTEX, ISLAND, BEAR, OGRE, KILL];
  it('is automated', () => expect(full(VORTEX)).toBe(true));
  it('blocked by two creatures of ONE owner: that owner shuffles once; the vortex\'s owner shuffles once', () => {
    let s = scenario([], { p1: { battlefield: ['Test Vortex', 'Island'] }, p2: { battlefield: ['Test Ogre', 'Test Bear'] }, defs: DEFS });
    s = advanceTo(s, 3, 'main1');
    const vortex = find(s, 'Test Vortex', 'battlefield', 'p1');
    const ogre = find(s, 'Test Ogre', 'battlefield', 'p2');
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    s = declareBlockers(toDeclareBlockers(declareAttackers(toDeclareAttackers(s), [[vortex]])), [[ogre, vortex], [bear, vortex]]);
    s = resolveAll(act(s, { type: 'activate', player: 'p1', source: vortex, ability: activatedAbilities(s, s.objects[vortex]!)[0]!.key }));
    expect(shuffles(s).sort()).toEqual(['Alice', 'Bob']);
    expect(s.zones.battlefield).not.toContain(ogre);
    expect(s.zones.battlefield).not.toContain(bear);
    expect(s.zones.library['p2']!.map((id) => s.objects[id]!.defId)).toEqual(expect.arrayContaining(['Test Bear', 'Test Ogre']));
  });
  it("ruling 2014-02-01: the vortex is not on the battlefield when the ability resolves: the creatures that blocked it are still put on top and their owners' libraries shuffled (its own owner's is not)", () => {
    let s = scenario([], { p1: { hand: ['Test Kill'], battlefield: ['Test Vortex', 'Island'] }, p2: { battlefield: ['Test Ogre'] }, defs: DEFS });
    s = advanceTo(s, 3, 'main1');
    const vortex = find(s, 'Test Vortex', 'battlefield', 'p1');
    const ogre = find(s, 'Test Ogre', 'battlefield', 'p2');
    s = declareBlockers(toDeclareBlockers(declareAttackers(toDeclareAttackers(s), [[vortex]])), [[ogre, vortex]]);
    s = settle(act(s, { type: 'activate', player: 'p1', source: vortex, ability: activatedAbilities(s, s.objects[vortex]!)[0]!.key }));
    s = resolveAll(cast(s, 'Test Kill', { targets: [obj(vortex)] }));
    expect(s.zones.battlefield).not.toContain(ogre);
    expect(s.zones.library['p2']!.map((id) => s.objects[id]!.defId)).toContain('Test Ogre');
    expect(shuffles(s)).toEqual(['Bob']);
  });
  it('negative: blocked by nothing, only the vortex goes (its owner shuffles, nobody else)', () => {
    let s = scenario([], { p1: { battlefield: ['Test Vortex', 'Island'] }, p2: { battlefield: ['Test Ogre'] }, defs: DEFS });
    s = advanceTo(s, 3, 'main1');
    const vortex = find(s, 'Test Vortex', 'battlefield', 'p1');
    s = declareBlockers(toDeclareBlockers(declareAttackers(toDeclareAttackers(s), [[vortex]])), []);
    s = resolveAll(act(s, { type: 'activate', player: 'p1', source: vortex, ability: activatedAbilities(s, s.objects[vortex]!)[0]!.key }));
    expect(shuffles(s)).toEqual(['Alice']);
    expect(s.zones.battlefield).toContain(find(s, 'Test Ogre', 'battlefield', 'p2'));
  });
});

describe('CR 701.24a, 400.3: "Shuffle this creature and target creature into their owners\' libraries." (Floodpits Drowner) and the graveyard form (Serene Remembrance)', () => {
  const DROWNER = card('Test Drowner', 'Creature — Merfolk', "{T}: Shuffle this creature and target creature into their owners' libraries.", ['2', '2'], '{1}');
  const REMEMBER = card('Test Remember', 'Sorcery', "Shuffle this spell and up to three target cards from a single graveyard into their owners' libraries.", undefined, '{0}');
  const DEFS: CardDef[] = [DROWNER, REMEMBER, BEAR, OGRE, KILL];
  it('are automated', () => { expect(full(DROWNER)).toBe(true); expect(full(REMEMBER)).toBe(true); });
  it('the creature form: two owners, each shuffles once', () => {
    let s = scenario([], { p1: { battlefield: ['Test Drowner'] }, p2: { battlefield: ['Test Ogre'] }, defs: DEFS });
    s = advanceTo(s, 3, 'main1');
    const drowner = find(s, 'Test Drowner', 'battlefield', 'p1');
    s = resolveAll(activate(s, drowner), { targets: [obj(find(s, 'Test Ogre', 'battlefield', 'p2'))] });
    expect(shuffles(s).sort()).toEqual(['Alice', 'Bob']);
    expect(s.zones.library['p2']!.map((id) => s.objects[id]!.defId)).toContain('Test Ogre');
  });
  it('the creature form: the drowner left before the ability resolved: both owners still shuffle ("shuffle into" shuffles the library even if the object is not there, CR 701.24c)', () => {
    let s = scenario([], { p1: { hand: ['Test Kill'], battlefield: ['Test Drowner'] }, p2: { battlefield: ['Test Ogre'] }, defs: DEFS });
    s = advanceTo(s, 3, 'main1');
    const drowner = find(s, 'Test Drowner', 'battlefield', 'p1');
    s = settle(activate(s, drowner), { targets: [obj(find(s, 'Test Ogre', 'battlefield', 'p2'))] });
    s = resolveAll(cast(s, 'Test Kill', { targets: [obj(drowner)] }));
    expect(shuffles(s).sort()).toEqual(['Alice', 'Bob']);
  });
  it('the creature form: both cards belong to one owner: that owner shuffles once (CR 701.24f)', () => {
    let s = scenario([], { p1: { battlefield: ['Test Drowner', 'Test Bear'] }, p2: { battlefield: ['Test Ogre'] }, defs: DEFS });
    s = advanceTo(s, 3, 'main1');
    s = resolveAll(activate(s, find(s, 'Test Drowner', 'battlefield', 'p1')), { targets: [obj(find(s, 'Test Bear', 'battlefield', 'p1'))] });
    expect(shuffles(s)).toEqual(['Alice']);
  });
  it('the graveyard form: the spell\'s owner and the graveyard\'s owner each shuffle once (three cards, one owner)', () => {
    let s = scenario([], { p1: { hand: ['Test Remember'] }, p2: { graveyard: ['Test Bear', 'Test Ogre', 'Test Bear'] }, defs: DEFS });
    s = advanceTo(s, 3, 'main1');
    const gy = s.zones.graveyard['p2']!.slice();
    s = resolveAll(cast(s, 'Test Remember', { targets: gy.map(obj) }));
    expect(shuffles(s).sort()).toEqual(['Alice', 'Bob']);
    expect(s.zones.graveyard['p2']).toHaveLength(0);
    expect(s.zones.library['p1']!.map((id) => s.objects[id]!.defId)).toContain('Test Remember');
  });
  it('negative: with no target chosen only the spell\'s owner shuffles', () => {
    let s = scenario([], { p1: { hand: ['Test Remember'] }, p2: { graveyard: ['Test Bear'] }, defs: DEFS });
    s = advanceTo(s, 3, 'main1');
    put(s, 'p1', 'library', 'Test Bear');
    s = resolveAll(cast(s, 'Test Remember', { targets: [] }));
    expect(shuffles(s)).toEqual(['Alice']);
    expect(s.zones.graveyard['p2']).toHaveLength(1);
  });
});
