/**
 * CR 733.4, 104.4b: the computer that has nothing to do but pass in a loop it can't win (Worldgorger Dragon and Animate Dead with nothing else: the Dragon
 * exiles the Aura, is sacrificed, returns the Aura, which returns the Dragon, forever; an Entomb in hand and a Swamp to cast it, so it is asked each time) proposes a draw by loop once the engine has seen the position before,
 * instead of passing for ever while the other player waits.
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type Action, type GameState, type OracleCard } from '@openmtg/engine';
import { act, answer, find, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const WANT = new Set(['Worldgorger Dragon', 'Animate Dead', 'Entomb']);
const indexed = fs.readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l !== '' && [...WANT].some((w) => l.includes(`"name":"${w}"`)))
  .map((l) => JSON.parse(l) as OracleCard).filter((c) => WANT.has(c.name)).map((c) => compileCard(c));

const bot = (s: GameState): Action => {
  const v = viewFor(s, s.pending!.player);
  return chooseAction(v, v.pending!, 'loop');
};

/** p1 (the computer) returns Worldgorger Dragon with Animate Dead; p2 only passes. Runs up to `steps` actions; returns the state and the bot's actions. */
function loop(steps: number): { s: GameState; proposed: boolean } {
  let s = scenario(['Swamp'], { defs: indexed, stops: { fullControl: false },
    p1: { battlefield: ['Swamp', 'Swamp', 'Swamp'], hand: ['Animate Dead', 'Entomb'], graveyard: ['Worldgorger Dragon'] }, p2: { battlefield: ['Swamp'] } });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Animate Dead', 'hand', 'p1') });
  for (let i = 0; i < 10 && s.pending !== null && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Worldgorger Dragon', 'graveyard', 'p1') }] });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else throw new Error(d.prompt);
  }
  let proposed = false;
  for (let i = 0; i < steps && s.pending !== null && s.result === null; i++) {
    const d = s.pending;
    if (d.kind === 'drawOffer') { s = act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'drawOffer', accept: true } }); continue; }
    if (d.player === 'p1') {
      const a = bot(s);
      if (a.type === 'proposeDraw') proposed = true;
      const r = applyAction(s, a);
      if (r.error) throw new Error(`${a.type}: ${r.error.message}`);
      s = r.state;
    } else if (d.kind === 'priority') s = act(s, { type: 'pass', player: 'p2' });
    else throw new Error(`p2 decision ${d.kind}: ${d.prompt}`);
  }
  return { s, proposed };
}

describe('the computer proposes a draw in a loop it cannot win or break (CR 733.4, 104.4b)', () => {
  it('Worldgorger Dragon and Animate Dead: the bot proposes, the other player accepts, the game is a draw', () => {
    const { s, proposed } = loop(400);
    expect(proposed).toBe(true);
    expect(s.result).toMatchObject({ winner: null });
  }, 60000);
});
