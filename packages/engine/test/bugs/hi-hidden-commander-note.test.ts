import { describe, expect, it } from 'vitest';
import { viewFor, type GameState } from '../../src/index';
import { commanderOnBattlefield, commanderScenario, forests, legend, passUntil, runCombat, tweak } from '../m11/rules/helpers';

// CR 903.10a: the private note of a face-down commander's combat damage is for the commander's owner, also while another player controls it.
const TITANIA = legend('Test Titania', '{G}', ['2', '2'], ['G']);
const BOB = legend('Test Bob Commander', '{G}', ['1', '1'], ['G']);

describe("a stolen face-down commander's damage note", () => {
  it('goes to its owner as "Your", not to the player who controls it', () => {
    let s: GameState = commanderScenario({ p1Commanders: [TITANIA], p2Commanders: [BOB], p1: { battlefield: ['Test Titania', ...forests(1)] } });
    s = commanderOnBattlefield(s, 'Test Titania');
    const id = s.zones.battlefield.find((x) => s.objects[x]!.defId === TITANIA.id)!;
    s = tweak(s, (t) => Object.assign(t.objects[id]!, { faceDown: true, faceDownInfo: { by: 'effect', profile: 'plain' }, controller: 'p2' }));
    s = passUntil(s, (x) => x.pending?.kind === 'declareAttackers' && x.pending.player === 'p2', "Bob's declare attackers");
    s = runCombat(s, { attack: [[id, 'p1']] });
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(38);
    const bob = viewFor(s, 'p2').log.map((l) => l.text);
    const alice = viewFor(s, 'p1').log.map((l) => l.text);
    expect(bob.some((l) => /face-down commander/.test(l))).toBe(false);
    expect(alice.some((l) => /\(Your face-down commander Test Titania: 2 commander damage to Alice in total/.test(l))).toBe(true);
  });
});
