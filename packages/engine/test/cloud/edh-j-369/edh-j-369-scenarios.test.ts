/**
 * Commander round edh-j-369: scenarios played through the engine with synthetic cards (invented names, the cards' wordings). CR cites are from memory: unverified.
 *
 *   CR 400.7j, 608.2h, 701.20, 118.3   "{1}{U/P}, {T}, Exile a spell you control: Target opponent reveals cards from the top of their library until they reveal a card with mana value
 *                                      equal to 1 plus the exiled spell's mana value. Exile that card, then that player shuffles. You may cast that exiled card without paying its mana cost."
 *                                      (Synthesis Pod)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; colors?: string[]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who?: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => who === undefined || s.objects[id]!.controller === who);

function settle(s0: GameState, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null): GameState {
  let s = s0;
  for (let i = 0; i < 40 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
    if (d.kind === 'order') { s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) }); continue; }
    const a = how(d, s);
    if (a === null) throw new Error(`unexpected decision: ${JSON.stringify(s.pending).slice(0, 600)}`);
    s = answer(s, a);
  }
  return s;
}
function resolveAll(s0: GameState, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null = () => null): GameState {
  let s = settle(s0, how);
  for (let i = 0; i < 60 && s.zones.stack.length > 0 && !s.result; i++) s = settle(pass(s), how);
  return s;
}

const POD = card('Test Pod', 'Artifact', '{T}, Exile a spell you control: Target opponent reveals cards from the top of their library until they reveal a card with mana value equal to 1 plus the exiled spell\'s mana value. Exile that card, then that player shuffles. You may cast that exiled card without paying its mana cost.');
const SPARK = card('Test Spark', 'Instant', 'You gain 1 life.', { cost: '{R}', colors: ['R'] });
const FREE = card('Test Free', 'Instant', 'You gain 1 life.', { cost: '{0}' });
const C0 = card('Test Zero', 'Creature — Bear', '', { pt: ['1', '1'] });
const C1 = card('Test One', 'Creature — Bear', '', { pt: ['1', '1'], cost: '{1}' });
const C2 = card('Test Two', 'Creature — Ox', '', { pt: ['2', '2'], cost: '{1}{1}' });
const C3 = card('Test Three', 'Creature — Ox', '', { pt: ['3', '3'], cost: '{3}' });

const start = (): GameState => mpScenario({
  players: 3, cards: ['Mountain'], defs: [POD, SPARK, FREE, C0, C1, C2, C3],
  zones: {
    p1: { hand: ['Test Spark', 'Test Free'], battlefield: ['Test Pod', 'Mountain'] },
    p2: { library: ['Test Zero', 'Test One', 'Test Two', 'Test Three'] },
    p3: { library: ['Test Two'] },
  },
});
const castSpell = (s: GameState, name: string): GameState => resolveAllNoPass(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }));
/** Pay costs and stop with the spell on the stack. */
function resolveAllNoPass(s0: GameState): GameState { return settle(s0, () => null); }
const activate = (s: GameState, how: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | null): GameState =>
  resolveAll(act(s, { type: 'activate', player: 'p1', source: on(s, 'Test Pod', 'p1')[0]!, ability: 'p:0:0' }), how);
const pick = (s0: GameState): ((d: NonNullable<GameState['pending']>) => DecisionAnswer | null) => (d) => {
  if (d.kind === 'chooseTargets') return { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer;
  if (d.kind === 'yesNo') return { kind: 'yesNo', yes: true };
  if (d.kind === 'chooseObjects') return { kind: 'chooseObjects', ids: d.options.slice(0, d.min) } as DecisionAnswer;
  void s0;
  return null;
};

describe('CR 400.7j, 608.2h, 701.20: Synthesis Pod', () => {
  it('is automated in full', () => {
    expect(full(POD)).toBe(true);
    expect(JSON.stringify(POD.faces[0]!.abilities[0])).toContain('"costExiled"');
  });
  it('exiles a spell of mana value 1: the first card of mana value 2 is exiled from the top, then cast free; the spell it paid with is exiled, not resolved', () => {
    const s0 = start();
    const s1 = castSpell(s0, 'Test Spark');
    expect(s1.zones.stack.length).toBe(1);
    const life0 = s1.players.find((p) => p.id === 'p1')!.life;
    const s = activate(s1, pick(s1));
    expect(findAll(s, 'Test Spark', 'exile').length).toBe(1);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(life0); // the exiled spell never resolved
    expect(on(s, 'Test Two', 'p1').length).toBe(1); // cast without paying its mana cost, controlled by you
    expect(findAll(s, 'Test Two', 'library').length).toBe(1); // the other player's card of that name stays in their library
    expect(s.objects[on(s, 'Test Two', 'p1')[0]!]!.owner).toBe('p2');
  });
  it('the negative case: a spell of mana value 0 looks for mana value 1, not 0', () => {
    const s1 = castSpell(start(), 'Test Free');
    const s = activate(s1, pick(s1));
    expect(on(s, 'Test One', 'p1').length).toBe(1);
    expect(on(s, 'Test Zero', 'p1').length).toBe(0);
  });
  it('the negative case: the cost needs a spell of yours on the stack', () => {
    const s0 = start();
    expect(() => act(s0, { type: 'activate', player: 'p1', source: on(s0, 'Test Pod', 'p1')[0]!, ability: 'p:0:0' })).toThrow();
  });
});

describe('CR 608.2h, 202.3e: the exiled spell is read as it was on the stack', () => {
  const XSPELL = card('Test Xspell', 'Instant', 'You gain X life.', { cost: '{X}{R}', colors: ['R'] });
  const C3b = card('Test Three', 'Creature — Ox', '', { pt: ['3', '3'], cost: '{3}' });
  it('an X spell cast with X=2 (mana value 3 on the stack, 1 in exile): the Pod looks for mana value 4', () => {
    const C4 = card('Test Four', 'Creature — Ox', '', { pt: ['4', '4'], cost: '{4}' });
    const s0 = mpScenario({
      players: 3, cards: ['Mountain'], defs: [POD, XSPELL, C0, C1, C2, C3, C4],
      zones: { p1: { hand: ['Test Xspell'], battlefield: ['Test Pod', 'Mountain', 'Mountain', 'Mountain'] }, p2: { library: ['Test One', 'Test Three', 'Test Four'] } },
    });
    let s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Xspell', 'hand', 'p1') }), (d) => (d.kind === 'chooseNumber' ? ({ kind: 'chooseNumber', n: 2 } as DecisionAnswer) : null));
    expect(s.zones.stack.length).toBe(1);
    s = activate(s, pick(s));
    expect(on(s, 'Test Four', 'p1').length).toBe(1);
    expect(on(s, 'Test Three', 'p1').length).toBe(0);
    void C3b;
  });
});
