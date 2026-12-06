/**
 * edh-n-21 (group E, worker N6): the round's piece played through the engine with a synthetic card (invented name, design 6.10), four players where it matters.
 *   CR 116.2, 603.7, 503.1, 120.3  "~ deals 3 damage to target player or planeswalker. It deals an additional 3 damage to that player or planeswalker at the beginning of your next upkeep
 *                                  step unless that player or that planeswalker's controller pays {U} before that step.": the damage now; a delayed trigger on the caster's next upkeep;
 *                                  the damaged player (or the planeswalker's controller) may pay as a special action at any time before it, which ends the delayed trigger
 * CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard, type TargetChoice } from '../../../src/index';
import { mpScenario } from '../../m12/rules/helpers';
import { act, advanceTo, answer, find, legal, life, pass, reject, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}', extra: Record<string, unknown> = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}), ...extra } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full';
const player = (id: string): TargetChoice => ({ kind: 'player', id } as TargetChoice);

const TEXT = '~ deals 3 damage to target player or planeswalker. It deals an additional 3 damage to that player or planeswalker at the beginning of your next upkeep step unless that player or that planeswalker\'s controller pays {U} before that step.';
const FIRE = card('Test Dousing Flame', 'Sorcery', TEXT);
const WALKER = card('Test Wanderer', 'Legendary Planeswalker — Test', '', undefined, '{0}', { loyalty: '5' });

const payOffs = (s: GameState, p: string) => legal(s, p, 'special').filter((a) => (a.action as { kind?: string }).kind === 'payOff');

function cast(s0: GameState, target: TargetChoice): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Dousing Flame', 'hand', 'p1') });
  for (let i = 0; i < 12 && (s.zones.stack.length > 0 || s.pending?.kind === 'chooseTargets'); i++) {
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [target] });
    else s = pass(s);
  }
  return s;
}
const board = (extra: Record<string, unknown> = {}): GameState => scenario(['Island'], { p1: { hand: ['Test Dousing Flame'] }, p2: { battlefield: ['Island', 'Island'] }, defs: [FIRE, WALKER], ...extra } as never);
/** Pass priority until the delayed trigger is on the stack in `turn`'s upkeep. */
function toUpkeepTrigger(s0: GameState, turn: number): GameState {
  let s = advanceTo(s0, turn, 'upkeep');
  for (let i = 0; i < 10 && s.zones.stack.length === 0 && s.turn.step === 'upkeep'; i++) s = pass(s);
  return s;
}
function resolveTrigger(s0: GameState): GameState {
  let s = s0;
  for (let i = 0; i < 8 && s.turn.step === 'upkeep' && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}
function pay(s1: GameState, p: string): GameState {
  const acts = payOffs(s1, p);
  expect(acts.length).toBe(1);
  const s2 = act(s1, acts[0]!.action);
  return s2.pending ? answer(s2, { kind: 'payCost', auto: true } as never) : s2;
}

describe('CR 116.2, 603.7, 503.1: an additional 3 damage at the beginning of your next upkeep step unless the damaged player pays {U} before it', () => {
  it('the card is automated, and the near-misses are not', () => {
    expect(full(FIRE), JSON.stringify(FIRE.automation)).toBe(true);
    expect(full(card('Test A', 'Sorcery', TEXT.replace(' unless that player or that planeswalker\'s controller pays {U} before that step', '')))).toBe(false);
    expect(full(card('Test B', 'Sorcery', TEXT.replace("that player or that planeswalker's controller pays", 'you pay')))).toBe(false);
    expect(full(card('Test C', 'Sorcery', TEXT.replace('target player or planeswalker', 'target creature')))).toBe(false);
    expect(full(card('Test D', 'Sorcery', TEXT.replace('your next upkeep', 'their next upkeep')))).toBe(false);
  });
  it('3 damage now; nothing more before the upkeep', () => {
    const s1 = cast(board(), player('p2'));
    expect(life(s1, 'p2')).toBe(17);
    expect(s1.delayedTriggers.length).toBe(1);
  });
  it("not paying: 3 more damage as the caster's next upkeep begins, once", () => {
    const s1 = toUpkeepTrigger(cast(board(), player('p2')), 3);
    expect(s1.turn.activePlayer).toBe('p1');
    expect(s1.zones.stack.length).toBe(1);
    expect(life(s1, 'p2')).toBe(17);
    expect(life(resolveTrigger(s1), 'p2')).toBe(14);
    expect(toUpkeepTrigger(resolveTrigger(s1), 5).zones.stack.length).toBe(0);
  });
  it('the damaged player pays {U} before that upkeep as a special action (no stack) and takes no more damage', () => {
    const s1 = pass(cast(board(), player('p2')));
    expect(s1.priority.player).toBe('p2');
    const s2 = pay(s1, 'p2');
    expect(s2.zones.stack.length).toBe(0);
    expect(s2.delayedTriggers.length).toBe(0);
    const s3 = toUpkeepTrigger(s2, 3);
    expect(s3.zones.stack.length).toBe(0);
    expect(life(s3, 'p2')).toBe(17);
  });
  it('negative: not once the trigger is on the stack', () => {
    const s1 = toUpkeepTrigger(cast(board(), player('p2')), 3);
    expect(payOffs(s1, 'p2')).toEqual([]);
  });
  it('negative: not the caster, not another player, not without blue mana', () => {
    const s1 = pass(cast(board(), player('p2')));
    expect(payOffs(s1, 'p1')).toEqual([]);
    expect(payOffs(s1, 'p3')).toEqual([]);
    const poor = pass(cast(board({ p2: { battlefield: ['Plains', 'Plains'] } }), player('p2')));
    expect(payOffs(poor, 'p2')).toEqual([]);
    expect(reject(poor, { type: 'special', player: 'p2', kind: 'payOff', object: find(poor, 'Test Dousing Flame', 'graveyard', 'p1'), option: 0 }).rules).toContain('CR 116.2');
  });
  it('a planeswalker: its controller may pay; otherwise it is dealt the damage twice', () => {
    const w = (): GameState => board({ p2: { battlefield: ['Island', { name: 'Test Wanderer', counters: { loyalty: 5 } }] } });
    const target = (s: GameState): TargetChoice => ({ kind: 'object', id: find(s, 'Test Wanderer', 'battlefield', 'p2') } as TargetChoice);
    const s0 = w();
    const hit = cast(s0, target(s0));
    const loyalty = (s: GameState): number => s.objects[find(s, 'Test Wanderer', 'battlefield', 'p2')]!.counters?.['loyalty'] ?? 0;
    expect(loyalty(hit)).toBe(2);
    expect(life(hit, 'p2')).toBe(20);
    expect(payOffs(pass(hit), 'p1')).toEqual([]);
    const unpaid = resolveTrigger(toUpkeepTrigger(hit, 3));
    expect(life(unpaid, 'p2')).toBe(20);
    expect(unpaid.zones.battlefield.some((id) => unpaid.objects[id]!.defId === 'Test Wanderer')).toBe(false); // 2 loyalty - 3 damage
    const paid = toUpkeepTrigger(pay(pass(hit), 'p2'), 3);
    expect(paid.zones.stack.length).toBe(0);
    expect(loyalty(paid)).toBe(2);
  });
  it('four players: only the caster\'s next upkeep, and the damaged player alone may pay', () => {
    const s0 = mpScenario({ cards: ['Island'], defs: [FIRE], zones: { p1: { hand: ['Test Dousing Flame'] }, p2: { battlefield: ['Island'] }, p3: { battlefield: ['Island'] }, p4: { battlefield: ['Island'] } } });
    const s1 = pass(cast(s0, player('p3')));
    expect(s1.priority.player).toBe('p2');
    expect(payOffs(s1, 'p2')).toEqual([]);
    const s1b = pass(s1);
    expect(s1b.priority.player).toBe('p3');
    expect(payOffs(s1b, 'p3').length).toBe(1);
    const s1c = pass(s1b);
    expect(s1c.priority.player).toBe('p4');
    expect(payOffs(s1c, 'p4')).toEqual([]);
    const s2 = toUpkeepTrigger(s1, 2); // another player's upkeep: nothing
    expect(s2.zones.stack.length).toBe(0);
    expect(life(s2, 'p3')).toBe(17);
  });
});
