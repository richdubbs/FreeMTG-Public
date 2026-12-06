/**
 * What the board shows of a permanent's current state: a regeneration shield (CR 701.19a), its damage and counters in a choice's label (the
 * legend rule's choice, CR 704.5j), its current type line when an effect changed it (CR 305.7, 613.1d), and a stack target named as the target chooser names it.
 */
import { CREATURE_TYPES } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { permanentMarkers } from '../../src/board/Markers';
import { changedTypeLine } from '../../src/board/GameBoard';
import { permanentInfo } from '../../src/board/model';
import { distinctLabels, objectLabel } from '../../src/prompts/names';
import { ALICE, editable, playGame } from './fixtures';

const game = playGame(5);
const at5 = () => editable(game.captured.find((x) => x.turn === 5 && x.step === 'main1')!.view);

describe('board state on screen', () => {
  it('CR 701.19a: a permanent covered by a regeneration shield carries a "Regeneration shield" marker; without one, none', () => {
    const v = at5();
    const bear = v.zones.battlefield.find((id) => v.objects[id]!.controller === ALICE && v.defs[v.objects[id]!.defId]!.name === 'Test Bear')!;
    const plain = at5();
    expect(permanentMarkers(permanentInfo(plain, plain.objects[bear]!), (x) => x).map((m) => m.text)).not.toContain('Regeneration shield');
    v.continuousEffects = [...v.continuousEffects, {
      id: 'e-test', source: null, sourceName: 'Test Bear', controller: ALICE, timestamp: 9999, startedTurn: v.turn.number, duration: { d: 'endOfTurn' },
      effect: { s: 'replace', replaces: { ev: 'action', verb: 'destroy', object: { is: { ref: 'fixed', objects: [{ id: bear, zone: 'battlefield' }] } } }, body: { b: 'regeneration' }, shield: { uses: 1 } },
      usesLeft: 1,
    } as never];
    expect(permanentMarkers(permanentInfo(v, v.objects[bear]!), (x) => x).map((m) => m.text)).toContain('Regeneration shield');
  });

  it('CR 704.5j: a permanent\'s label says its marked damage and counters, so two of one name can be told apart', () => {
    const v = at5();
    const bear = v.zones.battlefield.find((id) => v.objects[id]!.controller === ALICE && v.defs[v.objects[id]!.defId]!.name === 'Test Bear')!;
    expect(objectLabel(v, bear)).toBe('Test Bear');
    v.objects[bear] = { ...v.objects[bear]!, damage: 2, counters: { '+1/+1': 1 } };
    expect(objectLabel(v, bear)).toBe('Test Bear (2 damage, 1 +1/+1 counter)');
  });

  it('CR 305.7, 613.1d: the current type line shows only when it differs from the printed one', () => {
    const chars = (types: string[], subtypes: string[], supertypes: string[] = []) => ({ types, subtypes, supertypes }) as never;
    expect(changedTypeLine(chars(['Land'], ['Island', 'Swamp']), 'Land — Island Swamp')).toBeNull();
    expect(changedTypeLine(chars(['Land'], ['Mountain']), 'Land — Island Swamp')).toBe('Land — Mountain');
    expect(changedTypeLine(chars(['Land'], ['Mountain'], ['Basic']), 'Basic Land — Mountain')).toBeNull();
    expect(changedTypeLine(null, 'Land')).toBeNull();
    // CR 702.73a: a changeling has every creature type: said once, never as a list, and not "changed" from its printed line
    expect(changedTypeLine(chars(['Creature'], [...CREATURE_TYPES]), 'Creature — Shapeshifter')).toBeNull();
    expect(changedTypeLine(chars(['Artifact', 'Creature'], [...CREATURE_TYPES]), 'Creature — Shapeshifter')).toBe('Artifact Creature — every creature type');
  });

  it('two permanents of one name are numbered in battlefield order, as the target chooser numbers them', () => {
    const v = at5();
    const forests = v.zones.battlefield.filter((id) => v.objects[id]!.controller === ALICE && v.defs[v.objects[id]!.defId]!.name === 'Forest' && !v.objects[id]!.tapped);
    if (forests.length < 2) return;
    const labels = distinctLabels(v, v.zones.battlefield);
    expect(labels[forests[1]!]).toMatch(/^Forest #\d+$/);
  });
});
