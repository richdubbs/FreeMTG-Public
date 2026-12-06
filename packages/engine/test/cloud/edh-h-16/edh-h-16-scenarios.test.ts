/**
 * Commander group F, third wave, part 16, round edh-h-16 (2026-11-10): the round's readings and engine pieces played through the engine with synthetic cards (invented
 * names, design 6.10), compiled by the game's default compiler. Alice (p1) is the active player of turn 1. Each test is named after the rule it checks, with its negative case.
 * CR cites are from memory (unverified and no network in this session).
 *
 *   CR 702.29a, 702.29e, 602.5   "Players can't cycle cards."
 *   CR 120.2b, 120.3e, 608.2c    "~ deals 1 damage to each nonblack creature and an additional 1 damage to each green creature."
 *   CR 118.3, 602.2b, 701.21a    "{T}, Sacrifice two lands and ~: Destroy target attacking creature."
 *   CR 508.1h, 509.1d, 118.12a   "~ can't attack or block unless you pay {2}."
 *   CR 118.12a, 109.2, 608.2h    "At the beginning of your upkeep, sacrifice ~ unless you pay {1} for each other creature you control."
 *   CR 611.2c, 608.2h, 613.4c    "Whenever ~ attacks, if you control a Ral planeswalker, ~ gets +1/+0 for each card in your hand until end of turn."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { attackTaxes, blockTaxes } from '../../../src/statics/combat-tax';
import { act, advanceTo, answer, find, legal, pass, scenario } from '../../m3/scenario';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';
import { full, inYard, named, resolveAll, settle } from '../cmd3/helpers';

function mk(name: string, type: string, text: string, p?: [string, string], colors: string[] = [], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, ...(p ? { power: p[0], toughness: p[1] } : {}) } as OracleCard);
}
const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const power = (s: GameState, id: ObjectId): number => Number(getChars(s, id)!.power);
const damageOn = (s: GameState, id: ObjectId): number => s.objects[id]?.damage ?? 0;
const tappedLands = (s: GameState, p: string): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && s.objects[id]!.defId === 'Plains' && s.objects[id]!.tapped).length;
const activations = (s: GameState, p: string): string[] => legal(s, p as never, 'activate').filter((a) => !a.isMana).map((a) => s.objects[a.object!]!.defId).sort();

// ---- Stabilizer --------------------------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 702.29a, 702.29e, 602.5: "Players can\'t cycle cards." (no player may activate a cycling ability; typecycling is cycling; nothing else is banned)', () => {
  const BRAKE = mk('Test Brake', 'Artifact', 'Players can\'t cycle cards.');
  const CYCLER = mk('Test Cycler', 'Creature — Bird', 'Cycling {0}', ['1', '1']);
  const SWAMPER = mk('Test Swamper', 'Creature — Bird', 'Swampcycling {0}', ['1', '1']);
  const TOSSER = mk('Test Tosser', 'Creature — Bird', '{0}, Discard this card: Draw a card.', ['1', '1']);
  const ROCK = mk('Test Rock', 'Artifact', '{0}: You gain 1 life.');
  const DEFS = [BRAKE, CYCLER, SWAMPER, TOSSER, ROCK];
  const hand = ['Test Cycler', 'Test Swamper', 'Test Tosser'];
  const board = (brake: 'p1' | 'p2' | null): GameState => scenario([], {
    defs: DEFS,
    p1: { hand, battlefield: ['Test Rock', ...(brake === 'p1' ? ['Test Brake'] : [])], library: ['Plains', 'Plains', 'Plains'] },
    p2: { hand, battlefield: brake === 'p2' ? ['Test Brake'] : [], library: ['Plains', 'Plains', 'Plains'] },
  });
  it('is full', () => expect(full(BRAKE)).toBe(true));
  it('negative: without it, cycling and typecycling are offered', () => {
    expect(activations(board(null), 'p1')).toEqual(['Test Cycler', 'Test Rock', 'Test Swamper', 'Test Tosser']);
  });
  it('its controller can cycle no card: neither cycling nor typecycling is offered; the other abilities (one that discards the card itself too) still are', () => {
    expect(activations(board('p1'), 'p1')).toEqual(['Test Rock', 'Test Tosser']);
  });
  it('an opponent\'s Stabilizer stops you the same way ("players")', () => {
    expect(activations(board('p2'), 'p1')).toEqual(['Test Rock', 'Test Tosser']);
  });
  it('the action itself is rejected (CR 602.5), and cycling works again once it has left the battlefield', () => {
    const s0 = board('p1');
    const id = find(s0, 'Test Cycler', 'hand', 'p1');
    const free = board(null);
    const la = legal(free, 'p1', 'activate').find((a) => a.object === find(free, 'Test Cycler', 'hand', 'p1') && !a.isMana)!;
    expect(() => act(s0, { ...la.action, source: id } as never)).toThrow();
    const after = resolveAll(settle(act(free, la.action)));
    expect(inYard(after, 'Test Cycler')).toBe(true);
    expect(after.zones.hand['p1']!.length).toBe(3); // the cycled card left, one card was drawn
  });
});

// ---- Kaervek's Hex -----------------------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 120.2b, 120.3e, 608.2c: "~ deals 1 damage to each nonblack creature and an additional 1 damage to each green creature." (one amount for a creature of both groups)', () => {
  const HEX = mk('Test Hex', 'Sorcery', 'Test Hex deals 1 damage to each nonblack creature and an additional 1 damage to each green creature.', undefined, ['B']);
  const RED = mk('Test Red', 'Creature — Ogre', '', ['3', '3'], ['R']);
  const GREEN = mk('Test Green', 'Creature — Elk', 'Whenever this creature is dealt damage, you gain 1 life.', ['3', '3'], ['G']);
  const BLACK = mk('Test Black', 'Creature — Rat', '', ['3', '3'], ['B']);
  const GOLGARI = mk('Test Golgari', 'Creature — Troll', '', ['3', '3'], ['B', 'G']);
  const SPRIG = mk('Test Sprig', 'Creature — Plant', '', ['2', '2'], ['G']);
  const PLAIN = mk('Test Plain', 'Artifact Creature — Golem', '', ['3', '3']);
  const run = (): GameState => {
    const s0 = scenario([], { defs: [HEX, RED, GREEN, BLACK, GOLGARI, SPRIG, PLAIN], p1: { hand: ['Test Hex'], battlefield: ['Test Red', 'Test Black', 'Test Plain'] }, p2: { battlefield: ['Test Green', 'Test Golgari', 'Test Sprig'] } });
    return resolveAll(settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Hex', 'hand', 'p1') })));
  };
  it('is full', () => expect(full(HEX)).toBe(true));
  it('a nonblack creature that is not green is dealt 1 damage (a colorless one too); a black creature is dealt none', () => {
    const s = run();
    expect(damageOn(s, named(s, 'Test Red')[0]!)).toBe(1);
    expect(damageOn(s, named(s, 'Test Plain')[0]!)).toBe(1);
    expect(damageOn(s, named(s, 'Test Black')[0]!)).toBe(0);
  });
  it('a green nonblack creature is dealt 2 damage, as ONE amount: its "whenever this creature is dealt damage" triggers once; a 2/2 one dies', () => {
    const s0 = scenario([], { defs: [HEX, GREEN, SPRIG], p1: { hand: ['Test Hex'] }, p2: { battlefield: ['Test Green', 'Test Sprig'] } });
    const before = life(s0, 'p2');
    const s = resolveAll(settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Hex', 'hand', 'p1') })));
    expect(damageOn(s, named(s, 'Test Green')[0]!)).toBe(2);
    expect(life(s, 'p2')).toBe(before + 1);
    expect(named(s, 'Test Sprig').length).toBe(0);
    expect(inYard(s, 'Test Sprig', 'p2')).toBe(true);
  });
  it('negative: a black and green creature is no nonblack creature, so it gets the additional 1 damage alone', () => {
    const s = run();
    expect(damageOn(s, named(s, 'Test Golgari')[0]!)).toBe(1);
  });
});

// ---- Sandstone Deadfall ------------------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 118.3, 602.2b, 701.21a: "{T}, Sacrifice two lands and ~: Destroy target attacking creature." (two lands and the artifact itself are sacrificed as the cost)', () => {
  const TRAP = mk('Test Deadfall', 'Artifact', '{T}, Sacrifice two lands and this artifact: Destroy target attacking creature.');
  const BEAR = mk('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const attacking = (lands: number): { s: GameState; bear: ObjectId } => {
    const s0 = scenario([], { defs: [TRAP, BEAR], p1: { battlefield: ['Test Deadfall', 'Test Bear', ...Array<string>(lands).fill('Plains')] } });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    return { s: declareAttackers(toDeclareAttackers(s0), [[bear]]), bear };
  };
  it('is full', () => expect(full(TRAP)).toBe(true));
  it('with three lands: the ability is activated, two lands and the artifact are sacrificed, and the attacking creature is destroyed', () => {
    const { s: s0, bear } = attacking(3);
    const la = legal(s0, 'p1', 'activate').find((a) => a.object === find(s0, 'Test Deadfall', 'battlefield', 'p1'))!;
    expect(la).toBeDefined();
    const s = resolveAll(settle(act(s0, la.action), { targets: [{ kind: 'object', id: bear }] }), { targets: [{ kind: 'object', id: bear }] });
    expect(named(s, 'Test Deadfall').length).toBe(0);
    expect(inYard(s, 'Test Deadfall')).toBe(true);
    expect(named(s, 'Plains').filter((id) => s.objects[id]!.controller === 'p1').length).toBe(1);
    expect(named(s, 'Test Bear').length).toBe(0);
  });
  it('negative: with only one land the cost can\'t be paid, so the ability is not offered', () => {
    const { s } = attacking(1);
    expect(legal(s, 'p1', 'activate').some((a) => a.object === find(s, 'Test Deadfall', 'battlefield', 'p1'))).toBe(false);
  });
  it('negative: with no attacking creature there is no target, so the ability is not offered', () => {
    const s = scenario([], { defs: [TRAP, BEAR], p1: { battlefield: ['Test Deadfall', 'Test Bear', 'Plains', 'Plains'] } });
    expect(legal(s, 'p1', 'activate').some((a) => a.object === find(s, 'Test Deadfall', 'battlefield', 'p1'))).toBe(false);
  });
});

// ---- Qal Sisma Behemoth ------------------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 508.1h, 509.1d, 118.12a: "~ can\'t attack or block unless you pay {2}." (a cost of the declaration, paid by its controller, for this creature only)', () => {
  const OGRE = mk('Test Behemoth', 'Creature — Ogre', 'This creature can\'t attack or block unless you pay {2}.', ['5', '5']);
  const BEAR = mk('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const board = (lands: number): { s: GameState; ogre: ObjectId; bear: ObjectId } => {
    const s0 = scenario([], { defs: [OGRE, BEAR], p1: { battlefield: ['Test Behemoth', 'Test Bear', ...Array<string>(lands).fill('Plains')] }, p2: { battlefield: ['Test Behemoth', 'Test Bear'] } });
    return { s: s0, ogre: find(s0, 'Test Behemoth', 'battlefield', 'p1'), bear: find(s0, 'Test Bear', 'battlefield', 'p1') };
  };
  it('is full', () => expect(full(OGRE)).toBe(true));
  it('attacking with it costs {2}, and so does blocking with it', () => {
    const { s, ogre, bear } = board(2);
    expect(attackTaxes(s, [{ attacker: ogre, defender: 'p2' }]).map((x) => x.cost)).toEqual([{ mana: [{ kind: 'generic', amount: 2 }] }]);
    expect(blockTaxes(s, [{ blocker: ogre, attacker: bear }]).map((x) => x.cost)).toEqual([{ mana: [{ kind: 'generic', amount: 2 }] }]);
  });
  it('negative: another creature attacks and blocks free, and the opponent\'s own Behemoth is their cost, not a cost of your creatures', () => {
    const { s, bear } = board(2);
    expect(attackTaxes(s, [{ attacker: bear, defender: 'p2' }])).toEqual([]);
    const theirBear = find(s, 'Test Bear', 'battlefield', 'p2');
    expect(blockTaxes(s, [{ blocker: theirBear, attacker: bear }])).toEqual([]);
    const theirOgre = find(s, 'Test Behemoth', 'battlefield', 'p2');
    expect(blockTaxes(s, [{ blocker: theirOgre, attacker: bear }]).map((x) => x.cost)).toEqual([{ mana: [{ kind: 'generic', amount: 2 }] }]);
  });
  it('played: with two lands the attack is declared and the two lands are tapped for the cost', () => {
    const { s: s0, ogre } = board(2);
    const s = settle(declareAttackers(toDeclareAttackers(s0), [[ogre]]));
    expect(s.combat?.attackers.map((a) => a.id)).toEqual([ogre]);
    expect(tappedLands(s, 'p1')).toBe(2);
  });
  it('played, negative: with one land the cost can\'t be paid, so the creature does not attack', () => {
    const { s: s0, ogre } = board(1);
    let s: GameState | null = null;
    try { s = settle(declareAttackers(toDeclareAttackers(s0), [[ogre]])); } catch { s = null; }
    expect(s === null || !(s.combat?.attackers ?? []).some((a) => a.id === ogre)).toBe(true);
  });
});

// ---- Fettergeist -------------------------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 118.12a, 109.2, 608.2h: "At the beginning of your upkeep, sacrifice ~ unless you pay {1} for each other creature you control." (the others are counted as it resolves)', () => {
  const GEIST = mk('Test Geist', 'Creature — Spirit', 'Flying\nAt the beginning of your upkeep, sacrifice this creature unless you pay {1} for each other creature you control.', ['3', '4']);
  const BEAR = mk('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const upkeep = (mine: number, theirs: number, lands: number): GameState =>
    advanceTo(scenario([], { defs: [GEIST, BEAR], p1: { battlefield: ['Test Geist', ...Array<string>(mine).fill('Test Bear'), ...Array<string>(lands).fill('Plains')] }, p2: { battlefield: Array<string>(theirs).fill('Test Bear') } }), 3, 'upkeep');
  it('is full', () => expect(full(GEIST)).toBe(true));
  it('with two other creatures the price is {2}: paid with two lands, it stays', () => {
    const s = resolveAll(upkeep(2, 0, 2), { yes: true });
    expect(named(s, 'Test Geist').length).toBe(1);
    expect(tappedLands(s, 'p1')).toBe(2);
  });
  it('declining the payment sacrifices it', () => {
    const s = resolveAll(upkeep(2, 0, 2), { yes: false });
    expect(named(s, 'Test Geist').length).toBe(0);
    expect(inYard(s, 'Test Geist')).toBe(true);
  });
  it('negative: two other creatures and one land: the price can\'t be paid, it is sacrificed', () => {
    const s = resolveAll(upkeep(2, 0, 1), { yes: true });
    expect(named(s, 'Test Geist').length).toBe(0);
  });
  it('negative: it does not count itself, and an opponent\'s creatures are not counted: alone, with no land, it stays and nothing is paid', () => {
    const s = resolveAll(upkeep(0, 3, 0), { yes: true });
    expect(named(s, 'Test Geist').length).toBe(1);
  });
  it('one other creature and one land: the price is {1}, not {2} (itself is not counted)', () => {
    const s = resolveAll(upkeep(1, 2, 1), { yes: true });
    expect(named(s, 'Test Geist').length).toBe(1);
    expect(tappedLands(s, 'p1')).toBe(1);
  });
});

// ---- Ral's Staticaster -------------------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 611.2c, 608.2h, 613.4c: "Whenever ~ attacks, if you control a Ral planeswalker, ~ gets +1/+0 for each card in your hand until end of turn."', () => {
  const CASTER = mk('Test Staticaster', 'Creature — Viashino Wizard', 'Trample\nWhenever this creature attacks, if you control a Ral planeswalker, this creature gets +1/+0 for each card in your hand until end of turn.', ['3', '3']);
  const walker = (name: string, sub: string): CardDef => compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: `Legendary Planeswalker — ${sub}`, oracle_text: '+1: You gain 1 life.', colors: [], loyalty: '4' } as OracleCard);
  const RAL = walker('Test Ral', 'Ral');
  const OTHER = walker('Test Jace', 'Jace');
  const attack = (walker: string | null, cards: number): { s: GameState; id: ObjectId } => {
    const s0 = scenario([], { defs: [CASTER, RAL, OTHER], p1: { battlefield: ['Test Staticaster', ...(walker === null ? [] : [{ name: walker, counters: { loyalty: 4 } } as never])], hand: Array<string>(cards).fill('Plains') } });
    const id = find(s0, 'Test Staticaster', 'battlefield', 'p1');
    if (walker !== null) expect(named(s0, walker).length).toBe(1); // the planeswalker is there as the creature attacks
    return { s: resolveAll(settle(declareAttackers(toDeclareAttackers(s0), [[id]]))), id };
  };
  it('is full', () => expect(full(CASTER)).toBe(true));
  it('with a Ral planeswalker and three cards in hand it attacks as a 6/3 until end of turn', () => {
    const { s, id } = attack('Test Ral', 3);
    expect(power(s, id)).toBe(6);
    expect(Number(getChars(s, id)!.toughness)).toBe(3);
    expect(power(advanceTo(s, 2, 'upkeep'), id)).toBe(3);
  });
  it('the number is fixed as the ability resolves (CR 611.2c, 608.2h): a card that leaves the hand later changes nothing', () => {
    const { s, id } = attack('Test Ral', 3);
    const t = structuredClone(s);
    const gone = t.zones.hand['p1']!.pop()!;
    t.objects[gone]!.zone = 'graveyard';
    t.zones.graveyard['p1']!.push(gone);
    expect(power(t, id)).toBe(6);
  });
  it('negative: with an empty hand it gets nothing', () => {
    const { s, id } = attack('Test Ral', 0);
    expect(power(s, id)).toBe(3);
  });
  it('negative: without a Ral planeswalker (another planeswalker does not count) the ability does not trigger', () => {
    expect(power(attack(null, 3).s, attack(null, 3).id)).toBe(3);
    const { s, id } = attack('Test Jace', 3);
    expect(power(s, id)).toBe(3);
  });
});
