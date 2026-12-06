/**
 * edh-b-31 (Commander group B, part 2, 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the cards' wordings, design 6.10), in four-player games. CR cites checked against the Comprehensive Rules of 2026-09-25. Scryfall rulings quoted at each group.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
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
void powerOf; void mine;

// ---- Durnan of the Yawning Portal --------------------------------------------------------------------------------------------------------------------------------
// Rulings 2022-06-10: "You must still pay all costs (as modified by the undaunted ability) and follow all normal timing rules when casting a spell this way."; "Effects that reduce
// what you pay to cast a spell don't affect its mana value." CR 702.125a: undaunted, "This spell costs {1} less to cast for each opponent you have." CR 601.2f: the total cost is
// determined with the spell's own cost reductions as it is cast.

const SEER = card('Test Seer', 'Creature — Human', '{0}: Exile the top card of your library. For as long as that card remains exiled, you may cast it. That spell has undaunted.', { pt: ['1', '1'] });
const GIANT = card('Test Giant', 'Creature — Giant', '', { cost: '{4}', pt: ['4', '4'] });

describe('CR 702.125a, 601.2f, 611.2a: "For as long as that card remains exiled, you may cast it. That spell has undaunted."', () => {
  const defs = [SEER, GIANT];
  const start = (players: number, lands: number): GameState => mpScenario({ players, defs, zones: { p1: { battlefield: ['Test Seer', ...Array.from({ length: lands }, () => 'Plains')], library: ['Test Giant', 'Test Giant'] } } });
  const dig = (s: GameState): GameState => settle(act(s, { type: 'activate', player: 'p1', source: find(s, 'Test Seer', 'battlefield'), ability: 'p:0:0' } as never));
  const castable = (s: GameState): ObjectId[] => legalActions(s, 'p1').filter((a) => a.kind === 'cast').map((a) => a.object!);
  it('is automated', () => expect(full(SEER)).toBe(true));
  it('three opponents: the {4} card in exile costs {1} (one land is enough); the copy in hand has no undaunted and is not castable', () => {
    const s0 = start(4, 1);
    expect(findAll(s0, 'Test Giant', 'hand').length).toBe(1);
    const s = dig(s0);
    const exiled = find(s, 'Test Giant', 'exile');
    expect(castable(s)).toContain(exiled);
    expect(castable(s)).not.toContain(find(s, 'Test Giant', 'hand'));
    const s2 = settle(act(s, { type: 'cast', player: 'p1', card: exiled }));
    expect(findAll(s2, 'Test Giant', 'battlefield').length).toBe(1);
    expect(findAll(s2, 'Plains', 'battlefield').filter((id) => s2.objects[id]!.tapped).length).toBe(1);
  });
  it('three opponents and no land: {1} is still owed, the card is not castable (the negative case)', () => {
    const s = dig(start(4, 0));
    expect(castable(s)).not.toContain(find(s, 'Test Giant', 'exile'));
  });
  it('two opponents: the card costs {2}: not castable with one land, castable with two', () => {
    const one = dig(start(3, 1));
    expect(castable(one)).not.toContain(find(one, 'Test Giant', 'exile'));
    const two = dig(start(3, 2));
    expect(castable(two)).toContain(find(two, 'Test Giant', 'exile'));
  });
  it('the spell has undaunted on the stack, and its mana value is still 4 (ruling 2022-06-10)', () => {
    const s = dig(start(4, 1));
    const exiled = find(s, 'Test Giant', 'exile');
    let t = act(s, { type: 'cast', player: 'p1', card: exiled });
    for (let guard = 0; guard < 20 && t.pending && t.pending.kind !== 'priority'; guard++) t = drive(t, {});
    const spell = t.zones.stack[t.zones.stack.length - 1]!;
    const chars = getChars(t, spell);
    expect(JSON.stringify(chars.abilities)).toContain('undaunted');
    expect(chars.manaValue).toBe(4);
  });
});

// ---- Goblin Flectomancer -----------------------------------------------------------------------------------------------------------------------------------------
// Rulings 2006-02-01: "The ability can target any instant or sorcery spell, even if it has no targets."; "If the spell has multiple targets, you may either change all the targets
// or none of them. Each target is treated individually, and must be changed to a different legal target. ... If changing one of the targets would be impossible, then you can't
// change any of the others."; "If a spell has a variable number of targets ..., the number of targets chosen can't be changed." CR 115.7a, 115.7e.

const FLECTO = card('Test Flectomancer', 'Creature — Goblin Wizard', 'Sacrifice this creature: You may change the targets of target instant or sorcery spell.', { pt: ['2', '2'] });
const ZAP = card('Test Zap', 'Instant', 'Test Zap deals 3 damage to target creature.');
const TWIN = card('Test Twin Zap', 'Instant', 'Test Twin Zap deals 1 damage to target creature and 3 damage to another target creature.');
const RAZE = card('Test Raze', 'Instant', 'Destroy target artifact and target enchantment.');
const BOON = card('Test Boon', 'Instant', 'You gain 3 life.');
const OX = card('Test Ox', 'Creature — Ox', '', { pt: ['2', '4'] });
const HOUND = card('Test Hound', 'Creature — Dog', '', { pt: ['1', '4'] });
const RELIC = card('Test Relic', 'Artifact', '');
const IDOL = card('Test Idol', 'Artifact', '');
const AURA = card('Test Glow', 'Enchantment', '');

describe('CR 115.7a, 115.7e: "Sacrifice this creature: You may change the targets of target instant or sorcery spell."', () => {
  const defs = [FLECTO, ZAP, TWIN, RAZE, BOON, OX, HOUND, RELIC, IDOL, AURA];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: {
    p1: { battlefield: ['Test Flectomancer', 'Test Relic'], hand: ['Test Zap', 'Test Twin Zap', 'Test Raze', 'Test Boon'] },
    p2: { battlefield: ['Test Ox', 'Test Idol', 'Test Glow'] }, p3: { battlefield: ['Test Hound'] } } });
  /** p1 casts `spell` at `targets`, then (holding priority) sacrifices the Flectomancer aiming at that spell; `script` answers the rest. */
  const play = (s0: GameState, spell: string, targets: ObjectId[], script: Script): { s: GameState; asked: number } => {
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, spell, 'hand', 'p1') });
    const left = [...targets];
    for (let guard = 0; guard < 10 && s.pending && s.pending.kind !== 'priority'; guard++) {
      if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: left.shift()! }] as never }); // one decision per target word
      else s = drive(s, {});
    }
    const onStack = s.zones.stack[s.zones.stack.length - 1]!;
    s = act(s, { type: 'activate', player: 'p1', source: find(s, 'Test Flectomancer', 'battlefield'), ability: 'p:0:0' } as never);
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: onStack }] as never });
    let asked = 0;
    for (let guard = 0; guard < 120 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'yesNo') { asked++; s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false }); }
      else s = drive(s, script);
    }
    return { s, asked };
  };
  it('is automated', () => expect(full(FLECTO)).toBe(true));
  it('one target: it changes to another legal creature (the Flectomancer is gone, the old target is not offered)', () => {
    const s0 = start();
    const [ox, hound] = [find(s0, 'Test Ox', 'battlefield'), find(s0, 'Test Hound', 'battlefield')];
    const { s, asked } = play(s0, 'Test Zap', [ox], { yes: [true], targets: [[hound]] });
    expect(asked).toBe(1);
    expect(dmg(s, ox)).toBe(0);
    expect(dmg(s, hound)).toBe(3);
    expect(findAll(s, 'Test Flectomancer', 'graveyard').length).toBe(1);
  });
  it('declined: the target stays (the negative case)', () => {
    const s0 = start();
    const [ox, hound] = [find(s0, 'Test Ox', 'battlefield'), find(s0, 'Test Hound', 'battlefield')];
    const { s } = play(s0, 'Test Zap', [ox], { yes: [false] });
    expect(dmg(s, ox)).toBe(3);
    expect(dmg(s, hound)).toBe(0);
  });
  it('two targets: both change, each to a target other than its own old one; a swap is legal (only the final set is judged, CR 115.7e)', () => {
    const s0 = start();
    const [ox, hound] = [find(s0, 'Test Ox', 'battlefield'), find(s0, 'Test Hound', 'battlefield')];
    const { s } = play(s0, 'Test Twin Zap', [ox, hound], { yes: [true], targets: [[hound], [ox]] });
    expect(dmg(s, hound)).toBe(1);
    expect(dmg(s, ox)).toBe(3);
  });
  it('ruling: one target has no other legal target (the only enchantment), so the other is not changed either', () => {
    const s0 = start();
    const [idol, glow, relic] = [find(s0, 'Test Idol', 'battlefield'), find(s0, 'Test Glow', 'battlefield'), find(s0, 'Test Relic', 'battlefield')];
    const { s } = play(s0, 'Test Raze', [idol, glow], { yes: [true], targets: [[relic]] });
    expect(onBf(s, relic)).toBe(true);
    expect(onBf(s, idol)).toBe(false);
    expect(onBf(s, glow)).toBe(false);
  });
  it('ruling: a spell with no targets can be the target of the ability; nothing is asked and nothing changes', () => {
    const s0 = start();
    const life = s0.players.find((p) => p.id === 'p1')!.life;
    const { s, asked } = play(s0, 'Test Boon', [], { yes: [true] });
    expect(asked).toBe(0);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(life + 3);
  });
});

// ---- Excavator ---------------------------------------------------------------------------------------------------------------------------------------------------
// Ruling 2005-11-01: "If a land with the supertype basic somehow has multiple subtypes, then the creature will gain landwalk of all those types." CR 702.14a-c: landwalk is
// "[type]walk"; CR 602.2b, 608.2h: the sacrificed land is read as it last existed on the battlefield.

const DIGGER = card('Test Digger', 'Artifact', '{T}, Sacrifice a basic land: Target creature gains landwalk of each of the land types of the sacrificed land until end of turn.');
const DUAL = card('Test Twin Basin', 'Basic Land — Island Swamp', '');
const WASTE = card('Test Barrens', 'Basic Land', '');
const FOREST = card('Forest', 'Basic Land — Forest', '');

describe('CR 702.14a, 602.2b, 608.2h: "{T}, Sacrifice a basic land: Target creature gains landwalk of each of the land types of the sacrificed land until end of turn."', () => {
  const defs = [DIGGER, DUAL, WASTE, FOREST, OX];
  const walks = (s: GameState, id: ObjectId): string[] => getChars(s, id).keywords.filter((k) => k.keyword === 'landwalk').map((k) => String(k.quality)).sort();
  const start = (land: string): GameState => mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Digger', land, 'Test Ox'] } } });
  const dig = (s: GameState, land: string): GameState => {
    const src = find(s, 'Test Digger', 'battlefield');
    let t = act(s, { type: 'activate', player: 'p1', source: src, ability: 'p:0:0' } as never);
    for (let guard = 0; guard < 20 && t.pending && t.pending.kind !== 'priority'; guard++) {
      const p = t.pending;
      if (p.kind === 'chooseTargets') t = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(t, 'Test Ox', 'battlefield') }] as never });
      else if (p.kind === 'chooseObjects') t = answer(t, { kind: 'chooseObjects', ids: [find(t, land, 'battlefield')] });
      else t = drive(t, {});
    }
    return settle(t);
  };
  it('is automated', () => expect(full(DIGGER)).toBe(true));
  it('a Forest is sacrificed: the creature has forestwalk until end of turn', () => {
    const s0 = start('Forest');
    const s = dig(s0, 'Forest');
    expect(findAll(s, 'Forest', 'battlefield').length).toBe(0);
    expect(walks(s, find(s, 'Test Ox', 'battlefield'))).toEqual(['forest']);
    let t = s;
    for (let guard = 0; guard < 300 && t.turn.number === 1; guard++) t = drive(pass(t), {});
    expect(walks(t, find(t, 'Test Ox', 'battlefield'))).toEqual([]);
  });
  it('ruling 2005-11-01: a basic land with two land types gives both landwalks', () => {
    const s = dig(start('Test Twin Basin'), 'Test Twin Basin');
    expect(walks(s, find(s, 'Test Ox', 'battlefield'))).toEqual(['island', 'swamp']);
  });
  it('a basic land with no land type gives no landwalk (the negative case)', () => {
    const s = dig(start('Test Barrens'), 'Test Barrens');
    expect(findAll(s, 'Test Barrens', 'battlefield').length).toBe(0);
    expect(walks(s, find(s, 'Test Ox', 'battlefield'))).toEqual([]);
  });
});

// ---- Barbarian Bully ---------------------------------------------------------------------------------------------------------------------------------------------
// No rulings on Scryfall. CR 608.2d, 101.4: the players choose in turn order, starting with the active player; the first who takes the damage ends the asking (the same
// reading as "any player may have ~ deal N damage to them. If no one does, ...": Vexing Devil ruling 2012-05-01). CR 120.3: the object is the source of the damage.

const BULLY = card('Test Bully', 'Creature — Human Barbarian', 'Discard a card at random: This creature gets +2/+2 until end of turn unless a player has this creature deal 4 damage to them. Activate only once each turn.', { pt: ['2', '2'] });
const SCRAP = card('Test Scrap', 'Artifact', '');

describe('CR 608.2d, 101.4, 120.3: "This creature gets +2/+2 until end of turn unless a player has this creature deal 4 damage to them. Activate only once each turn."', () => {
  const defs = [BULLY, SCRAP];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Bully'], hand: ['Test Scrap', 'Test Scrap'] } } });
  const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
  const bully = (s: GameState, answers: boolean[]): { s: GameState; asked: PlayerId[] } => {
    const asked: PlayerId[] = [];
    let t = act(s, { type: 'activate', player: 'p1', source: find(s, 'Test Bully', 'battlefield'), ability: 'p:0:0' } as never);
    for (let guard = 0; guard < 120 && (t.zones.stack.length > 0 || t.pending?.kind !== 'priority'); guard++) {
      const p = t.pending!;
      if (p.kind === 'priority') t = pass(t);
      else if (p.kind === 'yesNo') { asked.push(p.player); t = answer(t, { kind: 'yesNo', yes: answers.shift() ?? false }); }
      else t = drive(t, {});
    }
    return { s: t, asked };
  };
  it('is automated', () => expect(full(BULLY)).toBe(true));
  it('no player takes the damage: every player was asked in turn order and the creature is 4/4 until end of turn', () => {
    const s0 = start();
    const { s, asked } = bully(s0, [false, false, false, false]);
    expect(asked).toEqual(['p1', 'p2', 'p3', 'p4']);
    const id = find(s, 'Test Bully', 'battlefield');
    expect([Number(getChars(s, id).power), Number(getChars(s, id).toughness)]).toEqual([4, 4]);
    expect(['p1', 'p2', 'p3', 'p4'].map((p) => lifeOf(s, p as PlayerId))).toEqual(['p1', 'p2', 'p3', 'p4'].map((p) => lifeOf(s0, p as PlayerId)));
  });
  it('the third player takes it: 4 damage to that player from the creature, no bonus, and the fourth player is not asked (the negative case)', () => {
    const s0 = start();
    const { s, asked } = bully(s0, [false, false, true]);
    expect(asked).toEqual(['p1', 'p2', 'p3']);
    expect(lifeOf(s, 'p3')).toBe(lifeOf(s0, 'p3') - 4);
    expect(lifeOf(s, 'p4')).toBe(lifeOf(s0, 'p4'));
    const id = find(s, 'Test Bully', 'battlefield');
    expect([Number(getChars(s, id).power), Number(getChars(s, id).toughness)]).toEqual([2, 2]);
  });
  it('its controller may take the damage too ("a player")', () => {
    const s0 = start();
    const { s, asked } = bully(s0, [true]);
    expect(asked).toEqual(['p1']);
    expect(lifeOf(s, 'p1')).toBe(lifeOf(s0, 'p1') - 4);
  });
  it('only once each turn: with a card still in hand the ability is no longer offered', () => {
    const { s } = bully(start(), [false, false, false, false]);
    const id = find(s, 'Test Bully', 'battlefield');
    expect(s.zones.hand.p1!.length).toBeGreaterThan(0);
    expect(legalActions(s, 'p1').some((l) => l.kind === 'activate' && l.object === id)).toBe(false);
  });
});

// ---- Kodama of the Center Tree -----------------------------------------------------------------------------------------------------------------------------------
// Rulings 2005-02-01: "Soulshift is a leaves the battlefield trigger, so the gamestate is referenced immediately before the Soulshift trigger to determine the value of X.
// Soulshift X includes Kodama of the Center Tree. So, X is always at least 1."; "Kodama of the Center Tree can return itself to its owner's hand if you control five or more
// Spirits when it is put into a graveyard from the battlefield." CR 702.46a, 603.10a.

const TREE = card('Test Tree', 'Creature — Spirit', 'This creature has soulshift X, where X is the number of Spirits you control.', { cost: '{3}', pt: ['3', '3'] });
const WISP = card('Test Wisp', 'Creature — Spirit', '', { cost: '{3}', pt: ['1', '1'] });
const GHOST = card('Test Ghost', 'Creature — Spirit', '', { cost: '{4}', pt: ['1', '1'] });
const SLAY = card('Test Slay', 'Instant', 'Destroy target creature.');
const WRATH = card('Test Wrath', 'Sorcery', 'Destroy all creatures.');

describe('CR 702.46a, 603.10a, 107.3: "This creature has soulshift X, where X is the number of Spirits you control."', () => {
  const defs = [TREE, WISP, GHOST, SLAY, WRATH, OX];
  const start = (spirits: number): GameState => mpScenario({ players: 4, defs, zones: {
    p1: { battlefield: ['Test Tree', ...Array.from({ length: spirits }, () => 'Test Wisp'), 'Test Ox'], graveyard: ['Test Wisp', 'Test Ghost'], hand: ['Test Slay', 'Test Wrath'] } } });
  /** Cast `spell` (at the Tree when it targets) and stop at the soulshift trigger's target choice: the cards it offers. */
  const offered = (s0: GameState, spell: string): string[] => {
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, spell, 'hand', 'p1') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Test Tree', 'battlefield') }] as never });
    for (let guard = 0; guard < 60; guard++) {
      const p = s.pending!;
      if (p.kind === 'chooseTargets') return (p.objects ?? []).map((id) => s.defs[s.objects[id]!.defId]!.name).sort();
      if (p.kind === 'priority') { if (s.zones.stack.length === 0) return ['<no trigger>']; s = pass(s); }
      else s = drive(s, {});
    }
    return ['<none>'];
  };
  it('is automated', () => expect(full(TREE)).toBe(true));
  it('ruling: X counts the Spirits you controlled just before it died, itself included: with two other Spirits X is 3 (the mana value 3 cards, not the 4)', () => {
    expect(offered(start(2), 'Test Slay')).toEqual(['Test Tree', 'Test Wisp']);
  });
  it('ruling: alone, X is 1: no card of mana value 3 or more can be the target (the negative case)', () => {
    const got = offered(start(0), 'Test Slay');
    expect(got).not.toContain('Test Wisp');
    expect(got).not.toContain('Test Tree');
  });
  it('the Spirits that die with it at the same time still count (CR 603.10a): three other Spirits destroyed together, X is 4', () => {
    const got = offered(start(3), 'Test Wrath');
    expect(got).toContain('Test Ghost');
    expect(got).toContain('Test Tree');
  });
});
