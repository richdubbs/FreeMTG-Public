/**
 * The by-hand panel: a token's rules text and "enters attacking" (CR 111.4, 508.4), sacrifice (CR 701.21a), looking at a library (CR 701.20), "you may play it",
 * casting a card now (CR 118.9).
 */
import { act as reactAct, fireEvent, screen } from '@testing-library/react';
import { viewFor, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { buildOp, describeOp, emptyDraft, FIELDS, pickableObjects } from '../../src/prompts/manualOps';
import { answer, castAuto, click, find, passBoth, renderPrompt, scenario } from './harness';

async function change(label: string, value: string): Promise<void> {
  await reactAct(async () => {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  });
}

function manualBolt(library?: string[]): GameState {
  let s = scenario(['Lightning Bolt', 'Mountain', 'Grizzly Bears', 'Serra Angel', 'Plains'], { manual: ['Lightning Bolt'], p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain', 'Grizzly Bears'], ...(library ? { library } : {}) } });
  s = passBoth(castAuto(s, 'Lightning Bolt'));
  expect(s.pending).toMatchObject({ kind: 'manualResolve' });
  return s;
}

describe('the by-hand panel', () => {
  it('a token can be given rules text and made attacking', () => {
    const view = viewFor(scenario(['Grizzly Bears'], {}), 'p1');
    expect(FIELDS.token).toContain('text');
    expect(FIELDS.token).toContain('attacking');
    const r = buildOp({ ...emptyDraft(view, 'token'), name: 'Treasure', typeLine: 'Token Artifact — Treasure', text: '{T}, Sacrifice this artifact: Add one mana of any color.' }, 'p1');
    expect(r).toEqual({ op: { op: 'token', player: 'p1', name: 'Treasure', typeLine: 'Token Artifact — Treasure', text: '{T}, Sacrifice this artifact: Add one mana of any color.' } });
    const c = buildOp({ ...emptyDraft(view, 'token'), name: 'Soldier', typeLine: 'Token Creature — Soldier', tapped: true, attacking: 'p2' }, 'p1');
    expect(c).toMatchObject({ op: { op: 'token', tapped: true, attacking: 'p2' } });
    expect(describeOp(view, (c as { op: never }).op)).toMatch(/attacking Bob/);
  });

  it('a Treasure made in the panel can be sacrificed for mana', async () => {
    const { conn } = renderPrompt(manualBolt());
    await change('Operation', 'token');
    await change('Token name', 'Treasure');
    await change('Type line', 'Token Artifact — Treasure');
    await change('Rules text', '{T}, Sacrifice this artifact: Add one mana of any color.');
    await click('Add adjustment');
    await click(/^Done: apply 1 adjustment/);
    expect(conn.errors).toEqual([]);
    const t = Object.values(conn.state.objects).find((o) => o.kind === 'token' && o.zone === 'battlefield')!;
    expect(conn.state.defs[t.defId]!.faces[0]!.abilities.some((a) => a.kind === 'activated' || (a as { mana?: boolean }).mana === true || (a as { kind: string }).kind === 'mana')).toBe(true);
  });

  it('sacrifice offers only permanents and sends a sacrifice', async () => {
    const s = manualBolt();
    const { conn } = renderPrompt(s);
    await change('Operation', 'sacrifice');
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    await change('Card', bears);
    await click('Add adjustment');
    expect(screen.getByRole('list', { name: 'Adjustments to apply' }).textContent).toContain('Sacrifice Grizzly Bears');
    await click(/^Done: apply 1 adjustment/);
    expect(conn.lastAnswer()).toEqual({ kind: 'manualResolve', ops: [{ op: 'sacrifice', object: bears }] });
    expect(conn.errors).toEqual([]);
    expect(conn.state.zones.graveyard.p1!.some((id) => conn.state.objects[id]!.defId === 'Grizzly Bears')).toBe(true);
  });

  it('after looking at the top cards of a library, each of them can be picked by name', () => {
    let s = manualBolt(['Plains', 'Plains', 'Serra Angel', 'Plains']);
    expect(pickableObjects(viewFor(s, 'p1')).some((o) => /Serra Angel/.test(o.label))).toBe(false);
    s = answer(s, { kind: 'manualResolve', ops: [{ op: 'look', player: 'p1', count: 3 }], continue: true });
    const picks = pickableObjects(viewFor(s, 'p1'));
    const angel = picks.find((o) => /Serra Angel/.test(o.label));
    expect(angel?.label).toMatch(/card 3 from the top of Alice's library/);
    expect(pickableObjects(viewFor(s, 'p2')).some((o) => /Serra Angel/.test(o.label))).toBe(false);
    s = answer(s, { kind: 'manualResolve', ops: [{ op: 'move', object: angel!.id, to: 'battlefield' }] });
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Serra Angel')).toBe(true);
  });

  it('"you may play it" and "cast it" build their operations', () => {
    const view = viewFor(scenario(['Grizzly Bears'], {}), 'p1');
    expect(buildOp({ ...emptyDraft(view, 'mayPlay'), object: 'o9', until: 'permanent' }, 'p1')).toEqual({ op: { op: 'mayPlay', object: 'o9', player: 'p1', until: 'permanent' } });
    expect(buildOp({ ...emptyDraft(view, 'cast'), object: 'o9' }, 'p1')).toEqual({ op: { op: 'cast', object: 'o9' } });
    expect(buildOp({ ...emptyDraft(view, 'cast'), object: 'o9', free: true }, 'p1')).toEqual({ op: { op: 'cast', object: 'o9', free: true } });
    expect(buildOp({ ...emptyDraft(view, 'look'), amount: '10', reveal: true }, 'p1')).toEqual({ op: { op: 'look', player: 'p1', count: 10, reveal: true } });
  });
});
