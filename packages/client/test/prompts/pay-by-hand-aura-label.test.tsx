/**
 * Paying by hand (CR 601.2g-h, 605.3a): sources whose labels read the same say what is attached to them, so the Forest that carries an Aura (a Utopia Sprawl
 * that adds mana when it is tapped) is told apart from the plain Forests by more than a number.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { put } from '../../../engine/test/m3/scenario';
import { act, clickRole, find, findAll, renderPrompt, scenario } from './harness';

describe('Pay by hand: the Forest with an Aura says so', () => {
  it('three Forests, one with Rancor: the list names Rancor on that one only', async () => {
    const s0 = scenario(['Grizzly Bears', 'Forest', 'Mountain', 'Rancor'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Forest', 'Forest', 'Forest', 'Mountain'] } });
    const [host] = findAll(s0, 'Forest', 'battlefield');
    s0.objects[put(s0, 'p1', 'battlefield', 'Rancor')]!.attachedTo = host;
    renderPrompt(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Grizzly Bears', 'hand') }));
    await clickRole('button', 'Pay by hand');
    const labels = [...screen.getByRole('list', { name: 'Mana sources' }).querySelectorAll('button')].map((b) => b.textContent ?? '');
    expect(labels.filter((l) => /^Forest/.test(l))).toHaveLength(3);
    expect(labels.filter((l) => /with Rancor/.test(l))).toHaveLength(1);
  });
});
