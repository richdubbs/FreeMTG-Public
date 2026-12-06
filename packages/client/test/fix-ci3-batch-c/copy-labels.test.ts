/**
 * A Clone that copies a token is drawn with the token's text (CR 707.2, 111.4), and two permanents of one name that are different things read apart in
 * object chips (CR 707.9b: a copy of a Phantasmal Image copy is an Illusion).
 */
import { viewFor, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { defOf } from '../../src/board/model';
import { distinctLabels } from '../../src/prompts/names';
import { act, find, legal } from '../../../engine/test/m3/scenario';
import { answer, cast, lands, onField, pick, resolveTop, scenario } from '../fix-qa-copy-rules/support';

function settle(s: GameState): GameState {
  for (let i = 0; i < 40 && !(s.zones.stack.length === 0 && s.pending?.kind === 'priority'); i++) {
    const d = s.pending as any;
    s = d.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : act(s, { type: 'pass', player: d.player });
  }
  return s;
}

describe('a Clone that copies a token', () => {
  it('Clone copying a Wolves of the Hunt token is drawn as the token, with its banding text', () => {
    let s: GameState = scenario(['Master of the Hunt', 'Clone', 'Forest', 'Island'], { p1: { hand: ['Clone'], battlefield: ['Master of the Hunt', ...lands('Forest', 4), ...lands('Island', 4)] } });
    const master = find(s, 'Master of the Hunt', 'battlefield');
    s = settle(act(s, legal(s, 'p1', 'activate').find((a) => a.object === master && !a.isMana)!.action));
    const wolves = s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token')!;
    expect(wolves).toBeDefined();
    s = resolveTop(cast(s, 'Clone'), [pick(wolves)]);
    const clone = onField(s, 'Clone');
    const view = viewFor(s, 'p2');
    const def = defOf(view, view.objects[clone]!);
    expect(def?.name).toBe('Wolves of the Hunt');
    expect(def?.faces[0]!.abilities.map((a) => a.text ?? '').join(' ')).toMatch(/bands with other/i);
  });
});

describe('object chips of copies of one name', () => {
  it('a Clone of Grizzly Bears and a Clone of a Phantasmal Image copy of it read apart by their types, not only by a number', () => {
    let s: GameState = scenario(['Grizzly Bears', 'Clone', 'Phantasmal Image', 'Island'], { p1: { hand: ['Clone', 'Clone', 'Phantasmal Image'], battlefield: ['Grizzly Bears', ...lands('Island', 10)] } });
    const bears = onField(s, 'Grizzly Bears');
    s = resolveTop(cast(s, 'Phantasmal Image'), [pick(bears)]);
    const image = onField(s, 'Phantasmal Image');
    s = resolveTop(cast(s, 'Clone'), [pick(image)]);
    const first = onField(s, 'Clone');
    s = resolveTop(cast(s, 'Clone'), [pick(bears)]);
    const second = s.zones.battlefield.find((id) => id !== first && s.defs[s.objects[id]!.defId]?.name === 'Clone')!;
    const view = viewFor(s, 'p1');
    const labels = distinctLabels(view, [first, second]);
    expect(labels[first]).toBe('Grizzly Bears (card: Clone), Creature — Bear Illusion');
    expect(labels[second]).toBe('Grizzly Bears (card: Clone), Creature — Bear');
  });
  it('two Clones of the same Grizzly Bears are still numbered', () => {
    let s: GameState = scenario(['Grizzly Bears', 'Clone', 'Island'], { p1: { hand: ['Clone', 'Clone'], battlefield: ['Grizzly Bears', ...lands('Island', 8)] } });
    const bears = onField(s, 'Grizzly Bears');
    s = resolveTop(cast(s, 'Clone'), [pick(bears)]);
    const first = onField(s, 'Clone');
    s = resolveTop(cast(s, 'Clone'), [pick(bears)]);
    const second = s.zones.battlefield.find((id) => id !== first && s.defs[s.objects[id]!.defId]?.name === 'Clone')!;
    const labels = distinctLabels(viewFor(s, 'p1'), [first, second]);
    expect([labels[first], labels[second]]).toEqual(['Grizzly Bears (card: Clone) #1', 'Grizzly Bears (card: Clone) #2']);
  });
});
