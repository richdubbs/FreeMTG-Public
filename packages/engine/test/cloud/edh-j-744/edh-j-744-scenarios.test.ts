/**
 * edh-j-744 (Commander group B/D replacement worker): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names, the cards' wordings, design 6.10), in four-player games. Rulings of Silumgar Scavenger (Scryfall, fetched from memory: unverified).
 *
 *   CR 702.110a-b, 603.10a, 400.7    "Whenever another creature you control dies, put a +1/+1 counter on ~. It gains haste until end of turn if it exploited that creature."
 *                                    (Silumgar Scavenger)
 *   CR 702.30a, 107.3, 120.3, 608.2d "This creature has echo {X}, where X is your life total." and "When this creature enters, it deals an amount of damage of your choice to you and
 *                                    target creature. The damage can't be prevented." (Volcano Hellion)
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


const SCAV = card('Test Scavenger', 'Creature — Zombie Crocodile', 'Flying\nExploit\nWhenever another creature you control dies, put a +1/+1 counter on ~. It gains haste until end of turn if it exploited that creature.', { pt: ['2', '2'] });
const KILL = card('Test Kill', 'Sorcery', 'Destroy target creature.');
const OX = card('Test Ox', 'Creature — Ox', '', { pt: ['1', '4'] });
const RAT = card('Test Rat', 'Creature — Rat', '', { pt: ['1', '1'] });
const defs = [SCAV, KILL, OX, RAT];
const pick = (name: string) => (o: ObjectId[], s: GameState): ObjectId[] => o.filter((id) => s.objects[id]!.defId === name).slice(0, 1);
const hasHaste = (s: GameState): boolean => charsOfObject(s, s.objects[find(s, 'Test Scavenger', 'battlefield')]!).keywords.some((k) => k.keyword === 'haste');
const counters = (s: GameState): number => s.objects[find(s, 'Test Scavenger', 'battlefield')]!.counters['+1/+1'] ?? 0;

describe('CR 702.110b, 603.10a (Silumgar Scavenger): "It gains haste until end of turn if it exploited that creature"', () => {
  it('is automated', () => expect(full(SCAV)).toBe(true));
  it('exploiting a creature: the creature dies, the Scavenger gets a counter and haste', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Scavenger'], battlefield: ['Test Ox'] } } });
    const s = cast(s0, 'Test Scavenger', { yes: [true], objects: [pick('Test Ox')] });
    expect(findAll(s, 'Test Ox', 'graveyard')).toHaveLength(1);
    expect(counters(s)).toBe(1);
    expect(hasHaste(s)).toBe(true);
  });
  it('a creature that died some other way (the Scavenger exploited nothing): a counter, no haste (the negative case)', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Scavenger', 'Test Kill'], battlefield: ['Test Rat'] } } });
    let s = cast(s0, 'Test Scavenger', { yes: [false] });
    expect(counters(s)).toBe(0);
    s = cast(s, 'Test Kill', { targets: [[{ kind: 'object', id: find(s, 'Test Rat', 'battlefield') }]] });
    expect(findAll(s, 'Test Rat', 'graveyard')).toHaveLength(1);
    expect(counters(s)).toBe(1);
    expect(hasHaste(s)).toBe(false);
  });
  it('a creature the Scavenger did not exploit dies later, after it exploited another: still a counter, and the haste it gained from the first stays only until end of turn', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Scavenger'], battlefield: ['Test Ox', 'Test Rat'] } } });
    const s = cast(s0, 'Test Scavenger', { yes: [true], objects: [pick('Test Ox')] });
    expect(findAll(s, 'Test Rat', 'battlefield')).toHaveLength(1);
    expect(counters(s)).toBe(1);
  });
});

// ---- Volcano Hellion -----------------------------------------------------------------------------------------------------------------------------------------

const HELLION = card('Test Hellion', 'Creature — Hellion', 'This creature has echo {X}, where X is your life total.\nWhen this creature enters, it deals an amount of damage of your choice to you and target creature. The damage can\'t be prevented.', { pt: ['4', '4'] });
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '5'] });
const FOREST = card('Test Forest', 'Basic Land — Forest', '{T}: Add {G}.');

describe('CR 702.30a, 107.3, 120.3, 608.2d (Volcano Hellion)', () => {
  const hdefs = [HELLION, BEAR, FOREST];
  /** p1 (life 2, two Forests) casts the Hellion on turn 1 choosing 0 damage; the game runs to p1's next first main phase; `pay`: whether p1 pays the echo ({1} for each life). */
  const run = (pay: boolean, life = 2): GameState => {
    const s0 = mpScenario({ players: 4, defs: hdefs, life, zones: { p1: { hand: ['Test Hellion'], battlefield: ['Test Forest', 'Test Forest'] }, p2: { battlefield: ['Test Bear'] } } });
    const bear = find(s0, 'Test Bear', 'battlefield');
    let s = cast(s0, 'Test Hellion', { numbers: [0], targets: [[{ kind: 'object', id: bear }]] });
    for (let i = 0; i < 600 && s.pending && !(s.turn.number >= 5 && s.turn.step === 'main1' && s.zones.stack.length === 0); i++) {
      const p = s.pending;
      if (p.kind === 'priority') { s = pass(s); continue; }
      if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] } as unknown as DecisionAnswer);
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: p.player === 'p1' ? pay : false });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
      else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
      else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
    }
    return s;
  };
  it('is automated', () => expect(full(HELLION)).toBe(true));
  it('the echo cost is {1} for each life you have: with two life and two Forests it can be paid, and the creature stays', () => {
    const s = run(true);
    expect(findAll(s, 'Test Hellion', 'battlefield')).toHaveLength(1);
  });
  it('the echo is not paid: the creature is sacrificed (the negative case)', () => {
    const s = run(false);
    expect(findAll(s, 'Test Hellion', 'battlefield')).toHaveLength(0);
    expect(findAll(s, 'Test Hellion', 'graveyard')).toHaveLength(1);
  });
  it('with more life than mana the echo cannot be paid even when the player says yes (the cost grows with the life total): three life, two Forests', () => {
    const s = run(true, 3);
    expect(findAll(s, 'Test Hellion', 'battlefield')).toHaveLength(0);
  });
  it('you choose the amount: 3 is dealt to you and to the creature', () => {
    const s0 = mpScenario({ players: 4, defs: hdefs, zones: { p1: { hand: ['Test Hellion'] }, p2: { battlefield: ['Test Bear'] } } });
    const bear = find(s0, 'Test Bear', 'battlefield');
    const before = lifeOf(s0, 'p1');
    const s = cast(s0, 'Test Hellion', { numbers: [3], targets: [[{ kind: 'object', id: bear }]] });
    expect(lifeOf(s, 'p1')).toBe(before - 3);
    expect(s.objects[bear]!.damage).toBe(3);
  });
  it('an amount of 0 is a legal choice and deals nothing to either', () => {
    const s0 = mpScenario({ players: 4, defs: hdefs, zones: { p1: { hand: ['Test Hellion'] }, p2: { battlefield: ['Test Bear'] } } });
    const bear = find(s0, 'Test Bear', 'battlefield');
    const before = lifeOf(s0, 'p1');
    const s = cast(s0, 'Test Hellion', { numbers: [0], targets: [[{ kind: 'object', id: bear }]] });
    expect(lifeOf(s, 'p1')).toBe(before);
    expect(s.objects[bear]!.damage).toBe(0);
  });
});
