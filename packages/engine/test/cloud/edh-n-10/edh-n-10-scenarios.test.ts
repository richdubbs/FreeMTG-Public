/**
 * edh-n-10 (Commander group E, worker K=10, round edh-n-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, design 6.10). Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25, cited from memory (unverified).
 *
 *   CR 601.3, 101.2, 120.1, 614.7a   "Cast this spell only if you were dealt damage this turn by a red instant or sorcery spell." (Suffocation)
 *   CR 120.1, 109.4, 400.7, 608.2h   "~ deals 4 damage to the controller of the last red instant or sorcery spell that dealt damage to you this turn." (Suffocation; rulings: the last such
 *                                    spell is the one whose damage was dealt last this turn, and its controller is read as it dealt the damage)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { applyAction, compileCard, type CardDef, type OracleCard } from '../../../src/index';
import { act, answer, find, pass } from '../../m3/scenario';
import { full } from '../cmd3/helpers';
import { mpScenario } from '../../m12/rules/helpers';

const spell = (name: string, type: string, text: string, colors: string[], cost = '{0}'): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors } as OracleCard);

const CHOKE = spell('Test Choke', 'Instant', 'Cast this spell only if you were dealt damage this turn by a red instant or sorcery spell.\nTest Choke deals 4 damage to the controller of the last red instant or sorcery spell that dealt damage to you this turn.\nDraw a card at the beginning of the next turn\'s upkeep.', ['R']);
const ZAP = spell('Test Zap', 'Instant', 'Test Zap deals 2 damage to target player.', ['R']);
const GREEN_ZAP = spell('Test Green Zap', 'Instant', 'Test Green Zap deals 2 damage to target player.', ['G']);
const DULL_ZAP = spell('Test Dull Zap', 'Instant', 'Test Dull Zap deals 2 damage to target player.', []);
const RED_SORCERY = spell('Test Red Sorcery', 'Sorcery', 'Test Red Sorcery deals 3 damage to target player.', ['R']);
const ZAP_TWO = spell('Test Zap Two', 'Instant', 'Test Zap Two deals 2 damage to target player.', ['R']);
const defs = [CHOKE, ZAP, ZAP_TWO, GREEN_ZAP, DULL_ZAP, RED_SORCERY];

const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const hand = (s: GameState, p: string): string[] => s.zones.hand[p]!.map((id) => s.objects[id]!.defId).filter((n) => n !== 'Plains');

/**
 * The named players cast their spells at p1 in the order given during p1's first main phase, each in response to the one before (so the LAST one cast resolves FIRST); a player named p1 casts
 * at themselves with priority as the active player. Everything resolves; p1 then holds priority.
 */
function damagedBy(plays: [player: string, name: string][]): GameState {
  const zones: Record<string, { hand: string[] }> = { p1: { hand: ['Test Choke'] }, p2: { hand: [] }, p3: { hand: [] } };
  for (const [p, n] of plays) zones[p]!.hand.push(n);
  let s = mpScenario({ players: 3, defs, zones });
  if (!plays.some(([p]) => p === 'p1')) s = pass(s); // p1 passes: p2 has priority
  for (const [p, n] of plays) {
    while (s.pending?.player !== p) s = pass(s);
    s = act(s, { type: 'cast', player: p, card: find(s, n, 'hand', p) });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  }
  for (let i = 0; i < 30 && s.zones.stack.length > 0; i++) s = pass(s);
  while (s.pending?.player !== 'p1') s = pass(s);
  return s;
}
const castChoke = (s: GameState) => applyAction(s, { type: 'cast', player: 'p1', card: find(s, 'Test Choke', 'hand', 'p1') });

describe('CR 601.3, 101.2, 120.1: "Cast this spell only if you were dealt damage this turn by a red instant or sorcery spell." / "deals 4 damage to the controller of the last ..."', () => {
  it('is full', () => expect(full(CHOKE)).toBe(true));

  it('refused when nothing has damaged you this turn (CR 601.3)', () => {
    const s = mpScenario({ players: 3, defs, zones: { p1: { hand: ['Test Choke'] } } });
    const r = castChoke(s);
    expect(r.error?.rules.join()).toContain('CR 601.3');
  });

  it('refused when the damage came from a green instant, or from a colorless source (CR 601.3)', () => {
    expect(castChoke(damagedBy([['p2', 'Test Green Zap']])).error?.rules.join()).toContain('CR 601.3');
    expect(castChoke(damagedBy([['p2', 'Test Dull Zap']])).error?.rules.join()).toContain('CR 601.3');
  });

  it('allowed after a red instant damaged you; the controller of that spell takes 4 damage and nobody else does (CR 120.1)', () => {
    const s0 = damagedBy([['p2', 'Test Zap']]);
    expect(life(s0, 'p1')).toBe(life(s0, 'p2') - 2);
    const r = castChoke(s0);
    expect(r.error).toBeUndefined();
    let s = r.state;
    for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = s.pending?.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : pass(s);
    expect(life(s, 'p2')).toBe(life(s0, 'p2') - 4);
    expect(life(s, 'p3')).toBe(life(s0, 'p3'));
    expect(life(s, 'p1')).toBe(life(s0, 'p1'));
  });

  it('a red sorcery spell counts too: the controller of the sorcery (p1 itself) is the one hit', () => {
    const s0 = damagedBy([['p1', 'Test Red Sorcery']]);
    expect(life(s0, 'p1')).toBe(life(s0, 'p2') - 3);
    let s = castChoke(s0).state;
    for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = s.pending?.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : pass(s);
    expect(life(s, 'p1')).toBe(life(s0, 'p1') - 4);
    expect(life(s, 'p2')).toBe(life(s0, 'p2'));
  });

  it('"the last" such spell: p2 casts, p3 responds, so p3\'s damage is dealt first and p2\'s last: p2 is hit and p3 is not; reversed, p3 is hit', () => {
    for (const [last, other, plays] of [['p2', 'p3', [['p2', 'Test Zap'], ['p3', 'Test Zap Two']]], ['p3', 'p2', [['p3', 'Test Zap'], ['p2', 'Test Zap Two']]]] as const) {
      const s0 = damagedBy(plays.map(([p, n]) => [p, n] as [string, string]));
      expect(life(s0, 'p1')).toBe(life(s0, last) - 4); // two spells of 2 damage each
      let s = castChoke(s0).state;
      for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = s.pending?.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : pass(s);
      expect(life(s, last)).toBe(life(s0, last) - 4);
      expect(life(s, other)).toBe(life(s0, other));
    }
  });

  it('a later green spell does not change who the last RED instant or sorcery spell was', () => {
    // p2 casts a red Zap; p3 responds with a green one: the green one resolves first, the red one last either way, and the red one's controller is hit
    const s0 = damagedBy([['p2', 'Test Zap'], ['p3', 'Test Green Zap']]);
    let s = castChoke(s0).state;
    for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = s.pending?.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : pass(s);
    expect(life(s, 'p2')).toBe(life(s0, 'p2') - 4);
    expect(life(s, 'p3')).toBe(life(s0, 'p3'));
    // reversed order of casting: the green one resolves LAST, yet the last RED one is still p2's
    const t0 = damagedBy([['p3', 'Test Green Zap'], ['p2', 'Test Zap']]);
    let t = castChoke(t0).state;
    for (let i = 0; i < 20 && t.zones.stack.length > 0; i++) t = t.pending?.kind === 'payCost' ? answer(t, { kind: 'payCost', auto: true }) : pass(t);
    expect(life(t, 'p2')).toBe(life(t0, 'p2') - 4);
    expect(life(t, 'p3')).toBe(life(t0, 'p3'));
  });

  it('draws a card at the beginning of the next turn\'s upkeep, and not before', () => {
    const s0 = damagedBy([['p2', 'Test Zap']]);
    let s = castChoke(s0).state;
    for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = s.pending?.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : pass(s);
    const handNow = s.zones.hand['p1']!.length;
    expect(handNow).toBe(s0.zones.hand['p1']!.length - 1); // the spell left the hand, nothing was drawn yet
    for (let i = 0; i < 200 && !(s.turn.number === 2 && s.turn.step === 'draw'); i++) {
      const d = s.pending;
      s = d?.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : d?.kind === 'declareBlockers' ? answer(s, { kind: 'declareBlockers', blocks: [] }) : pass(s);
    }
    expect(s.turn.number).toBe(2);
    expect(s.zones.hand['p1']!.length).toBe(handNow + 1);
  });
});
