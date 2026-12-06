/**
 * Hidden agenda (CR 702.106a-c, from memory, unverified): the conspiracy starts the game face down in the command zone and its owner secretly chooses a card name.
 * Another player sees neither the card nor the name, in the view or the log, until its owner turns it face up (a special action) and reveals the name.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, createGame, legalActions, viewFor, type GameState } from '../../src/index';
import { getChars } from '../../src/rules/characteristics';
import { compiledDefs } from '../fixtures';
import { card } from '../cloud/cmd3/helpers';

const HASTE = card('Test Immediate', 'Conspiracy', 'Hidden agenda\nCreatures you control with the chosen name have haste.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);

function start(): GameState {
  let s = createGame({
    seed: 'ha', defs: [...compiledDefs(['Plains']), HASTE, BEAR],
    players: [
      { name: 'Alice', deck: Array(40).fill('Plains') as string[], stops: { fullControl: true }, conspiracies: ['Test Immediate'] },
      { name: 'Bob', deck: Array(40).fill('Plains') as string[], stops: { fullControl: true } },
    ],
    options: { startingPlayer: 'p1', skipMulligans: true },
  });
  const d = s.pending!;
  expect(d.kind).toBe('chooseName');
  s = applyAction(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseName', name: 'Test Bear' } }).state;
  return s;
}

const conspiracyOf = (s: GameState): string => s.zones.command.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Immediate')!;

describe('hidden agenda: the conspiracy and its chosen name are secret', () => {
  it('starts face down, with no characteristics (its abilities do not function)', () => {
    const s = start();
    const o = s.objects[conspiracyOf(s)]!;
    expect(o.faceDown).toBe(true);
    expect(getChars(s, o.id).abilities).toEqual([]);
    expect(o.links?.['cardName']?.values).toEqual(['Test Bear']);
  });

  it('the other player sees neither the card nor the name, in the view or the log', () => {
    const s = start();
    for (const viewer of ['p2', null] as const) {
      const t = JSON.stringify({ objects: viewFor(s, viewer).objects, log: viewFor(s, viewer).log });
      expect(t).not.toContain('Test Immediate');
      expect(t).not.toContain('Test Bear');
    }
    // its owner sees both
    const own = JSON.stringify(viewFor(s, 'p1'));
    expect(own).toContain('Test Bear');
    expect(viewFor(s, 'p1').objects[conspiracyOf(s)]!.defId).toBe(s.objects[conspiracyOf(s)]!.defId);
  });

  it('its owner may turn it face up any time they have priority, revealing the name; then its abilities function', () => {
    let s = start();
    expect(s.pending?.kind).toBe('priority');
    const id = conspiracyOf(s);
    const turn = legalActions(s, 'p1').find((a) => a.action.type === 'special' && a.action.kind === 'turnConspiracyFaceUp');
    expect(turn?.label).toBe('Turn Test Immediate face up and reveal Test Bear');
    expect(legalActions(s, 'p2').length).toBe(0);
    s = applyAction(s, turn!.action).state;
    expect(s.objects[id]!.faceDown).toBe(false);
    expect(getChars(s, id).abilities.length).toBeGreaterThan(0);
    const t = JSON.stringify(viewFor(s, 'p2'));
    expect(t).toContain('Test Immediate');
    expect(viewFor(s, 'p2').objects[id]!.links?.['cardName']?.values).toEqual(['Test Bear']);
    expect(viewFor(s, 'p2').log.at(-1)!.text).toBe('Alice turns Test Immediate face up and reveals Test Bear.');
    expect(legalActions(s, 'p1').some((a) => a.action.type === 'special' && a.action.kind === 'turnConspiracyFaceUp')).toBe(false);
  });

  it('only a face-down conspiracy of the player can be turned face up', () => {
    const s = start();
    expect(applyAction(s, { type: 'special', player: 'p2', kind: 'turnConspiracyFaceUp', object: conspiracyOf(s) }).error).toBeDefined();
    const other = s.zones.hand['p1']![0]!;
    expect(applyAction(s, { type: 'special', player: 'p1', kind: 'turnConspiracyFaceUp', object: other }).error?.message).toBe('You have no face-down conspiracy like that to turn face up.');
    const up = applyAction(s, { type: 'special', player: 'p1', kind: 'turnConspiracyFaceUp', object: conspiracyOf(s) }).state;
    expect(applyAction(up, { type: 'special', player: 'p1', kind: 'turnConspiracyFaceUp', object: conspiracyOf(s) }).error).toBeDefined();
  });
});

describe('the action to turn it face up does not stop auto-pass', () => {
  it('is not "something to do" for auto-pass, nor a mana action', async () => {
    const { hasPriorityActions } = await import('../../src/core/legal');
    const { Game } = await import('../../src/core/game');
    const s = start();
    const turn = legalActions(s, 'p1').find((a) => a.action.type === 'special' && a.action.kind === 'turnConspiracyFaceUp')!;
    expect(turn.isMana).toBe(false);
    expect(hasPriorityActions(new Game(s), 'p2')).toBe(false);
    // with the face-down conspiracy, or once it is face up (no such action), the answer is the same
    const up = applyAction(s, turn.action).state;
    expect(hasPriorityActions(new Game(s), 'p1')).toBe(hasPriorityActions(new Game(up), 'p1'));
  });
});
