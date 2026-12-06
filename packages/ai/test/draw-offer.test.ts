/**
 * A proposed draw by loop (CR 733.4; engine core/draw-offer.ts): the computer accepts only when the game is in a loop (the engine
 * saw the position before, `repeated`) that it cannot break (no play it would make right now) and cannot win (no opponent who can lose the game lost life
 * this turn, or it can't win the game itself).
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type Action, type GameState, type OracleCard } from '@openmtg/engine';
import { act, answer, find, scenario, type Zones } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const WANT = new Set(['Marauding Blight-Priest', 'Exquisite Blood', 'Healing Salve']);
const indexed = fs.readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l !== '' && [...WANT].some((w) => l.includes(`"name":"${w}"`)))
  .map((l) => JSON.parse(l) as OracleCard).filter((c) => WANT.has(c.name)).map((c) => compileCard(c));
const ANGEL = compileCard({ layout: 'normal', name: 'Platinum Angel', mana_cost: '{7}', type_line: 'Artifact Creature — Angel', power: '4', toughness: '4', colors: [], oracle_text: "Flying\nYou can't lose the game and your opponents can't win the game." } as OracleCard);

/**
 * Alice (p1, the computer) has Marauding Blight-Priest and Exquisite Blood and casts Healing Salve on herself: the triggers loop. Bob (p2) passes `rounds`
 * times in the loop (Alice has nothing to do and is passed for), then proposes a draw. `angel`: Bob has Platinum Angel (he can't lose the game).
 */
function proposed(rounds: number, o: { angel?: boolean } = {}): GameState {
  let s = scenario(['Plains', 'Swamp'], { defs: [...indexed, ANGEL], stops: { fullControl: false },
    p1: { battlefield: ['Marauding Blight-Priest', 'Exquisite Blood', 'Plains'], hand: ['Healing Salve'] },
    p2: { battlefield: [...(o.angel ? ['Platinum Angel'] : []), 'Plains'], hand: ['Healing Salve'] } });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Healing Salve', 'hand', 'p1') });
  for (let i = 0; i < 10 && s.pending !== null && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [d.options.find((x) => /gains 3 life/.test(x.label))!.id] });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else throw new Error(d.prompt);
  }
  for (let i = 0; i < rounds; i++) s = act(s, { type: 'pass', player: s.pending!.player });
  s = act(s, { type: 'proposeDraw', player: s.pending!.player });
  expect(s.pending).toMatchObject({ kind: 'drawOffer', player: 'p1', proposer: 'p2' });
  return s;
}

const bot = (s: GameState): Action => {
  const v = viewFor(s, s.pending!.player);
  return chooseAction(v, v.pending!, 'draw');
};

describe('the computer answers a proposed draw by loop (CR 733.4)', () => {
  it('in a loop it cannot win (Bob can\'t lose) and cannot break: it accepts, and the game is a draw', () => {
    const s = proposed(6, { angel: true });
    expect(s.pending).toMatchObject({ repeated: true });
    const a = bot(s);
    expect(a).toMatchObject({ type: 'answer', player: 'p1', answer: { kind: 'drawOffer', accept: true } });
    expect(applyAction(s, a).state.result).toMatchObject({ winner: null });
  });

  it('when no position has repeated yet (the first trigger of the loop), it declines', () => {
    const s = proposed(0, { angel: true });
    expect(s.pending).toMatchObject({ repeated: false });
    expect(bot(s)).toMatchObject({ answer: { kind: 'drawOffer', accept: false } });
  });

  it('when the loop drains Bob and Bob can lose the game, it declines: the loop is winning it the game', () => {
    const s = proposed(6);
    expect(s.pending).toMatchObject({ repeated: true });
    expect(s.players[1]!.turnStats.lifeLost).toBeGreaterThan(0);
    expect(bot(s)).toMatchObject({ answer: { kind: 'drawOffer', accept: false } });
  });
});
