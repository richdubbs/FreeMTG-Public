/**
 * edh-j-330: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, the cards' own wordings), in four-player
 * games. Each test is named after the rule it checks, with its negative case.
 *
 *   CR 603.6c, 603.10a, 614.1a   "... gains "If this creature would leave the battlefield, exile it instead of putting it anywhere else" and "When this creature is put into exile, create
 *                                a 4/4 ... token."" (Elemental Expressionist; rulings 2021-04-16: one token per instance of the second ability, a token is exiled first)
 *   CR 613.1d, 613.4b, 306.5     "Choose any number of target planeswalkers you control. Until end of turn, they become 3/3 ... creatures with flying, hexproof, and "..."" (Sparkshaper Visionary)
 */
import { describe, expect, it } from 'vitest';
import { getChars, type DecisionAnswer, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act as mact, answer as manswer, find as mfind, mpScenario, pass as mpass } from '../../m12/rules/helpers';
import { compileCard, type CardDef, type OracleCard } from '../../../src/index';
import { card, full } from '../cmd3/helpers';

const walker = (name: string): CardDef => compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: 'Planeswalker — Test', oracle_text: '+1: You gain 1 life.', colors: [], loyalty: '3' } as OracleCard);
import { hasKeyword } from '../../../src/rules/characteristics';

const bf = (s: GameState, defId: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && (p === undefined || s.objects[id]!.controller === p));
const ids = (z: unknown): ObjectId[] => (Array.isArray(z) ? z : Object.values(z as Record<string, ObjectId[]>).flat()) as ObjectId[];
const bears = (s: GameState, zone: 'exile' | 'graveyard'): ObjectId[] => ids(s.zones[zone]).filter((id) => s.objects[id]!.defId === 'Test Painted Bear');
const tokensOf = (s: GameState, p: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === p);

interface Script { targets?: ObjectId[]; yes?: boolean; all?: ObjectId[]; }
/** Answers whatever is asked (targets in the order given) and passes priority until the stack is empty. */
function run(s0: GameState, sc: Script = {}): GameState {
  let s = s0;
  const targets = [...(sc.targets ?? [])];
  for (let i = 0; i < 400; i++) {
    const p = s.pending;
    if (p === null || p === undefined || s.result) break;
    let a: DecisionAnswer | undefined;
    const d = p as unknown as { min?: number; prompt: string };
    if (p.kind === 'chooseTargets' && sc.all !== undefined) a = { kind: 'chooseTargets', targets: sc.all.map((id) => ({ kind: 'object' as const, id })) } as DecisionAnswer;
    else if (p.kind === 'chooseTargets') {
      const t = p as unknown as { objects?: ObjectId[]; min?: number };
      a = { kind: 'chooseTargets', targets: targets.length > 0 ? [{ kind: 'object', id: targets.shift()! }] : (t.objects ?? []).slice(0, t.min ?? 0).map((id) => ({ kind: 'object' as const, id })) } as DecisionAnswer;
    } else if (p.kind === 'payCost') a = { kind: 'payCost', auto: true };
    else if (p.kind === 'yesNo') a = { kind: 'yesNo', yes: sc.yes ?? true };
    else if (p.kind === 'chooseObjects') a = { kind: 'chooseObjects', ids: (p as unknown as { options: ObjectId[] }).options.slice(0, d.min ?? 0) };
    else if (p.kind === 'chooseOption') a = { kind: 'chooseOption', ids: [(p as unknown as { options: { id: string }[] }).options[0]!.id] };
    else if (p.kind === 'order') a = { kind: 'order', ids: (p as unknown as { items: { id: string }[] }).items.map((x) => x.id) };
    else if (p.kind === 'chooseReplacement') a = { kind: 'chooseReplacement', id: (p as unknown as { options: { id: string }[] }).options[0]!.id } as DecisionAnswer;
    else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = mpass(s); continue; }
    else throw new Error(`unexpected ${p.kind}: ${p.prompt}`);
    s = manswer(s, a);
  }
  return s;
}
const cast = (s: GameState, name: string, sc: Script = {}, player: PlayerId = 'p1'): GameState => run(mact(s, { type: 'cast', player, card: mfind(s, name, 'hand', player) } as never), sc);

describe('CR 603.6c, 603.10a, 614.1a: Elemental Expressionist\'s magecraft ability', () => {
  const EXPR = card('Test Elemental Painter', 'Creature — Human Wizard', 'Magecraft — Whenever you cast or copy an instant or sorcery spell, choose target creature you control. Until end of turn, it gains "If this creature would leave the battlefield, exile it instead of putting it anywhere else" and "When this creature is put into exile, create a 4/4 blue and red Elemental creature token."', ['2', '2']);
  const BEAR = card('Test Painted Bear', 'Creature — Bear', '', ['2', '2']);
  const CANTRIP = card('Test Painted Cantrip', 'Instant', 'Draw a card.');
  const DOOM = card('Test Painted Doom', 'Instant', 'Destroy target creature.');
  const game = (): GameState => mpScenario({
    defs: [EXPR, BEAR, CANTRIP, DOOM],
    zones: { p1: { battlefield: ['Test Elemental Painter', 'Test Painted Bear', 'Test Painted Bear'], hand: ['Test Painted Cantrip', 'Test Painted Doom'] }, p2: { battlefield: ['Test Painted Bear'] } },
  });

  it('compiles full: the second ability is a trigger of the creature that moves to exile, the first a replacement of its leaving', () => {
    expect(full(EXPR)).toBe(true);
    const json = JSON.stringify(EXPR.faces[0]!.abilities);
    expect(json).toContain('"to":"exile"');
    expect(json).toContain('"s":"replace"');
  });

  it('CR 603.10a: a creature given both abilities that would die is exiled and its controller creates the 4/4 Elemental token', () => {
    const s0 = game();
    const [bear] = bf(s0, 'Test Painted Bear', 'p1');
    let s = cast(s0, 'Test Painted Cantrip', { targets: [bear!] });
    expect(s.zones.battlefield).toContain(bear);
    s = cast(s, 'Test Painted Doom', { targets: [bear!, bear!] });
    expect(s.zones.battlefield).not.toContain(bear);
    expect(bears(s, 'exile').length).toBe(1);
    expect(bears(s, 'graveyard').length).toBe(0);
    const toks = tokensOf(s, 'p1');
    expect(toks.length).toBe(2); // ruling 2021-04-16: the creature was targeted by two magecraft triggers, so it has two instances of the second ability
    expect(Number(getChars(s, toks[0]!).power)).toBe(4);
  });

  it('negative: a creature that was not chosen by the magecraft ability dies normally and makes no token', () => {
    const s0 = game();
    const [chosen, other] = bf(s0, 'Test Painted Bear', 'p1');
    let s = cast(s0, 'Test Painted Cantrip', { targets: [chosen!] });
    s = cast(s, 'Test Painted Doom', { targets: [other!, chosen!] });
    expect(s.zones.battlefield).not.toContain(other);
    expect(bears(s, 'exile').length).toBe(0);
    expect(bears(s, 'graveyard').length).toBe(1);
    expect(tokensOf(s, 'p1').length).toBe(0);
  });

  it('negative: an opponent\'s creature is not a legal target of the magecraft ability, so it gets nothing', () => {
    const s0 = game();
    const [theirs] = bf(s0, 'Test Painted Bear', 'p2');
    const [mine] = bf(s0, 'Test Painted Bear', 'p1');
    expect(() => cast(s0, 'Test Painted Cantrip', { targets: [theirs!] })).toThrow(/not a legal target/);
    let s = cast(s0, 'Test Painted Cantrip', { targets: [mine!] });
    s = cast(s, 'Test Painted Doom', { targets: [theirs!, mine!] });
    expect(bears(s, 'exile').length).toBe(0);
    expect(s.zones.battlefield).not.toContain(theirs);
    expect(tokensOf(s, 'p1').length).toBe(0);
    expect(tokensOf(s, 'p2').length).toBe(0);
  });
});

describe('CR 613.1d, 613.4b, 306.5: Sparkshaper Visionary\'s beginning of combat ability', () => {
  const VIS = card('Test Spark Shaper', 'Creature — Human Artificer', 'At the beginning of combat on your turn, choose any number of target planeswalkers you control. Until end of turn, they become 3/3 blue Bird creatures with flying, hexproof, and "Whenever this creature deals combat damage to a player, scry 1."', ['2', '2']);
  const WALKER = walker('Test Spark Walker');
  const WALKER2 = walker('Test Spark Walker Two');
  const game = (): GameState => mpScenario({
    defs: [VIS, WALKER, WALKER2],
    zones: { p1: { battlefield: ['Test Spark Shaper', { name: 'Test Spark Walker', counters: { loyalty: 3 } }, { name: 'Test Spark Walker Two', counters: { loyalty: 3 } }] }, p2: { battlefield: [{ name: 'Test Spark Walker', counters: { loyalty: 3 } }] } },
  });
  const toCombat = (s0: GameState): GameState => {
    let s = s0;
    for (let i = 0; i < 30 && s.pending?.kind !== 'chooseTargets'; i++) s = mpass(s);
    return s;
  };
  const types = (s: GameState, id: ObjectId): string[] => [...getChars(s, id).types];

  it('compiles full: one target spec of any number of your planeswalkers, a layer 4/5/6/7b set', () => {
    expect(full(VIS)).toBe(true);
    expect(JSON.stringify(VIS.faces[0]!.abilities)).toContain('"set":["Bird"]');
  });

  it('CR 613.1d: the chosen planeswalkers become 3/3 blue Bird creatures with flying and hexproof and are no longer planeswalkers; the others stay as they are', () => {
    const s0 = game();
    const [w1] = bf(s0, 'Test Spark Walker', 'p1');
    const [w2] = bf(s0, 'Test Spark Walker Two', 'p1');
    const [theirs] = bf(s0, 'Test Spark Walker', 'p2');
    expect(types(s0, w1!)).toEqual(['Planeswalker']);
    const s1 = toCombat(s0);
    expect(s1.pending?.kind).toBe('chooseTargets');
    const s = run(s1, { all: [w1!] });
    const ch = getChars(s, w1!);
    expect(types(s, w1!)).toEqual(['Creature']);
    expect(Number(ch.power)).toBe(3);
    expect(Number(ch.toughness)).toBe(3);
    expect(hasKeyword(ch, 'flying')).toBe(true);
    expect(hasKeyword(ch, 'hexproof')).toBe(true);
    expect(types(s, w2!)).toEqual(['Planeswalker']);
    expect(types(s, theirs!)).toEqual(['Planeswalker']);
  });

  it('negative: choosing none (any number includes zero) changes nothing', () => {
    const s0 = game();
    const s = run(toCombat(s0), { all: [] });
    for (const id of [...bf(s, 'Test Spark Walker'), ...bf(s, 'Test Spark Walker Two')]) expect(types(s, id)).toEqual(['Planeswalker']);
  });
});
