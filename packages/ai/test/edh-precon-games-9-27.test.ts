/**
 * Four-player Commander games between the built-in precon decks: computer decisions seen there.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, viewFor, type GameState } from '@openmtg/engine';
import { act, find, mpScenario, pass } from '../../engine/test/m12/rules/helpers';
import { card } from '../../engine/test/cloud/cmd3/helpers';
import { declareAttackers, passUntil } from '../../engine/test/m4/helpers';
import { chooseAction } from '../src/index';

const SLAUGHTER = card('Test Slaughter', 'Sorcery', 'Each player chooses any number of creatures they control with total power 4 or less, then sacrifices all other creatures they control.', undefined, '{1}');
const BIG = card('Test Big Seven', 'Creature — Giant', '', ['7', '7']);
const FIVE = card('Test Mid Five', 'Creature — Ogre', '', ['5', '5']);
const THREE = card('Test Small Three', 'Creature — Bear', '', ['3', '3']);
const ONE = card('Test Tiny One', 'Creature — Elf', '', ['1', '1']);

function names(s: GameState, player: string): string[] {
  return s.zones.battlefield.filter((id) => s.objects[id]!.controller === player).map((id) => s.defs[s.objects[id]!.defId]!.name).filter((n) => n.startsWith('Test')).sort();
}

describe('the computer keeps creatures within a total-power limit (Slaughter the Strong, CR 608.2d)', () => {
  it('each computer keeps a set of total power 4 or less, its best that fits, and the spell resolves', () => {
    const board = ['Plains', 'Test Big Seven', 'Test Mid Five', 'Test Small Three', 'Test Tiny One'];
    let s: GameState = mpScenario({ defs: [SLAUGHTER, BIG, FIVE, THREE, ONE], zones: { p1: { hand: ['Test Slaughter'], battlefield: board }, p2: { battlefield: board.slice(1) } } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Slaughter', 'hand', 'p1') });
    let limits = 0;
    for (let i = 0; i < 60 && s.pending && !s.result; i++) {
      const p = s.pending;
      if (p.kind === 'priority' && s.zones.stack.length === 0) break;
      if (p.kind === 'priority') { s = pass(s); continue; }
      if (p.kind === 'chooseObjects' && (p as { limit?: unknown }).limit !== undefined) limits++;
      const v = viewFor(s, p.player);
      const r = applyAction(s, chooseAction(v, v.pending!, 'precon-9-27'));
      expect(r.error, JSON.stringify(r.error)).toBeUndefined();
      s = r.state;
    }
    expect(limits).toBeGreaterThanOrEqual(2);
    expect(s.zones.stack.length).toBe(0);
    expect(names(s, 'p1')).toEqual(['Test Small Three', 'Test Tiny One']);
    expect(names(s, 'p2')).toEqual(['Test Small Three', 'Test Tiny One']);
  });
});

const TUNNEL = card('Test Tunnel', 'Land', '{T}: Add {C}.\n{3}, {T}: Target creature with power 3 or less can\'t be blocked this turn.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{W}');
const WALL = card('Test Wall', 'Creature — Soldier', '', ['3', '3'], '{1}{W}');
const KNIGHT = card('Test Knight', 'Creature — Human Knight', 'Vigilance', ['4', '4'], '{3}{W}');

function tunnelGame(hand: string[]): GameState {
  return mpScenario({
    players: 3, defs: [TUNNEL, BEAR, WALL, KNIGHT],
    zones: { p1: { battlefield: ['Test Tunnel', 'Plains', 'Plains', 'Plains', 'Plains', 'Test Bear'], hand }, p2: { battlefield: ['Test Wall'] }, p3: { battlefield: ['Test Wall'] } },
  });
}

/** The computer's actions in its first main phase, until it passes or the phase ends: does it activate the Tunnel's "can't be blocked"? */
const activatesTunnel = (start: GameState): boolean => {
  let s = start;
  for (let i = 0; i < 30 && s.turn.step === 'main1' && s.pending?.player === 'p1'; i++) {
    const v = viewFor(s, 'p1');
    const a = chooseAction(v, v.pending!, 'precon-9-27') as { type: string; source?: string };
    if (a.type === 'activate' && a.source !== undefined && s.defs[s.objects[a.source]!.defId]!.name === 'Test Tunnel') return true;
    if (a.type === 'pass') return false;
    const r = applyAction(s, a as Parameters<typeof applyAction>[1]);
    expect(r.error).toBeUndefined();
    s = r.state;
  }
  return false;
};

describe('the computer keeps its mana for a spell over a "can\'t be blocked" activation before combat (Access Tunnel)', () => {
  it('does not spend {3} and the Tunnel on two damage when that leaves a 4-mana creature in its hand uncast', () => {
    expect(activatesTunnel(tunnelGame(['Test Knight']))).toBe(false);
  });
  it('still makes its attacker unblockable when nothing in its hand needs that mana', () => {
    expect(activatesTunnel(tunnelGame([]))).toBe(true);
  });
  it('still does it when the creature can be cast with what is left', () => {
    expect(activatesTunnel(tunnelGame(['Test Bear']))).toBe(true);
  });
});

const GIANT = card('Test Attacking Giant', 'Creature — Giant', '', ['5', '5'], '{4}{G}');
const OGRE = card('Test Blocking Ogre', 'Creature — Ogre', '', ['3', '3'], '{2}{G}');
const OTHER = card('Test Other Ogre', 'Creature — Ogre', '', ['3', '3'], '{2}{G}');

/** Three players: p1 attacks p2 with the Giant; p2 (the computer) declares blockers with two 3/3s. */
function threePlayerBlocks(attackerHand: string[], mana: number): number {
  const s0 = mpScenario({
    players: 3, cards: ['Forest', 'Giant Growth'], defs: [GIANT, OGRE, OTHER],
    zones: { p1: { battlefield: ['Test Attacking Giant', ...Array<string>(mana).fill('Forest')], hand: attackerHand }, p2: { battlefield: ['Test Blocking Ogre', 'Test Other Ogre'] } },
  });
  const s1 = passUntil(s0, (x) => x.pending?.kind === 'declareAttackers', 'the declare attackers decision');
  const s = passUntil(declareAttackers(s1, [[find(s1, 'Test Attacking Giant', 'battlefield', 'p1'), 'p2']]), (x) => x.pending?.kind === 'declareBlockers', 'the declare blockers decision');
  const v = viewFor(s, 'p2');
  const a = chooseAction(v, v.pending!, 'precon-9-27');
  if (a.type !== 'answer' || a.answer.kind !== 'declareBlockers') throw new Error('not a declaration');
  expect(applyAction(s, a).error).toBeUndefined();
  return a.answer.blocks.length;
}

describe('in a game of three or more, the computer does not double block into the attacking player\'s open mana (Elvish Warmaster, a pump trick)', () => {
  it('no double block on a 5/5 when the attacking player holds a card with mana open (a +2/+2 kills both blockers)', () => {
    expect(threePlayerBlocks(['Giant Growth'], 1)).toBe(0);
  });
  it('still double blocks when the attacking player is tapped out', () => {
    expect(threePlayerBlocks(['Giant Growth'], 0)).toBe(2);
  });
});
