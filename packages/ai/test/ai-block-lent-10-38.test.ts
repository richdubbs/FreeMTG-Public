/**
 * The computer's own creature, borrowed by the opponent until end of turn (Act of Treason), attacks it: the computer does not block to kill its own card,
 * which comes back at the cleanup (CR 514.2) and whose death triggers would be the opponent's (CR 603.3a). It still blocks when the attack is lethal.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, castAuto, find, pass, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
type S = GameState & { pending: NonNullable<GameState['pending']> };
const NAMES = ['Act of Treason', 'Mogg War Marshal', 'Hill Giant', 'Mountain', 'Swamp'];
function sc(opts: NonNullable<Parameters<typeof scenario>[1]>): S {
  const s = scenario(['Mountain'], { ...opts, defs: NAMES.map(indexCard) });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
const logs = (s: GameState): string[] => s.log.map((e) => e.text);

/** Alice steals Bob's Mogg War Marshal with Act of Treason and attacks with it; the computer answers until the turn ends. */
function stealAndAttack(life: number): S {
  let s = sc({ life, p1: { hand: ['Act of Treason'], battlefield: ['Mountain', 'Mountain', 'Mountain'] }, p2: { battlefield: ['Mogg War Marshal', 'Hill Giant', 'Swamp'], library: ['Swamp', 'Swamp', 'Swamp'] } });
  const marshal = find(s, 'Mogg War Marshal', 'battlefield', 'p2');
  s = castAuto(s, 'Act of Treason', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: marshal }] } as never] }) as S;
  s = pass(s) as S;
  for (let i = 0; i < 400 && !s.result && s.turn.number === 1; i++) {
    if (s.pending.kind === 'declareAttackers' && s.pending.player === 'p1') { s = ans(s, { kind: 'declareAttackers', attacks: [{ attacker: marshal, defender: 'p2' }] }); continue; }
    s = s.pending.player === 'p2' ? bot1(s) : s.pending.kind === 'priority' ? step(s, { type: 'pass', player: 'p1' }) : bot1(s);
  }
  return s;
}

describe('10-38: a borrowed creature of the computer attacks it', () => {
  it('at 20 life Hill Giant does not block its own Mogg War Marshal', () => {
    const s = stealAndAttack(20);
    expect(logs(s).some((l) => /Hill Giant blocks/.test(l)), logs(s).slice(-12).join(' | ')).toBe(false);
  });
  it('at 1 life it blocks', () => {
    const s = stealAndAttack(1);
    expect(logs(s).some((l) => /Hill Giant blocks/.test(l)), logs(s).slice(-12).join(' | ')).toBe(true);
  });
});
