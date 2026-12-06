/**
 * Round edh-j-612: Oracle en-Vec played through the engine with a synthetic card (invented name, design 6.10). Alice (p1) activates it in turn 1; Bob (p2) chooses and then plays turn 2.
 * CR cites are from memory of the Comprehensive Rules (unverified).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, type GameState, type ObjectId } from '../../../src/index';
import { act, answer, card, find, full, scenario } from '../r3-cost/support';
import { pass } from '../../m3/scenario';

const TEXT = "{T}: Target opponent chooses any number of creatures they control. During that player's next turn, the chosen creatures attack if able, and other creatures can't attack. At the beginning of that turn's end step, destroy each of the chosen creatures that didn't attack this turn. Activate only during your turn.";
const SEER = card('Test Marshal Seer', 'Creature — Human Wizard', TEXT, '{0}', ['1', '1']);
const BEAR = card('Test Plain Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const DEFS = [SEER, BEAR];

/** Bob's three bears: `fresh` is summoning sick in turn 2 (it came under his control that turn). */
function board(): GameState {
  return scenario(['Forest'], { defs: DEFS, p1: { battlefield: ['Test Marshal Seer'] }, p2: { battlefield: ['Test Plain Bear', 'Test Plain Bear', { name: 'Test Plain Bear', since: 2 }] } });
}
const bears = (s: GameState): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Test Plain Bear');
const activate = (s: GameState): GameState => act(s, { type: 'activate', player: 'p1', source: find(s, 'Test Marshal Seer', 'battlefield', 'p1'), ability: 'p:0:0' });

/** Run the ability; Bob chooses `chosen` (indexes into his bears). */
function run(chosen: number[], s0: GameState = board()): GameState {
  let s = activate(s0);
  if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
  for (let i = 0; i < 12 && s.pending; i++) {
    const p = s.pending;
    if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); }
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: chosen.map((k) => p.options[k]!) });
    else throw new Error(`unexpected ${p.kind}`);
  }
  return s;
}
/** Pass until `player` is asked to declare attackers in turn 2. */
function toBobAttacks(s: GameState): GameState {
  let t = s;
  for (let i = 0; i < 400; i++) {
    if (t.pending?.kind === 'declareAttackers' && t.turn.number === 2) return t;
    if (t.pending?.kind === 'declareAttackers') t = answer(t, { kind: 'declareAttackers', attacks: [] });
    else if (t.pending?.kind === 'declareBlockers') t = answer(t, { kind: 'declareBlockers', blocks: [] });
    else if (t.pending?.kind === 'priority') t = pass(t);
    else throw new Error(`unexpected ${t.pending?.kind}: ${t.pending?.prompt} (turn ${t.turn.number} ${t.turn.step})`);
  }
  throw new Error('no attack declaration');
}
const declare = (s: GameState, attackers: ObjectId[], defender = 'p1') => applyAction(s, { type: 'answer', player: s.pending!.player, decisionId: s.pending!.id, answer: { kind: 'declareAttackers', attacks: attackers.map((a) => ({ attacker: a, defender })) } });

describe('"Target opponent chooses any number of creatures they control. During that player\'s next turn, ..." (CR 508.1d, 611.2a, 603.7a; Oracle en-Vec)', () => {
  it('has no manual part', () => expect(full(SEER)).toBe(true));
  it('the chosen creature must attack in Bob\'s next turn (an empty declaration and an attack by an unchosen creature are refused) and the others cannot attack', () => {
    const s0 = run([0]);
    const [a, b, c] = bears(s0) as [ObjectId, ObjectId, ObjectId];
    const s = toBobAttacks(s0);
    const cand = (s.pending as { candidates: { id: ObjectId }[] }).candidates.map((x) => x.id);
    expect(cand).toContain(a);
    expect(cand).not.toContain(b);
    expect(cand).not.toContain(c);
    expect(declare(s, []).error).toBeDefined();
    expect(declare(s, [b]).error).toBeDefined();
    expect(declare(s, [a]).error).toBeUndefined();
  });
  it('choosing none: nobody is forced, and no creature of his can attack (he is never asked to declare attackers)', () => {
    let s = run([]);
    let asked = false;
    for (let i = 0; i < 400 && s.turn.number < 3; i++) {
      if (s.pending?.kind === 'declareAttackers' && s.turn.number === 2) { asked = true; s = answer(s, { kind: 'declareAttackers', attacks: [] }); }
      else if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (s.pending?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: s.pending.options.slice(0, s.pending.min) });
      else if (s.pending?.kind === 'priority') s = pass(s);
      else throw new Error(`unexpected ${s.pending?.kind}`);
    }
    expect(s.turn.number).toBe(3);
    expect(asked).toBe(false);
  });
  it('the negative case: nothing applies in Alice\'s own turn before Bob\'s next turn begins (her creature may still attack in turn 1)', () => {
    const s0 = run([0, 1], scenario(['Forest'], { defs: DEFS, p1: { battlefield: ['Test Marshal Seer', 'Test Plain Bear'] }, p2: { battlefield: ['Test Plain Bear', 'Test Plain Bear'] } }));
    expect(s0.turn.number).toBe(1);
    let s = s0;
    for (let i = 0; i < 40 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
    expect(s.pending?.kind).toBe('declareAttackers');
    expect(s.turn.number).toBe(1);
    const mine = find(s, 'Test Plain Bear', 'battlefield', 'p1');
    expect(declare(s, [mine], 'p2').error).toBeUndefined();
  });
  it('the effect lasts through that one turn only: in Bob\'s following turn every bear may attack and none must', () => {
    let s = run([0]);
    const all = bears(s);
    for (let i = 0; i < 600 && !(s.turn.number === 4 && s.pending?.kind === 'declareAttackers'); i++) {
      if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: s.turn.number === 2 ? [{ attacker: all[0]!, defender: 'p1' }] : [] });
      else if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (s.pending?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: s.pending.options.slice(0, s.pending.min) });
      else if (s.pending?.kind === 'priority') s = pass(s);
      else throw new Error(`unexpected ${s.pending?.kind}`);
    }
    const cand = (s.pending as { candidates: { id: ObjectId }[] }).candidates.map((x) => x.id);
    expect(cand.sort()).toEqual([...all].sort());
    expect(declare(s, []).error).toBeUndefined();
  });
  it('a chosen creature that did not attack (it was summoning sick) is destroyed at the end step of that turn; the one that attacked and the unchosen ones survive', () => {
    const s0 = run([0, 2]);
    const [a, b, c] = bears(s0) as [ObjectId, ObjectId, ObjectId];
    let s = toBobAttacks(s0);
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: a, defender: 'p1' }] });
    for (let i = 0; i < 80 && s.turn.number === 2 && !s.result; i++) {
      if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (s.pending?.kind === 'priority') s = pass(s);
      else break;
    }
    expect(s.turn.number === 2 ? s.turn.step : 'next turn').not.toBe('main1');
    const alive = s.zones.battlefield;
    expect(alive).toContain(a);
    expect(alive).toContain(b);
    expect(alive).not.toContain(c);
  });
});
