/**
 * A prototyped permanent (CR 719.3b) has the prototype's power, toughness and colours as its own: the board and the zoom must not show them as lowered or
 * changed by an effect, and the log says the spell was cast as a prototype.
 */
import { viewFor, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { overlayOf } from '../../src/board/CardOverlay';
import { charsOf, defOf } from '../../src/board/model';
import { currentCharsLines } from '../../src/cards/objectStatus';
import { act, find, scenario } from '../../../engine/test/m3/scenario';
import { drive, resolveTop } from '../../../engine/test/m5/cr-examples/helpers';

const swamps = Array<string>(7).fill('Swamp');

function fleshgorger(method?: 'prototype'): GameState {
  const s = scenario(['Phyrexian Fleshgorger', 'Swamp'], { p1: { hand: ['Phyrexian Fleshgorger'], battlefield: swamps } });
  return resolveTop(drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Phyrexian Fleshgorger', 'hand'), ...(method ? { method } : {}) })));
}

function shown(s: GameState) {
  const view = viewFor(s, 'p2');
  const o = view.objects[find(s, 'Phyrexian Fleshgorger', 'battlefield')]!;
  const def = defOf(view, o);
  const chars = charsOf(view, o);
  return { overlay: overlayOf(o, def, 0, chars, true), lines: currentCharsLines(o, def, chars).map((l) => l.text) };
}

describe('a prototyped permanent on the board and in the zoom', () => {
  it('the prototyped 3/3 is drawn in the plain colour, with no "effect changed its colors" line', () => {
    const s = fleshgorger('prototype');
    const { overlay, lines } = shown(s);
    expect(overlay.pt?.power).toEqual({ text: '3', tone: 'same' });
    expect(overlay.pt?.toughness).toEqual({ text: '3', tone: 'same' });
    expect(lines.filter((t) => /^Now /.test(t))).toEqual([]);
  });

  it('the log says it was cast as a prototype; a normal cast says nothing more', () => {
    expect(fleshgorger('prototype').log.map((l) => l.text)).toContain('Alice casts Phyrexian Fleshgorger as a prototype.');
    const normal = fleshgorger();
    expect(normal.log.map((l) => l.text)).toContain('Alice casts Phyrexian Fleshgorger.');
    expect(shown(normal).overlay.pt?.power).toEqual({ text: '7', tone: 'same' });
  });
});
