/**
 * CR 704.3, 704.5a-c: a player who meets two loss conditions in the same check loses once, for the first reason; the log names the other one too
 * ("Bob also attempted to draw from an empty library."), so the loss line does not hide that the draw failed (Sign in Blood on a player with 2 life and one card left).
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { castAuto, pass, scenario } from '../m3/scenario';

const SIGN = compileCard(JSON.parse(readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').find((l) => l.startsWith('{"oracle_id":"c6207f6a'))!) as OracleCard);

const resolve = (s: GameState): GameState => { for (let i = 0; i < 6 && s.zones.stack.length > 0 && !s.result; i++) s = pass(s); return s; };

describe('two loss conditions at once', () => {
  it('Sign in Blood: 0 life and an empty-library draw; one loss, both reasons in the log', () => {
    let s = scenario(['Swamp'], { life: 2, defs: [SIGN], p1: { hand: ['Sign in Blood'], battlefield: ['Swamp', 'Swamp'] }, p2: {} });
    s.zones.library['p2'] = s.zones.library['p2']!.slice(0, 1); // one card left: the second draw fails
    const n = s.log.length;
    s = resolve(castAuto(s, 'Sign in Blood', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }] }));
    const lines = s.log.slice(n).map((l) => l.text);
    expect(lines).toContain('Bob loses the game: has 0 or less life.');
    expect(lines).toContain('Bob also attempted to draw from an empty library.');
    expect(lines.filter((t) => /loses the game/.test(t))).toHaveLength(1);
    expect(s.players.find((p) => p.id === 'p2')!.lostReason).toBe('has 0 or less life');
    expect(s.result?.winner).toBe('p1');
  });
});
