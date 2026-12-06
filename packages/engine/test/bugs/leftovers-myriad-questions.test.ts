/**
 * CR 702.116a, 608.2d, 603.3b: myriad's "for each opponent other than defending player, you may create a token copy ... attacking that player" asks one question
 * per opponent, and each names the opponent it is for; the end-of-combat triggers that exile the tokens are told apart in the order question. Blade of Selves on
 * Grizzly Bears in a 4-player game (Bears attack Bob; Carol and Dan get a token each).
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId, PlayerId } from '../../src/index';
import { answer, drive, find, mpScenario, pass } from '../m12/rules/helpers';

function toAttacks(s: GameState, player: PlayerId): GameState {
  let t = s;
  for (let i = 0; i < 400; i++) {
    if (t.pending?.kind === 'declareAttackers' && t.pending.player === player) return t;
    if (t.pending?.kind !== 'priority') throw new Error(`unexpected ${t.pending?.kind}`);
    t = pass(t);
  }
  throw new Error('no attack');
}

function attackWithBlade(): { s: GameState; prompts: string[]; orders: string[][] } {
  let s = mpScenario({
    cards: ['Blade of Selves', 'Grizzly Bears'],
    zones: { p1: { battlefield: ['Blade of Selves', 'Grizzly Bears'] } },
    setup: (x) => { x.objects[find(x, 'Blade of Selves', 'battlefield', 'p1')]!.attachedTo = find(x, 'Grizzly Bears', 'battlefield', 'p1'); },
  });
  const bears: ObjectId = find(s, 'Grizzly Bears', 'battlefield', 'p1');
  s = toAttacks(s, 'p1');
  s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: bears, defender: 'p2' }] });
  const prompts: string[] = [];
  const orders: string[][] = [];
  for (let i = 0; i < 200 && s.turn.step !== 'main2'; i++) {
    const p = s.pending;
    if (p?.kind === 'yesNo') { prompts.push(p.prompt); s = answer(s, { kind: 'yesNo', yes: true }); continue; }
    if (p?.kind === 'order') { orders.push(p.items.map((x) => x.label)); s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) }); continue; }
    if (p?.kind === 'declareBlockers') { s = answer(s, { kind: 'declareBlockers', blocks: [] }); continue; }
    if (p?.kind === 'priority') { s = pass(s); continue; }
    s = drive(s);
  }
  return { s, prompts, orders };
}

describe('myriad questions name the opponent', () => {
  it('each Yes/No question names the opponent the token copy would attack', () => {
    const { s, prompts } = attackWithBlade();
    const name = (id: PlayerId): string => s.players.find((p) => p.id === id)!.name;
    expect(prompts).toHaveLength(2);
    expect(prompts[0]).toContain(name('p3'));
    expect(prompts[1]).toContain(name('p4'));
    expect(prompts[0]).not.toContain(name('p4'));
  });
  it('no order question lists two entries with the same words', () => {
    const { s, orders } = attackWithBlade();
    const name = (id: PlayerId): string => s.players.find((p) => p.id === id)!.name;
    expect(orders).toHaveLength(1);
    for (const o of orders) expect(new Set(o).size).toBe(o.length);
    expect(orders[0]!.some((l) => l.includes(`attacking ${name('p3')}`))).toBe(true);
    expect(orders[0]!.some((l) => l.includes(`attacking ${name('p4')}`))).toBe(true);
  });
});
