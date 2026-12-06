/**
 * edh-j-510: the round's card played through the engine with synthetic cards (invented names, the card's own wording).
 *
 *   CR 601.3b, 601.2b, 702.194b   "You may cast this spell as though it had flash if it's cast using teamwork." (Quantum Reduction)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, answer, find, legal, pass, reject, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [],
    ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}),
  } as OracleCard);
}
const noManual = (d: CardDef): string[] => d.faces.flatMap((f) => f.abilities.filter((a) => a.kind === 'manual').map((a) => a.text));
const settle = (t: GameState, answers: DecisionAnswer[] = []): GameState => {
  let s = t;
  const queue = [...answers];
  for (let g = 0; g < 20 && s.pending && s.pending.kind !== 'priority' && s.pending.kind !== 'chooseTargets'; g++) {
    if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (queue.length > 0) s = answer(s, queue.shift()!);
    else break;
  }
  return s;
};
const castable = (s: GameState): string[] => legal(s, 'p1', 'cast').map((a) => s.objects[(a as { object: ObjectId }).object]!.defId);
const stackNames = (s: GameState): string[] => s.zones.stack.map((id) => s.objects[id]!.defId);
const FILLER = card('Test Filler', 'Sorcery', 'You gain 1 life.');
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const LAND = card('Test Land', 'Land', '{T}: Add {C}.');
const QUANTUM = card('Test Quantum', 'Sorcery', "Teamwork 2\nYou may cast this spell as though it had flash if it's cast using teamwork.\nYou gain 3 life.");
const PLAIN = card('Test Plain', 'Sorcery', 'Teamwork 2\nYou gain 3 life.');
const LIB = ['Test Bear', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Bear'];
const life = (s: GameState): number => s.players.find((p) => p.id === 'p1')!.life;

describe('CR 601.3b, 702.194b: "You may cast this spell as though it had flash if it\'s cast using teamwork." (Quantum Reduction)', () => {
  const start = (spell: CardDef, creatures = ['Test Bear']): GameState => {
    const s0 = scenario([], { defs: [spell, FILLER, BEAR, LAND], p1: { hand: [spell.name, 'Test Filler'], battlefield: creatures, library: LIB } });
    return settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Filler', 'hand', 'p1') })); // a spell on the stack: only flash can be cast
  };
  it('is automated', () => expect(noManual(QUANTUM)).toEqual([]));
  it('with a spell on the stack it can be begun, and cast using teamwork (the creature is tapped) it goes on the stack and gains 3 life', () => {
    const s = start(QUANTUM);
    expect(castable(s)).toContain('Test Quantum');
    const bear = Object.values(s.objects).find((o) => o.defId === 'Test Bear' && o.zone === 'battlefield')!;
    let t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Quantum', 'hand', 'p1') });
    t = settle(t, [{ kind: 'yesNo', yes: true } as never, { kind: 'chooseObjects', ids: [bear.id] } as never]);
    expect(stackNames(t)).toContain('Test Quantum');
    expect(t.objects[bear.id]!.tapped).toBe(true);
    const before = life(t);
    t = settle(pass(pass(settle(pass(pass(t))))));
    expect(life(t)).toBe(before + 3 + 1);
  });
  it('declining the teamwork cost: the cast is illegal (the permission is what lets it be cast now)', () => {
    const s = start(QUANTUM);
    let t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Quantum', 'hand', 'p1') });
    expect(t.pending?.kind).toBe('yesNo');
    const bad = reject(t, { type: 'answer', player: 'p1', decisionId: t.pending!.id, answer: { kind: 'yesNo', yes: false } as never });
    expect(bad.rules).toContain('CR 702.194b');
    t = s;
    expect(stackNames(t)).not.toContain('Test Quantum');
  });
  it('at sorcery timing (empty stack, own main phase) it is cast without teamwork: the permission limits only the off-timing cast', () => {
    const s0 = scenario([], { defs: [QUANTUM, BEAR, LAND], p1: { hand: ['Test Quantum'], battlefield: ['Test Bear'], library: LIB } });
    const t = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Quantum', 'hand', 'p1') }), [{ kind: 'yesNo', yes: false } as never]);
    expect(stackNames(t)).toContain('Test Quantum');
  });
  it('a spell with teamwork but without the permission is not castable with a spell on the stack', () => {
    const s = start(PLAIN);
    expect(castable(s)).not.toContain('Test Plain');
  });
});
