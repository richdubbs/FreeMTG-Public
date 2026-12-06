/**
 * Group F, round edh-f-10: the round's readings and engine changes played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's
 * default compiler, in 4-player games (Alice, p1, is the active player of turn 1). Each group has its negative cases. CR cites are from memory (unverified).
 *
 *   CR 707.10c, 115.1, 603.4, 608.2d   "Whenever you cast an instant or sorcery spell that targets only this creature, if you control one or more other creatures that spell could
 *                                      target, choose one of those creatures. Copy that spell. The copy targets the chosen creature." (Beamsplitter Mage)
 *   CR 707.10c, 115.1, 603.4, 102.2    "... that targets only a single nonland permanent an opponent controls, if another opponent controls one or more nonland permanents that
 *                                      spell could target, choose one of those permanents. Copy that spell. The copy targets the chosen permanent." (Exterminator Magmarch)
 *   CR 701.23a, 701.23b, 701.23d       "Search your library and graveyard for a basic land card and a card named X, reveal them, put them into your hand, then shuffle."
 *                                      (Journey for the Elixir; three descriptions: Nissa's Encouragement)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, advanceTo, answer, find, life, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const plr = (id: string): TargetChoice => ({ kind: 'player', id } as TargetChoice);

interface Opts { targets?: TargetChoice[][]; picks?: ObjectId[][]; answers?: DecisionAnswer[]; yes?: boolean }
/** Answer what comes up (targets, object choices, yes/no); pay costs automatically; stop at priority. */
function settle(s0: GameState, o: Opts): GameState {
  let s = s0;
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 60; guard++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets' && o.targets && o.targets.length > 0) s = answer(s, { kind: 'chooseTargets', targets: o.targets.shift()! });
    else if (p.kind === 'chooseObjects' && o.picks && o.picks.length > 0) s = answer(s, { kind: 'chooseObjects', ids: o.picks.shift()! });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [p.options[0]!.id] });
    else if (o.answers && o.answers.length > 0) s = answer(s, o.answers.shift()!);
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: o.yes ?? true } as never);
    else break;
  }
  return s;
}
const queued = (o: Opts): Opts => ({ ...o, targets: [...(o.targets ?? [])], picks: [...(o.picks ?? [])], answers: [...(o.answers ?? [])] });
function drain(s0: GameState, o: Opts): GameState {
  let s = s0;
  for (let guard = 0; (s.pending?.kind === 'priority' && s.zones.stack.length > 0) && guard < 60; guard++) s = settle(pass(s), o);
  return s;
}
const cast = (s0: GameState, name: string, opts: Opts = {}, player = 'p1'): GameState => {
  const q = queued(opts);
  return drain(settle(act(s0, { type: 'cast', player, card: find(s0, name, 'hand', player as never) } as never), q), q);
};
const activate = (s0: GameState, source: ObjectId, opts: Opts = {}, ability = 'p:0:0', player = 'p1'): GameState => {
  const q = queued(opts);
  return drain(settle(act(s0, { type: 'activate', player, source, ability } as never), q), q);
};
const byName = (s: GameState, name: string, zone: 'battlefield' | 'hand' | 'graveyard' | 'library' | 'exile' = 'battlefield', owner?: string): ObjectId =>
  Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && o.zone === zone && (owner === undefined || o.owner === owner))!.id;
const zonesOf = (s: GameState, name: string): string[] => Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === name).map((o) => o.zone);
const count = (s: GameState, name: string, zone = 'battlefield'): number => Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === name && o.zone === zone).length;
const tokens = (s: GameState, subtype: string): number => s.zones.battlefield.filter((id) => s.objects[id]!.defId.startsWith(`token:${subtype} Token`)).length;
/** The end step of turn 1 with everything its beginning triggered resolved. */
const toEnd = (s: GameState, o: Opts = {}): GameState => drain(settle(advanceTo(s, 1, 'end'), queued(o)), queued(o));
const topOfLibrary = (s: GameState, p: string): string => s.defs[s.objects[s.zones.library[p]![0]!]!.defId]!.name;

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const OX = card('Test Ox', 'Creature — Ox', '', ['4', '4']);
const ADEPT = card('Test Adept', 'Creature — Wizard', '', ['1', '1']);
const TRINKET = card('Test Trinket', 'Artifact', '');
const GROWTH = card('Test Growth', 'Instant', 'Put a +1/+1 counter on target creature.');
const LESSON = card('Test Lesson', 'Instant', 'Put a +1/+1 counter on target Wizard.');
const SHATTER = card('Test Shatter', 'Instant', 'Destroy target artifact.');
const VANISH = card('Test Vanish', 'Enchantment', '{0}: Exile target artifact.');
const plus = (s: GameState, id: ObjectId): number => s.objects[id]?.counters['+1/+1'] ?? 0;

// ---- Beamsplitter Mage --------------------------------------------------------------------------------------------------------------------------------------------
const MAGE = card('Test Mage', 'Creature — Wizard', 'Whenever you cast an instant or sorcery spell that targets only this creature, if you control one or more other creatures that spell could target, choose one of those creatures. Copy that spell. The copy targets the chosen creature.', ['2', '2']);
describe('CR 707.10c, 115.1, 603.4, 608.2d: "if you control one or more other creatures that spell could target, choose one of those creatures. Copy that spell. The copy targets the chosen creature." (Beamsplitter Mage)', () => {
  it('is automated: the condition and the copy name the same group', () => {
    expect(full(MAGE)).toBe(true);
    const among = '"among":{"ref":"each","filter":{"types":["Creature"],"other":true,"controller":"you"}}';
    expect(JSON.stringify(MAGE.faces).split(among).length - 1).toBe(2);
    expect(JSON.stringify(MAGE.faces)).toContain('"retargetOne":{"among"');
  });
  it('one other creature the spell could target: the copy targets it (no choice to make), the original still resolves on the Mage', () => {
    const s0 = mpScenario({ defs: [MAGE, BEAR, GROWTH], zones: { p1: { hand: ['Test Growth'], battlefield: ['Test Mage', 'Test Bear'] } } });
    const [mage, bear] = [byName(s0, 'Test Mage'), byName(s0, 'Test Bear')];
    const s = cast(s0, 'Test Growth', { targets: [[obj(mage)]] });
    expect([plus(s, mage), plus(s, bear)]).toEqual([1, 1]);
  });
  it('two other creatures: you choose one of them as the ability resolves; only that one gets the copy', () => {
    const s0 = mpScenario({ defs: [MAGE, BEAR, OX, GROWTH], zones: { p1: { hand: ['Test Growth'], battlefield: ['Test Mage', 'Test Bear', 'Test Ox'] } } });
    const [mage, bear, ox] = [byName(s0, 'Test Mage'), byName(s0, 'Test Bear'), byName(s0, 'Test Ox')];
    const s = cast(s0, 'Test Growth', { targets: [[obj(mage)]], picks: [[ox]] });
    expect([plus(s, mage), plus(s, bear), plus(s, ox)]).toEqual([1, 0, 1]);
  });
  it("negative: no other creature of yours (an opponent's creature does not count): the ability does not trigger, no copy", () => {
    const s0 = mpScenario({ defs: [MAGE, BEAR, GROWTH], zones: { p1: { hand: ['Test Growth'], battlefield: ['Test Mage'] }, p2: { battlefield: ['Test Bear'] } } });
    const mage = byName(s0, 'Test Mage');
    const s = cast(s0, 'Test Growth', { targets: [[obj(mage)]] });
    expect([plus(s, mage), plus(s, byName(s0, 'Test Bear'))]).toEqual([1, 0]);
  });
  it('negative: the other creature is no legal target of that spell (a Wizard spell, a Bear): no trigger; a second Wizard gets the copy', () => {
    const s0 = mpScenario({ defs: [MAGE, BEAR, ADEPT, LESSON], zones: { p1: { hand: ['Test Lesson', 'Test Lesson'], battlefield: ['Test Mage', 'Test Bear'] } } });
    const [mage, bear] = [byName(s0, 'Test Mage'), byName(s0, 'Test Bear')];
    const s = cast(s0, 'Test Lesson', { targets: [[obj(mage)]] });
    expect([plus(s, mage), plus(s, bear)]).toEqual([1, 0]);
    const t0 = mpScenario({ defs: [MAGE, BEAR, ADEPT, LESSON], zones: { p1: { hand: ['Test Lesson'], battlefield: ['Test Mage', 'Test Bear', 'Test Adept'] } } });
    const t = cast(t0, 'Test Lesson', { targets: [[obj(byName(t0, 'Test Mage'))]] });
    expect([plus(t, byName(t0, 'Test Mage')), plus(t, byName(t0, 'Test Bear')), plus(t, byName(t0, 'Test Adept'))]).toEqual([1, 0, 1]);
  });
  it('negative: a spell that targets another creature does not trigger it', () => {
    const s0 = mpScenario({ defs: [MAGE, BEAR, GROWTH], zones: { p1: { hand: ['Test Growth'], battlefield: ['Test Mage', 'Test Bear'] } } });
    const [mage, bear] = [byName(s0, 'Test Mage'), byName(s0, 'Test Bear')];
    const s = cast(s0, 'Test Growth', { targets: [[obj(bear)]] });
    expect([plus(s, mage), plus(s, bear)]).toEqual([0, 1]);
  });
});

// ---- Exterminator Magmarch ----------------------------------------------------------------------------------------------------------------------------------------
const MARCH = card('Test Magmarch', 'Creature — Golem', 'Whenever you cast an instant or sorcery spell that targets only a single nonland permanent an opponent controls, if another opponent controls one or more nonland permanents that spell could target, choose one of those permanents. Copy that spell. The copy targets the chosen permanent.', ['5', '3']);
describe('CR 707.10c, 115.1, 603.4, 102.2: "if another opponent controls one or more nonland permanents that spell could target, choose one of those permanents. Copy that spell. The copy targets the chosen permanent." (Exterminator Magmarch)', () => {
  it('is automated, with the group limited to the other opponents', () => {
    expect(full(MARCH)).toBe(true);
    expect(JSON.stringify(MARCH.faces).split('"among":{"ref":"each","filter":{"notTypes":["Land"],"controller":"opponent"}},"otherController":true').length - 1).toBe(2);
  });
  it("another opponent's artifact gets the copy; the targeted opponent's second artifact and your own artifact do not", () => {
    const s0 = mpScenario({ defs: [MARCH, TRINKET, SHATTER], zones: { p1: { hand: ['Test Shatter'], battlefield: ['Test Magmarch', 'Test Trinket'] }, p2: { battlefield: ['Test Trinket', 'Test Trinket'] }, p3: { battlefield: ['Test Trinket'] } } });
    const p2s = Object.values(s0.objects).filter((o) => s0.defs[o.defId]?.name === 'Test Trinket' && o.zone === 'battlefield' && o.controller === 'p2').map((o) => o.id);
    const s = cast(s0, 'Test Shatter', { targets: [[obj(p2s[0]!)]] });
    const left = (p: string): number => Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === 'Test Trinket' && o.zone === 'battlefield' && o.controller === p).length;
    expect([left('p1'), left('p2'), left('p3')]).toEqual([1, 1, 0]);
  });
  it('two other opponents with a legal permanent: you choose which one the copy targets', () => {
    const s0 = mpScenario({ defs: [MARCH, TRINKET, SHATTER], zones: { p1: { hand: ['Test Shatter'], battlefield: ['Test Magmarch'] }, p2: { battlefield: ['Test Trinket'] }, p3: { battlefield: ['Test Trinket'] }, p4: { battlefield: ['Test Trinket'] } } });
    const of = (p: string): ObjectId => byName(s0, 'Test Trinket', 'battlefield', p);
    const s = cast(s0, 'Test Shatter', { targets: [[obj(of('p2'))]], picks: [[of('p4')]] });
    const left = (p: string): number => Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === 'Test Trinket' && o.zone === 'battlefield' && o.controller === p).length;
    expect([left('p2'), left('p3'), left('p4')]).toEqual([0, 1, 0]);
  });
  it('negative: only the targeted opponent controls artifacts (or the other opponents control none the spell could target): no trigger, no copy', () => {
    const s0 = mpScenario({ defs: [MARCH, TRINKET, BEAR, SHATTER], zones: { p1: { hand: ['Test Shatter'], battlefield: ['Test Magmarch', 'Test Trinket'] }, p2: { battlefield: ['Test Trinket', 'Test Trinket'] }, p3: { battlefield: ['Test Bear'] } } });
    const p2s = Object.values(s0.objects).filter((o) => s0.defs[o.defId]?.name === 'Test Trinket' && o.zone === 'battlefield' && o.controller === 'p2').map((o) => o.id);
    const s = cast(s0, 'Test Shatter', { targets: [[obj(p2s[0]!)]] });
    const left = (p: string): number => Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === 'Test Trinket' && o.zone === 'battlefield' && o.controller === p).length;
    expect([left('p1'), left('p2')]).toEqual([1, 1]);
    expect(zonesOf(s, 'Test Bear')).toEqual(['battlefield']);
  });
  it("review (CR 608.2h): the targeted artifact leaves in response: its controller's other artifact is still not offered; the copy goes to the other opponent's", () => {
    const s0 = mpScenario({ defs: [MARCH, TRINKET, SHATTER, VANISH], zones: { p1: { hand: ['Test Shatter'], battlefield: ['Test Magmarch', 'Test Vanish'] }, p2: { battlefield: ['Test Trinket', 'Test Trinket'] }, p3: { battlefield: ['Test Trinket'] } } });
    const p2s = Object.values(s0.objects).filter((o) => s0.defs[o.defId]?.name === 'Test Trinket' && o.zone === 'battlefield' && o.controller === 'p2').map((o) => o.id);
    // cast, leaving the trigger and the spell on the stack; then exile the target in response
    let s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Shatter', 'hand', 'p1' as never) } as never), queued({ targets: [[obj(p2s[0]!)]] }));
    expect(s.zones.stack.length).toBe(2);
    s = activate(s, byName(s0, 'Test Vanish'), { targets: [[obj(p2s[0]!)]] });
    const left = (p: string): number => Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === 'Test Trinket' && o.zone === 'battlefield' && o.controller === p).length;
    expect([left('p2'), left('p3')], "p2 keeps the second Trinket, p3's is destroyed by the copy").toEqual([1, 0]);
  });
  it('negative: a spell that targets your own permanent does not trigger it', () => {
    const s0 = mpScenario({ defs: [MARCH, TRINKET, SHATTER], zones: { p1: { hand: ['Test Shatter'], battlefield: ['Test Magmarch', 'Test Trinket'] }, p3: { battlefield: ['Test Trinket'] } } });
    const s = cast(s0, 'Test Shatter', { targets: [[obj(byName(s0, 'Test Trinket', 'battlefield', 'p1'))]] });
    expect(byName(s, 'Test Trinket', 'battlefield', 'p3')).toBeDefined();
    expect(Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === 'Test Trinket' && o.zone === 'battlefield').length).toBe(1);
  });
});

// ---- Journey for the Elixir, Nissa's Encouragement ----------------------------------------------------------------------------------------------------------------
const JOURNEY = card('Test Journey', 'Sorcery', 'Search your library and graveyard for a basic land card and a card named Test Ox, reveal them, put them into your hand, then shuffle.');
const CHEER = card('Test Cheer', 'Sorcery', 'Search your library and graveyard for a card named Test Bear, a card named Test Ox, and a card named Test Adept. Reveal those cards, put them into your hand, then shuffle.');
const handSize = (s: GameState, p = 'p1'): number => s.zones.hand[p]!.length;
const inHand = (s: GameState, name: string, p = 'p1'): number => Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === name && o.zone === 'hand' && o.owner === p).length;
describe('CR 701.23a, 701.23b, 701.23d: "Search your library and graveyard for a basic land card and a card named X, reveal them, put them into your hand, then shuffle." (Journey for the Elixir, Nissa\'s Encouragement)', () => {
  it('are automated as one search of both zones for one card of each description', () => {
    expect(full(JOURNEY)).toBe(true);
    expect(full(CHEER)).toBe(true);
    expect(JSON.stringify(JOURNEY.faces)).toContain('"zone":"library","alsoZones":["graveyard"],"filter":{"supertypes":["Basic"],"types":["Land"]},"max":1,"and":[{"name":"Test Ox"}]');
    expect(JSON.stringify(CHEER.faces)).toContain('"filter":{"name":"Test Bear"},"max":1,"and":[{"name":"Test Ox"},{"name":"Test Adept"}]');
  });
  it('the land comes from the library and the named card from the graveyard: both go to your hand', () => {
    const s0 = mpScenario({ defs: [JOURNEY, OX], zones: { p1: { hand: ['Test Journey'], graveyard: ['Test Ox'] } } });
    const land = s0.zones.library['p1']![0]!;
    const s = cast(s0, 'Test Journey', { picks: [[land], [byName(s0, 'Test Ox', 'graveyard')]] });
    expect(inHand(s, 'Test Ox')).toBe(1);
    expect(handSize(s), 'the spell left the hand, the land and the Ox came').toBe(handSize(s0) - 1 + 2);
    expect(s.zones.graveyard['p1']!.map((id) => s.defs[s.objects[id]!.defId]!.name)).toEqual(['Test Journey']);
  });
  it('negative: no card with that name in either zone: only the land is found; a second copy of the named card is not taken in place of the land', () => {
    const s0 = mpScenario({ defs: [JOURNEY, OX], zones: { p1: { hand: ['Test Journey'] } } });
    const land = s0.zones.library['p1']![0]!;
    const s = cast(s0, 'Test Journey', { picks: [[land]] });
    expect(handSize(s)).toBe(handSize(s0) - 1 + 1);
    const t0 = mpScenario({ defs: [JOURNEY, OX], zones: { p1: { hand: ['Test Journey'], graveyard: ['Test Ox', 'Test Ox'] } } });
    const oxen = Object.values(t0.objects).filter((o) => t0.defs[o.defId]?.name === 'Test Ox' && o.zone === 'graveyard').map((o) => o.id);
    const t = cast(t0, 'Test Journey', { picks: [[t0.zones.library['p1']![0]!], [oxen[0]!]] });
    expect(inHand(t, 'Test Ox')).toBe(1);
    expect(Object.values(t.objects).filter((o) => t.defs[o.defId]?.name === 'Test Ox' && o.zone === 'graveyard').length).toBe(1);
  });
  it("an opponent's graveyard is not searched", () => {
    const s0 = mpScenario({ defs: [JOURNEY, OX], zones: { p1: { hand: ['Test Journey'] }, p2: { graveyard: ['Test Ox'] } } });
    const s = cast(s0, 'Test Journey', { picks: [[s0.zones.library['p1']![0]!]] });
    expect(zonesOf(s, 'Test Ox')).toEqual(['graveyard']);
  });
  it('three descriptions: one card of each, from the library and the graveyard', () => {
    const s0 = mpScenario({ defs: [CHEER, BEAR, OX, ADEPT], zones: { p1: { hand: ['Test Cheer'], graveyard: ['Test Ox', 'Test Bear'], library: ['Test Adept', 'Test Adept'] } } });
    const adept = Object.values(s0.objects).find((o) => s0.defs[o.defId]?.name === 'Test Adept' && o.zone === 'library')!.id;
    const s = cast(s0, 'Test Cheer', { picks: [[byName(s0, 'Test Bear', 'graveyard')], [byName(s0, 'Test Ox', 'graveyard')], [adept]] });
    expect([inHand(s, 'Test Bear'), inHand(s, 'Test Ox'), inHand(s, 'Test Adept') - inHand(s0, 'Test Adept')]).toEqual([1, 1, 1]);
  });
});

// ---- Hedron Alignment ---------------------------------------------------------------------------------------------------------------------------------------------
const ALIGN = card('Test Alignment', 'Enchantment', 'At the beginning of your end step, you may reveal your hand. If you do, you win the game if you own a card named Test Alignment in exile, in your hand, in your graveyard, and on the battlefield.');
describe('CR 108.3, 201.2, 104.2b: "you win the game if you own a card named X in exile, in your hand, in your graveyard, and on the battlefield" (Hedron Alignment)', () => {
  it('is automated as four checks, one for each zone', () => {
    expect(full(ALIGN)).toBe(true);
    for (const z of ['exile', 'hand', 'graveyard', 'battlefield']) expect(JSON.stringify(ALIGN.faces)).toContain(`{"cond":"exists","of":{"ref":"each","filter":{"name":"Test Alignment","isCard":true,"zone":"${z}","owner":"you"}}}`);
  });
  it('a card with that name in each of the four zones: you win when you reveal your hand', () => {
    const s0 = mpScenario({ defs: [ALIGN], zones: { p1: { battlefield: ['Test Alignment'], hand: ['Test Alignment'], graveyard: ['Test Alignment'], exile: ['Test Alignment'] } } });
    const s = toEnd(s0, { yes: true });
    expect(s.result).toBeDefined();
    expect(JSON.stringify(s.result)).toContain('p1');
  });
  it('negative: one zone has none (exile, or the hand), or you do not reveal: the game goes on', () => {
    const noExile = toEnd(mpScenario({ defs: [ALIGN], zones: { p1: { battlefield: ['Test Alignment'], hand: ['Test Alignment'], graveyard: ['Test Alignment'] } } }), { yes: true });
    expect(noExile.result ?? null).toBeNull();
    const noHand = toEnd(mpScenario({ defs: [ALIGN], zones: { p1: { battlefield: ['Test Alignment'], graveyard: ['Test Alignment'], exile: ['Test Alignment'] } } }), { yes: true });
    expect(noHand.result ?? null).toBeNull();
    const kept = toEnd(mpScenario({ defs: [ALIGN], zones: { p1: { battlefield: ['Test Alignment'], hand: ['Test Alignment'], graveyard: ['Test Alignment'], exile: ['Test Alignment'] } } }), { yes: false });
    expect(kept.result ?? null).toBeNull();
  });
  it("negative: the card in exile is an opponent's: it is not a card you own", () => {
    const s = toEnd(mpScenario({ defs: [ALIGN], zones: { p1: { battlefield: ['Test Alignment'], hand: ['Test Alignment'], graveyard: ['Test Alignment'] }, p2: { exile: ['Test Alignment'] } } }), { yes: true });
    expect(s.result ?? null).toBeNull();
  });
});
