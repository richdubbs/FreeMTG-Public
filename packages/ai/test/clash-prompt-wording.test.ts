import { describe, expect, it } from 'vitest';
import { chooseAction } from '../src/index';
import { compileCard, type DecisionAnswer, type GameState, type OracleCard, viewFor } from '@openmtg/engine';
import { act, answer, find, pass, scenario } from '../../engine/test/m3/scenario';

const LASH_OUT = compileCard({
  name: 'Lash Out',
  layout: 'normal',
  mana_cost: '{1}{R}',
  type_line: 'Instant',
  oracle_text: "Lash Out deals 3 damage to target creature. Clash with an opponent. If you win, Lash Out deals 3 damage to that creature's controller.",
  colors: ['R'],
  keywords: [],
} as OracleCard);

describe('clashBottom reading with detailed clash prompt', () => {
  it('keeps a castable spell on top and bottoms an unwanted land when the clash prompt includes revealed cards and winner', () => {
    let s: GameState = scenario(['Mountain', 'Lightning Bolt', 'Grizzly Bears'], {
      defs: [LASH_OUT],
      p1: { hand: ['Lash Out'], battlefield: ['Mountain', 'Mountain'], library: ['Grizzly Bears'] },
      p2: { battlefield: ['Grizzly Bears', ...Array(6).fill('Mountain')], library: ['Mountain', 'Lightning Bolt'] },
    });
    const bear = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Lash Out', 'hand', 'p1') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bear }] } as DecisionAnswer);
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    for (let i = 0; i < 10 && s.pending?.kind !== 'yesNo'; i++) s = pass(s);
    // p1 answers first, then p2 (the computer, with 6 Mountains already on battlefield and Mountain on top -> bottoms it)
    s = answer(s, { kind: 'yesNo', yes: false } as DecisionAnswer);
    expect(s.pending?.kind).toBe('yesNo');
    expect(s.pending?.player).toBe('p2');
    const v = viewFor(s, 'p2');
    const move = chooseAction(v, v.pending!, 'clash-seed');
    expect(move).toMatchObject({ type: 'answer', player: 'p2', answer: { kind: 'yesNo', yes: true } });
  });
});
