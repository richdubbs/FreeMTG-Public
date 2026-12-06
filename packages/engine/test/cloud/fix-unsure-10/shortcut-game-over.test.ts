/**
 * CR 733.2c, 104.1, 104.3b, docs/design/shortcuts.md 5.3: a shortcut whose last pass ends the game makes that pass. When the pass
 * kills the last opponent before a question the recorded step answered comes up (a lifelink ping whose life gain triggers an ability with a choice of targets), the
 * game is over and the pass stays applied; it is not thrown away as a step that "took fewer decisions". Synthetic cards (invented names).
 */
import { describe, expect, it } from 'vitest';
import { legalActions, type GameState } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';
import { card, full } from '../cmd3/helpers';

const PINGER = card('Test Pinger', 'Creature — Shaman', 'Lifelink\n{0}: Test Pinger deals 1 damage to target player.', ['1', '1']);
const HEALER = card('Test Healer', 'Enchantment', 'Whenever you gain life, put a +1/+1 counter on target creature you control.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

describe('CR 733.2c: a shortcut whose last pass wins the game', () => {
  it('Test Pinger with Test Healer, opponent at 3, "repeat 1000 times": the opponent loses, no "fewer decisions" stop', () => {
    expect(full(PINGER) && full(HEALER)).toBe(true);
    let s = scenario([], { defs: [PINGER, HEALER, BEAR], stops: { fullControl: false }, p1: { battlefield: ['Test Pinger', 'Test Healer', 'Test Bear'] } });
    const pinger = find(s, 'Test Pinger', 'battlefield');
    s.players.find((p) => p.id === 'p2')!.life = 3;
    const ping = legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === pinger)!.action;
    s = act(s, ping);
    // the ping's target (p2), then the Healer's trigger target (the Pinger)
    for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending;
      if (d.kind !== 'chooseTargets') throw new Error(`unexpected ${d.kind}`);
      const p2 = JSON.stringify(d).includes('"p2"') && !JSON.stringify(d).includes(`"${pinger}"`);
      s = answer(s, { kind: 'chooseTargets', targets: [p2 ? { kind: 'player', id: 'p2' } : { kind: 'object', id: pinger }] } as never);
    }
    expect(life(s, 'p2')).toBe(2);
    expect(s.pending?.kind).toBe('priority');
    s = act(s, { type: 'shortcut', player: 'p1', steps: 1, times: 1000 });
    s = answer(s, { kind: 'shortcut' });
    const log = s.log.map((l) => l.text);
    expect(log.some((l) => l.includes('fewer decisions'))).toBe(false);
    expect(life(s, 'p2')).toBeLessThanOrEqual(0);
    expect(s.result).not.toBeNull();
  });
});
