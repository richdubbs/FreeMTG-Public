/**
 * The close-up line for abilities an effect gave a permanent ("Has indestructible", Darksteel Mutation, CR 613.1f) cites the protection rule (CR 702.16)
 * only when one of the gained abilities is protection.
 */
import { viewFor, type DecisionAnswer, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { charsOf, defOf } from '../../src/board/model';
import { currentCharsLines } from '../../src/cards/objectStatus';
import { answer, cast, find, lands, pass, resolveTop, scenario, target } from '../fix-qa-copy-rules/support';

const gainedLine = (s: GameState, name: string) => {
  const view = viewFor(s, 'p1');
  const o = view.objects[find(s, name, 'battlefield')]!;
  return currentCharsLines(o, defOf(view, o), charsOf(view, o)).find((l) => l.key === 'gained');
};

describe('the gained-abilities line of the close-up', () => {
  it('Darksteel Mutation: "Has indestructible" with no protection rule note', () => {
    let s: GameState = scenario(['Darksteel Mutation', 'Grizzly Bears', 'Plains'], { p1: { hand: ['Darksteel Mutation'], battlefield: ['Grizzly Bears', ...lands('Plains', 2)] } });
    s = resolveTop(cast(s, 'Darksteel Mutation', [target(find(s, 'Grizzly Bears', 'battlefield'))]));
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = resolveTop(s);
    const line = gainedLine(s, 'Grizzly Bears');
    expect(line?.text).toBe('Has indestructible');
    expect(line?.rule).toBe('CR 613.1f: abilities an effect gave it');
  });
  it("Apostle's Blessing: protection from a colour keeps the CR 702.16 note", () => {
    let s: GameState = scenario(["Apostle's Blessing", 'Grizzly Bears', 'Plains'], { p1: { hand: ["Apostle's Blessing"], battlefield: ['Grizzly Bears', ...lands('Plains', 3)] } });
    s = cast(s, "Apostle's Blessing", [target(find(s, 'Grizzly Bears', 'battlefield'))]);
    for (let i = 0; i < 10 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); i++) {
      const d = s.pending as { kind: string; options?: { id?: string; label?: string }[] } | null;
      if (d && d.kind !== 'priority') s = answer(s, chooseRed(d));
      else s = pass(s);
    }
    const line = gainedLine(s, 'Grizzly Bears');
    expect(line?.text).toMatch(/protection/i);
    expect(line?.rule).toBe('CR 613.1f: abilities an effect gave it (CR 702.16: protection)');
  });
});

function chooseRed(d: { kind: string; options?: { id?: string; label?: string }[] }): DecisionAnswer {
  if (d.kind === 'payCost') return { kind: 'payCost', auto: true } as DecisionAnswer;
  const opts = d.options ?? [];
  const red = opts.find((o) => /\bred\b/i.test(o.label ?? '')) ?? opts.find((o) => /colou?r/i.test(o.label ?? '')) ?? opts[0];
  return { kind: 'chooseOption', ids: [red!.id!] } as DecisionAnswer;
}
