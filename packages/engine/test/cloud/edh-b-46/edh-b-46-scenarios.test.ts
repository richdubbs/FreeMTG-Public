/**
 * edh-b-46 (Commander group B, part 2, 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the cards' wordings, design 6.10), in four-player games. CR cites checked against the Comprehensive Rules of 2026-09-25. Scryfall rulings quoted at each group.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, advanceTo, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { declareAttackers, lifeOf, passUntil, toDeclareAttackers } from '../../m4/helpers';
import { getChars } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

interface Script { objects?: ((options: ObjectId[], s: GameState) => ObjectId[])[]; targets?: ObjectId[][]; yes?: boolean[]; divisions?: number[][]; players?: PlayerId[][]; numbers?: number[] }
function drive(s0: GameState, script: Script): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseObjects') { const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: pick ? pick(p.options, s) : p.options.slice(0, p.min) }); }
    else if (p.kind === 'chooseTargets') { const pl = script.players?.shift(); s = answer(s, { kind: 'chooseTargets', targets: (pl ? pl.map((id) => ({ kind: 'player', id })) : (script.targets?.shift() ?? []).map((id) => ({ kind: 'object', id }))) as never }); }
    else if (p.kind === 'chooseDivision') s = answer(s, { kind: 'chooseDivision', amounts: script.divisions?.shift() ?? p.targets.map((_t, i) => (i === 0 ? p.total - (p.targets.length - 1) : 1)) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: script.numbers?.shift() ?? p.min });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
const settle = (s0: GameState, script: Script = {}): GameState => { let s = drive(s0, script); for (let guard = 0; s.zones.stack.length > 0 && guard < 80; guard++) s = drive(pass(s), script); return s; };
/** Everyone passes until the top object of the stack has resolved (one object fewer on the stack). */
const settleTop = (s0: GameState, script: Script = {}): GameState => { const n = s0.zones.stack.length; let s = s0; for (let guard = 0; s.zones.stack.length >= n && guard < 40; guard++) s = drive(pass(s), script); return s; };
function castFree(s0: GameState, name: string, script: Script = {}, who: PlayerId = 'p1'): GameState {
  return settle(act(s0, { type: 'cast', player: who, card: find(s0, name, 'hand', who) }), script);
}
const mine = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const onBf = (s: GameState, id: ObjectId): boolean => s.zones.battlefield.includes(id);
const dmg = (s: GameState, id: ObjectId): number => s.objects[id]!.damage;
const powerOf = (s: GameState, id: ObjectId): number => Number(getChars(s, id).power);
void powerOf; void mine; void legalActions; void castFree; void settleTop; void onBf; void dmg;


const tokensOf = (s: GameState, who: PlayerId): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === who).map((id) => s.defs[s.objects[id]!.defId]!.name).sort();
const untappedLands = (s: GameState, who: PlayerId): number => mine(s, 'Plains', who).filter((id) => !s.objects[id]!.tapped).length;

// ---- Overencumbered ----------------------------------------------------------------------------------------------------------------------------------------------
// Scryfall has only the token rulings (Food, Junk) for it. CR 303.4 (an Aura on a player), 111.10 (predefined tokens), 118.12 and 608.2d (an optional payment as the ability
// resolves), 508.1 (declaring attackers), 506.1.

const BURDEN = card('Test Burden', 'Enchantment — Aura', 'Enchant opponent\nWhen ~ enters, enchanted opponent creates a Clue token, a Food token, and a Junk token.\nAt the beginning of combat on enchanted opponent\'s turn, that player may pay {1} for each artifact they control. If they don\'t, creatures can\'t attack this combat.', { cost: '{1}' });
const B_OGRE = card('Test Burden Ogre', 'Creature — Ogre', '', { cost: '{2}', pt: ['3', '3'] });
const B_RELIC = card('Test Burden Relic', 'Artifact', '', { cost: '{1}' });

describe('CR 303.4, 111.10, 118.12: "When ~ enters, enchanted opponent creates a Clue token, a Food token, and a Junk token." / "... that player may pay {1} for each artifact they control. If they don\'t, creatures can\'t attack this combat."', () => {
  const defs = [BURDEN, B_OGRE, B_RELIC];
  /** p1 enchants p2, who has the Ogre, `lands` Plains and `relics` more artifacts; then p2's beginning of combat (turn 2), the trigger on the stack. */
  const combat = (lands: number, relics = 0): GameState => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Burden'], battlefield: ['Plains'] }, p2: { battlefield: ['Test Burden Ogre', ...Array.from({ length: lands }, () => 'Plains'), ...Array.from({ length: relics }, () => 'Test Burden Relic')] } } });
    const s1 = castFree(s0, 'Test Burden', { players: [['p2']] });
    expect(tokensOf(s1, 'p2')).toEqual(['Clue Token', 'Food Token', 'Junk Token']);
    expect(tokensOf(s1, 'p1')).toEqual([]);
    return advanceTo(s1, 2, 'beginCombat');
  };
  const ogre = (s: GameState): ObjectId => find(s, 'Test Burden Ogre', 'battlefield');
  /** After the trigger: can the Ogre be declared as an attacker? */
  const canAttack = (s0: GameState): boolean => {
    const s = passUntil(s0, (x) => x.pending?.kind === 'declareAttackers' || x.turn.step === 'main2' || x.turn.number > 2, 'declare attackers or the end of combat');
    if (s.pending?.kind !== 'declareAttackers') return false;
    try { declareAttackers(s, [[ogre(s), 'p1']]); return true; } catch { return false; }
  };
  it('is automated', () => expect(full(BURDEN)).toBe(true));
  it('the enchanted opponent gets the three tokens; with three artifacts and three lands they pay {3} and their creatures can attack', () => {
    const s0 = combat(3);
    expect(s0.zones.stack.length).toBe(1);
    const s = settle(s0, { yes: [true] });
    expect(untappedLands(s, 'p2')).toBe(0);
    expect(canAttack(s)).toBe(true);
  });
  it('declining: nothing is paid and no creature can attack this combat (the negative case)', () => {
    const s = settle(combat(3), { yes: [false] });
    expect(untappedLands(s, 'p2')).toBe(3);
    expect(canAttack(s)).toBe(false);
  });
  it('the price is {1} for each artifact they control as the ability resolves: a fourth artifact makes it {4}, which three lands cannot pay', () => {
    const s = settle(combat(3, 1), { yes: [true] });
    expect(canAttack(s)).toBe(false);
    const t = settle(combat(4, 1), { yes: [true] });
    expect(untappedLands(t, 'p2')).toBe(0);
    expect(canAttack(t)).toBe(true);
  });
  it('fails closed: "pays" (no option) and a list joined by "or" are not these readings', () => {
    expect(full(card('Test Burden Neg', 'Enchantment', 'At the beginning of combat on your turn, you pay {1} for each artifact you control. If you don\'t, creatures can\'t attack this combat.'))).toBe(false);
    expect(full(card('Test Burden Neg', 'Enchantment', 'When ~ enters, target opponent creates a Clue token, a Food token, or a Junk token.'))).toBe(false);
  });
});

// ---- Archnemesis -------------------------------------------------------------------------------------------------------------------------------------------------
// No rulings on Scryfall. CR 508.1b (the player each creature attacks), 603.2c (one trigger for the declaration), 303.4 and 701.3a-b (an Aura moved to a player it can enchant;
// already attached there, nothing happens).

const NEMESIS = card('Test Nemesis', 'Enchantment — Aura', 'Enchant opponent\nWhenever you attack enchanted player, that player loses 2 life. You draw a card and gain 2 life.\nWhenever a player attacks you, you may attach ~ to that player.', { cost: '{1}' });
const N_OGRE = card('Test Nemesis Ogre', 'Creature — Ogre', '', { cost: '{2}', pt: ['3', '3'] });

describe('CR 508.1b, 603.2c, 303.4, 701.3a: "Whenever you attack enchanted player, that player loses 2 life. You draw a card and gain 2 life." / "Whenever a player attacks you, you may attach ~ to that player."', () => {
  const defs = [NEMESIS, N_OGRE];
  const start = (): GameState => {
    const s0 = mpScenario({ players: 4, life: 40, defs, zones: { p1: { hand: ['Test Nemesis'], battlefield: ['Plains', 'Test Nemesis Ogre', 'Test Nemesis Ogre'] }, p3: { battlefield: ['Test Nemesis Ogre'] }, p2: { battlefield: ['Test Nemesis Ogre'] } } });
    return castFree(s0, 'Test Nemesis', { players: [['p2']] });
  };
  const aura = (s: GameState): ObjectId => find(s, 'Test Nemesis', 'battlefield');
  const ogres = (s: GameState, who: PlayerId): ObjectId[] => mine(s, 'Test Nemesis Ogre', who);
  /** p1 attacks the given players with one Ogre each; everything that triggers resolves (no blocks are reached). */
  const attack = (s0: GameState, whom: PlayerId[]): GameState => {
    const s = toDeclareAttackers(s0);
    const mineO = ogres(s, 'p1');
    return settle(declareAttackers(s, whom.map((p, k) => [mineO[k]!, p] as [ObjectId, PlayerId])));
  };
  it('is automated', () => expect(full(NEMESIS)).toBe(true));
  it('attacking the enchanted player with two creatures: once, that player loses 2 life, you draw a card and gain 2 life', () => {
    const s0 = start();
    expect(s0.objects[aura(s0)]!.attachedTo).toBe('p2');
    const hand = s0.zones.hand.p1!.length;
    const s = attack(s0, ['p2', 'p2']);
    expect([lifeOf(s, 'p1'), lifeOf(s, 'p2'), lifeOf(s, 'p3')]).toEqual([42, 38, 40]);
    expect(s.zones.hand.p1!.length).toBe(hand + 1);
  });
  it('attacking another player only does nothing (the negative case); attacking both, the ability triggers once', () => {
    const s0 = start();
    const a = attack(s0, ['p3']);
    expect([lifeOf(a, 'p1'), lifeOf(a, 'p2'), lifeOf(a, 'p3')]).toEqual([40, 40, 40]);
    const b = attack(s0, ['p3', 'p2']);
    expect([lifeOf(b, 'p1'), lifeOf(b, 'p2'), lifeOf(b, 'p3')]).toEqual([42, 38, 40]);
  });
  /** p3's turn (turn 3): p3 attacks p1 with its Ogre; p1 answers the option. */
  const attackedBy = (who: PlayerId, turn: number, yes: boolean): GameState => {
    const s0 = advanceTo(start(), turn, 'beginCombat');
    const s = toDeclareAttackers(s0);
    return settle(declareAttackers(s, [[ogres(s, who)[0]!, 'p1']]), { yes: [yes] });
  };
  it('a player attacks you: you may attach it to that player, who is then the enchanted player; declining leaves it', () => {
    const yes = attackedBy('p3', 3, true);
    expect(yes.objects[aura(yes)]!.attachedTo).toBe('p3');
    const no = attackedBy('p3', 3, false);
    expect(no.objects[aura(no)]!.attachedTo).toBe('p2');
  });
  it('CR 701.3b: the enchanted player attacking you: attaching it to that player changes nothing', () => {
    const s = attackedBy('p2', 2, true);
    expect(s.objects[aura(s)]!.attachedTo).toBe('p2');
  });
  it('fails closed: attaching to a group of players, to you, or to the defending player is not automated', () => {
    for (const text of ['Whenever a player attacks you, you may attach ~ to each opponent.', 'Whenever a player attacks you, you may attach ~ to you.', 'Whenever a creature you control attacks, you may attach ~ to defending player.']) {
      expect(full(card('Test Nemesis Neg', 'Enchantment — Aura', `Enchant player\n${text}`)), text).toBe(false);
    }
  });
});

// ---- Garland, Royal Kidnapper ------------------------------------------------------------------------------------------------------------------------------------
// Rulings 2025-10-02: "While Garland is on the battlefield, creatures you control but don't own can't be sacrificed for any reason. ... You also can't sacrifice one of them to
// pay a cost that requires you to sacrifice a creature."; "As a player becomes the monarch, the current monarch (if any) ceases being the monarch."; "While Garland's second
// ability is on the stack, if that opponent stops being the monarch before it resolves, you won't gain control of the target creature at all." CR 726.1, 611.2b, 701.21a.

const KIDNAPPER = card('Test Kidnapper', 'Legendary Creature — Human Knight', 'When ~ enters, target opponent becomes the monarch.\nWhenever an opponent becomes the monarch, gain control of target creature that player controls for as long as they\'re the monarch.\nCreatures you control but don\'t own get +2/+2 and can\'t be sacrificed.', { pt: ['2', '2'] });
const K_OGRE = card('Test Kidnap Ogre', 'Creature — Ogre', '', { cost: '{2}', pt: ['3', '3'] });
const K_DECREE = card('Test Kidnap Decree', 'Sorcery', 'Target opponent becomes the monarch.');
const K_CROWN = card('Test Kidnap Crown', 'Sorcery', 'You become the monarch.');
const K_ALTAR = card('Test Kidnap Altar', 'Artifact', '{0}, Sacrifice a creature: You gain 1 life.');

describe('CR 726.1, 611.2b, 701.21a: "... gain control of target creature that player controls for as long as they\'re the monarch." / "Creatures you control but don\'t own get +2/+2 and can\'t be sacrificed."', () => {
  const defs = [KIDNAPPER, K_OGRE, K_DECREE, K_CROWN, K_ALTAR];
  /** p1 casts the Kidnapper: p2 becomes the monarch, and p1 takes p2's Ogre. */
  const start = (): GameState => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Kidnapper', 'Test Kidnap Decree', 'Test Kidnap Crown'], battlefield: ['Test Kidnap Altar'] }, p2: { battlefield: ['Test Kidnap Ogre'] }, p3: { battlefield: ['Test Kidnap Ogre'] } } });
    const ogre2 = mine(s0, 'Test Kidnap Ogre', 'p2')[0]!;
    return castFree(s0, 'Test Kidnapper', { players: [['p2']], targets: [[ogre2]] });
  };
  const ctrl = (s: GameState, id: ObjectId): PlayerId => getChars(s, id).controller as PlayerId;
  it('is automated', () => expect(full(KIDNAPPER)).toBe(true));
  it('the opponent becomes the monarch and you control their creature, which gets +2/+2 (you don\'t own it); your own creature gets nothing', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p2: { battlefield: ['Test Kidnap Ogre'] } } });
    const ogre = find(s0, 'Test Kidnap Ogre', 'battlefield');
    const s = start();
    expect(s.designations.monarch).toBe('p2');
    const stolen = findAll(s, 'Test Kidnap Ogre', 'battlefield').find((id) => s.objects[id]!.owner === 'p2')!;
    expect(ctrl(s, stolen)).toBe('p1');
    expect([powerOf(s, stolen), Number(getChars(s, stolen).toughness)]).toEqual([5, 5]);
    expect(powerOf(s, find(s, 'Test Kidnapper', 'battlefield'))).toBe(2);
    void ogre;
  });
  it('ruling: the creature you control but don\'t own cannot be sacrificed to pay a cost: only your own creature is offered', () => {
    const s = start();
    const stolen = findAll(s, 'Test Kidnap Ogre', 'battlefield').find((id) => s.objects[id]!.owner === 'p2')!;
    let offered: ObjectId[] = [];
    const t = settle(act(s, { type: 'activate', player: 'p1', source: find(s, 'Test Kidnap Altar', 'battlefield'), ability: 'p:0:0' } as never), { objects: [(o) => { offered = o; return o.slice(0, 1); }] });
    expect(offered.includes(stolen)).toBe(false);
    expect(onBf(t, stolen)).toBe(true);
    expect(findAll(t, 'Test Kidnapper', 'battlefield').length).toBe(0); // the Kidnapper (yours) was the only creature that could be sacrificed
  });
  it('another opponent becomes the monarch: the first creature goes back (its controller is no longer the monarch) and you take one of the new monarch\'s', () => {
    const s = start();
    const stolen2 = findAll(s, 'Test Kidnap Ogre', 'battlefield').find((id) => s.objects[id]!.owner === 'p2')!;
    const ogre3 = findAll(s, 'Test Kidnap Ogre', 'battlefield').find((id) => s.objects[id]!.owner === 'p3')!;
    const t = castFree(s, 'Test Kidnap Decree', { players: [['p3']], targets: [[ogre3]] });
    expect(t.designations.monarch).toBe('p3');
    expect([ctrl(t, stolen2), ctrl(t, ogre3)]).toEqual(['p2', 'p1']);
    expect(powerOf(t, stolen2)).toBe(3);
  });
  it('you becoming the monarch ends the control and triggers nothing (you are no opponent: the negative case)', () => {
    const s = start();
    const stolen2 = findAll(s, 'Test Kidnap Ogre', 'battlefield').find((id) => s.objects[id]!.owner === 'p2')!;
    const t = castFree(s, 'Test Kidnap Crown');
    expect(t.designations.monarch).toBe('p1');
    expect(ctrl(t, stolen2)).toBe('p2');
    expect(findAll(t, 'Test Kidnap Ogre', 'battlefield').every((id) => ctrl(t, id) !== 'p1')).toBe(true);
  });
  it('review: the Kidnapper leaving does not end the control (the duration names only the monarch); the monarch changing later still does', () => {
    const BOLT = card('Test Kidnap Bolt', 'Instant', 'Destroy target creature.');
    const s0 = mpScenario({ players: 4, defs: [...defs, BOLT], zones: { p1: { hand: ['Test Kidnapper', 'Test Kidnap Bolt', 'Test Kidnap Crown'] }, p2: { battlefield: ['Test Kidnap Ogre'] } } });
    const ogre = find(s0, 'Test Kidnap Ogre', 'battlefield');
    const s1 = castFree(s0, 'Test Kidnapper', { players: [['p2']], targets: [[ogre]] });
    const s2 = castFree(s1, 'Test Kidnap Bolt', { targets: [[find(s1, 'Test Kidnapper', 'battlefield')]] });
    expect(findAll(s2, 'Test Kidnapper', 'battlefield').length).toBe(0);
    expect(ctrl(s2, ogre)).toBe('p1');
    expect(powerOf(s2, ogre)).toBe(3); // the +2/+2 went with the Kidnapper
    const s3 = castFree(s2, 'Test Kidnap Crown');
    expect(ctrl(s3, ogre)).toBe('p2');
  });
  it('fails closed: another "for as long as" condition is not automated by this round', () => {
    expect(full(card('Test Kidnap Neg', 'Creature — Human', 'Whenever an opponent becomes the monarch, gain control of target creature that player controls for as long as you control three or more artifacts.', { pt: ['1', '1'] }))).toBe(false);
  });
});
