/**
 * Commander group B/D, part 2, round edh-j-2: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10), with their negative cases. CR cites from memory (unverified).
 *
 *   CR 111.4, 113.1, 301.5   "create <name>, a legendary white Equipment artifact token with "A," "B," and equip {2}" (Icingdeath, Frost Tyrant): a named token whose name is the card's short name
 *                            before a comma, two quoted abilities with the list comma inside the quotes and an equip ability.
 *   CR 603.7c, 111.1, 702.24a   "Create a token. It has flying and "Cumulative upkeep {G}." When it leaves the battlefield, it deals 1 damage to you and each creature you control."
 *                            (Splintering Wind): a delayed trigger on the token the instruction made.
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, type GameState, type ObjectId } from '../../../src/index';
import { act, advanceTo, find, life, pass, scenario } from '../../m3/scenario';
import { getChars } from '../../../src/rules/characteristics';
import { card, cast, full, pt, resolveAll, settle, tokens } from '../cmd3/helpers';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';

const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const on = (s: GameState, name: string, player = 'p1'): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name && s.objects[id]!.controller === player)!;
const activate = (s: GameState, id: ObjectId, index = 0, player = 'p1'): GameState =>
  resolveAll(settle(act(s, { type: 'activate', player, source: id, ability: activatedAbilities(s, s.objects[id]!)[index]!.key } as never)));

describe('CR 111.4, 113.1: a token named with the short name of its card, with two quoted abilities and an equip ability (Icingdeath, Frost Tyrant)', () => {
  const WYRM = card('Testfrost, Rime Wyrm', 'Legendary Creature — Dragon', 'Flying\nWhen Testfrost dies, create Testfrost, Rime Fang, a legendary white Equipment artifact token with "Equipped creature gets +2/+0," "Whenever equipped creature attacks, tap target creature defending player controls," and equip {2}.', ['3', '3']);
  const SWEEP = card('Test Kill Spell', 'Sorcery', 'Destroy target creature.');
  const BEAR = card('Test Plain Bear', 'Creature — Bear', '', ['2', '2']);
  const D = [WYRM, SWEEP, BEAR];
  const dies = (): GameState => {
    const s0 = advanceTo(scenario([], { defs: D, p1: { battlefield: ['Test Plain Bear', 'Testfrost, Rime Wyrm', 'Plains', 'Plains'], hand: ['Test Kill Spell'] }, p2: { battlefield: ['Test Plain Bear'] } }), 1, 'main1');
    return resolveAll(cast(s0, 'Test Kill Spell', { targets: [{ kind: 'object', id: on(s0, 'Testfrost, Rime Wyrm') }] }));
  };
  const bearOf = (s: GameState, player: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === 'Test Plain Bear' && s.objects[id]!.controller === player)!;
  it('is full', () => expect(full(WYRM), JSON.stringify(WYRM.automation)).toBe(true));
  it('when it dies its controller gets the legendary Equipment named after it', () => {
    const s = dies();
    const fang = s.objects[on(s, 'Testfrost, Rime Fang')]!;
    expect(fang.kind).toBe('token');
    expect(on(s, 'Testfrost, Rime Wyrm')).toBeUndefined();
    expect(tokens(s, 'p2').length).toBe(0);
  });
  it('equip {2} puts it on a creature, which gets +2/+0; the opponent\'s creature does not', () => {
    let s = dies();
    const fang = on(s, 'Testfrost, Rime Fang');
    const bear = bearOf(s, 'p1');
    expect(pt(s, bear)).toBe('2/2');
    s = resolveAll(settle(act(s, { type: 'activate', player: 'p1', source: fang, ability: activatedAbilities(s, s.objects[fang]!)[0]!.key } as never), { targets: [{ kind: 'object', id: bear }] }));
    expect(pt(s, bear)).toBe('4/2');
    expect(pt(s, bearOf(s, 'p2'))).toBe('2/2');
  });
  it('an equipped creature that attacks taps a creature the defending player controls; unequipped, nothing is tapped', () => {
    let s = dies();
    const fang = on(s, 'Testfrost, Rime Fang');
    const bear = bearOf(s, 'p1');
    s = resolveAll(settle(act(s, { type: 'activate', player: 'p1', source: fang, ability: activatedAbilities(s, s.objects[fang]!)[0]!.key } as never), { targets: [{ kind: 'object', id: bear }] }));
    const theirs = bearOf(s, 'p2');
    const attacked = resolveAll(declareAttackers(toDeclareAttackers(s), [[bear]]), { targets: [{ kind: 'object', id: theirs }] });
    expect(attacked.objects[theirs]!.tapped).toBe(true);
    // negative: without the Equipment attached the attack taps nothing
    const s2 = dies();
    const plain = resolveAll(declareAttackers(toDeclareAttackers(s2), [[bearOf(s2, 'p1')]]));
    expect(plain.objects[bearOf(plain, 'p2')]!.tapped).toBe(false);
    expect(plain.zones.stack.length).toBe(0);
  });
});

describe('CR 603.7c, 111.1, 702.24a: "Create a token. It has flying and "Cumulative upkeep {G}." When it leaves the battlefield, it deals 2 damage to you and each creature you control." (Splintering Wind)', () => {
  const FONT = card('Test Thorn Font', 'Enchantment', '{0}: Test Thorn Font deals 1 damage to target creature. Create a 2/2 green Insect creature token. It has flying and "Cumulative upkeep {G}." When it leaves the battlefield, it deals 2 damage to you and each creature you control.');
  const KILL = card('Test Kill Spell', 'Sorcery', 'Destroy target creature.');
  const BEAR = card('Test Big Bear', 'Creature — Bear', '', ['4', '5']);
  const THEIRS = card('Test Their Bear', 'Creature — Bear', '', ['3', '3']);
  const D = [FONT, KILL, BEAR, THEIRS];
  const damage = (s: GameState, id: ObjectId): number => s.objects[id]!.damage ?? 0;
  const start = (): GameState => {
    const s0 = advanceTo(scenario([], { defs: D, p1: { battlefield: ['Test Thorn Font', 'Test Big Bear'], hand: ['Test Kill Spell', 'Test Kill Spell'] }, p2: { battlefield: ['Test Their Bear'] } }), 1, 'main1');
    return resolveAll(settle(act(s0, { type: 'activate', player: 'p1', source: on(s0, 'Test Thorn Font'), ability: activatedAbilities(s0, s0.objects[on(s0, 'Test Thorn Font')]!)[0]!.key } as never), { targets: [{ kind: 'object', id: on(s0, 'Test Their Bear', 'p2') }] }));
  };
  const kill = (s: GameState, id: ObjectId): GameState => resolveAll(cast(s, 'Test Kill Spell', { targets: [{ kind: 'object', id }] }));
  it('is full', () => expect(full(FONT), JSON.stringify(FONT.automation)).toBe(true));
  it('the ability damages the target and makes a 2/2 Insect token with flying and cumulative upkeep', () => {
    const s = start();
    expect(damage(s, on(s, 'Test Their Bear', 'p2'))).toBe(1);
    const t = tokens(s, 'p1');
    expect(t.length).toBe(1);
    expect(pt(s, t[0]!)).toBe('2/2');
    const kws = getChars(s, t[0]!)!.abilities.map((a) => (a.def.kind === 'keyword' ? a.def.keyword : '')).filter((k) => k !== '');
    expect(kws.sort()).toEqual(['cumulative upkeep', 'flying']);
  });
  it('when the token leaves the battlefield it deals 2 damage to you and to each creature you control (the token is gone: your other creature only)', () => {
    let s = start();
    const tok = tokens(s, 'p1')[0]!;
    s = kill(s, tok);
    expect(life(s, 'p1')).toBe(18);
    expect(damage(s, on(s, 'Test Big Bear'))).toBe(2);
    expect(damage(s, on(s, 'Test Their Bear', 'p2'))).toBe(1); // only the damage of the activation: an opponent's creature is not hit
    expect(life(s, 'p2')).toBe(20);
  });
  it('negative: another creature leaving the battlefield does not trigger it', () => {
    let s = start();
    s = kill(s, on(s, 'Test Their Bear', 'p2'));
    expect(life(s, 'p1')).toBe(20);
    expect(damage(s, on(s, 'Test Big Bear'))).toBe(0);
    expect(tokens(s, 'p1').length).toBe(1);
  });
  it('a second token is a creature you control: it takes the 2 damage, dies, and its own ability answers for it (each token for itself)', () => {
    let s = start();
    s = resolveAll(settle(act(s, { type: 'activate', player: 'p1', source: on(s, 'Test Thorn Font'), ability: activatedAbilities(s, s.objects[on(s, 'Test Thorn Font')]!)[0]!.key } as never), { targets: [{ kind: 'object', id: on(s, 'Test Their Bear', 'p2') }] }));
    expect(tokens(s, 'p1').length).toBe(2);
    s = kill(s, tokens(s, 'p1')[0]!);
    expect(life(s, 'p1')).toBe(16); // two triggers, one for each token, none for the first twice
    expect(tokens(s, 'p1').length).toBe(0);
    expect(damage(s, on(s, 'Test Big Bear'))).toBe(4);
  });
});
