/**
 * edh-j-334 (replacement round of group B/D): the round's pieces played through the engine with synthetic cards (invented names, design 6.10).
 *   CR 120.10, 701.20e, 406.3, 608.2c-d  "~ deals 5 damage to target creature, planeswalker, or battle. Look at the top X cards of your library, where X is the excess damage dealt this
 *                                        way. You may exile one of those cards. Put the rest on the bottom of your library in a random order. You may play the exiled card this turn."
 *                                        (Nahiri's Warcrafting): X is the damage beyond lethal; none exiled when you decline; none looked at when the damage was not excess
 *   CR 122.1, 122.6, 608.2d              "Create two 1/1 blue Fish creature tokens. Then for each kind of counter among creatures you control, put a counter of that kind on either of those tokens."
 *                                        (Exotic Pets): the kinds are the distinct kinds among your creatures (read once; the tokens' new counters add none), one counter of each kind, each on the
 *                                        token you choose
 * CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, answer, find, legal, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full';

const SPELL = card('Test Forge Strike', 'Sorcery', "Test Forge Strike deals 5 damage to target creature, planeswalker, or battle. Look at the top X cards of your library, where X is the excess damage dealt this way. You may exile one of those cards. Put the rest on the bottom of your library in a random order. You may play the exiled card this turn.");
const CARDS = ['Test Lib A', 'Test Lib B', 'Test Lib C', 'Test Lib D', 'Test Lib E'].map((n) => card(n, 'Creature — Bear', '', ['1', '1']));
const BEAR = card('Test Small Bear', 'Creature — Bear', '', ['2', '2']);
const WALL = card('Test Big Wall', 'Creature — Wall', '', ['0', '5']);

const board = (): GameState => scenario([], {
  p1: { hand: ['Test Forge Strike'], library: CARDS.map((c) => c.name) },
  p2: { battlefield: ['Test Small Bear', 'Test Big Wall'] },
  defs: [SPELL, ...CARDS, BEAR, WALL],
} as never);

/** p1 casts the spell at `target`; answers the choices: `exile` (a name) or nothing when `yes` is false. Returns the state once the stack is empty. */
function cast(s0: GameState, target: string, o: { yes?: boolean; pick?: string } = {}): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Forge Strike', 'hand', 'p1') });
  for (let i = 0; i < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); i++) {
    const p = s.pending!;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, target, 'battlefield') } as TargetChoice] } as never);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: o.yes ?? true } as never);
    else if (p.kind === 'chooseObjects') {
      const opts = (p as unknown as { options: string[] }).options;
      const want = o.pick === undefined ? opts[0]! : opts.find((id) => s.defs[s.objects[id]!.defId]!.name === o.pick)!;
      s = answer(s, { kind: 'chooseObjects', ids: [want] } as never);
    } else if (p.kind === 'priority') s = pass(s);
    else throw new Error(`unexpected ${p.kind}: ${p.prompt}`);
  }
  return s;
}
const names = (s: GameState, ids: string[]): string[] => ids.map((id) => s.defs[s.objects[id]!.defId]!.name);
const exileNames = (s: GameState): string[] => names(s, s.zones.exile);
const libTop = (s: GameState, n: number): string[] => names(s, s.zones.library['p1']!.slice(0, n));
const libBottom = (s: GameState, n: number): string[] => names(s, s.zones.library['p1']!.slice(-n));
const canPlay = (s: GameState, name: string): boolean => legal(s, 'p1').some((a) => JSON.stringify(a).includes(find(s, name, 'exile')));

describe('CR 120.10, 701.20e, 406.3: Nahiri\'s Warcrafting (Test Forge Strike)', () => {
  it('the card is automated', () => {
    expect(full(SPELL), JSON.stringify(SPELL.automation)).toBe(true);
  });
  it('excess damage 3 (5 damage to a 2/2): looks at three cards, exiles the one chosen, the rest go to the bottom', () => {
    const s0 = board();
    const top = libTop(s0, 5);
    const s1 = cast(s0, 'Test Small Bear', { pick: top[1]! });
    expect(exileNames(s1)).toEqual([top[1]]);
    const lib = names(s1, s1.zones.library['p1']!);
    expect(lib).not.toContain(top[1]);
    expect(lib.slice(0, 2)).toEqual(top.slice(3, 5));
    expect([...libBottom(s1, 2)].sort()).toEqual([top[0], top[2]].sort());
    expect(canPlay(s1, top[1]!)).toBe(true);
  });
  it('declining the exile: nothing is exiled, all three go to the bottom, nothing can be played', () => {
    const s0 = board();
    const top = libTop(s0, 5);
    const s1 = cast(s0, 'Test Small Bear', { yes: false });
    expect(exileNames(s1)).toEqual([]);
    expect([...libBottom(s1, 3)].sort()).toEqual(top.slice(0, 3).sort());
    expect(legal(s1, 'p1').every((a) => a.kind === 'pass' || !JSON.stringify(a).includes('exile'))).toBe(true);
  });
  it('damage that is not excess (5 damage to a 0/5): no card is looked at, none exiled, the library is unchanged', () => {
    const s0 = board();
    const before = names(s0, s0.zones.library['p1']!);
    const s1 = cast(s0, 'Test Big Wall');
    expect(exileNames(s1)).toEqual([]);
    expect(names(s1, s1.zones.library['p1']!)).toEqual(before);
  });
});

const PETS = card('Test Pet Maker', 'Sorcery', 'Create two 1/1 blue Fish creature tokens with "This token can\'t be blocked." Then for each kind of counter among creatures you control, put a counter of that kind on either of those tokens.');
const HOST = card('Test Pet Host', 'Creature — Bear', '', ['2', '2']);

const petsBoard = (battlefield: unknown[]): GameState => scenario([], { p1: { hand: ['Test Pet Maker'], battlefield }, p2: { battlefield: [] }, defs: [PETS, HOST] } as never);

/** p1 casts the spell; each "kind" question is answered by `holder(kind)`: the index of the token (0 or 1) that gets the counter. */
function castPets(s0: GameState, holder: (kind: string) => number): { s: GameState; asked: string[] } {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Pet Maker', 'hand', 'p1') });
  const asked: string[] = [];
  for (let i = 0; i < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); i++) {
    const p = s.pending!;
    if (p.kind === 'chooseOption') {
      const opts = (p as unknown as { options: { id: string }[] }).options;
      const kind = opts[0]!.id.slice(opts[0]!.id.lastIndexOf('|') + 1);
      asked.push(kind);
      const holders = [...new Set(opts.map((o) => o.id.slice(0, o.id.lastIndexOf('|'))))];
      s = answer(s, { kind: 'chooseOption', ids: [`${holders[holder(kind)]}|${kind}`] } as never);
    } else if (p.kind === 'priority') s = pass(s);
    else throw new Error(`unexpected ${p.kind}: ${p.prompt}`);
  }
  return { s, asked };
}
const fish = (s: GameState): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token');

describe('CR 122.1, 122.6, 608.2d: Exotic Pets (Test Pet Maker)', () => {
  it('the card is automated', () => {
    expect(full(PETS), JSON.stringify(PETS.automation)).toBe(true);
  });
  it('two kinds among your creatures: one counter of each, on the token chosen for each kind', () => {
    const { s, asked } = castPets(petsBoard([{ name: 'Test Pet Host', counters: { '+1/+1': 1 } }, { name: 'Test Pet Host', counters: { oil: 2 } }]), (k) => (k === 'oil' ? 1 : 0));
    expect(asked.sort()).toEqual(['+1/+1', 'oil']);
    const [a, b] = fish(s);
    expect(s.objects[a!]!.counters).toEqual({ '+1/+1': 1 });
    expect(s.objects[b!]!.counters).toEqual({ oil: 1 });
  });
  it('both counters may go on one token', () => {
    const { s } = castPets(petsBoard([{ name: 'Test Pet Host', counters: { '+1/+1': 1, oil: 3 } }]), () => 0);
    const [a, b] = fish(s);
    expect(s.objects[a!]!.counters).toEqual({ '+1/+1': 1, oil: 1 });
    expect(s.objects[b!]!.counters).toEqual({});
  });
  it('a kind several creatures have counts once (kinds, not counters)', () => {
    const { s, asked } = castPets(petsBoard([{ name: 'Test Pet Host', counters: { oil: 1 } }, { name: 'Test Pet Host', counters: { oil: 5 } }]), () => 0);
    expect(asked).toEqual(['oil']);
    const total = fish(s).reduce((n, id) => n + Object.values(s.objects[id]!.counters).reduce((x, y) => x + y, 0), 0);
    expect(total).toBe(1);
  });
  it('no counters among your creatures (an opponent\'s counters do not count): no counter is put, nothing is asked', () => {
    const s0 = scenario([], { p1: { hand: ['Test Pet Maker'], battlefield: [{ name: 'Test Pet Host' }] }, p2: { battlefield: [{ name: 'Test Pet Host', counters: { oil: 4 } }] }, defs: [PETS, HOST] } as never);
    const { s, asked } = castPets(s0, () => 0);
    expect(asked).toEqual([]);
    expect(fish(s)).toHaveLength(2);
    for (const id of fish(s)) expect(s.objects[id]!.counters).toEqual({});
  });
});
