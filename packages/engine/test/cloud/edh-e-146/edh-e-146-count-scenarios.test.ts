/**
 * Commander group E, round edh-e-146: played scenarios with synthetic cards (invented names, design 6.10).
 *
 *   CR 601.2c, 608.2h   a number of targets that names another target of the same spell ("up to X target cards, where X is the number of black permanents target opponent controls
 *                       as you cast this spell", Reap) is read once that target is chosen
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

const card = (name: string, type: string, text: string, colors: string[] = [], pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors, keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const REAP = card('Test Reap', 'Instant', 'Return up to X target cards from your graveyard to your hand, where X is the number of black permanents target opponent controls as you cast this spell.');
const ZOMBIE = card('Test Zombie', 'Creature — Zombie', '', ['B'], ['1', '1']);
const ELF = card('Test Elf', 'Creature — Elf', '', ['G'], ['1', '1']);
const RELIC = card('Test Old Relic', 'Artifact', '');
const defs = [REAP, ZOMBIE, ELF, RELIC];

/** p1 casts Reap, targeting `opp`; the cards prompt is recorded (its max) and answered with every offered card. */
function play(opp: 'p2' | 'p3'): { s: GameState; asked: { min: number; max: number; n: number }[]; order: string[] } {
  let s = mpScenario({
    defs, zones: {
      p1: { hand: ['Test Reap'], graveyard: ['Test Old Relic', 'Test Old Relic', 'Test Old Relic'] },
      p2: { battlefield: ['Test Zombie', 'Test Zombie', 'Test Elf'], graveyard: ['Test Zombie'], hand: ['Test Zombie'] }, p3: { battlefield: ['Test Zombie', 'Test Elf', 'Test Elf'] },
    },
  });
  const asked: { min: number; max: number; n: number }[] = [];
  const order: string[] = [];
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Reap', 'hand', 'p1') } as never);
  for (let guard = 0; guard < 40 && (s.pending?.kind !== 'priority' || s.zones.stack.length > 0 || guard < 1); guard++) {
    const p = s.pending!;
    if (p.kind === 'chooseTargets') {
      const q = p as unknown as { objects: string[]; players: string[]; min: number; max: number };
      if (q.players.length > 0) { order.push('opponent'); s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: opp }] } as never); }
      else { order.push('cards'); asked.push({ min: q.min, max: q.max, n: q.objects.length }); s = answer(s, { kind: 'chooseTargets', targets: q.objects.slice(0, q.max).map((id) => ({ kind: 'object', id })) } as never); }
    } else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else s = pass(s);
  }
  return { s, asked, order };
}

describe('CR 601.2c, 608.2h: "Return up to X target cards from your graveyard to your hand, where X is the number of black permanents target opponent controls as you cast this spell."', () => {
  it('is automated', () => expect(full(REAP)).toBe(true));
  it('the opponent is chosen first; their black permanents (2) set how many cards may be targeted, and those cards return', () => {
    const { s, asked, order } = play('p2');
    expect(order).toEqual(['opponent', 'cards']);
    expect(asked).toEqual([{ min: 0, max: 2, n: 3 }]);
    expect(findAll(s, 'Test Old Relic', 'hand', 'p1').length).toBe(2);
    expect(findAll(s, 'Test Old Relic', 'graveyard', 'p1').length).toBe(1);
  });
  it('another opponent with one black permanent: only one card may be targeted (the count follows the chosen opponent)', () => {
    const { s, asked } = play('p3');
    expect(asked).toEqual([{ min: 0, max: 1, n: 3 }]);
    expect(findAll(s, 'Test Old Relic', 'hand', 'p1').length).toBe(1);
  });
  it('review: an "as you cast" number that names a target is read in the spell\'s own instructions too (the chosen opponent loses as much life as they control creatures)', () => {
    const DRAIN = card('Test Drain', 'Instant', 'Target opponent loses X life, where X is the number of creatures target opponent controls as you cast this spell.');
    let s = mpScenario({ defs: [DRAIN, ZOMBIE, ELF], zones: { p1: { hand: ['Test Drain'] }, p2: { battlefield: ['Test Zombie', 'Test Elf', 'Test Elf'] } } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Drain', 'hand', 'p1') } as never);
    for (let guard = 0; guard < 40 && (s.pending?.kind !== 'priority' || s.zones.stack.length > 0 || guard < 1); guard++) {
      const p = s.pending!;
      if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else s = pass(s);
    }
    expect(full(DRAIN)).toBe(true);
    expect(s.players.find((x) => x.id === 'p2')!.life).toBe(20 - 3);
    expect(s.players.find((x) => x.id === 'p3')!.life).toBe(20);
  });
});
