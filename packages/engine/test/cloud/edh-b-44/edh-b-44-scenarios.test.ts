/**
 * edh-b-44 (Commander group B, EDHREC ranks 10,001-30,000): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names, the cards' wordings, design 6.10), in four-player games. Scryfall rulings fetched 2026-11-10.
 *
 *   CR 702.134a, 702.134c, 608.2b, 122.1  "Equipped creature gets +1/+1 and has mentor. Whenever equipped creature mentors a creature, put a shield counter on that creature." (Aegis of
 *                                        the Legion; rulings 2024-02-02: the ability triggers when a mentor ability of the equipped creature resolves, so the Equipment must be
 *                                        attached then; a mentor ability whose target is illegal as it would resolve does nothing, and no shield counter is put)
 *   CR 506.2, 508.1b, 603.4, 608.2d       "Whenever a player attacks, if they aren't attacking you, that player chooses an attacking creature. It gets +2/+0 until end of turn."
 *                                        (Mirkwood Trapper; ruling 2023-06-16: an attack on a planeswalker you control but not on you still triggers it)
 *   CR 608.2c, 608.2d, 101.4, 406.1       "Choose a creature you control, then each opponent chooses a creature they control with equal or lesser power. If you chose a creature this
 *                                        way, exile each creature not chosen by any player this way." (Sculpted Sunburst; rulings 2022-06-10: nothing is targeted, the choices are
 *                                        made as it resolves; if you choose no creature, no creature is exiled)
 *   CR 614.15, 701.8a, 608.2c, 400.7      "Destroy all enchantments. Threshold — If there are seven or more cards in your graveyard, instead destroy all enchantments, then return all
 *                                        cards in your graveyard destroyed this way to the battlefield." (Cleansing Meditation; rulings 2004-10-04, 2005-08-01: a returning Aura is
 *                                        put onto a permanent that was already on the battlefield, without targeting; with no legal permanent it stays in the graveyard)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, advanceTo, answer, find, findAll, legal, pass } from '../../m3/scenario';
import { lifeOf, mpScenario } from '../../m12/rules/helpers';
import { charsOfObject } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

type Target = { kind: 'object'; id: ObjectId } | { kind: 'player'; id: PlayerId };
interface Script { targets?: Target[][]; objects?: ((options: ObjectId[], s: GameState) => ObjectId[])[]; names?: string[]; colors?: string[]; options?: string[]; numbers?: number[]; yes?: boolean[]; seen?: { names: string[][]; objects: { player: PlayerId; options: ObjectId[] }[] } }
/** Answer every decision that is not a priority decision: targets, object choices and option choices from the script (in order), costs paid automatically. */
function drive(s0: GameState, script: Script): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] } as unknown as DecisionAnswer);
    else if (p.kind === 'chooseObjects') { script.seen?.objects.push({ player: p.player, options: [...p.options] }); const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: pick ? pick(p.options, s) : p.options.slice(0, p.min) }); }
    else if (p.kind === 'chooseName') { script.seen?.names.push([...(p.options ?? [])]); s = answer(s, { kind: 'chooseName', name: script.names?.shift() ?? p.options![0]! } as unknown as DecisionAnswer); }
    else if (p.kind === 'chooseOption') { const opts = p.options as { id: string; label: string }[]; const want = script.options?.shift(); const pick = want === undefined ? opts[0] : opts.find((o) => o.label === want); if (pick === undefined) throw new Error(`no option ${want} among ${JSON.stringify(opts)}`); s = answer(s, { kind: 'chooseOption', ids: [pick.id] } as unknown as DecisionAnswer); }
    else if (p.kind === 'chooseColor') s = answer(s, { kind: 'chooseColor', color: (script.colors?.shift() ?? 'W') as never });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: script.numbers?.shift() ?? p.min });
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

// ---- Faith's Shield ---------------------------------------------------------------------------------------------------------------------------------------------
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';

// ---- Aegis of the Legion ----------------------------------------------------------------------------------------------------------------------------------------

const AEGIS = card('Test Bulwark', 'Artifact — Equipment', 'Equipped creature gets +1/+1 and has mentor.\nWhenever equipped creature mentors a creature, put a shield counter on that creature.\nEquip {3}');
const KNIGHT = card('Test Knight', 'Creature — Human Knight', '', { pt: ['2', '2'] });
const SQUIRE = card('Test Squire', 'Creature — Human Soldier', '', { pt: ['1', '1'] });
const TUTOR = card('Test Tutor', 'Creature — Human Advisor', 'Mentor', { pt: ['3', '3'] });
const GROWTH = card('Test Growth', 'Instant', 'Target creature gets +3/+3 until end of turn.');

describe('CR 702.134c (Aegis of the Legion): "Whenever equipped creature mentors a creature, put a shield counter on that creature."', () => {
  const start = (equip: 'Test Knight' | 'Test Tutor' | null, extra: string[] = []): { s: GameState; knight: ObjectId; squire: ObjectId; gear: ObjectId } => {
    let s = mpScenario({ players: 4, defs: [AEGIS, KNIGHT, SQUIRE, TUTOR, GROWTH], zones: { p1: { battlefield: ['Test Bulwark', 'Test Knight', 'Test Squire', ...extra], hand: ['Test Growth'] } } });
    const gear = find(s, 'Test Bulwark', 'battlefield', 'p1');
    if (equip !== null) s = { ...s, objects: { ...s.objects, [gear]: { ...s.objects[gear]!, attachedTo: find(s, equip, 'battlefield', 'p1') } } };
    return { s, knight: find(s, 'Test Knight', 'battlefield', 'p1'), squire: find(s, 'Test Squire', 'battlefield', 'p1'), gear };
  };
  const attack = (s: GameState, ids: ObjectId[], script: Script): GameState => drive(declareAttackers(toDeclareAttackers(s), ids.map((id) => [id, 'p2'] as [ObjectId, PlayerId])), script);
  const counters = (s: GameState, id: ObjectId): Record<string, number> => Object.fromEntries(Object.entries(s.objects[id]!.counters).filter(([, n]) => n > 0));

  it('is automated; the equipped creature attacks, its mentor ability resolves on a smaller attacker, which gets the +1/+1 counter and then a shield counter', () => {
    expect(full(AEGIS)).toBe(true);
    const { s, knight, squire } = start('Test Knight');
    expect(Number(charsOfObject(s, s.objects[knight]!).power)).toBe(3);
    const s1 = attack(s, [knight, squire], { targets: [[{ kind: 'object', id: squire }]] });
    expect(s1.zones.stack.length).toBe(1); // the mentor ability the Equipment gives
    const s2 = settle(s1);
    expect(counters(s2, squire)).toEqual({ '+1/+1': 1, shield: 1 });
    expect(counters(s2, knight)).toEqual({});
  });
  it('negative: a mentor ability of a creature that is not the equipped one puts no shield counter (the Equipment is on another creature, or on none)', () => {
    for (const equip of ['Test Knight', null] as const) {
      const { s, squire } = start(equip, ['Test Tutor']);
      const tutor = find(s, 'Test Tutor', 'battlefield', 'p1');
      // only the creature with its own mentor and the small one attack: the equipped Knight stays home, so its mentor never triggers
      const s2 = settle(attack(s, [tutor, squire], { targets: [[{ kind: 'object', id: squire }]] }));
      expect(counters(s2, squire)).toEqual({ '+1/+1': 1 });
    }
  });
  it('a creature with its own mentor that carries the Equipment has two mentor abilities; each one that resolves gives a shield counter', () => {
    const { s, squire } = start('Test Tutor', ['Test Tutor']);
    const tutor = find(s, 'Test Tutor', 'battlefield', 'p1');
    const s2 = settle(attack(s, [tutor, squire], { targets: [[{ kind: 'object', id: squire }], [{ kind: 'object', id: squire }]] }));
    expect(counters(s2, squire)).toEqual({ '+1/+1': 2, shield: 2 });
  });
  it('ruling 2024-02-02: the target\'s power is no longer less as the mentor ability would resolve: no +1/+1 counter and no shield counter (CR 608.2b)', () => {
    const { s, knight, squire } = start('Test Knight');
    const s1 = attack(s, [knight, squire], { targets: [[{ kind: 'object', id: squire }]] });
    const s2 = cast(s1, 'Test Growth', { targets: [[{ kind: 'object', id: squire }]] });
    expect(s2.zones.stack.length).toBe(0);
    expect(counters(s2, squire)).toEqual({});
  });
  it('ruling 2024-02-02: the Equipment left the creature before its mentor ability resolved: the +1/+1 counter is put, the shield counter is not', () => {
    const { s, knight, squire, gear } = start('Test Knight');
    let s1 = attack(s, [knight, squire], { targets: [[{ kind: 'object', id: squire }]] });
    const { attachedTo: _gone, ...loose } = s1.objects[gear]!;
    s1 = { ...s1, objects: { ...s1.objects, [gear]: loose as GameState['objects'][string] } };
    const s2 = settle(s1);
    expect(counters(s2, squire)).toEqual({ '+1/+1': 1 });
  });
});

// ---- Mirkwood Trapper -------------------------------------------------------------------------------------------------------------------------------------------

const TRAPPER = card('Test Trapper', 'Creature — Elf Scout', "Whenever a player attacks you, target attacking creature gets -2/-0 until end of turn.\nWhenever a player attacks, if they aren't attacking you, that player chooses an attacking creature. It gets +2/+0 until end of turn.", { pt: ['1', '2'] });
const WOLF = card('Test Wolf', 'Creature — Wolf', '', { pt: ['2', '2'] });
const WALKER = compileCard({ name: 'Test Walker', layout: 'normal', mana_cost: '{0}', type_line: 'Legendary Planeswalker — Testy', oracle_text: '+1: You gain 1 life.', colors: [], keywords: [], loyalty: '3' } as unknown as OracleCard);

describe('CR 506.2, 603.4, 608.2d (Mirkwood Trapper): "Whenever a player attacks, if they aren\'t attacking you, that player chooses an attacking creature. It gets +2/+0 until end of turn."', () => {
  /** p1 controls the Trapper (and a planeswalker); p2 has two Wolves and attacks on turn 2 as told. */
  const p2Attacks = (to: (PlayerId | 'walker')[], make: (wolves: ObjectId[]) => Script): { s: GameState; wolves: ObjectId[]; seen: NonNullable<Script['seen']> } => {
    let s = mpScenario({ players: 4, defs: [TRAPPER, WOLF, WALKER], zones: { p1: { battlefield: ['Test Trapper', { name: 'Test Walker', counters: { loyalty: 3 } }] }, p2: { battlefield: ['Test Wolf', 'Test Wolf'] } } });
    const wolves = mine(s, 'Test Wolf', 'p2');
    const walker = find(s, 'Test Walker', 'battlefield', 'p1');
    s = advanceTo(s, 2, 'beginCombat');
    const script = make(wolves);
    const seen = { names: [], objects: [] } as NonNullable<Script['seen']>;
    s = settle(drive(declareAttackers(toDeclareAttackers(s), to.map((d, i) => [wolves[i]!, d === 'walker' ? walker : d] as [ObjectId, PlayerId | ObjectId])), { ...script, seen }), { ...script, seen });
    return { s, wolves, seen };
  };
  const power = (s: GameState, id: ObjectId): number => Number(charsOfObject(s, s.objects[id]!).power);

  it('is automated', () => expect(full(TRAPPER)).toBe(true));
  it('an opponent attacks another opponent: the attacking player (not the Trapper\'s controller) chooses one of the attacking creatures, which gets +2/+0', () => {
    const { s, wolves, seen } = p2Attacks(['p3', 'p3'], () => ({ objects: [(o) => [o[1]!]] }));
    expect(seen.objects.map((x) => x.player)).toEqual(['p2']);
    expect([...seen.objects[0]!.options].sort()).toEqual([...wolves].sort());
    expect(wolves.map((w) => power(s, w)).sort()).toEqual([2, 4]);
  });
  it('negative: one of the creatures attacks you: the second ability does not trigger (the first does: -2/-0 on a target)', () => {
    const { s, wolves, seen } = p2Attacks(['p1', 'p3'], (w) => ({ targets: [[{ kind: 'object', id: w[0]! }]] }));
    expect(seen.objects).toEqual([]);
    expect(wolves.map((w) => power(s, w)).sort()).toEqual([0, 2]);
  });
  it('ruling 2023-06-16: an attack on a planeswalker you control is no attack on you: the second ability triggers, the first does not', () => {
    const { s, wolves, seen } = p2Attacks(['walker', 'p3'], () => ({ objects: [(o) => [o[0]!]] }));
    expect(seen.objects.map((x) => x.player)).toEqual(['p2']);
    expect(wolves.map((w) => power(s, w)).sort()).toEqual([2, 4]);
  });
  it('you attack: you are not attacking yourself, so you choose one of your attacking creatures', () => {
    let s = mpScenario({ players: 4, defs: [TRAPPER, WOLF], zones: { p1: { battlefield: ['Test Trapper', 'Test Wolf', 'Test Wolf'] } } });
    const [wolf, other] = mine(s, 'Test Wolf', 'p1') as [ObjectId, ObjectId];
    const seen = { names: [], objects: [] } as NonNullable<Script['seen']>;
    s = settle(drive(declareAttackers(toDeclareAttackers(s), [[wolf, 'p3'], [other, 'p2']]), { seen, objects: [() => [wolf]] }), { seen });
    expect(seen.objects.map((x) => x.player)).toEqual(['p1']);
    expect([power(s, wolf), power(s, other)]).toEqual([4, 2]);
  });
  it('no attackers: nothing triggers (CR 508.1: no creature is declared, no player attacks)', () => {
    let s = mpScenario({ players: 4, defs: [TRAPPER, WOLF], zones: { p1: { battlefield: ['Test Trapper', 'Test Wolf'] } } });
    s = declareAttackers(toDeclareAttackers(s), []);
    expect(s.zones.stack.length).toBe(0);
  });
});

// ---- Sculpted Sunburst ------------------------------------------------------------------------------------------------------------------------------------------

const SUNBURST = card('Test Sunburst', 'Sorcery', 'Choose a creature you control, then each opponent chooses a creature they control with equal or lesser power. If you chose a creature this way, exile each creature not chosen by any player this way.');
const vanilla = (name: string, n: number): CardDef => card(name, 'Creature — Beast', '', { pt: [String(n), String(n)] });
const [ONE, THREE, FOUR, FIVE, SIX] = [vanilla('Test One', 1), vanilla('Test Three', 3), vanilla('Test Four', 4), vanilla('Test Five', 5), vanilla('Test Six', 6)];
const ORB = card('Test Orb', 'Artifact', '');

describe('CR 608.2c, 608.2d (Sculpted Sunburst): you choose a creature, each opponent chooses one of theirs with equal or lesser power, every creature nobody chose is exiled', () => {
  const defs = [SUNBURST, ONE, THREE, FOUR, FIVE, SIX, ORB];
  const creatures = (s: GameState): string[] => s.zones.battlefield.filter((id) => charsOfObject(s, s.objects[id]!).types.includes('Creature')).map((id) => `${s.objects[id]!.controller}:${s.objects[id]!.defId}`).sort();
  it('is automated', () => expect(full(SUNBURST)).toBe(true));
  it('you choose your 4/4: an opponent chooses among their creatures with power 4 or less only, an opponent with none eligible chooses none; the rest is exiled', () => {
    const s0 = mpScenario({ players: 4, defs, zones: {
      p1: { hand: ['Test Sunburst'], battlefield: ['Test Four', 'Test One', 'Test Orb'] }, p2: { battlefield: ['Test Three', 'Test One', 'Test Five', 'Test Four'] }, p3: { battlefield: ['Test Six'] }, p4: { battlefield: ['Test Orb'] } } });
    const four = find(s0, 'Test Four', 'battlefield', 'p1');
    const seen = { names: [], objects: [] } as NonNullable<Script['seen']>;
    const s = cast(s0, 'Test Sunburst', { seen, objects: [() => [four], (o, g) => [o.find((id) => g.objects[id]!.defId === 'Test Three')!]] });
    // p1 chose among their two creatures; p2 among the three with power <= 4 (never the 5/5); p3 (only a 6/6) and p4 (no creature) had nothing to choose
    expect(seen.objects.map((x) => x.player)).toEqual(['p1', 'p2']);
    expect(seen.objects[1]!.options.map((id) => s0.objects[id]!.defId).sort()).toEqual(['Test Four', 'Test One', 'Test Three']);
    expect(creatures(s)).toEqual(['p1:Test Four', 'p2:Test Three']);
    expect(s.zones.exile.map((id) => s.objects[id]!.defId).sort()).toEqual(['Test Five', 'Test Four', 'Test One', 'Test One', 'Test Six']);
    expect(findAll(s, 'Test Orb', 'battlefield').length).toBe(2); // only creatures
  });
  it('equal power is allowed (the opponent keeps their 4/4)', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Sunburst'], battlefield: ['Test Four'] }, p2: { battlefield: ['Test Four', 'Test Five'] } } });
    const s = cast(s0, 'Test Sunburst', {});
    expect(creatures(s)).toEqual(['p1:Test Four', 'p2:Test Four']);
  });
  it('ruling 2022-06-10: you control no creature, so you choose none: no opponent chooses and no creature is exiled', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Sunburst'], battlefield: ['Test Orb'] }, p2: { battlefield: ['Test Three', 'Test Five'] }, p3: { battlefield: ['Test Six'] } } });
    const seen = { names: [], objects: [] } as NonNullable<Script['seen']>;
    const s = cast(s0, 'Test Sunburst', { seen });
    expect(seen.objects).toEqual([]);
    expect(creatures(s)).toEqual(['p2:Test Five', 'p2:Test Three', 'p3:Test Six']);
    expect(s.zones.exile.length).toBe(0);
  });
});

// ---- Cleansing Meditation ---------------------------------------------------------------------------------------------------------------------------------------

const MEDITATION = card('Test Meditation', 'Sorcery', 'Destroy all enchantments.\nThreshold — If there are seven or more cards in your graveyard, instead destroy all enchantments, then return all cards in your graveyard destroyed this way to the battlefield.');
const GLYPH = card('Test Glyph', 'Enchantment', '');
const WARD = card('Test Ward', 'Enchantment', 'Indestructible');
const HOLD = card('Test Hold', 'Enchantment — Aura', 'Enchant enchantment');
const BOND = card('Test Bond', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.');

describe('CR 614.15, 701.8a, 608.2c (Cleansing Meditation): destroy all enchantments; with seven or more cards in your graveyard, the ones put into YOUR graveyard this way return', () => {
  const defs = [MEDITATION, GLYPH, WARD, BOND, WOLF, ORB];
  const start = (inGraveyard: number, extra: (string | { name: string })[] = []): GameState => mpScenario({ players: 4, defs, zones: {
    p1: { hand: ['Test Meditation'], battlefield: ['Test Glyph', 'Test Ward', 'Test Orb', ...extra], graveyard: Array.from({ length: inGraveyard }, () => 'Test Orb') },
    p2: { battlefield: ['Test Glyph', 'Test Glyph'] } } });
  const where = (s: GameState, name: string, p: PlayerId): string[] => Object.values(s.objects).filter((o) => o.defId === name && o.owner === p).map((o) => o.zone).sort();
  it('is automated', () => expect(full(MEDITATION)).toBe(true));
  it('six cards in your graveyard: every enchantment is destroyed and none returns (an indestructible one stays)', () => {
    const s = cast(start(6), 'Test Meditation');
    expect(where(s, 'Test Glyph', 'p1')).toEqual(['graveyard']);
    expect(where(s, 'Test Glyph', 'p2')).toEqual(['graveyard', 'graveyard']);
    expect(where(s, 'Test Ward', 'p1')).toEqual(['battlefield']);
  });
  it('seven cards in your graveyard: yours return to the battlefield, the other players\' stay in their graveyards; a card that was already in your graveyard does not return', () => {
    const s0 = start(7);
    const s1 = { ...s0 };
    const s = cast(s1, 'Test Meditation');
    expect(where(s, 'Test Glyph', 'p1')).toEqual(['battlefield']);
    expect(where(s, 'Test Glyph', 'p2')).toEqual(['graveyard', 'graveyard']);
    expect(where(s, 'Test Orb', 'p1').filter((z) => z === 'graveyard').length).toBe(7);
    expect(where(s, 'Test Meditation', 'p1')).toEqual(['graveyard']);
  });
  it('the returned card is a new object (CR 400.7), and an enchantment you own that another player controlled returns under your control', () => {
    let s0 = start(7);
    const glyph = find(s0, 'Test Glyph', 'battlefield', 'p1');
    s0 = { ...s0, objects: { ...s0.objects, [glyph]: { ...s0.objects[glyph]!, controller: 'p3' as PlayerId } } };
    const s = cast(s0, 'Test Meditation');
    const back = Object.values(s.objects).find((o) => o.defId === 'Test Glyph' && o.owner === 'p1')!;
    expect(back.zone).toBe('battlefield');
    expect(back.controller).toBe('p1');
    expect(back.id).not.toBe(glyph);
  });
  it('ruling 2004-10-04: a returning Aura is put onto a creature on the battlefield (not targeted)', () => {
    const s0 = mpScenario({ players: 4, defs: [...defs, HOLD], zones: { p1: { hand: ['Test Meditation'], battlefield: ['Test Bond', 'Test Wolf'], graveyard: Array.from({ length: 7 }, () => 'Test Orb') } },
      setup: (g) => { g.objects[find(g, 'Test Bond', 'battlefield', 'p1')]!.attachedTo = find(g, 'Test Wolf', 'battlefield', 'p1'); } });
    const s = cast(s0, 'Test Meditation');
    const bond = Object.values(s.objects).find((o) => o.defId === 'Test Bond')!;
    expect(bond.zone).toBe('battlefield');
    expect(bond.attachedTo).toBe(find(s, 'Test Wolf', 'battlefield', 'p1'));
  });
  it('ruling 2005-08-01: an Aura with enchant enchantment cannot be put onto an enchantment that returns with it: it stays in the graveyard', () => {
    const s0 = mpScenario({ players: 4, defs: [...defs, HOLD], zones: { p1: { hand: ['Test Meditation'], battlefield: ['Test Hold', 'Test Glyph'], graveyard: Array.from({ length: 7 }, () => 'Test Orb') } },
      setup: (g) => { g.objects[find(g, 'Test Hold', 'battlefield', 'p1')]!.attachedTo = find(g, 'Test Glyph', 'battlefield', 'p1'); } });
    const s = cast(s0, 'Test Meditation');
    expect(where(s, 'Test Glyph', 'p1')).toEqual(['battlefield']);
    expect(where(s, 'Test Hold', 'p1')).toEqual(['graveyard']);
  });
});
