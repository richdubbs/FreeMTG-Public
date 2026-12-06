/**
 * edh-b-24 (Commander group B, EDHREC ranks 10,001-30,000): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names, the cards' wordings, design 6.10), in four-player games. Scryfall rulings (fetched 2026-11-10): Bartered Cow (2019-10-04) "Bartered Cow's ability is a triggered
 * ability, not an activated ability. It doesn't allow you to discard it or sacrifice it whenever you want; rather, you need some other way of discarding it or causing it to die."
 *
 *   CR 701.9a, 603.10a, 113.6k        "When ~ dies and when you discard this card, create a Food token."                                       (Bartered Cow)
 *   CR 105.2, 613.4c, 611.3a          "Nonartifact creatures get +2/+2 as long as they all share a color." (Common Cause; rulings 2004-10-04: all creatures, also the
 *                                     opponents'; they may have more colors but must all share one; if any is not of the shared color the bonus is lost)
 *   CR 702.16a, 608.2h, 611.2c, 305.6 "Until end of turn, creatures you control gain protection from white if you control a Plains, from blue ..." (Dominaria's Judgment; no rulings)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, advanceTo, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { charsOfObject } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

type Target = { kind: 'object'; id: ObjectId } | { kind: 'player'; id: PlayerId };
interface Script { targets?: Target[][]; objects?: ((options: ObjectId[], s: GameState) => ObjectId[])[]; names?: string[]; numbers?: number[]; yes?: boolean[]; seen?: { names: string[][]; objects: { player: PlayerId; options: ObjectId[] }[] } }
/** Answer every decision that is not a priority decision: targets, object choices and option choices from the script (in order), costs paid automatically. */
function drive(s0: GameState, script: Script): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] } as unknown as DecisionAnswer);
    else if (p.kind === 'chooseObjects') { script.seen?.objects.push({ player: p.player, options: [...p.options] }); const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: pick ? pick(p.options, s) : p.options.slice(0, p.min) }); }
    else if (p.kind === 'chooseName') { script.seen?.names.push([...(p.options ?? [])]); s = answer(s, { kind: 'chooseName', name: script.names?.shift() ?? p.options![0]! } as unknown as DecisionAnswer); }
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

// ---- Bartered Cow -----------------------------------------------------------------------------------------------------------------------------------------------

const COW = card('Test Ox', 'Creature — Ox', 'When ~ dies and when you discard this card, create a Food token.', { pt: ['3', '3'] });
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const SLAY = card('Test Slay', 'Instant', 'Destroy target creature.');
const RUMMAGE = card('Test Rummage', 'Sorcery', 'Discard a card.');
const SHRED = card('Test Shred', 'Sorcery', 'Target player mills thirty cards.');

describe('CR 701.9a, 603.10a, 113.6k (Bartered Cow): "When ~ dies and when you discard this card, create a Food token."', () => {
  const defs = [COW, BEAR, SLAY, RUMMAGE, SHRED];
  const foods = (s: GameState, p: PlayerId): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && s.defs[s.objects[id]!.defId]!.name === 'Food Token').length;
  it('is automated', () => expect(full(COW)).toBe(true));
  it('it dies: its controller creates exactly one Food (the ability looks back at the battlefield; the card in the graveyard does not trigger a second time)', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Slay'] }, p2: { battlefield: ['Test Ox'] } } });
    const s = cast(s0, 'Test Slay', { targets: [[{ kind: 'object', id: find(s0, 'Test Ox', 'battlefield', 'p2') }]] });
    expect(foods(s, 'p2')).toBe(1);
    expect(foods(s, 'p1')).toBe(0);
  });
  it('you discard it: you create exactly one Food (the ability triggers from the graveyard the card went to)', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Rummage', 'Test Ox'] } } });
    const s = cast(s0, 'Test Rummage', { objects: [(o, g) => o.filter((id) => g.defs[g.objects[id]!.defId]!.name === 'Test Ox')] });
    expect(s.zones.graveyard.p1!.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Ox')).toBe(true);
    expect(foods(s, 'p1')).toBe(1);
  });
  it('another creature dies, another card is discarded, or the card is milled (the negative cases): no Food', () => {
    const a0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Slay'], battlefield: ['Test Ox', 'Test Bear'] } } });
    const a = cast(a0, 'Test Slay', { targets: [[{ kind: 'object', id: find(a0, 'Test Bear', 'battlefield', 'p1') }]] });
    expect(foods(a, 'p1')).toBe(0);
    const b0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Rummage', 'Test Bear'], battlefield: ['Test Ox'] } } });
    const b = cast(b0, 'Test Rummage');
    expect(foods(b, 'p1')).toBe(0);
    const c0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Shred'], library: ['Test Ox', 'Test Ox'] } } });
    const c = cast(c0, 'Test Shred', { targets: [toPlayer('p1')] });
    expect(c.zones.graveyard.p1!.filter((id) => c.defs[c.objects[id]!.defId]!.name === 'Test Ox').length).toBeGreaterThanOrEqual(1);
    expect(foods(c, 'p1')).toBe(0);
  });
});

// ---- Dominaria's Judgment ---------------------------------------------------------------------------------------------------------------------------------------

const VERDICT = card('Test Verdict', 'Instant', 'Until end of turn, creatures you control gain protection from white if you control a Plains, from blue if you control an Island, from black if you control a Swamp, from red if you control a Mountain, and from green if you control a Forest.');
const DUNES = card('Test Dunes', 'Land — Desert', '');

describe('CR 702.16a, 608.2h, 611.2c, 305.6 (Dominaria\'s Judgment): "Until end of turn, creatures you control gain protection from white if you control a Plains, from blue if ..."', () => {
  const defs = [VERDICT, BEAR, DUNES];
  const protections = (s: GameState, id: ObjectId): string[] => charsOfObject(s, s.objects[id]!).keywords.filter((k) => k.keyword === 'protection').map((k) => String(k.quality)).sort();
  it('is automated', () => expect(full(VERDICT)).toBe(true));
  it('one protection per basic land type YOU control as it resolves (Plains and Forest: white and green); an opponent\'s Island adds none, an opponent\'s creature gets nothing', () => {
    const s0 = mpScenario({ players: 4, cards: ['Plains', 'Forest', 'Island'], defs, zones: { p1: { hand: ['Test Verdict'], battlefield: ['Test Bear', 'Plains', 'Forest', 'Test Dunes'] }, p2: { battlefield: ['Test Bear', 'Island'] } } });
    const s = cast(s0, 'Test Verdict');
    expect(protections(s, mine(s, 'Test Bear', 'p1')[0]!)).toEqual(['color:G', 'color:W']);
    expect(protections(s, mine(s, 'Test Bear', 'p2')[0]!)).toEqual([]);
  });
  it('fixed as it resolves (CR 611.2c): a creature that comes under your control later has none; it ends at end of turn', () => {
    const s0 = mpScenario({ players: 4, cards: ['Plains'], defs, zones: { p1: { hand: ['Test Verdict', 'Test Bear'], battlefield: ['Test Bear', 'Plains'] } } });
    const first = mine(s0, 'Test Bear', 'p1')[0]!;
    let s = cast(s0, 'Test Verdict');
    s = cast(s, 'Test Bear');
    expect(protections(s, first)).toEqual(['color:W']);
    expect(protections(s, mine(s, 'Test Bear', 'p1').find((id) => id !== first)!)).toEqual([]);
    s = advanceTo(s, 2, 'upkeep');
    expect(protections(s, first)).toEqual([]);
  });
  it('with no land of a basic land type (the negative case): nothing is gained', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Verdict'], battlefield: ['Test Bear', 'Test Dunes'] } } });
    const s = cast(s0, 'Test Verdict');
    expect(protections(s, mine(s, 'Test Bear', 'p1')[0]!)).toEqual([]);
  });
});

// ---- Common Cause -----------------------------------------------------------------------------------------------------------------------------------------------

const CAUSE = card('Test Cause', 'Enchantment', 'Nonartifact creatures get +2/+2 as long as they all share a color.');
const RED = card('Test Red Ox', 'Creature — Ox', '', { pt: ['1', '1'], colors: ['R'] });
const GRUUL = card('Test Gruul Ox', 'Creature — Ox', '', { pt: ['1', '1'], colors: ['R', 'G'] });
const BLUE = card('Test Blue Ox', 'Creature — Ox', '', { pt: ['1', '1'], colors: ['U'] });
const GREY = card('Test Grey Ox', 'Creature — Ox', '', { pt: ['1', '1'] });
const ROBOT = card('Test Robot', 'Artifact Creature — Construct', '', { pt: ['1', '1'] });

describe('CR 105.2, 613.4c, 611.3a (Common Cause): "Nonartifact creatures get +2/+2 as long as they all share a color."', () => {
  const defs = [CAUSE, RED, GRUUL, BLUE, GREY, ROBOT];
  const power = (s: GameState, id: ObjectId): string => charsOfObject(s, s.objects[id]!).power ?? '?';
  const board = (p1: string[], p2: string[], hand: string[] = []): GameState => mpScenario({ players: 4, defs, zones: { p1: { hand, battlefield: ['Test Cause', ...p1] }, p2: { battlefield: p2 } } });
  it('is automated', () => expect(full(CAUSE)).toBe(true));
  it('every nonartifact creature shares red (one is also green; an opponent\'s counts and gets it too): all get +2/+2; the colorless artifact creature is not asked and gets nothing', () => {
    const s = board(['Test Red Ox', 'Test Gruul Ox', 'Test Robot'], ['Test Red Ox']);
    expect(power(s, mine(s, 'Test Red Ox', 'p1')[0]!)).toBe('3');
    expect(power(s, mine(s, 'Test Gruul Ox', 'p1')[0]!)).toBe('3');
    expect(power(s, mine(s, 'Test Red Ox', 'p2')[0]!)).toBe('3');
    expect(power(s, mine(s, 'Test Robot', 'p1')[0]!)).toBe('1');
  });
  it('one nonartifact creature of another color, anywhere (the negative case): nobody gets the bonus; nor with a colorless nonartifact creature', () => {
    const a = board(['Test Red Ox', 'Test Gruul Ox'], ['Test Blue Ox']);
    for (const id of a.zones.battlefield.filter((x) => /Ox$/.test(a.defs[a.objects[x]!.defId]!.name))) expect(power(a, id)).toBe('1');
    const b = board(['Test Red Ox', 'Test Grey Ox'], []);
    expect(power(b, mine(b, 'Test Red Ox', 'p1')[0]!)).toBe('1');
  });
  it('not locked in (CR 611.3a): the bonus is lost as soon as a creature of another color arrives', () => {
    const s0 = board(['Test Red Ox'], [], ['Test Blue Ox']);
    const red = mine(s0, 'Test Red Ox', 'p1')[0]!;
    expect(power(s0, red)).toBe('3');
    const s = cast(s0, 'Test Blue Ox');
    expect(power(s, red)).toBe('1');
    expect(power(s, mine(s, 'Test Blue Ox', 'p1')[0]!)).toBe('1');
  });
});

// ---- Dermoplasm -------------------------------------------------------------------------------------------------------------------------------------------------
// (ruling 2004-10-04: the trigger occurs when the card is turned face up by its morph ability or by an effect; the instruction itself is played here from an enters trigger)

const USHER = card('Test Usher', 'Creature — Shapeshifter', "When ~ enters, you may put a creature card with a morph ability from your hand onto the battlefield face up. If you do, return ~ to its owner's hand.", { pt: ['1', '1'] });
const MIMIC = card('Test Mimic', 'Creature — Shapeshifter', 'Morph {1}', { pt: ['4', '4'] });

describe('CR 608.2d, 110.2a, 702.37a (Dermoplasm): "you may put a creature card with a morph ability from your hand onto the battlefield face up. If you do, return ~ to its owner\'s hand."', () => {
  const defs = [USHER, MIMIC, BEAR];
  const seenOf = (): { names: string[][]; objects: { player: PlayerId; options: ObjectId[] }[] } => ({ names: [], objects: [] });
  it('is automated', () => expect(full(USHER)).toBe(true));
  it('only a creature card WITH a morph ability may be chosen; it enters face up and the source returns to its owner\'s hand', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Usher', 'Test Mimic', 'Test Bear'] } } });
    const mimic = find(s0, 'Test Mimic', 'hand', 'p1');
    const seen = seenOf();
    const s = cast(s0, 'Test Usher', { objects: [(o) => o.slice(0, 1)], seen });
    expect(seen.objects.map((d) => d.options)).toEqual([[mimic]]);
    const put = mine(s, 'Test Mimic', 'p1');
    expect(put).toHaveLength(1);
    expect(s.objects[put[0]!]!.faceDown === true).toBe(false);
    expect(mine(s, 'Test Usher', 'p1')).toEqual([]);
    expect(s.zones.hand.p1!.map((id) => s.defs[s.objects[id]!.defId]!.name).filter((n) => n !== 'Plains').sort()).toEqual(['Test Bear', 'Test Usher']);
  });
  it('you may decline, and with no morph card in hand nothing can be put (the negative cases): the source stays', () => {
    const a0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Usher', 'Test Mimic'] } } });
    const a = cast(a0, 'Test Usher', { objects: [() => []] });
    expect(mine(a, 'Test Usher', 'p1')).toHaveLength(1);
    expect(mine(a, 'Test Mimic', 'p1')).toEqual([]);
    const b0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Usher', 'Test Bear'] } } });
    const b = cast(b0, 'Test Usher');
    expect(mine(b, 'Test Usher', 'p1')).toHaveLength(1);
    expect(mine(b, 'Test Bear', 'p1')).toEqual([]);
  });
});

// ---- Shapeshifter -----------------------------------------------------------------------------------------------------------------------------------------------
// (rulings 2008-08-01: the ability that sets its power and toughness is a characteristic-defining ability; the new number is chosen by a triggered ability, once each upkeep)

const SHIFTER = card('Test Shifter', 'Creature — Shapeshifter', "As ~ enters, choose a number between 0 and 7.\nAt the beginning of your upkeep, you may choose a number between 0 and 7.\n~'s power is equal to the last chosen number and its toughness is equal to 7 minus that number.", { pt: ['*', '7-*'] });

describe('CR 604.3, 613.4a, 607.2d (Shapeshifter): "~\'s power is equal to the last chosen number and its toughness is equal to 7 minus that number."', () => {
  const pt = (s: GameState, id: ObjectId): string => `${charsOfObject(s, s.objects[id]!).power}/${charsOfObject(s, s.objects[id]!).toughness}`;
  const entered = (n: number): { s: GameState; id: ObjectId } => {
    const s = cast(mpScenario({ players: 4, defs: [SHIFTER], zones: { p1: { hand: ['Test Shifter'] } } }), 'Test Shifter', { numbers: [n] });
    return { s, id: mine(s, 'Test Shifter', 'p1')[0]! };
  };
  it('is automated', () => expect(full(SHIFTER)).toBe(true));
  it('the number chosen as it enters: 5 makes it 5/2, 0 makes it 0/7 (it survives), and 7 would make it 7/0', () => {
    const a = entered(5);
    expect(pt(a.s, a.id)).toBe('5/2');
    const b = entered(0);
    expect(pt(b.s, b.id)).toBe('0/7');
    const c = cast(mpScenario({ players: 4, defs: [SHIFTER], zones: { p1: { hand: ['Test Shifter'] } } }), 'Test Shifter', { numbers: [7] });
    expect(mine(c, 'Test Shifter', 'p1')).toEqual([]); // toughness 0: put into the graveyard (CR 704.5f)
  });
  it('with no number chosen for the object the number is 0 (CR 208.2a): the card in a hand is 0/7, never an undetermined value', () => {
    const s = mpScenario({ players: 4, defs: [SHIFTER], zones: { p1: { hand: ['Test Shifter'] } } });
    expect(pt(s, find(s, 'Test Shifter', 'hand', 'p1'))).toBe('0/7');
  });
  it('at your upkeep you may choose again: the LAST chosen number counts (2 makes it 2/5); declining keeps the earlier number (the negative case)', () => {
    const a = entered(5);
    const again = settle(advanceTo(a.s, 5, 'upkeep'), { yes: [true], numbers: [2] });
    expect(again.turn.activePlayer).toBe('p1');
    expect(pt(again, a.id)).toBe('2/5');
    const kept = settle(advanceTo(a.s, 5, 'upkeep'), { yes: [false] });
    expect(pt(kept, a.id)).toBe('5/2');
  });
});
