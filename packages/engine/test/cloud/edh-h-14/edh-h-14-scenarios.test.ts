/**
 * edh-h-14 (Commander group F, round edh-h-14): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) is the active player, Bob (p2) the opponent. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (unverified).
 *
 *   CR 509.1c, 604.1          "All creatures with reach able to block ~ do so." (Talruum Piper: "with flying")
 *   CR 509.1a, 611.2a         "That creature can block up to two additional creatures this turn." (Yare)
 *   CR 601.3, 506.1, 509.1    "Cast ~ only before blockers are declared." (Rapid Fire)
 *   CR 615.1a, 603.2, 611.2c  "Whenever ~ becomes blocked, prevent all combat damage that would be dealt by it this turn." (Ignoble Soldier)
 *   CR 120.3, 508.1d, 603.4   "At the beginning of your upkeep, if you don't control a creature named ..., ~ deals 3 damage to you and attacks this turn if able." (Kookus)
 *   CR 205.4a, 613.1d         "All lands are no longer snow." (Melting)
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, advanceTo, find, legal, pass, scenario } from '../../m3/scenario';
import { declareAttackers, declareBlockers, passUntil, toDeclareAttackers, toStep, tweak } from '../../m4/helpers';
import { card, full, settle } from '../cmd3/helpers';

const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const bf = (s: GameState, defId: string, p: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && s.objects[id]!.controller === p);
const answerBlocks = (s: GameState, blocks: { blocker: ObjectId; attacker: ObjectId }[]) => ({ type: 'answer' as const, player: s.pending!.player, decisionId: s.pending!.id, answer: { kind: 'declareBlockers' as const, blocks } });
const answerAttacks = (s: GameState, attackers: ObjectId[]) => ({ type: 'answer' as const, player: s.pending!.player, decisionId: s.pending!.id, answer: { kind: 'declareAttackers' as const, attacks: attackers.map((attacker) => ({ attacker, defender: 'p2' })) } });
const toBlocks = (s0: GameState, ids: ObjectId[]): GameState => passUntil(declareAttackers(toDeclareAttackers(s0), ids.map((id) => [id] as [ObjectId])), (x) => x.pending?.kind === 'declareBlockers' || x.turn.step === 'combatDamage' || x.turn.step === 'endCombat', 'blockers or damage');
const castable = (s: GameState, name: string, player = 'p1'): boolean => legal(s, player, 'cast').some((a) => s.defs[s.objects[a.object!]!.defId]!.name === name);

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4']);
const SPIDER = card('Test Spider', 'Creature — Spider', 'Reach', ['1', '3']);

describe('CR 509.1c, 604.1: "All creatures with reach able to block ~ do so." (Talruum Piper)', () => {
  const PIPER = card('Test Piper', 'Creature — Minotaur', 'All creatures with reach able to block ~ do so.', ['3', '3']);
  const defs = [PIPER, BEAR, OGRE, SPIDER];
  it('is full', () => expect(full(PIPER)).toBe(true));
  it('a creature with reach must block it; a creature without reach need not', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Piper'] }, p2: { battlefield: ['Test Spider', 'Test Ogre'] } });
    const piper = bf(s0, 'Test Piper', 'p1')[0]!;
    const s = toBlocks(s0, [piper]);
    expect(s.pending?.kind).toBe('declareBlockers');
    const spider = bf(s, 'Test Spider', 'p2')[0]!;
    const ogre = bf(s, 'Test Ogre', 'p2')[0]!;
    expect(applyAction(s, answerBlocks(s, [])).error).toBeDefined();
    expect(applyAction(s, answerBlocks(s, [{ blocker: ogre, attacker: piper }])).error).toBeDefined(); // the Ogre alone leaves the Spider's requirement unmet
    expect(applyAction(s, answerBlocks(s, [{ blocker: spider, attacker: piper }])).error).toBeUndefined(); // the Ogre has no reach: it may stay back
    expect(applyAction(s, answerBlocks(s, [{ blocker: spider, attacker: piper }, { blocker: ogre, attacker: piper }])).error).toBeUndefined();
  });
  it('no creature with reach (negative): nobody must block', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Piper'] }, p2: { battlefield: ['Test Ogre', 'Test Bear'] } });
    const s = toBlocks(s0, [bf(s0, 'Test Piper', 'p1')[0]!]);
    expect(applyAction(s, answerBlocks(s, [])).error).toBeUndefined();
  });
  it('another creature attacking (negative): the creature with reach need not block it', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Piper', 'Test Bear'] }, p2: { battlefield: ['Test Spider'] } });
    const s = toBlocks(s0, [bf(s0, 'Test Bear', 'p1')[0]!]);
    expect(applyAction(s, answerBlocks(s, [])).error).toBeUndefined();
  });
  it('a tapped creature with reach is not able to block (negative, CR 509.1a)', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Piper'] }, p2: { battlefield: [{ name: 'Test Spider', tapped: true }] } });
    const s = passUntil(declareAttackers(toDeclareAttackers(s0), [[bf(s0, 'Test Piper', 'p1')[0]!]]), (x) => x.pending?.kind === 'declareBlockers' || x.turn.step === 'combatDamage' || x.turn.step === 'endCombat', 'blockers or damage');
    if (s.pending?.kind === 'declareBlockers') expect(applyAction(s, answerBlocks(s, [])).error).toBeUndefined();
    else expect(['combatDamage', 'endCombat']).toContain(s.turn.step);
  });
});

describe('CR 509.1a, 611.2a: "Target creature gets +1/+1 until end of turn. That creature can block up to two additional creatures this turn." (Yare)', () => {
  const GUARD = card('Test Guard Order', 'Instant', 'Target creature gets +1/+1 until end of turn. That creature can block up to two additional creatures this turn.');
  const defs = [GUARD, BEAR, OGRE];
  const board = (attackers: number): GameState => scenario([], { defs, p1: { battlefield: Array(attackers).fill('Test Bear') as string[] }, p2: { battlefield: ['Test Ogre'], hand: ['Test Guard Order'] } });
  /** Bob casts the instant on his Ogre in Alice's first main phase, then Alice attacks with every Bear. */
  const withSpell = (attackers: number): GameState => {
    let s = pass(board(attackers)); // Alice passes priority: Bob may cast
    expect(s.pending?.player).toBe('p2');
    const ogre = bf(s, 'Test Ogre', 'p2')[0]!;
    s = settle(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Guard Order', 'hand', 'p2') }), { targets: [{ kind: 'object', id: ogre } as never] });
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = pass(s);
    expect(s.zones.stack.length).toBe(0);
    return toBlocks(s, bf(s, 'Test Bear', 'p1'));
  };
  it('is full', () => expect(full(GUARD)).toBe(true));
  it('the creature may block three attackers (one plus two more), not four', () => {
    const s = withSpell(4);
    expect(s.pending?.kind).toBe('declareBlockers');
    const ogre = bf(s, 'Test Ogre', 'p2')[0]!;
    const bears = bf(s, 'Test Bear', 'p1');
    expect(applyAction(s, answerBlocks(s, bears.slice(0, 3).map((attacker) => ({ blocker: ogre, attacker })))).error).toBeUndefined();
    expect(applyAction(s, answerBlocks(s, bears.map((attacker) => ({ blocker: ogre, attacker })))).error).toBeDefined();
    expect(applyAction(s, answerBlocks(s, [])).error).toBeUndefined(); // "can": no requirement to block
  });
  it('without the spell (negative): one attacker only', () => {
    const s0 = board(2);
    const s = toBlocks(s0, bf(s0, 'Test Bear', 'p1'));
    const ogre = bf(s, 'Test Ogre', 'p2')[0]!;
    expect(applyAction(s, answerBlocks(s, bf(s, 'Test Bear', 'p1').map((attacker) => ({ blocker: ogre, attacker })))).error).toBeDefined();
  });
  it('the effect ends at end of turn (negative, CR 611.2a, 514.2): on a later turn the creature blocks one attacker again', () => {
    let s = withSpell(2);
    s = declareBlockers(s, []);
    s = advanceTo(s, 3, 'main1');
    s = toBlocks(s, bf(s, 'Test Bear', 'p1'));
    const ogre = bf(s, 'Test Ogre', 'p2')[0]!;
    expect(applyAction(s, answerBlocks(s, bf(s, 'Test Bear', 'p1').map((attacker) => ({ blocker: ogre, attacker })))).error).toBeDefined();
  });
});

describe('CR 601.3, 506.1, 509.1: "Cast ~ only before blockers are declared." (Rapid Fire)', () => {
  const VOLLEY = card('Test Volley', 'Instant', 'Cast ~ only before blockers are declared.\nTarget creature gets +2/+1 until end of turn.');
  const defs = [VOLLEY, BEAR, OGRE];
  const board = (): GameState => scenario([], { defs, p1: { battlefield: ['Test Bear'], hand: ['Test Volley'] }, p2: { battlefield: ['Test Ogre'], hand: ['Test Volley'] } });
  it('is full', () => expect(full(VOLLEY)).toBe(true));
  it('castable in the first main phase and in the declare attackers step', () => {
    const s0 = board();
    expect(castable(s0, 'Test Volley')).toBe(true);
    const s = toStep(declareAttackers(toDeclareAttackers(s0), [[bf(s0, 'Test Bear', 'p1')[0]!]]), 'declareAttackers');
    expect(castable(s, 'Test Volley')).toBe(true);
  });
  it('not castable once blockers are declared, in the combat damage step or after combat (negative), by either player', () => {
    const s0 = board();
    let s = toBlocks(s0, [bf(s0, 'Test Bear', 'p1')[0]!]);
    s = declareBlockers(s, []);
    s = toStep(s, 'declareBlockers');
    expect(castable(s, 'Test Volley')).toBe(false);
    const bob = pass(s);
    if (bob.pending?.player === 'p2' && bob.turn.step === 'declareBlockers') expect(castable(bob, 'Test Volley', 'p2')).toBe(false);
    s = advanceTo(s, 1, 'main2');
    expect(castable(s, 'Test Volley')).toBe(false);
  });
  it('the opponent may cast it in the active player\'s first main phase (any turn, CR 601.3)', () => {
    const s = pass(board());
    expect(s.pending?.player).toBe('p2');
    expect(castable(s, 'Test Volley', 'p2')).toBe(true);
  });
});

describe('CR 615.1a, 603.2, 611.2c: "Whenever ~ becomes blocked, prevent all combat damage that would be dealt by it this turn." (Ignoble Soldier)', () => {
  const SOLDIER = card('Test Meek Soldier', 'Creature — Human Soldier', 'Whenever ~ becomes blocked, prevent all combat damage that would be dealt by it this turn.', ['3', '3']);
  const defs = [SOLDIER, BEAR, OGRE];
  const damageOf = (s: GameState, id: ObjectId): number => s.objects[id]?.damage ?? -1;
  it('is full', () => expect(full(SOLDIER)).toBe(true));
  it('blocked: it deals no combat damage, its blocker still deals damage to it; another blocked attacker deals its damage (negative)', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Meek Soldier', 'Test Bear'] }, p2: { battlefield: ['Test Ogre', 'Test Ogre'] } });
    const soldier = bf(s0, 'Test Meek Soldier', 'p1')[0]!;
    const bear = bf(s0, 'Test Bear', 'p1')[0]!;
    let s = toBlocks(s0, [soldier, bear]);
    const [o1, o2] = bf(s, 'Test Ogre', 'p2');
    s = declareBlockers(s, [[o1!, soldier], [o2!, bear]]);
    s = toStep(s, 'endCombat');
    expect(damageOf(s, o1!)).toBe(0); // the Soldier's 3 damage is prevented
    expect(damageOf(s, o2!)).toBe(2); // the Bear's is not
    expect(s.zones.graveyard['p1']!.map((id) => s.objects[id]!.defId).sort()).toEqual(['Test Bear', 'Test Meek Soldier']); // 4 damage to each of them
    expect(life(s, 'p2')).toBe(20);
  });
  it('not blocked (negative): it deals its combat damage', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Meek Soldier'] }, p2: { battlefield: ['Test Ogre'] } });
    let s = toBlocks(s0, [bf(s0, 'Test Meek Soldier', 'p1')[0]!]);
    s = declareBlockers(s, []);
    s = toStep(s, 'endCombat');
    expect(life(s, 'p2')).toBe(17);
  });
});

describe('CR 120.3, 508.1d, 603.4: "At the beginning of your upkeep, if you don\'t control a creature named Test Warden, ~ deals 2 damage to you and attacks this turn if able." (Kookus)', () => {
  const DJINN = card('Test Djinn', 'Creature — Djinn', "At the beginning of your upkeep, if you don't control a creature named Test Warden, ~ deals 2 damage to you and attacks this turn if able.", ['3', '5']);
  const WARDEN = card('Test Warden', 'Creature — Human', '', ['1', '1']);
  const defs = [DJINN, WARDEN, BEAR];
  const upkeep = (s0: GameState): GameState => {
    let s = advanceTo(s0, 3, 'upkeep');
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = pass(s);
    return s;
  };
  it('is full, and its JSON is the two instructions in order', () => {
    expect(full(DJINN)).toBe(true);
    expect(JSON.stringify(DJINN.faces[0]!.abilities)).toContain('"steps":[{"op":"damage","source":{"ref":"self"},"to":{"ref":"you"},"amount":2},{"op":"effect","duration":{"d":"endOfTurn"},"effects":[{"s":"restrict","subject":{"ref":"self"},"mode":"mustIfAble","action":"attack"}]}]');
  });
  it('no such creature: 2 damage to you, and the creature must attack this turn', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Djinn', 'Test Bear'] } });
    let s = upkeep(s0);
    expect(life(s, 'p1')).toBe(18);
    s = toDeclareAttackers(s);
    const djinn = bf(s, 'Test Djinn', 'p1')[0]!;
    const bear = bf(s, 'Test Bear', 'p1')[0]!;
    expect(applyAction(s, answerAttacks(s, [])).error).toBeDefined();
    expect(applyAction(s, answerAttacks(s, [bear])).error).toBeDefined(); // the Bear attacking does not meet the Djinn's requirement
    expect(applyAction(s, answerAttacks(s, [djinn])).error).toBeUndefined();
  });
  it('you control the named creature (negative, CR 603.4): no damage and no requirement', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Djinn', 'Test Warden'] } });
    let s = upkeep(s0);
    expect(life(s, 'p1')).toBe(20);
    s = toDeclareAttackers(s);
    expect(applyAction(s, answerAttacks(s, [])).error).toBeUndefined();
  });
  it('a tapped creature is not able to attack (negative, CR 508.1d): no attack is required', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Djinn'] } });
    let s = upkeep(s0);
    expect(life(s, 'p1')).toBe(18);
    s = tweak(s, (t) => { t.objects[bf(t, 'Test Djinn', 'p1')[0]!]!.tapped = true; });
    s = passUntil(s, (x) => x.pending?.kind === 'declareAttackers' || x.turn.step === 'main2', 'attackers or the second main phase');
    if (s.pending?.kind === 'declareAttackers') expect(applyAction(s, answerAttacks(s, [])).error).toBeUndefined();
  });
});

describe('CR 205.4a, 613.1d: "All lands are no longer snow." (Melting)', () => {
  const THAW = card('Test Thaw', 'Enchantment', 'All lands are no longer snow.');
  const SNOWFIELD = compileCard({ name: 'Test Snowfield', layout: 'normal', mana_cost: '', type_line: 'Snow Land', oracle_text: '{T}: Add {C}.', colors: [] } as OracleCard);
  const YETI = compileCard({ name: 'Test Yeti', layout: 'normal', mana_cost: '{2}', type_line: 'Legendary Snow Creature — Yeti', oracle_text: '', colors: [], power: '3', toughness: '3' } as OracleCard);
  const defs = [THAW, SNOWFIELD, YETI];
  const supers = (s: GameState, defId: string, p: string): string[] => [...getChars(s, bf(s, defId, p)[0]!)!.supertypes].sort();
  it('is full', () => expect(full(THAW)).toBe(true));
  it('every land, of each player, loses snow; a snow creature keeps it, and its other supertypes stay', () => {
    const s = scenario([], { defs, p1: { battlefield: ['Test Thaw', 'Test Snowfield', 'Test Yeti'] }, p2: { battlefield: ['Test Snowfield'] } });
    expect(supers(s, 'Test Snowfield', 'p1')).toEqual([]);
    expect(supers(s, 'Test Snowfield', 'p2')).toEqual([]);
    expect(supers(s, 'Test Yeti', 'p1')).toEqual(['Legendary', 'Snow']);
  });
  it('without the enchantment (negative): the land is snow', () => {
    const s = scenario([], { defs, p1: { battlefield: ['Test Snowfield'] } });
    expect(supers(s, 'Test Snowfield', 'p1')).toEqual(['Snow']);
  });
});
