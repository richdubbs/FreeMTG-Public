/**
 * Round edh-j-343 (code edhj343): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * Each test is named after the rule it checks, with its negative case. CR cites are from memory of the 2026-09-25 text: unverified.
 *
 *   CR 614.1a, 115.1, 601.2c   "{0}: The next time you would draw a card this turn, this enchantment deals 2 damage to any target instead." (Words of War): the target is chosen when the draw is replaced
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; keywords?: string[] } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: o.keywords ?? [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}),
  } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });

/** Answer decisions until the stack is empty, recording every chooseTargets decision (its options) and answering it with the next of `targets`. */
function run(s0: GameState, targets: TargetChoice[][] = []): { s: GameState; asked: { object: ObjectId[]; player: string[]; cancellable?: boolean }[] } {
  let s = s0;
  const t = [...targets];
  const asked: { object: ObjectId[]; player: string[]; cancellable?: boolean }[] = [];
  for (let guard = 0; guard < 80 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
    const p = s.pending;
    if (p && p.kind === 'chooseTargets') {
      asked.push({ object: [...p.objects], player: [...p.players], cancellable: (p as { cancellable?: boolean }).cancellable });
      s = answer(s, { kind: 'chooseTargets', targets: t.shift() ?? [] });
    } else if (p && p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p && p.kind !== 'priority') throw new Error(`unexpected decision ${p.kind}`);
    else s = pass(pass(s));
  }
  return { s, asked };
}

const WORDS = card('Test Whispers', 'Enchantment', '{0}: The next time you would draw a card this turn, this enchantment deals 2 damage to any target instead.');
const PEEK = card('Test Peek', 'Instant', 'Draw two cards.');
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const SHADE = card('Test Shade', 'Creature — Shade', 'Hexproof', { pt: ['2', '2'], keywords: ['Hexproof'] });
const defs = [WORDS, PEEK, BEAR, SHADE];

describe('CR 614.1a, 115.1, 601.2c: "The next time you would draw a card this turn, this enchantment deals 2 damage to any target instead." (Words of War)', () => {
  const board = (p2: string[] = ['Test Bear']): GameState => scenario([], { defs, p1: { hand: ['Test Peek'], battlefield: ['Test Whispers'] }, p2: { battlefield: p2 } });
  const activate = (s0: GameState): GameState => run(act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Whispers', 'battlefield'), ability: 'p:0:0' } as never)).s;
  const cast = (s0: GameState, targets: TargetChoice[][] = []) => run(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Peek', 'hand', 'p1') }), targets);
  it('is full', () => expect(full(WORDS)).toBe(true));
  it('CR 614.1a: the target is not announced with the activation: activating asks for none', () => {
    const s0 = board();
    const a = run(act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Whispers', 'battlefield'), ability: 'p:0:0' } as never));
    expect(a.asked).toEqual([]);
  });
  it('CR 614.6, 120.3: the replaced draw deals 2 damage to the target chosen then (it dies), and the other card of "draw two" is still drawn', () => {
    const s1 = activate(board());
    const bear = find(s1, 'Test Bear', 'battlefield', 'p2');
    const { s, asked } = cast(s1, [[obj(bear)]]);
    expect(asked).toHaveLength(1);
    expect(asked[0]!.cancellable).not.toBe(true); // CR 734.1: a choice made while an action resolves cannot be taken back
    expect(asked[0]!.object).toContain(bear);
    expect(s.zones.battlefield.includes(bear)).toBe(false);
    expect(s.zones.hand.p1).toHaveLength(1);
  });
  it('CR 614.1a: a player is a legal target: 2 damage to the opponent instead of the first draw', () => {
    const s1 = activate(board([]));
    const { s } = cast(s1, [[{ kind: 'player', id: 'p2' }]]);
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(18);
    expect(s.zones.hand.p1).toHaveLength(1);
  });
  it('CR 702.11b: a creature with hexproof is not offered as the target', () => {
    const s1 = activate(board(['Test Shade']));
    const shade = find(s1, 'Test Shade', 'battlefield', 'p2');
    const { asked } = cast(s1, [[{ kind: 'player', id: 'p2' }]]);
    expect(asked[0]!.object).not.toContain(shade);
  });
  it('negative: without the activation no target is asked for and both cards are drawn', () => {
    const { s, asked } = cast(board());
    expect(asked).toEqual([]);
    expect(s.zones.hand.p1).toHaveLength(2);
  });
});
