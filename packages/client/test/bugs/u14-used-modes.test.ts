/**
 * "Choose one that hasn't been chosen" (Demonic Pact, CR 700.2, 400.7): each permanent shows the modes it has used, and with two of one name on the battlefield
 * the stack entry of each one's ability says them too, so the two read apart.
 */
import { describe, expect, it } from 'vitest';
import { viewFor, type GameState } from '@openmtg/engine';
import { statusLines } from '../../src/cards/objectStatus';
import { stackItems, usedModes } from '../../src/board/model';
import { modeSource } from '../../src/prompts/ChoicePrompts';
import { advanceTo, answer, scenario } from '../prompts/harness';
import { card } from '../../../engine/test/cloud/r3-cost/support';

const PACT = card('Test Pact', 'Enchantment', "At the beginning of your upkeep, choose one that hasn't been chosen —\n• This enchantment deals 4 damage to any target and you gain 4 life.\n• Target opponent discards two cards.\n• Draw two cards.\n• You lose the game.");

/** p1's upkeep of turn 3 with the Pacts' triggers on the stack: the first chooses "Draw two cards" (mode 3), the second "Target opponent discards" (mode 2). */
function triggered(pacts: number): GameState {
  let s = advanceTo(scenario([], { p1: { battlefield: Array(pacts).fill('Test Pact') }, p2: {}, defs: [PACT] }), 3, 'upkeep');
  const picks = ['2', '1'];
  for (let i = 0; i < 12 && s.pending && s.pending.kind !== 'priority'; i++) {
    const p = s.pending;
    if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [picks.shift()!] });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else throw new Error(p.kind);
  }
  return s;
}
const pactsOf = (s: GameState) => s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Test Pact');

describe('the modes a "choose one that hasn\'t been chosen" permanent has used (CR 700.2)', () => {
  it('a Pact that has used no mode has no line; after its trigger each shows its own used mode, with the mode text in the tooltip, to both players', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Pact'] }, p2: {}, defs: [PACT] });
    const v0 = viewFor(s0, 'p1');
    expect(statusLines(v0, v0.objects[pactsOf(s0)[0]!]!).find((l) => l.key === 'modes')).toBeUndefined();
    const s = triggered(2);
    for (const p of ['p1', 'p2'] as const) {
      const v = viewFor(s, p);
      const lines = pactsOf(s).map((id) => statusLines(v, v.objects[id]!).find((l) => l.key === 'modes'));
      expect(lines.map((l) => l?.text).sort(), p).toEqual(['Modes used: 2 of 4', 'Modes used: 3 of 4']);
      expect(lines.map((l) => l?.rule).join(' ')).toMatch(/• Draw two cards\..*CR 700\.2|• Target opponent discards two cards\..*CR 700\.2/);
    }
  });
  it('two of one name: each stack entry says its source\'s used modes; one alone: the plain name', () => {
    const s = triggered(2);
    expect(stackItems(viewFor(s, 'p1')).map((i) => i.name).sort()).toEqual(['Test Pact (modes used: 2)', 'Test Pact (modes used: 3)']);
    expect(stackItems(viewFor(triggered(1), 'p1')).map((i) => i.name)).toEqual(['Test Pact']);
  });
  it('reads only the memories that name a printed or copied ability: a granted or delayed one shows nothing', () => {
    const opts = (PACT.faces[0]!.abilities[0] as unknown as { effect: { modes: { options: { text: string }[] } } }).effect.modes.options;
    expect(opts.length).toBe(4);
    expect(usedModes(PACT, { links: { 'modes:printed:0:0:p:0:0': { values: ['1'] } } })?.numbers).toEqual([2]);
    expect(usedModes(PACT, { links: { 'modes:p:0:0': { values: ['0', '3'] } } })?.numbers).toEqual([1, 4]);
    expect(usedModes(PACT, { links: { 'modes:granted:0:-1:x': { values: ['1'] } } })).toBeNull();
    expect(usedModes(PACT, { links: { 'modes:delayed:0:0:x': { values: ['1'] } } })).toBeNull();
    expect(usedModes(PACT, { links: { 'modes:reflexive:0:0:x': { values: ['1'] } } })).toBeNull();
  });
  it('the mode question\'s words that tell two apart are not taken for the card\'s name', () => {
    expect(modeSource("Choose a mode for Demonic Pact's ability (the one that has used modes 2, 3).")).toBe("Demonic Pact's ability");
    expect(modeSource("Choose a mode for Demonic Pact's ability (the one that has used no mode yet).")).toBe("Demonic Pact's ability");
    expect(modeSource('Choose 1 to 2 modes for Charming Prince.')).toBe('Charming Prince');
  });
});
