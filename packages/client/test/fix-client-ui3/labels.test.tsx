/**
 * Game screen labels: the stack says how a spell was cast (CR 601.2b), choices tell apart two abilities of one card and a copy from its original
 * (CR 601.2c, 707.10), a listed option says whose permanent it is, a regeneration shield shows on its creature (CR 701.19a), a life total is never "NaN".
 */
import { compileCard, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { permanentInfo, stackItems } from '../../src/board/model';
import { permanentMarkers } from '../../src/board/Markers';
import { useShownLife } from '../../src/board/PlayerPanel';
import { distinctLabels, optionLabel } from '../../src/prompts/names';
import { act, answer, castAuto, find, legal, passBoth, scenario } from '../../../engine/test/m3/scenario';

const synthetic = (name: string, type: string, cost: string, text: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', type_line: type, mana_cost: cost, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);

/** Mulldrifter cast for its evoke cost, on the stack. */
function evokedMulldrifter(): GameState {
  const s = scenario(['Mulldrifter', 'Island'], { p1: { battlefield: ['Island', 'Island', 'Island'], hand: ['Mulldrifter'], library: ['Island', 'Island', 'Island'] } });
  return castAuto(s, 'Mulldrifter', { method: 'evoke' });
}

/** Answers what comes up until a priority decision with something on the stack. */
function settle(s: GameState): GameState {
  let t = s;
  for (let i = 0; i < 6 && t.pending && t.pending.kind !== 'priority'; i++) {
    const d = t.pending as { kind: string; items?: readonly { id: string }[] };
    if (d.kind === 'order') t = answer(t, { kind: 'order', ids: (d.items ?? []).map((o) => o.id) });
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  return t;
}

describe('the stack says how a spell was cast', () => {
  it('CR 601.2b: Mulldrifter cast for its evoke cost reads "Cast with evoke"', () => {
    const s = evokedMulldrifter();
    const item = stackItems(viewFor(s, 'p2')).find((i) => i.kind === 'spell')!;
    expect(item.castWith).toBe('Cast with evoke');
  });
  it('a spell cast for its mana cost says nothing more', () => {
    const s = castAuto(scenario(['Mulldrifter', 'Island'], { p1: { battlefield: ['Island', 'Island', 'Island', 'Island', 'Island'], hand: ['Mulldrifter'] } }), 'Mulldrifter');
    expect(stackItems(viewFor(s, 'p1')).find((i) => i.kind === 'spell')!.castWith).toBeUndefined();
  });
});

describe('choices among the stack', () => {
  it('CR 601.2c: the two enter triggers of an evoked Mulldrifter are told apart by their text and place', () => {
    const s = settle(passBoth(evokedMulldrifter()));
    const view = viewFor(s, 'p1');
    const abilities = stackItems(view).filter((i) => i.kind !== 'spell').map((i) => i.id);
    expect(abilities).toHaveLength(2);
    const labels = Object.values(distinctLabels(view, abilities));
    expect(new Set(labels).size).toBe(2);
    expect(labels.some((l) => /“Draw two cards.”/.test(l))).toBe(true);
    expect(labels.some((l) => /sacrifices/.test(l))).toBe(true);
    expect(labels.some((l) => /top of the stack/.test(l))).toBe(true);
    expect(labels.some((l) => /2nd from the top/.test(l))).toBe(true);
  });

  it('CR 707.10: a copy of a spell and its original read apart ("copy")', () => {
    const s = evokedMulldrifter();
    const view = viewFor(s, 'p1');
    const spell = stackItems(view)[0]!.id;
    // a copy as the engine puts one on the stack: another object of the same card, marked as a copy
    const copyId = `${spell}-copy`;
    const o = view.objects[spell]!;
    const copied = { ...view, objects: { ...view.objects, [copyId]: { ...o, id: copyId, kind: 'spellCopy' as const, stack: { ...o.stack!, isCopy: true } } }, zones: { ...view.zones, stack: [...view.zones.stack, copyId] } };
    const labels = distinctLabels(copied as typeof view, [spell, copyId]);
    expect(labels[copyId]).toMatch(/copy/);
    expect(labels[spell]).not.toMatch(/copy/);
  });

  it('labels that differ stay as they are', () => {
    const s = evokedMulldrifter();
    const view = viewFor(s, 'p1');
    const spell = stackItems(view)[0]!.id;
    expect(distinctLabels(view, [spell])[spell]).toBe('Mulldrifter (on the stack)');
  });
});

describe('a listed option standing for a permanent', () => {
  it("says whose it is when it is not the chooser's (two players' History of Benalia)", () => {
    const s = scenario(['History of Benalia'], { p1: { battlefield: ['History of Benalia'] }, p2: { battlefield: ['History of Benalia'] } });
    const view = viewFor(s, 'p2');
    const mine = find(s, 'History of Benalia', 'battlefield', 'p2');
    const theirs = find(s, 'History of Benalia', 'battlefield', 'p1');
    expect(optionLabel(view, 'p2', { id: `object:${theirs}`, label: 'History of Benalia (lore)' })).toBe("Alice's History of Benalia (lore)");
    expect(optionLabel(view, 'p2', { id: `object:${mine}`, label: 'History of Benalia (lore)' })).toBe('History of Benalia (lore)');
    expect(optionLabel(view, 'p2', { id: 'player:p1', label: 'Alice (poison)' })).toBe('Alice (poison)');
  });
});

describe('a regeneration shield', () => {
  const boa = synthetic('Test Boa', 'Creature — Snake', '{W}', '{W}: Regenerate this creature.', ['1', '1']);
  it('CR 701.19a: shows on the creature while it is up, with the number of shields', () => {
    let s = scenario(['Plains'], { defs: [boa], p1: { battlefield: ['Test Boa', 'Plains', 'Plains'] } });
    const id = find(s, 'Test Boa', 'battlefield');
    const markers = (t: GameState) => permanentMarkers(permanentInfo(viewFor(t, 'p2'), viewFor(t, 'p2').objects[id]!), (x) => x).map((m) => m.text);
    expect(markers(s)).not.toContain('Regeneration shield');
    for (const n of [1, 2]) {
      const a = legal(s, 'p1', 'activate').find((x) => x.object === id)!;
      s = act(s, a.action);
      while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      s = passBoth(s);
      expect(markers(s)).toContain(n === 1 ? 'Regeneration shield' : '2 regeneration shields');
    }
  });
});

describe('a life total', () => {
  function Life({ life }: { life: unknown }) {
    return <span data-testid="life">{useShownLife(life) ?? '–'}</span>;
  }
  it('is never drawn as "NaN": the last number stays while the value is not a number', () => {
    const { rerender } = render(<Life life={20} />);
    expect(screen.getByTestId('life').textContent).toBe('20');
    rerender(<Life life={Number.NaN} />);
    expect(screen.getByTestId('life').textContent).toBe('20');
    rerender(<Life life={undefined} />);
    expect(screen.getByTestId('life').textContent).toBe('20');
    rerender(<Life life={17} />);
    expect(screen.getByTestId('life').textContent).toBe('17');
  });
});
