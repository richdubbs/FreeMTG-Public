/**
 * Commander group E, part K=5, round edh-k-30: the round's reading played through the engine with synthetic cards (invented names, design 6.10), compiled by
 * the game's default compiler. CR cites are from memory, so unverified.
 *
 *   CR 120.10, 614.1a, 701.28a  "~ deals N damage to target creature. If excess damage would be dealt to that creature this way, instead that damage is dealt to that
 *                               creature's controller and you convert ~."  (Megatron, Tyrant // Megatron, Destructive Force; the card's Oracle shape is also played)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, find, life, reject, scenario } from '../../m3/scenario';
import { activate, cast, resolveAll, target } from '../../m5/cr-examples/helpers';

const plain = (name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
const dfc = (name: string, front: string, back: string): CardDef => compileCard({
  name, layout: 'transform', mana_cost: '{0}', type_line: 'Artifact Creature — Robot // Artifact Creature — Robot', colors: [],
  card_faces: [
    { name: name.split(' // ')[0], mana_cost: '{0}', type_line: 'Artifact Creature — Robot', oracle_text: front, power: '3', toughness: '3', colors: [] },
    { name: name.split(' // ')[1], mana_cost: '', type_line: 'Artifact Creature — Robot', oracle_text: back, power: '4', toughness: '4', colors: [] },
  ],
} as unknown as OracleCard);
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const alive = (s: GameState, id: ObjectId): boolean => s.zones.battlefield.includes(id);

describe('CR 120.10, 614.1a, 701.28a: excess damage goes to the controller instead and the source converts', () => {
  const FRONT = '{0}: ~ deals 3 damage to target creature. If excess damage would be dealt to that creature this way, instead that damage is dealt to that creature\'s controller and you convert ~.';
  const ROBOT = dfc('Test Striker // Test Striker Back', FRONT, '');
  const BEAR = plain('Test Small Bear', 'Creature — Bear', '', ['2', '3']);
  const OGRE = plain('Test Big Ogre', 'Creature — Ogre', '', ['5', '5']);
  const defs = [ROBOT, BEAR, OGRE];
  const play = (theirs: string) => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Striker // Test Striker Back'] }, p2: { battlefield: [theirs] } });
    const me = find(s0, 'Test Striker // Test Striker Back', 'battlefield', 'p1');
    const them = find(s0, theirs, 'battlefield', 'p2');
    const s = resolveAll(activate(s0, me, [target(them)]));
    return { s, me, them };
  };
  it('is automated', () => expect(ROBOT.automation.level).toBe('full'));
  it('3 damage to a 2/3 bear (exactly lethal): no excess, so the creature dies, its controller is untouched and nothing converts', () => {
    const r = play('Test Small Bear');
    expect(alive(r.s, r.them)).toBe(false);
    expect(life(r.s, 'p2')).toBe(20);
    expect(r.s.objects[r.me]!.face).toBe(0);
  });
  it('damage short of lethal (a 5/5): nothing is dealt to its controller and nothing converts', () => {
    const r = play('Test Big Ogre');
    expect(alive(r.s, r.them)).toBe(true);
    expect(r.s.objects[r.them]!.damage).toBe(3);
    expect(life(r.s, 'p2')).toBe(20);
    expect(r.s.objects[r.me]!.face).toBe(0);
  });
  it('excess damage: a 1/1 takes lethal damage only, the rest hits its controller and the source converts', () => {
    const tiny = plain('Test Tiny Mouse', 'Creature — Mouse', '', ['1', '1']);
    const s0 = scenario([], { defs: [ROBOT, tiny], p1: { battlefield: ['Test Striker // Test Striker Back'] }, p2: { battlefield: ['Test Tiny Mouse'] } });
    const me = find(s0, 'Test Striker // Test Striker Back', 'battlefield', 'p1');
    const them = find(s0, 'Test Tiny Mouse', 'battlefield', 'p2');
    const s = resolveAll(activate(s0, me, [target(them)]));
    expect(alive(s, them)).toBe(false);
    expect(life(s, 'p2')).toBe(20 - 2);
    expect(s.objects[me]!.face).toBe(1);
  });
});

describe('the Oracle shape of Megatron: the sacrificed artifact\'s mana value is the damage', () => {
  const FRONT = '{0}: You may sacrifice another artifact. When you do, ~ deals damage equal to the sacrificed artifact\'s mana value to target creature. If excess damage would be dealt to that creature this way, instead that damage is dealt to that creature\'s controller and you convert ~.';
  const ROBOT = dfc('Test Striker // Test Striker Back', FRONT, '');
  const GEM = plain('Test Heavy Gem', 'Artifact', '', undefined, '{4}');
  const MOUSE = plain('Test Tiny Mouse', 'Creature — Mouse', '', ['1', '1']);
  it('is automated', () => expect(ROBOT.automation.level).toBe('full'));
  it('sacrificing a 4-mana-value artifact kills a 1/1, deals the other 3 to its controller and converts', () => {
    const s0 = scenario([], { defs: [ROBOT, GEM, MOUSE], p1: { battlefield: ['Test Striker // Test Striker Back', 'Test Heavy Gem'] }, p2: { battlefield: ['Test Tiny Mouse'] } });
    const me = find(s0, 'Test Striker // Test Striker Back', 'battlefield', 'p1');
    const gem = find(s0, 'Test Heavy Gem', 'battlefield', 'p1');
    const them = find(s0, 'Test Tiny Mouse', 'battlefield', 'p2');
    const s = resolveAll(activate(s0, me), [{ kind: 'yesNo', yes: true }, target(them)]);
    expect(alive(s, gem)).toBe(false);
    expect(alive(s, them)).toBe(false);
    expect(life(s, 'p2')).toBe(20 - 3);
    expect(s.objects[me]!.face).toBe(1);
  });
  it('declining the sacrifice does nothing: no damage, no conversion, the artifact stays', () => {
    const s0 = scenario([], { defs: [ROBOT, GEM, MOUSE], p1: { battlefield: ['Test Striker // Test Striker Back', 'Test Heavy Gem'] }, p2: { battlefield: ['Test Tiny Mouse'] } });
    const me = find(s0, 'Test Striker // Test Striker Back', 'battlefield', 'p1');
    const gem = find(s0, 'Test Heavy Gem', 'battlefield', 'p1');
    const them = find(s0, 'Test Tiny Mouse', 'battlefield', 'p2');
    const s = resolveAll(activate(s0, me), [{ kind: 'yesNo', yes: false }]);
    expect(alive(s, gem)).toBe(true);
    expect(alive(s, them)).toBe(true);
    expect(life(s, 'p2')).toBe(20);
    expect(s.objects[me]!.face).toBe(0);
  });
});

describe('CR 601.3, 305.1, 609.4b, 406.3: "Once each turn, you may play a card from exile with a hoard counter on it if it was exiled by an ability you controlled, and you may spend mana as though it were mana of any color to cast it."', () => {
  const TEXT = 'Once each turn, you may play a card from exile with a hoard counter on it if it was exiled by an ability you controlled, and you may spend mana as though it were mana of any color to cast it.\n{0}: Exile the top card of each player\'s library with a hoard counter on it.';
  const HOARDER = plain('Test Hoarder', 'Artifact', TEXT);
  const MINE = plain('Test Hoarder Twin', 'Artifact', 'Once each turn, you may play a card from exile with a hoard counter on it if it was exiled by an ability you controlled, and you may spend mana as though it were mana of any color to cast it.');
  const RUBY = plain('Test Red Charm', 'Instant', '', undefined, '{R}');
  const LAND = plain('Test Dull Land', 'Land', '');
  const PUSHER = plain('Test Pusher', 'Artifact', '{0}: Exile the top card of each player\'s library with a hoard counter on it.');
  const defs = [HOARDER, MINE, RUBY, LAND, PUSHER];
  const run = (lib1: string[], lib2: string[], p1: string[] = ['Test Hoarder'], p2: string[] = []) => {
    const s0 = scenario([], { defs, p1: { battlefield: p1, library: lib1, hand: [] }, p2: { battlefield: p2, library: lib2 } });
    const hoarder = find(s0, 'Test Hoarder', 'battlefield', 'p1');
    return { s0, hoarder };
  };
  it('is automated', () => expect(full(HOARDER)).toBe(true));
  const landsOf = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && s.defs[s.objects[id]!.defId]!.name === 'Test Dull Land').length;
  it('plays the land exiled by its own ability, once each turn; a second card is refused until the next turn', () => {
    const { s0, hoarder } = run(['Test Dull Land', 'Test Dull Land'], ['Test Dull Land', 'Test Dull Land']);
    let s = resolveAll(activate(s0, hoarder));
    const exiled = s.zones.exile.filter((id) => s.objects[id]!.counters['hoard'] === 1);
    expect(exiled).toHaveLength(2);
    expect(exiled.every((id) => s.objects[id]!.chosen?.['exiledByAbility'] === 'p1')).toBe(true);
    s = act(s, { type: 'playLand', player: 'p1', card: exiled[0]! });
    expect(landsOf(s)).toBe(1);
    expect(reject(s, { type: 'playLand', player: 'p1', card: exiled[1]! }).message.length).toBeGreaterThan(0); // the use of this turn was spent
  });
  it('a card a SPELL exiled with a hoard counter is not playable with it (exiled by a spell, not an ability)', () => {
    const CHARM = plain('Test Exile Charm', 'Instant', 'Exile the top card of your library with a hoard counter on it.');
    const s0 = scenario([], { defs: [...defs, CHARM], p1: { battlefield: ['Test Hoarder'], hand: ['Test Exile Charm'], library: ['Test Dull Land'] }, p2: { library: ['Test Dull Land'] } });
    const s = resolveAll(cast(s0, 'Test Exile Charm'));
    const exiled = s.zones.exile.filter((id) => s.objects[id]!.counters['hoard'] === 1);
    expect(exiled).toHaveLength(1);
    expect(s.objects[exiled[0]!]!.chosen?.['exiledByAbility']).toBeUndefined();
    expect(reject(s, { type: 'playLand', player: 'p1', card: exiled[0]! }).message.length).toBeGreaterThan(0);
  });
});
