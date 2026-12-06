/**
 * Round edh-j-670: an activated ability of a spell that functions on the stack ("Discard a land card: Put two charge counters on ~. You may choose a new target for it. Any player may
 * activate this ability but only if ~ is on the stack.") played through the engine with a synthetic card (invented name, design 6.10). CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState } from '../../../src/index';
import { act, answer, find, legal, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

const TEXT = 'Test Bolt deals X damage to any target, where X is 3 plus the number of charge counters on Test Bolt.\nDiscard a land card: Put two charge counters on Test Bolt. You may choose a new target for it. Any player may activate this ability but only if Test Bolt is on the stack.';
const BOLT = compileCard({ name: 'Test Bolt', layout: 'normal', mana_cost: '{0}', type_line: 'Instant', oracle_text: TEXT, colors: ['R'], keywords: [] } as never) as CardDef;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

function castAtP2(): GameState {
  const s0 = mpScenario({ players: 4, defs: [BOLT], cards: ['Mountain'], zones: { p1: { hand: ['Test Bolt'] }, p2: { hand: ['Mountain'] } } });
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Bolt', 'hand', 'p1') });
  for (let g = 0; g < 10 && s.pending && s.pending.kind !== 'priority'; g++) {
    const p = s.pending;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else throw new Error(`unexpected ${p.kind}`);
  }
  return s;
}
const onStack = (s: GameState, p: string) => legal(s, p).filter((a) => a.kind === 'activate' && s.objects[a.object!]?.zone === 'stack');

describe('Lightning Storm wording: an ability that functions on the stack', () => {
  it('is automated', () => expect(BOLT.automation.level, JSON.stringify(BOLT.automation)).toBe('full'));
  it('a player with a land card in hand is offered it while the spell is on the stack', () => {
    const s = pass(castAtP2());
    expect(s.zones.stack.length).toBe(1);
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p2' });
    expect(onStack(s, 'p2').length).toBe(1);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  /** p2 activates the ability, then everything resolves; `retarget` answers the "choose new targets" question and names the new target player. */
  function activateAndResolve(retarget?: string): GameState {
    let s = pass(castAtP2());
    s = act(s, onStack(s, 'p2')[0]!.action);
    for (let g = 0; g < 40 && s.zones.stack.length > 0; g++) {
      const p = s.pending;
      if (!p) break;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: retarget !== undefined } as never);
      else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: retarget! }] } as never);
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected ${p.kind} ${JSON.stringify(p).slice(0, 300)}`);
    }
    return s;
  }
  it('activating it (by a player who does not control the spell) puts two charge counters on the spell and discards the land: the spell then deals 3 + 2 damage (CR 602.2, 113.6)', () => {
    const s = activateAndResolve();
    expect(s.zones.stack).toEqual([]);
    expect(lifeOf(s, 'p2')).toBe(20 - 5);
    expect(s.zones.hand.p2).toEqual([]);
    expect(s.zones.graveyard.p2!.length).toBe(1);
  });
  it('the activating player may choose a new target for the spell: p3 takes the 5 damage instead', () => {
    const s = activateAndResolve('p3');
    expect(lifeOf(s, 'p3')).toBe(20 - 5);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('negative: a player with no land card in hand has nothing to discard and is not offered the ability', () => {
    const s0 = mpScenario({ players: 4, defs: [BOLT], cards: ['Mountain'], zones: { p1: { hand: ['Test Bolt'] }, p2: { hand: [] } } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Bolt', 'hand', 'p1') });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
    s = pass(s);
    expect(onStack(s, 'p2')).toEqual([]);
  });
  it('negative: unactivated, the spell resolves for 3 (no counters) and leaves nothing on the stack', () => {
    let s = castAtP2();
    for (let g = 0; g < 12 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; g++) s = pass(s);
    expect(lifeOf(s, 'p2')).toBe(17);
    expect(s.zones.stack).toEqual([]);
  });
});
