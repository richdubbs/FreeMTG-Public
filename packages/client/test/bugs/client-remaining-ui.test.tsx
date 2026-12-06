/**
 * Remaining client display fixes: the monstrous designation (CR 701.37b) and a soulbond pair (CR 702.95b) in the object status lines, the monstrous tag on
 * prompt labels, and the prompt bar dropping a stale refusal when the game state advances under an open decision.
 */
import { screen } from '@testing-library/react';
import { viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { statusLines } from '../../src/cards/objectStatus';
import { objectLabel } from '../../src/prompts/names';
import { find, scenario } from '../../../engine/test/m3/scenario';
import { click, renderPrompt, setState } from '../prompts/harness';

describe('object status lines: monstrous and paired', () => {
  const base = () =>
    scenario(['Grizzly Bears', 'Serra Angel'], {
      p1: { battlefield: [{ name: 'Grizzly Bears', since: 1 }, { name: 'Serra Angel', since: 1 }] },
    });

  it('lists the monstrous designation (CR 701.37b) only on a monstrous permanent', () => {
    const s = base();
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    expect(statusLines(viewFor(s, 'p1'), viewFor(s, 'p1').objects[bears]!).some((l) => l.key === 'monstrous')).toBe(false);
    s.objects[bears]!.monstrous = true;
    const v = viewFor(s, 'p1');
    const line = statusLines(v, v.objects[bears]!).find((l) => l.key === 'monstrous');
    expect(line).toEqual({ key: 'monstrous', text: 'Monstrous', rule: 'Monstrous designation' });
  });

  it('names the partner of a soulbond pair (CR 702.95b) on both creatures', () => {
    const s = base();
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    const angel = find(s, 'Serra Angel', 'battlefield');
    s.objects[bears]!.pairedWith = angel;
    s.objects[angel]!.pairedWith = bears;
    const v = viewFor(s, 'p1');
    expect(statusLines(v, v.objects[bears]!).find((l) => l.key === 'paired')).toEqual({ key: 'paired', text: 'Paired with Serra Angel', rule: 'Soulbond pair' });
    expect(statusLines(v, v.objects[angel]!).find((l) => l.key === 'paired')?.text).toBe('Paired with Grizzly Bears');
  });
});

describe('prompt labels', () => {
  it('tells a monstrous permanent apart from a fresh one of the same name', () => {
    const s = scenario(['Grizzly Bears'], { p1: { battlefield: [{ name: 'Grizzly Bears', since: 1 }, { name: 'Grizzly Bears', since: 1 }] } });
    const [a, b] = s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Grizzly Bears');
    s.objects[a!]!.monstrous = true;
    const v = viewFor(s, 'p1');
    expect(objectLabel(v, a!)).toBe('Grizzly Bears (monstrous)');
    expect(objectLabel(v, b!)).toBe('Grizzly Bears');
  });
});

describe('prompt bar refusal', () => {
  it('is cleared when the action count advances under the same open decision', async () => {
    const s = scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'] } });
    const { conn } = renderPrompt(s);
    (conn as { act: unknown }).act = async () => ({ ok: false, error: { message: 'Not allowed: refused', rules: [] } });
    await click('Pass priority');
    expect(screen.getByRole('alert').textContent).toContain('refused');

    const pending = conn.state.pending!;
    await setState(conn, { ...conn.state, actionCount: conn.state.actionCount + 1, pending: { ...pending } });
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
