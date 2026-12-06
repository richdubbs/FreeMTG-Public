/**
 * Round edh-j-115 (Commander group B/D, worker J): Metamorphic Alteration's wording ("As ~ enters, choose a creature. Enchanted creature is a copy of the chosen creature.") played through the
 * engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler, in four-player games, with the negative cases. Scryfall rulings (fetched 2026-11-10, 2018-07-13):
 * only a creature on the battlefield can be chosen; it copies exactly what is printed (not tapped status, counters, attachments or non-copy effects); the characteristics are determined as the effect first
 * begins to apply, and later changes of the chosen creature (or its leaving) change nothing; a chosen creature that is copying something else gives that copy; a chosen token is copied without becoming a
 * token; the enchanted creature is a copy of the chosen creature as it dies. CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, legal, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { charsOfObject } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

type Target = { kind: 'object'; id: ObjectId } | { kind: 'player'; id: PlayerId };
interface Script { targets?: Target[][]; objects?: ((options: ObjectId[], s: GameState) => ObjectId[])[]; seen?: { options: ObjectId[][] } }
function drive(s0: GameState, script: Script): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] } as unknown as DecisionAnswer);
    else if (p.kind === 'chooseObjects') { script.seen?.options.push([...p.options]); const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: pick ? pick(p.options, s) : p.options.slice(0, p.min) }); }
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
function settle(s0: GameState, script: Script = {}): GameState {
  let s = drive(s0, script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 120; guard++) s = drive(pass(s), script);
  return s;
}
function cast(s0: GameState, name: string, script: Script = {}, player: PlayerId = 'p1'): GameState {
  let s = s0;
  for (let g = 0; g < 4 && s.pending?.kind === 'priority' && s.pending.player !== player; g++) s = pass(s);
  return settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), script);
}
/** The permanents of `who` that ARE this card (by definition, whatever a copy effect makes them look like). */
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === who && s.defs[s.objects[id]!.defId]?.name === name);
const chars = (s: GameState, id: ObjectId) => charsOfObject(s, s.objects[id]!);
const pt = (s: GameState, id: ObjectId): string => `${chars(s, id).power}/${chars(s, id).toughness}`;
const kws = (s: GameState, id: ObjectId): string[] => chars(s, id).keywords.map((k) => k.keyword).sort();
const obj = (id: ObjectId): Target[] => [{ kind: 'object', id }];

const ALTER = card('Test Reshaper', 'Enchantment — Aura', 'Enchant creature\nAs this Aura enters, choose a creature.\nEnchanted creature is a copy of the chosen creature.', { cost: '{0}', colors: ['U'] });
const BEAR = card('Test Plain Bear', 'Creature — Bear', '', { pt: ['2', '2'], colors: ['G'] });
const WYRM = card('Test Sky Wyrm', 'Legendary Creature — Dragon', 'Flying\nWhen this creature dies, you gain 3 life.', { pt: ['4', '5'], colors: ['R'] });
const SMITE = card('Test Smite', 'Instant', 'Destroy target enchantment.');
const BOLT = card('Test Bolt', 'Instant', '~ deals 5 damage to target creature.');
const GROW = card('Test Growth', 'Instant', 'Put two +1/+1 counters on target creature.');
const BEASTS = card('Test Beast Call', 'Sorcery', 'Create a 3/3 green Beast creature token with trample.');
const defs = [ALTER, BEAR, WYRM, SMITE, BOLT, GROW, BEASTS];

describe('CR 707.2c, 613.2a, 303.4f, 614.12a (Metamorphic Alteration): "As this Aura enters, choose a creature. Enchanted creature is a copy of the chosen creature."', () => {
  const board = (extra: { hand?: string[]; p1?: string[]; p2?: string[] } = {}): GameState =>
    mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Reshaper', ...(extra.hand ?? [])], battlefield: ['Test Plain Bear', ...(extra.p1 ?? [])] }, p2: { battlefield: ['Test Sky Wyrm', ...(extra.p2 ?? [])] } } });
  const enchant = (s: GameState, host: ObjectId, chosen: ObjectId, seen?: Script['seen']): GameState =>
    cast(s, 'Test Reshaper', { targets: [obj(host)], objects: [(opts) => [opts.includes(chosen) ? chosen : opts[0]!]], ...(seen ? { seen } : {}) });
  const bear = (s: GameState): ObjectId => on(s, 'Test Plain Bear', 'p1')[0]!;
  const wyrm = (s: GameState): ObjectId => on(s, 'Test Sky Wyrm', 'p2')[0]!;
  it('is automated', () => expect(full(ALTER), JSON.stringify(ALTER.automation)).toBe(true));
  it('the enchanted creature becomes a copy of the chosen creature of another player: its name, power and toughness, color, supertype, types and abilities', () => {
    const s0 = board();
    const s = enchant(s0, bear(s0), wyrm(s0));
    const c = chars(s, bear(s));
    expect(c.name).toBe('Test Sky Wyrm');
    expect(pt(s, bear(s))).toBe('4/5');
    expect(c.colors).toEqual(['R']);
    expect(c.supertypes).toContain('Legendary');
    expect(c.subtypes).toEqual(['Dragon']);
    expect(kws(s, bear(s))).toEqual(['flying']);
    expect(s.objects[on(s, 'Test Reshaper', 'p1')[0]!]!.attachedTo).toBe(bear(s));
  });
  it('negative: the chosen creature stays what it is, and the Aura is no copy of anything', () => {
    const s0 = board();
    const s = enchant(s0, bear(s0), wyrm(s0));
    expect(chars(s, wyrm(s)).name).toBe('Test Sky Wyrm');
    expect(pt(s, wyrm(s))).toBe('4/5');
    expect(chars(s, on(s, 'Test Reshaper', 'p1')[0]!).name).toBe('Test Reshaper');
  });
  it('ruling: only a creature on the battlefield can be chosen, any creature of any player: both creatures are offered, the Aura itself and cards in hand are not', () => {
    const s0 = board({ hand: ['Test Plain Bear'] });
    const seen: { options: ObjectId[][] } = { options: [] };
    enchant(s0, bear(s0), wyrm(s0), seen);
    expect(seen.options).toHaveLength(1);
    expect([...seen.options[0]!].sort()).toEqual([bear(s0), wyrm(s0)].sort());
  });
  it('ruling: it copies exactly what is printed: the counters the enchanted creature has stay on it, and the chosen creature\'s counters and damage are not copied', () => {
    const s0 = board({ hand: ['Test Growth'] });
    const grown = cast(s0, 'Test Growth', { targets: [obj(bear(s0))] }); // Bear is a 4/4 with two +1/+1 counters
    expect(pt(grown, bear(grown))).toBe('4/4');
    const s = enchant(grown, bear(grown), wyrm(grown));
    expect(pt(s, bear(s))).toBe('6/7'); // the Dragon's 4/5 and the two counters of the enchanted creature
    const c = cast(board({ hand: ['Test Growth'] }), 'Test Growth', { targets: [obj(wyrm(s0))] }, 'p1'); // counters on the chosen creature first
    expect(pt(c, wyrm(c))).toBe('6/7');
    const t = enchant(c, bear(c), wyrm(c));
    expect(pt(t, bear(t))).toBe('4/5'); // the chosen creature's counters are not copied
  });
  it('ruling: the values are locked in as the effect begins: a later change of the chosen creature changes nothing, and the chosen creature leaving changes nothing', () => {
    const s0 = board({ hand: ['Test Growth', 'Test Bolt', 'Test Bolt'] });
    let s = enchant(s0, bear(s0), wyrm(s0));
    s = cast(s, 'Test Growth', { targets: [obj(wyrm(s))] });
    expect(pt(s, wyrm(s))).toBe('6/7');
    expect(pt(s, bear(s))).toBe('4/5');
    s = cast(s, 'Test Bolt', { targets: [obj(wyrm(s))] }); // 5 damage to a 6/7: lives; nothing changes for the copy
    expect(pt(s, bear(s))).toBe('4/5');
    s = cast(s, 'Test Bolt', { targets: [obj(wyrm(s))] }); // 10 damage: the chosen creature dies
    expect(on(s, 'Test Sky Wyrm', 'p2')).toEqual([]);
    expect(chars(s, bear(s)).name).toBe('Test Sky Wyrm');
    expect(kws(s, bear(s))).toEqual(['flying']);
  });
  it('the copy lasts as long as the Aura stays attached: when it leaves the battlefield the creature is the Bear again, with its damage and counters', () => {
    const s0 = board({ hand: ['Test Smite'] });
    let s = enchant(s0, bear(s0), wyrm(s0));
    expect(chars(s, bear(s)).name).toBe('Test Sky Wyrm');
    s = cast(s, 'Test Smite', { targets: [obj(on(s, 'Test Reshaper', 'p1')[0]!)] });
    expect(on(s, 'Test Reshaper', 'p1')).toEqual([]);
    expect(chars(s, bear(s)).name).toBe('Test Plain Bear');
    expect(pt(s, bear(s))).toBe('2/2');
    expect(kws(s, bear(s))).toEqual([]);
  });
  it('the Aura moved to another creature by an effect: the old host is itself again and the new host becomes a copy of the chosen creature (the copy begins as it becomes attached there)', () => {
    const SHIFT = card('Test Shift', 'Sorcery', 'Attach target Aura you control to target creature.');
    const CAT = card('Test Cat', 'Creature — Cat', '', { pt: ['1', '1'], colors: ['G'] });
    const s0 = mpScenario({ players: 4, defs: [...defs, SHIFT, CAT], zones: { p1: { hand: ['Test Reshaper', 'Test Shift'], battlefield: ['Test Plain Bear', 'Test Cat'] }, p2: { battlefield: ['Test Sky Wyrm'] } } });
    const cat = on(s0, 'Test Cat', 'p1')[0]!;
    let s = enchant(s0, bear(s0), wyrm(s0));
    expect(chars(s, bear(s)).name).toBe('Test Sky Wyrm');
    const aura = on(s, 'Test Reshaper', 'p1')[0]!;
    s = cast(s, 'Test Shift', { targets: [obj(aura), obj(cat)] });
    expect(s.objects[aura]!.attachedTo).toBe(cat);
    expect(chars(s, bear(s)).name).toBe('Test Plain Bear');
    expect(chars(s, cat).name).toBe('Test Sky Wyrm');
    expect(pt(s, cat)).toBe('4/5');
  });
  it('the creature may be chosen as itself: it stays what it is (a copy of itself)', () => {
    const s0 = board();
    const s = enchant(s0, bear(s0), bear(s0));
    expect(chars(s, bear(s)).name).toBe('Test Plain Bear');
    expect(pt(s, bear(s))).toBe('2/2');
    expect(s.objects[on(s, 'Test Reshaper', 'p1')[0]!]!.attachedTo).toBe(bear(s));
  });
  it('ruling: a chosen creature that is copying something else gives that copy (the Wyrm\'s copy is chosen for a second Aura)', () => {
    const OTHER = card('Test Other Bear', 'Creature — Bear', '', { pt: ['1', '1'], colors: ['G'] });
    const s0 = mpScenario({ players: 4, defs: [...defs, OTHER], zones: { p1: { hand: ['Test Reshaper', 'Test Reshaper'], battlefield: ['Test Plain Bear', 'Test Other Bear'] }, p2: { battlefield: ['Test Sky Wyrm'] } } });
    const other = on(s0, 'Test Other Bear', 'p1')[0]!;
    let s = cast(s0, 'Test Reshaper', { targets: [obj(other)], objects: [() => [wyrm(s0)]] });
    expect(chars(s, other).name).toBe('Test Sky Wyrm'); // the Other Bear is a Wyrm now
    s = cast(s, 'Test Reshaper', { targets: [obj(bear(s))], objects: [() => [other]] });
    expect(chars(s, bear(s)).name).toBe('Test Sky Wyrm');
    expect(pt(s, bear(s))).toBe('4/5');
    expect(kws(s, bear(s))).toEqual(['flying']);
  });
  it('ruling: a chosen token is copied as the token was created (name, power and toughness, color, type, abilities); the enchanted creature does not become a token', () => {
    const s0 = board({ hand: ['Test Beast Call'] });
    let s = cast(s0, 'Test Beast Call');
    const beast = on(s, 'Beast Token', 'p1')[0] ?? findAll(s, 'Beast', 'battlefield')[0]!;
    expect(beast).toBeDefined();
    s = enchant(s, bear(s), beast);
    expect(pt(s, bear(s))).toBe('3/3');
    expect(kws(s, bear(s))).toEqual(['trample']);
    expect(s.defs[s.objects[bear(s)]!.defId]?.isToken ?? false).toBe(false);
  });
  it('the enchanted creature is a copy as it dies: its "when this creature dies" ability triggers, the Bear\'s own does not', () => {
    const s0 = board({ hand: ['Test Bolt'] });
    let s = enchant(s0, bear(s0), wyrm(s0));
    const life = (st: GameState): number => st.players.find((p) => p.id === 'p1')!.life;
    const before = life(s);
    s = cast(s, 'Test Bolt', { targets: [obj(bear(s))] }); // 5 damage to the 4/5 Dragon copy: dies
    expect(on(s, 'Test Sky Wyrm', 'p1')).toEqual([]);
    expect(life(s)).toBe(before + 3);
  });
});

// ---- Old-Growth Troll ---------------------------------------------------------------------------------------------------------------------------------------
describe('CR 303.4f, 303.4g, 614.1c, 613.1d (Old-Growth Troll): "When ~ dies, if it was a creature, return it to the battlefield. It\'s an Aura enchantment with enchant Forest you control and "Enchanted Forest has \'{T}: Add {G}{G}\' and \'{1}, {T}, Sacrifice this land: Create a tapped 4/4 green Troll Warrior creature token with trample.\'""', () => {
  const TROLL = card('Test Moss Troll', 'Creature — Troll', 'Trample\nWhen Test Moss Troll dies, if it was a creature, return it to the battlefield. It\'s an Aura enchantment with enchant Forest you control and "Enchanted Forest has \'{T}: Add {G}{G}\' and \'{1}, {T}, Sacrifice this land: Create a tapped 4/4 green Troll Warrior creature token with trample.\'"', { pt: ['4', '4'], colors: ['G'] });
  const GROVE = card('Test Grove', 'Land — Forest', '');
  const FEN = card('Test Fen', 'Land — Swamp', '');
  const trollDefs = [TROLL, GROVE, FEN, BOLT];
  const start = (p1: string[], p2: string[] = []): GameState => mpScenario({ players: 4, defs: trollDefs, zones: { p1: { hand: ['Test Bolt'], battlefield: ['Test Moss Troll', ...p1] }, p2: { battlefield: p2 } } });
  const slay = (s0: GameState, pick?: (opts: ObjectId[]) => ObjectId[]): GameState => {
    const troll = on(s0, 'Test Moss Troll', 'p1')[0]!;
    let s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Bolt', 'hand', 'p1') }), { targets: [obj(troll)], objects: pick ? [(o) => pick(o)] : [] });
    s = settle(s, { objects: pick ? [(o) => pick(o)] : [] });
    return s;
  };
  it('is automated', () => expect(full(TROLL), JSON.stringify(TROLL.automation)).toBe(true));
  it('dies as a creature: it returns as an Aura enchantment attached to a Forest you control (not a creature any more) and the Forest gets both abilities', () => {
    const s0 = start(['Test Grove', 'Test Fen'], ['Test Grove']);
    const grove = on(s0, 'Test Grove', 'p1')[0]!;
    const seen: { options: ObjectId[][] } = { options: [] };
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Bolt', 'hand', 'p1') });
    s = settle(s, { targets: [obj(on(s0, 'Test Moss Troll', 'p1')[0]!)], objects: [(o) => [o.includes(grove) ? grove : o[0]!]], seen });
    const aura = findAll(s, 'Test Moss Troll', 'battlefield')[0];
    expect(aura, 'the Troll came back').toBeDefined();
    const c = chars(s, aura!);
    expect(c.types).toEqual(['Enchantment']);
    expect(c.subtypes).toEqual(['Aura']);
    expect(s.objects[aura!]!.attachedTo).toBe(grove);
    // only a Forest YOU control could be chosen
    for (const opts of seen.options) expect(opts.every((id) => s.objects[id]!.controller === 'p1' && s.defs[s.objects[id]!.defId]!.name === 'Test Grove')).toBe(true);
    // the Forest has the two abilities
    const abilities = chars(s, grove).abilities;
    expect(abilities.length).toBeGreaterThanOrEqual(2);
  });
  it('the Forest taps for {G}{G} and, for {1} and a sacrifice, makes a tapped 4/4 green Troll Warrior token with trample; the Forest it enchants must be the one that sacrifices', () => {
    const s0 = start(['Test Grove', 'Test Grove']);
    const [g1, g2] = on(s0, 'Test Grove', 'p1') as [ObjectId, ObjectId];
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Bolt', 'hand', 'p1') });
    s = settle(s, { targets: [obj(on(s0, 'Test Moss Troll', 'p1')[0]!)], objects: [() => [g1]] });
    const acts = legal(s, 'p1', 'activate').filter((x) => x.object === g1 || x.object === g2);
    const count = (id: ObjectId): number => acts.filter((x) => x.object === id).length;
    expect(count(g2)).toBe(1); // a Forest taps for {G} (its basic land type)
    expect(count(g1)).toBeGreaterThan(count(g2)); // the enchanted Forest has the two granted abilities as well (the sacrifice needs {1}, paid from the other Forest)
    // tap it for mana: GG
    const label = (a: { label?: string }): string => a.label ?? '';
    const pool = (st: GameState): number => (st.players.find((p) => p.id === 'p1')!.manaPool as unknown as { type: string }[]).filter((m) => m.type === 'G').length;
    const gg = acts.find((x) => x.object === g1 && label(x).includes('Add {G}{G}'))!;
    const t = act(s, gg.action);
    expect(pool(t)).toBe(2);
    expect(s.objects[g1]!.tapped).toBe(false);
    expect(t.objects[g1]!.tapped).toBe(true);
    // {1}, {T}, Sacrifice this land: only the enchanted Forest has it; the token is tapped, 4/4, green, a Troll Warrior with trample
    const sac = legal(s, 'p1', 'activate').find((x) => x.object === g1 && label(x).includes('Sacrifice'))!;
    let u = act(s, sac.action);
    u = settle(u);
    u = settle(u);
    const token = u.zones.battlefield.find((id) => u.defs[u.objects[id]!.defId]?.isToken === true && chars(u, id).subtypes.includes('Troll'));
    expect(token, 'the token was created').toBeDefined();
    expect(pt(u, token!)).toBe('4/4');
    expect(u.objects[token!]!.tapped).toBe(true);
    expect(chars(u, token!).colors).toEqual(['G']);
    expect(kws(u, token!)).toEqual(['trample']);
    expect(u.zones.battlefield.includes(g1)).toBe(false); // sacrificed
  });
  it('negative: with no Forest you control (an opponent\'s Forest and your Swamp do not count) it stays in the graveyard', () => {
    const s = slay(start(['Test Fen'], ['Test Grove']));
    expect(findAll(s, 'Test Moss Troll', 'battlefield')).toEqual([]);
    expect(s.zones.graveyard.p1!.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Moss Troll')).toBe(true);
  });
});
