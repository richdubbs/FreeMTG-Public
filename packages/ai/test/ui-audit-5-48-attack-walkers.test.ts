/**
 * Attacks at planeswalkers and battles:
 *  - creatures that only together remove an opponent's planeswalker's loyalty attack it together, and the rest still attack the player (CR 306.8, 704.5i);
 *  - creatures that only together remove a battle's defense counters attack the battle the bot controls (CR 310.12b, 704.5v);
 *  - no such joint attack when blockers would keep it from finishing the planeswalker (CR 509.1a);
 *  - a planeswalker of the bot's that an attack would finish is saved by a chump block worth less than it, and not when it dies anyway (CR 509.1).
 */
import { describe, expect, it } from 'vitest';
import { viewFor, type GameState } from '@openmtg/engine';
import { act, find, findAll, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

/** Pass (and declare no attack) until p2's declare-attackers decision of turn 2. */
function toP2Attack(s: GameState): GameState {
  while (!(s.turn.number === 2 && s.pending?.kind === 'declareAttackers')) {
    const p = s.pending!;
    s = act(s, p.kind === 'declareAttackers' ? { type: 'answer', player: p.player, decisionId: p.id, answer: { kind: 'declareAttackers', attacks: [] } } : { type: 'pass', player: p.player });
  }
  return s;
}
const answer = (s: GameState, p: 'p1' | 'p2') => { const v = viewFor(s, p); const a = chooseAction(v, v.pending!, 'seed'); if (a.type !== 'answer') throw new Error(a.type); return a.answer; };
const attacks = (s: GameState) => { const a = answer(s, 'p2'); return a.kind === 'declareAttackers' ? a.attacks : []; };
const jace = (loyalty: number) => ({ name: 'Jace Beleren', counters: { loyalty } });

/** p1 attacks with every creature at `at` (p2's planeswalker); returns p2's (the bot's) blocks. */
function blocks(p1: string[], p2: (string | ReturnType<typeof jace>)[]): { blocker: string; attacker: string }[] {
  let s = scenario(['Grizzly Bears', 'Hill Giant', 'Jace Beleren'], { stops: AI_STOPS, p1: { battlefield: p1 }, p2: { battlefield: p2 } });
  s = act(s, { type: 'pass', player: 'p1' });
  const d = s.pending!;
  if (d.kind !== 'declareAttackers') throw new Error(d.kind);
  const w = find(s, 'Jace Beleren', 'battlefield');
  s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: d.candidates.map((c) => ({ attacker: c.id, defender: w })) } });
  for (let i = 0; i < 20 && s.pending?.kind !== 'declareBlockers'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
  const a = answer(s, 'p2');
  return a.kind === 'declareBlockers' ? a.blocks : [];
}

describe('the bot attacks a planeswalker or battle with several creatures', () => {
  it('two Grizzly Bears and Jace Beleren with 4 loyalty, nothing to block: both attack Jace', () => {
    const s = toP2Attack(scenario(['Grizzly Bears', 'Jace Beleren'], { stops: AI_STOPS, p1: { battlefield: [jace(4)] }, p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] } }));
    const w = find(s, 'Jace Beleren', 'battlefield');
    expect(attacks(s).map((x) => x.defender)).toEqual([w, w]);
  });

  it('three Grizzly Bears: two attack Jace, the third the player', () => {
    const s = toP2Attack(scenario(['Grizzly Bears', 'Jace Beleren'], { stops: AI_STOPS, p1: { battlefield: [jace(4)] }, p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] } }));
    const w = find(s, 'Jace Beleren', 'battlefield');
    const a = attacks(s);
    expect(a.filter((x) => x.defender === w).length).toBe(2);
    expect(a.filter((x) => x.defender === 'p1').length).toBe(1);
  });

  it('a Grizzly Bears that would block one of two Hill Giants keeps Jace with 4 loyalty alive: no joint attack on him', () => {
    const s = toP2Attack(scenario(['Grizzly Bears', 'Hill Giant', 'Jace Beleren'], { stops: AI_STOPS, p1: { battlefield: ['Grizzly Bears', jace(4)] }, p2: { battlefield: ['Hill Giant', 'Hill Giant'] } }));
    const w = find(s, 'Jace Beleren', 'battlefield');
    expect(attacks(s).filter((x) => x.defender === w).length).toBe(0);
  });

  it('a battle the bot controls with 5 defense: two Hill Giants attack it', () => {
    const s0 = scenario(['Hill Giant', 'Invasion of Ergamon // Truga Cliffcharger'], { stops: AI_STOPS, p2: { battlefield: ['Hill Giant', 'Hill Giant', { name: 'Invasion of Ergamon // Truga Cliffcharger', counters: { defense: 5 } }] } });
    const battle = find(s0, 'Invasion of Ergamon // Truga Cliffcharger', 'battlefield');
    expect(attacks(toP2Attack(s0)).map((x) => x.defender)).toEqual([battle, battle]);
  });
});

describe('the bot defends its planeswalker', () => {
  it('a Hill Giant attacks Jace Beleren with 3 loyalty: Grizzly Bears chump-blocks it', () => {
    expect(blocks(['Hill Giant'], ['Grizzly Bears', jace(3)]).length).toBe(1);
  });

  it('two Hill Giants attack Jace with 3 loyalty: one chump block does not save him, so no block', () => {
    expect(blocks(['Hill Giant', 'Hill Giant'], ['Grizzly Bears', jace(3)])).toEqual([]);
  });

  it('Jace with 1 loyalty is worth less than the Grizzly Bears: no chump block', () => {
    expect(blocks(['Hill Giant'], ['Grizzly Bears', jace(1)])).toEqual([]);
  });
});
