/** A click on a creature that can't attack or block (or on an attacker the picked blocker can't block) says why, in the engine's words (CR 508.1a, 509.1a-b). */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { click, declareAttackers, find, renderPrompt, scenario, toDeclareAttackers, toDeclareBlockers } from './harness';

const why = (): string => screen.getByTestId('combat-why-not').textContent ?? '';

describe('why a creature cannot attack or block', () => {
  it('CR 302.6, 508.1a: a summoning-sick creature and a tapped one say why on a board click, and are not declared', async () => {
    let s = scenario(['Grizzly Bears', 'Serra Angel'], { p1: { battlefield: ['Grizzly Bears', { name: 'Serra Angel', since: 99 }, { name: 'Grizzly Bears', tapped: true }] } });
    s = toDeclareAttackers(s);
    const angel = find(s, 'Serra Angel', 'battlefield', 'p1');
    const tapped = s.zones.battlefield.find((id) => s.objects[id]!.tapped)!;
    const { conn } = renderPrompt(s);
    expect(screen.queryByTestId('combat-why-not')).toBeNull();
    await click(`Board ${angel}`);
    expect(why()).toMatch(/Serra Angel: .*has no haste/);
    await click(`Board ${tapped}`);
    expect(why()).toMatch(/tapped creature cannot attack/);
    await click('No attacks');
    expect(conn.lastAnswer()).toEqual({ kind: 'declareAttackers', attacks: [] });
  });

  it('CR 702.3b: a creature with defender says why', async () => {
    const s = toDeclareAttackers(scenario(['Grizzly Bears', 'Wall of Stone'], { p1: { battlefield: ['Grizzly Bears', 'Wall of Stone'] } }));
    const wall = find(s, 'Wall of Stone', 'battlefield', 'p1');
    renderPrompt(s);
    await click(`Board ${wall}`);
    expect(why()).toMatch(/^Wall of Stone: .*defender/i);
  });

  it('CR 702.9b: a blocker without flying or reach picked, a click on a flying attacker says why; a tapped creature says why it cannot block', async () => {
    let s = scenario(['Serra Angel', 'Grizzly Bears'], { p1: { battlefield: ['Serra Angel', 'Grizzly Bears'] }, p2: { battlefield: ['Grizzly Bears', { name: 'Grizzly Bears', tapped: true }] } });
    s = toDeclareAttackers(s);
    s = declareAttackers(s, [[find(s, 'Serra Angel', 'battlefield', 'p1')], [find(s, 'Grizzly Bears', 'battlefield', 'p1')]]);
    s = toDeclareBlockers(s);
    const angel = find(s, 'Serra Angel', 'battlefield', 'p1');
    const [bears, tappedBears] = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2');
    const tapped = s.objects[bears!]!.tapped ? bears! : tappedBears!;
    const untapped = tapped === bears ? tappedBears! : bears!;
    const { conn } = renderPrompt(s);
    await click(`Board ${tapped}`);
    expect(why()).toMatch(/tapped creature cannot block/);
    await click(`Board ${untapped}`);
    await click(`Board ${angel}`);
    expect(why()).toMatch(/Grizzly Bears can't block Serra Angel: .*fly/i);
    await click('No blocks');
    expect(conn.errors).toEqual([]);
  });
});
