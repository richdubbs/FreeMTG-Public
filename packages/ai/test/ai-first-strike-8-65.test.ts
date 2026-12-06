/**
 * Combat with first strike, double strike and regeneration, the human attacking and the computer answering:
 *  - a double striker's two hits add up (CR 702.4b): the computer's 2/2 does not "win" a block on Fencing Ace, so the removal in hand is used on the attacker;
 *  - a creature with "{B}: Regenerate" and the mana open survives a block (CR 701.19a): Drudge Skeletons blocks Hill Giant and regenerates.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, viewFor, type GameState, type ObjectId } from '@openmtg/engine';
import { findAll, scenario } from '../../engine/test/m3/scenario';
import { declareAttackers, toDeclareAttackers } from '../../engine/test/m4/helpers';
import { chooseAction } from '../src/index';

/** Alice attacks with `atk`; the computer (Bob) plays the rest of turn 1; Alice passes everything else. */
function combat(atk: string, bob: { battlefield: string[]; hand?: string[] }): { s: GameState; names: (zone: 'battlefield' | 'graveyard', p?: 'p1' | 'p2') => string[] } {
  const s0 = scenario([atk, ...bob.battlefield, ...(bob.hand ?? [])], { p1: { battlefield: [atk] }, p2: bob });
  let s: GameState = declareAttackers(toDeclareAttackers(s0), findAll(s0, atk, 'battlefield', 'p1').map((x) => [x] as [ObjectId]));
  for (let i = 0; i < 200 && s.turn.number === 1 && s.turn.step !== 'main2'; i++) {
    const p = s.pending!;
    let a: unknown;
    if (p.player === 'p2') { const v = viewFor(s, 'p2'); a = chooseAction(v, v.pending!, 'ai-first-strike-8-65'); }
    else if (p.kind === 'priority') a = { type: 'pass', player: 'p1' };
    else { const v = viewFor(s, 'p1'); a = chooseAction(v, v.pending!, 'alice'); }
    const r = applyAction(s, a as never);
    expect(r.error).toBeUndefined();
    s = r.state;
  }
  const names = (zone: 'battlefield' | 'graveyard', p?: 'p1' | 'p2'): string[] =>
    (zone === 'battlefield' ? s.zones.battlefield.filter((id) => !p || s.objects[id]!.controller === p) : s.zones.graveyard[p ?? 'p2']!).map((id) => s.defs[s.objects[id]!.defId]!.name);
  return { s, names };
}

/** The computer (Bob) plays turn 2; Alice blocks the first attacker with her first creature and passes everything else. */
function bobTurn(bob: string[], alice: string[]): { s: GameState; attacked: string[] } {
  let s = scenario([...bob, ...alice], { p1: { battlefield: alice }, p2: { battlefield: bob } }) as GameState;
  const attacked: string[] = [];
  for (let i = 0; i < 600 && !s.result && s.turn.number <= 2; i++) {
    const p = s.pending!;
    let a: unknown;
    if (p.player === 'p2') {
      const v = viewFor(s, 'p2');
      a = chooseAction(v, v.pending!, 'ai-first-strike-8-65');
      const ans = (a as { answer?: { kind: string; attacks?: { attacker: ObjectId }[] } }).answer;
      if (ans?.kind === 'declareAttackers') attacked.push(...(ans.attacks ?? []).map((x) => s.defs[s.objects[x.attacker]!.defId]!.name));
    } else if (p.kind === 'declareBlockers') {
      const mine = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && s.defs[s.objects[id]!.defId]!.name === alice[0]);
      const at = s.combat!.attackers[0]!.id;
      a = { type: 'answer', player: 'p1', decisionId: p.id, answer: { kind: 'declareBlockers', blocks: mine.slice(0, 1).map((b) => ({ blocker: b, attacker: at })) } };
    } else if (p.kind === 'declareAttackers') a = { type: 'answer', player: 'p1', decisionId: p.id, answer: { kind: 'declareAttackers', attacks: [] } };
    else if (p.kind === 'priority') a = { type: 'pass', player: 'p1' };
    else { const v = viewFor(s, 'p1'); a = chooseAction(v, v.pending!, 'alice'); }
    const r = applyAction(s, a as never);
    expect(r.error).toBeUndefined();
    s = r.state;
  }
  return { s, attacked };
}

describe('the computer in combat with first strike, double strike and regeneration', () => {
  it('Fencing Ace (1/1 double strike) attacks into Grizzly Bears with Shock in hand: Shock kills the Ace and the Bears live', () => {
    const { names } = combat('Fencing Ace', { battlefield: ['Grizzly Bears', 'Mountain'], hand: ['Shock'] });
    expect(names('graveyard', 'p1')).toContain('Fencing Ace');
    expect(names('battlefield', 'p2')).toContain('Grizzly Bears');
  });
  it('Hill Giant attacks into Drudge Skeletons with a Swamp open: the Skeletons block, regenerate and live', () => {
    const { s, names } = combat('Hill Giant', { battlefield: ['Drudge Skeletons', 'Swamp'] });
    expect(names('battlefield', 'p2')).toContain('Drudge Skeletons');
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(20);
  });
  it('without the Swamp the Skeletons do not throw themselves away', () => {
    const { s, names } = combat('Hill Giant', { battlefield: ['Drudge Skeletons'] });
    expect(names('battlefield', 'p2')).toContain('Drudge Skeletons');
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(17);
  });
  it('Drudge Skeletons with a Swamp open attacks into Grizzly Bears; blocked, it regenerates and lives', () => {
    const { s, attacked } = bobTurn(['Drudge Skeletons', 'Swamp'], ['Grizzly Bears']);
    expect(attacked).toEqual(['Drudge Skeletons']);
    expect(s.zones.battlefield.map((id) => s.defs[s.objects[id]!.defId]!.name)).toContain('Drudge Skeletons');
  });
  it('without the Swamp it stays home', () => {
    const { attacked } = bobTurn(['Drudge Skeletons'], ['Grizzly Bears']);
    expect(attacked).toEqual([]);
  });
});
