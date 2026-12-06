/**
 * Goblin Barrage's kicker, "Sacrifice an artifact or Goblin" (CR 702.33a, 118.3): the kicker question and the sacrifice question name the kinds of permanent
 * the cost takes, not "1 permanent" or a bare "Sacrifice 1".
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { filterNoun } from '../../src/rules/cost';
import { act, answer, find, scenario } from '../m3/scenario';
import { card } from '../cloud/r3-cost/support';

const BARRAGE = card('Goblin Barrage', 'Sorcery', 'Kicker—Sacrifice an artifact or Goblin. (You may sacrifice an artifact or Goblin in addition to any other costs as you cast this spell.)\nGoblin Barrage deals 4 damage to target creature. If this spell was kicked, it also deals 4 damage to target player or planeswalker.', '{3}{R}');
const THOPTER = card('Test Thopter', 'Artifact Creature — Thopter', 'Flying', '{0}', ['0', '2']);
const GOBLIN = card('Test Goblin', 'Creature — Goblin', '', '{R}', ['1', '1']);

describe('the words of a sacrifice cost of two kinds', () => {
  it('Goblin Barrage kicked: "sacrifice 1 artifact or Goblin" in both questions', () => {
    let s: GameState = scenario(['Mountain'], { p1: { hand: ['Goblin Barrage'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Test Thopter', 'Test Goblin'] }, p2: { battlefield: ['Test Goblin'] }, defs: [BARRAGE, THOPTER, GOBLIN] });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Goblin Barrage', 'hand', 'p1') });
    const prompts: string[] = [];
    while (s.pending && s.pending.kind !== 'priority') {
      const d = s.pending;
      prompts.push(d.prompt);
      if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: d.players.length > 0 ? [{ kind: 'player', id: 'p2' }] : [{ kind: 'object', id: d.objects.find((id) => s.objects[id]!.controller === 'p2')! }] });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [d.options[0]!] });
      else s = answer(s, { kind: 'payCost', auto: true });
    }
    expect(prompts.find((p) => /kicker/.test(p))).toMatch(/\(sacrifice 1 artifact or Goblin\)/);
    expect(prompts.find((p) => /^Sacrifice/.test(p))).toMatch(/^Sacrifice 1 artifact or Goblin to pay for Goblin Barrage\./);
  });
  it('plural and the earlier kinds', () => {
    expect(filterNoun({ anyOf: [{ types: ['Artifact'] }, { subtypes: ['Goblin'] }] }, 2)).toBe('artifacts or Goblins');
    expect(filterNoun({ anyOf: [{ types: ['Artifact'] }, { types: ['Enchantment'] }, { token: true }] }, 1)).toBe('artifact, enchantment, or token');
    expect(filterNoun({ anyOf: [{ types: ['Artifact'] }, { token: true }] }, 2)).toBe('artifacts or tokens');
  });
});
