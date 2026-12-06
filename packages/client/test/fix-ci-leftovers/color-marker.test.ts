/**
 * The board and the stack panel say a card's current colors when an effect changed them (CR 105.3, 613.1e): the picture shows the printed colors only.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, viewFor, type CardDef } from '@openmtg/engine';
import { layoutMarkers } from '../../src/board/Markers';
import { act, answer, castAuto, find, scenario } from '../prompts/harness';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));

const colorText = (s: ReturnType<typeof scenario>, id: string, p: 'p1' | 'p2' = 'p1'): string[] => {
  const v = viewFor(s, p);
  return layoutMarkers(v, v.objects[id]!).filter((m) => m.key === 'l:color').map((m) => m.text);
};

describe('current colors in the marker strip (CR 105.3, 613.1e)', () => {
  it('Mycosynth Lattice: a creature and a spell on the stack say "Color now: colorless"; the colorless Lattice itself says nothing', () => {
    let s = scenario(['Grizzly Bears', 'Lightning Bolt', 'Mountain'], { defs: [indexCard('Mycosynth Lattice')], p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain', 'Grizzly Bears', 'Mycosynth Lattice'] } });
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    expect(colorText(s, bears)).toEqual(['Color now: colorless']);
    expect(colorText(s, bears, 'p2')).toEqual(['Color now: colorless']);
    expect(colorText(s, find(s, 'Mycosynth Lattice', 'battlefield'))).toEqual([]);
    s = castAuto(s, 'Lightning Bolt', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never] });
    expect(colorText(s, find(s, 'Lightning Bolt', 'stack'))).toEqual(['Color now: colorless']);
  });

  it('without an effect on colors no color marker is shown', () => {
    const s = scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'] } });
    expect(colorText(s, find(s, 'Grizzly Bears', 'battlefield'))).toEqual([]);
  });

  it('an ability on the stack has no color (CR 113.7a): no marker', () => {
    let s = scenario(['Mountain'], { defs: [indexCard('Prodigal Pyromancer')], p1: { battlefield: ['Prodigal Pyromancer'] } });
    s = act(s, legalActions(s, 'p1').find((a) => a.action.type === 'activate')!.action);
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
    const ab = s.zones.stack.find((id) => s.objects[id]!.kind === 'ability')!;
    expect(ab).toBeDefined();
    expect(colorText(s, ab)).toEqual([]);
  });

  it('a prototyped spell has the colors of its prototype cost (CR 719.3b): no marker', () => {
    let s = scenario(['Island'], { defs: [indexCard('Arcane Proxy')], p1: { hand: ['Arcane Proxy'], battlefield: ['Island', 'Island', 'Island'] } });
    const proto = legalActions(s, 'p1').find((a) => a.action.type === 'cast' && (a.action as { method?: string }).method === 'prototype')!;
    s = act(s, proto.action);
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
    expect(colorText(s, find(s, 'Arcane Proxy', 'stack'))).toEqual([]);
  });

  it('Clone copying Grizzly Bears is green by its copiable values (CR 707.2): no marker', () => {
    let s = scenario(['Island', 'Grizzly Bears'], { defs: [indexCard('Clone')], p1: { hand: ['Clone'], battlefield: ['Island', 'Island', 'Island', 'Island'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = act(s, legalActions(s, 'p1').find((a) => a.action.type === 'cast')!.action);
    for (let i = 0; i < 30 && s.pending; i++) {
      const d = s.pending as { kind: string; player: 'p1' | 'p2' };
      if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
      else if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = act(s, { type: 'pass', player: d.player }); }
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Grizzly Bears', 'battlefield', 'p2')] } as never);
      else s = answer(s, { kind: d.kind, yes: true, accept: true } as never);
    }
    const clone = find(s, 'Clone', 'battlefield', 'p1');
    expect(colorText(s, clone)).toEqual([]);
  });
});
