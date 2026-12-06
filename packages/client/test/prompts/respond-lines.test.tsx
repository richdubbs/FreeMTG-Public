/**
 * On another player's turn the priority question says what the player may answer: what is attacking (CR 508.1, 509.1, 508.8) and, with the other player's
 * spell on top of the stack, that a card below responds and Pass priority lets it resolve (CR 117.4, 405.5).
 */
import { describe, expect, it } from 'vitest';
import { viewFor, type GameState, type GameView } from '@openmtg/engine';
import { attackersLine, respondLine } from '../../src/prompts/respond';
import { act, answer, find, renderPrompt, scenario } from './harness';

const combatView = (step: string, combat: unknown, stack: string[] = []) =>
  ({
    viewer: 'p1',
    players: [{ id: 'p1', name: 'Alice' }, { id: 'p2', name: 'Computer' }],
    turn: { activePlayer: 'p2', step },
    zones: { stack },
    objects: {
      bears: { id: 'bears', defId: 'Grizzly Bears', controller: 'p2', zone: 'battlefield' },
      tusker: { id: 'tusker', defId: 'Kalonian Tusker', controller: 'p2', zone: 'battlefield' },
      pyro: { id: 'pyro', defId: 'Prodigal Pyromancer', controller: 'p1', zone: 'battlefield' },
    },
    defs: Object.fromEntries(['Grizzly Bears', 'Kalonian Tusker', 'Prodigal Pyromancer'].map((n) => [n, { name: n, layout: 'normal', faces: [] }])),
    combat,
  }) as unknown as GameView;

const attack = (blockedBy: string[] = [], blocked = false) => ({
  attackers: [
    { id: 'bears', defender: 'p1', defendingPlayer: 'p1', blockedBy: [], blocked: false },
    { id: 'tusker', defender: 'p1', defendingPlayer: 'p1', blockedBy, blocked },
  ],
  blockers: [],
});

describe('what is attacking, on the attacked player\'s priority', () => {
  it('names each attacker and what it attacks in the declare attackers step', () => {
    expect(attackersLine(combatView('declareAttackers', { ...attack(), attacked: true }), 'p1')).toBe('Attacking now: Grizzly Bears (attacking you); Kalonian Tusker (attacking you).');
  });
  it('adds the blocks in the declare blockers step', () => {
    expect(attackersLine(combatView('declareBlockers', attack(['pyro'], true)), 'p1')).toBe(
      'Attacking now: Grizzly Bears (attacking you, not blocked); Kalonian Tusker (attacking you, blocked by Prodigal Pyromancer).',
    );
  });
  it('says nothing attacks when no creature was declared (CR 508.8)', () => {
    expect(attackersLine(combatView('declareAttackers', { attackers: [], blockers: [] }), 'p1')).toBe('Nothing is attacking: Computer attacked with no creatures.');
  });
  it('says the attackers have left combat when the only attacker was destroyed (CR 506.4)', () => {
    expect(attackersLine(combatView('declareAttackers', { attacked: true, attackers: [], blockers: [] }), 'p1')).toBe('Nothing is attacking any more: the attackers have left combat.');
  });
  it('counts identical attackers once', () => {
    const three = { attackers: ['b1', 'b2', 'b3'].map((id) => ({ id, defender: 'p1', defendingPlayer: 'p1', blockedBy: [], blocked: false })), blockers: [] };
    const v = combatView('declareBlockers', three);
    for (const id of ['b1', 'b2', 'b3']) (v.objects as Record<string, unknown>)[id] = { id, defId: 'Grizzly Bears', controller: 'p2', zone: 'battlefield' };
    expect(attackersLine(v, 'p1')).toBe('Attacking now: 3 Grizzly Bears (attacking you, not blocked).');
  });
  it('is not shown to the attacking player, outside those steps, or with something on the stack', () => {
    expect(attackersLine(combatView('declareAttackers', attack()), 'p2')).toBeNull();
    expect(attackersLine(combatView('end', null), 'p1')).toBeNull();
    expect(attackersLine(combatView('declareAttackers', attack(), ['x']), 'p1')).toBeNull();
  });
});

/** Bob casts Lightning Bolt at Alice in Alice's turn; Alice holds a Lightning Bolt and an untapped Mountain and has priority. */
function boltAtAlice(): GameState {
  let s = scenario(['Mountain', 'Lightning Bolt'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] } });
  s = act(s, { type: 'pass', player: 'p1' });
  s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Lightning Bolt', 'hand', 'p2') });
  for (let i = 0; i < 6 && !(s.pending?.kind === 'priority' && s.pending.player === 'p1'); i++) {
    const k = s.pending?.kind;
    if (k === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] });
    else if (k === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else s = act(s, { type: 'pass', player: 'p2' });
  }
  return s;
}

describe("the other player's spell on top of the stack", () => {
  it('says how to respond and what Pass priority does', () => {
    const s = boltAtAlice();
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p1' });
    renderPrompt(s);
    expect(document.querySelector('.prompt-respond')?.textContent).toBe('To respond to Lightning Bolt, choose one of your cards below. To let it resolve, press Pass priority.');
  });
  it('says nothing can respond when no card is usable, and is not shown for the player\'s own spell', () => {
    const view = viewFor(boltAtAlice(), 'p1');
    expect(respondLine(view, 'p1', false)).toBe('Nothing of yours can respond to Lightning Bolt now: press Pass priority to let it resolve.');
    expect(respondLine(view, 'p2', true)).toBeNull();
  });
});
