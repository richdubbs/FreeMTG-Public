/**
 * edh-m-4 (group E, part 4): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10), each with its negative case. CR cites are from memory: unverified.
 *
 *   CR 702.194a, 601.2b, 603.2   "Whenever you cast a spell using teamwork, create a 1/1 ... token." (Virtual Assistant)
 *   CR 702.24a, 106.1, 603.2     "Whenever this creature's cumulative upkeep is paid, it gets +1/+0 until end of turn for each {B} or {R} spent this way." (Balduvian Fallen)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, advanceTo, answer, find, findAll, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; keywords?: string[] } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: o.keywords ?? [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}),
  } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full';
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;

interface Script { yes?: boolean[]; objects?: ((options: readonly ObjectId[], s: GameState) => ObjectId[])[]; targets?: ({ kind: 'player'; id: PlayerId } | { kind: 'object'; id: ObjectId })[][]; }
function drive(s0: GameState, sc: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    let a: DecisionAnswer;
    if (p.kind === 'payCost') a = { kind: 'payCost', auto: true };
    else if (p.kind === 'chooseTargets') a = { kind: 'chooseTargets', targets: sc.targets?.shift() ?? [] };
    else if (p.kind === 'chooseOption') a = { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((x) => x.id) };
    else if (p.kind === 'chooseObjects') a = { kind: 'chooseObjects', ids: sc.objects?.shift()?.(p.options, s) ?? p.options.slice(0, p.min) };
    else if (p.kind === 'yesNo') a = { kind: 'yesNo', yes: sc.yes?.shift() ?? true };
    else if (p.kind === 'order') a = { kind: 'order', ids: p.items.map((x) => x.id) };
    else throw new Error(`unexpected decision ${p.kind}`);
    s = answer(s, a);
  }
  return s;
}
function resolveAll(s0: GameState, sc: Script = {}): GameState {
  let s = drive(s0, sc);
  for (let i = 0; i < 16 && s.zones.stack.length > 0; i++) s = drive(pass(pass(s)), sc);
  return s;
}
const cast = (s: GameState, name: string, sc: Script = {}): GameState => resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), sc);
const tokens = (s: GameState, p: PlayerId, name: string): ObjectId[] => findAll(s, name, 'battlefield', p);

describe('CR 702.194a, 601.2b, 603.2: "Whenever you cast a spell using teamwork, create a 1/1 colorless Robot Hero artifact creature token with flying."', () => {
  const ASSIST = card('Test Assistant', 'Artifact Creature — Illusion Advisor', 'Defender\nWhenever you cast a spell using teamwork, create a 1/1 colorless Robot Hero artifact creature token with flying.', { pt: ['0', '4'], keywords: ['Defender'] });
  const TEAM = card('Test Team Up', 'Instant', 'Teamwork 2 (As an additional cost to cast this spell, you may tap any number of creatures you control with total power 2 or more.)\nYou gain 1 life.', { keywords: ['Teamwork'] });
  const PLAIN = card('Test Plain Boon', 'Instant', 'You gain 1 life.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
  const DEFS = [ASSIST, TEAM, PLAIN, BEAR];
  it('is automated', () => { expect(full(ASSIST)).toBe(true); });
  it('a spell cast with its teamwork cost paid makes one token', () => {
    const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Team Up'], battlefield: ['Test Assistant', 'Test Bear'] } });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    const s = cast(s0, 'Test Team Up', { objects: [() => [bear]] });
    expect(s.objects[bear]!.tapped).toBe(true);
    expect(tokens(s, 'p1', 'Robot Hero Token').length).toBe(1);
  });
  it('the same spell cast without paying teamwork makes none (CR 702.194a: the cost is optional)', () => {
    const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Team Up'], battlefield: ['Test Assistant', 'Test Bear'] } });
    const s = cast(s0, 'Test Team Up', { yes: [false], objects: [() => []] });
    expect(tokens(s, 'p1', 'Robot Hero Token').length).toBe(0);
  });
  it('a spell with no teamwork at all makes none', () => {
    const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Plain Boon'], battlefield: ['Test Assistant'] } });
    const s = cast(s0, 'Test Plain Boon');
    expect(tokens(s, 'p1', 'Robot Hero Token').length).toBe(0);
  });
  it('an opponent casting a spell with teamwork does not trigger it ("you cast")', () => {
    const s0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Assistant'] }, p2: { hand: ['Test Team Up'], battlefield: ['Test Bear'] } });
    const s1 = pass(s0);
    expect(s1.pending?.player).toBe('p2');
    const bear = find(s1, 'Test Bear', 'battlefield', 'p2');
    const s = resolveAll(act(s1, { type: 'cast', player: 'p2', card: find(s1, 'Test Team Up', 'hand', 'p2') }), { objects: [() => [bear]] });
    expect(s.objects[bear]!.tapped).toBe(true);
    expect(nameOf(s, find(s, 'Test Assistant', 'battlefield', 'p1'))).toBe('Test Assistant');
    expect(tokens(s, 'p1', 'Robot Hero Token').length + tokens(s, 'p2', 'Robot Hero Token').length).toBe(0);
  });
});

describe('CR 702.24a, 106.1, 603.2: "Whenever this creature\'s cumulative upkeep is paid, it gets +1/+0 until end of turn for each {B} or {R} spent this way."', () => {
  const FALLEN = card('Test Fallen', 'Creature — Zombie', 'Cumulative upkeep {1}\nWhenever this creature\'s cumulative upkeep is paid, it gets +1/+0 until end of turn for each {B} or {R} spent this way.', { pt: ['2', '2'] });
  const DEFS = [FALLEN];
  const power = (s: GameState, id: ObjectId): number => Number(getChars(s, id)?.power);
  const upkeep = (lands: string[]): GameState => advanceTo(scenario(['Swamp', 'Mountain'], { defs: DEFS, p1: { battlefield: ['Test Fallen', ...lands] } }), 3, 'upkeep');
  const fallen = (s: GameState): ObjectId => find(s, 'Test Fallen', 'battlefield', 'p1');
  it('is automated', () => { expect(full(FALLEN)).toBe(true); });
  it('paid with a Swamp: one {B} was spent, +1/+0 until end of turn', () => {
    const s = resolveAll(upkeep(['Swamp']));
    expect(power(s, fallen(s))).toBe(3);
    expect(s.objects[fallen(s)]!.counters['age']).toBe(1);
  });
  it('paid with a Mountain: one {R} was spent, +1/+0', () => {
    const s = resolveAll(upkeep(['Mountain']));
    expect(power(s, fallen(s))).toBe(3);
  });
  it('negative: paid with a Plains, no {B} or {R} was spent: no bonus, and it stays', () => {
    const s = resolveAll(upkeep(['Plains']));
    expect(fallen(s)).toBeDefined();
    expect(power(s, fallen(s))).toBe(2);
  });
  it('negative: not paid, the creature is sacrificed and nothing triggers', () => {
    const s = resolveAll(upkeep(['Swamp']), { yes: [false] });
    expect(findAll(s, 'Test Fallen', 'battlefield', 'p1')).toEqual([]);
  });
  it('with two age counters it costs {2}: a Swamp and a Plains pay it and only the {B} counts (+1/+0)', () => {
    const s1 = resolveAll(upkeep(['Swamp', 'Plains']));
    expect(power(s1, fallen(s1))).toBe(3);
    const s2 = resolveAll(advanceTo(s1, 5, 'upkeep'));
    expect(s2.objects[fallen(s2)]!.counters['age']).toBe(2);
    expect(power(s2, fallen(s2))).toBe(3);
  });
  it('negative: an opponent\'s upkeep does not ask for it or trigger it', () => {
    const s = resolveAll(advanceTo(scenario(['Swamp', 'Mountain'], { defs: DEFS, p1: { battlefield: ['Test Fallen', 'Swamp'] } }), 2, 'upkeep'));
    expect(s.objects[fallen(s)]!.counters['age'] ?? 0).toBe(0);
    expect(power(s, fallen(s))).toBe(2);
  });
});
