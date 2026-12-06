/**
 * Commander worker edh-j-104: the behaviour of the round, played through the engine with synthetic cards (invented names, the printed wordings).
 *
 *   CR 701.30, 603.7, 603.7a, 505.1, 608.2h, 202.3b   "Counter target spell. Clash with an opponent. If you win, at the beginning of your next main phase, you may add an amount of {C}
 *                              equal to that spell's mana value." (Scattering Stroke; the mana value of the countered spell is fixed as it resolves: X counts, CR 202.3b)
 * CR cites not checked against the Comprehensive Rules text: the record lists them as unverified.
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, PlayerId } from '../../../src/index';
import { act as mact, answer as manswer, mpScenario, pass as mpass } from '../../m12/rules/helpers';
import { card, full } from '../cmd3/helpers';

interface Script { optionIds?: (options: { id: string; label: string }[], prompt: string, min: number, max: number) => string[]; colors?: string[]; stopAt?: (s: GameState) => boolean; number?: number; targets?: ObjectId[]; yes?: (prompt: string) => boolean; option?: (options: { id: string; label: string }[], prompt: string) => string; objects?: (options: ObjectId[], prompt: string, s: GameState) => ObjectId[]; until?: (s: GameState) => boolean }
/** Answers whatever is asked, from the script, and passes priority until the stack is empty (or `until` holds). */
function run(s0: GameState, sc: Script = {}): GameState {
  let s = s0;
  const targets = [...(sc.targets ?? [])];
  for (let i = 0; i < 400; i++) {
    const p = s.pending;
    if (p === null || p === undefined || s.result) break;
    let a: DecisionAnswer | undefined;
    const d = p as unknown as { min?: number; max?: number; prompt: string; player: PlayerId };
    if (p.kind === 'chooseTargets') {
      const t = p as unknown as { objects?: ObjectId[]; min?: number };
      const next = targets.shift();
      a = { kind: 'chooseTargets', targets: next !== undefined ? [/^p\d$/.test(next) ? { kind: 'player', id: next } : { kind: 'object', id: next }] : (t.objects ?? []).slice(0, t.min ?? 0).map((id) => ({ kind: 'object' as const, id })) } as DecisionAnswer;
    } else if (p.kind === 'payCost') a = { kind: 'payCost', auto: true };
    else if (p.kind === 'yesNo') a = { kind: 'yesNo', yes: sc.yes ? sc.yes(d.prompt) : true };
    else if (p.kind === 'chooseObjects') {
      const o = (p as unknown as { options: ObjectId[] }).options;
      a = { kind: 'chooseObjects', ids: sc.objects ? sc.objects(o, d.prompt, s) : o.slice(0, d.min ?? 0) };
    } else if (p.kind === 'chooseOption') {
      const o = (p as unknown as { options: { id: string; label: string }[] }).options;
      a = { kind: 'chooseOption', ids: sc.optionIds ? sc.optionIds(o, d.prompt, d.min ?? 1, d.max ?? 1) : [sc.option ? sc.option(o, d.prompt) : o[0]!.id] };
    } else if (p.kind === 'chooseNumber') a = { kind: 'chooseNumber', n: sc.number ?? d.min ?? 0 } as DecisionAnswer;
    else if (p.kind === 'order') a = { kind: 'order', ids: (p as unknown as { items: { id: string }[] }).items.map((x) => x.id) };
    else if (p.kind === 'chooseColor') { const o = (p as unknown as { options: string[] }).options; const c = o.includes('U') ? 'U' : o[0]!; sc.colors?.push(c); a = { kind: 'chooseColor', color: c } as DecisionAnswer; }
    else if (p.kind === 'declareAttackers') a = { kind: 'declareAttackers', attacks: [] } as DecisionAnswer;
    else if (p.kind === 'declareBlockers') a = { kind: 'declareBlockers', blocks: [] };
    else if (p.kind === 'priority') { if (sc.stopAt?.(s) === true) break; if (s.zones.stack.length === 0 && (sc.until === undefined || sc.until(s))) break; s = mpass(s); continue; }
    else throw new Error(`unexpected ${p.kind}: ${p.prompt}`);
    s = manswer(s, a);
  }
  return s;
}

describe('edh-j-104: Scattering Stroke (CR 701.30, 603.7a, 608.2h)', () => {
  const STROKE = card('Test Scatter Stroke', 'Instant', "Counter target spell. Clash with an opponent. If you win, at the beginning of your next main phase, you may add an amount of {C} equal to that spell's mana value.", undefined, '{0}');
  const BIG = card('Test Big Spell', 'Sorcery', 'You gain 1 life.', undefined, '{6}');
  const SMALL = card('Test Small Spell', 'Sorcery', 'You gain 1 life.', undefined, '{0}');
  const TARGET = card('Test Sun Blast', 'Sorcery', 'Test Sun Blast deals X damage to target player.', undefined, '{X}{W}');
  const defs = [STROKE, BIG, SMALL, TARGET];
  it('compiles full', () => { expect(full(STROKE)).toBe(true); });

  const pool = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.manaPool.length;
  /** p1 casts the X spell (X = 3) and counters it; the clash reveals `mine` against `theirs`. */
  const play = (mine: string, theirs: string): GameState => {
    const s0 = mpScenario({ defs, zones: { p1: { battlefield: ['Plains', 'Plains', 'Plains', 'Plains'], hand: ['Test Sun Blast', 'Test Scatter Stroke'], library: ['Test Small Spell', mine, 'Test Small Spell'] }, p2: { library: [theirs, 'Test Small Spell'] }, p3: { library: ['Test Small Spell', 'Test Small Spell'] }, p4: { library: ['Test Small Spell', 'Test Small Spell'] } } });
    const blast = s0.zones.hand['p1']!.find((id) => s0.objects[id]!.defId === 'Test Sun Blast')!;
    let s = run(mact(s0, { type: 'cast', player: 'p1', card: blast }), { number: 3, targets: ['p2'], stopAt: (x) => x.zones.stack.length > 0 && x.pending?.player === 'p1' });
    const stroke = s.zones.hand['p1']!.find((id) => s.objects[id]!.defId === 'Test Scatter Stroke')!;
    const spellOnStack = s.zones.stack[0]!;
    s = mact(s, { type: 'cast', player: 'p1', card: stroke });
    return run(s, { targets: [spellOnStack] });
  };

  it('winning the clash: at your next main phase (this turn\'s second main phase) you may add {C} equal to the countered spell\'s mana value (X = 3 and {W}: 4)', () => {
    let s = play('Test Big Spell', 'Test Small Spell');
    expect(s.zones.graveyard['p1']!.some((id) => s.objects[id]!.defId === 'Test Sun Blast')).toBe(true);
    expect(pool(s, 'p1')).toBe(0);
    s = run(s, { until: (x) => x.turn.step === 'main2' && x.turn.activePlayer === 'p1' && x.zones.stack.length === 0 && x.pending?.kind === 'priority' });
    expect(pool(s, 'p1')).toBe(4); // X = 3 and {W}: the mana value of a spell on the stack counts X (CR 202.3b)
    expect(s.players.find((x) => x.id === 'p1')!.manaPool.every((u) => u.type === 'C')).toBe(true);
  });
  it('losing the clash: nothing is added (the negative case)', () => {
    let s = play('Test Small Spell', 'Test Big Spell');
    s = run(s, { until: (x) => x.turn.step === 'main2' && x.turn.activePlayer === 'p1' && x.zones.stack.length === 0 && x.pending?.kind === 'priority' });
    expect(pool(s, 'p1')).toBe(0);
  });
  it('a tie is not a win (CR 701.30c)', () => {
    let s = play('Test Small Spell', 'Test Small Spell');
    s = run(s, { until: (x) => x.turn.step === 'main2' && x.turn.activePlayer === 'p1' && x.zones.stack.length === 0 && x.pending?.kind === 'priority' });
    expect(pool(s, 'p1')).toBe(0);
  });
  it('declining the optional mana adds nothing', () => {
    let s = play('Test Big Spell', 'Test Small Spell');
    const asked: string[] = [];
    s = run(s, { yes: (p) => { const mana = /you may add/i.test(p); if (mana) asked.push(p); return !mana; }, until: (x) => x.turn.step === 'main2' && x.turn.activePlayer === 'p1' && x.zones.stack.length === 0 && x.pending?.kind === 'priority' });
    expect(asked.length).toBe(1); // the delayed trigger asked (CR 603.7a), and the player said no
    expect(pool(s, 'p1')).toBe(0);
  });
});
