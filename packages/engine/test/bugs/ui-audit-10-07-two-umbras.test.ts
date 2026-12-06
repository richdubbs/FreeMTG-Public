/**
 * Two Auras with umbra armor on one creature (CR 702.89a, 616.1; cites from memory, unverified): each is its own replacement effect and each destroys its own
 * Aura, so which one applies changes the outcome. The creature's controller chooses which applies; the one not chosen stays on the creature.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, TargetChoice } from '../../src/index';
import { answer } from '../m5/helpers';
import { find, pass, scenario } from '../m3/scenario';
import { card, cast, inYard, resolveAll, settle } from '../cloud/cmd3/helpers';

const SHELL = card('Test Shell', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1 and has first strike.\nUmbra armor');
const HIDE = card('Test Hide', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1 and has vigilance.\nUmbra armor');
const SMITE = card('Test Smite', 'Instant', 'Destroy target creature.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const DEFS: CardDef[] = [SHELL, HIDE, SMITE, BEAR];
const obj = (id: string): TargetChoice => ({ kind: 'object', id });

function enchantedTwice(): { s: GameState; bear: string } {
  let s = scenario(['Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains'], { p1: { hand: ['Test Shell', 'Test Hide', 'Test Smite'], battlefield: ['Test Bear'] }, defs: DEFS });
  const bear = find(s, 'Test Bear', 'battlefield');
  s = resolveAll(cast(s, 'Test Shell', { targets: [obj(bear)] }));
  s = resolveAll(cast(s, 'Test Hide', { targets: [obj(bear)] }));
  s = cast(s, 'Test Smite', { targets: [obj(bear)] });
  for (let i = 0; i < 6 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; i++) s = settle(pass(s));
  return { s, bear };
}

describe('two umbra armor Auras on one creature', () => {
  it("the creature's controller is asked which umbra armor applies (they destroy different Auras)", () => {
    const { s } = enchantedTwice();
    expect(s.pending?.kind).toBe('chooseReplacement');
    expect(s.pending?.player).toBe('p1');
    expect((s.pending as { options: { label: string }[] }).options).toHaveLength(2);
  });
  it('the Aura not chosen stays on the creature', () => {
    let { s, bear } = enchantedTwice();
    const d = s.pending as { kind: 'chooseReplacement'; options: { id: string; label: string }[] };
    const hide = d.options.find((o) => /Hide/.test(o.label))!;
    s = resolveAll(answer(s, { kind: 'chooseReplacement', id: hide.id }));
    expect(s.zones.battlefield).toContain(bear);
    expect(inYard(s, 'Test Hide')).toBe(true);
    expect(inYard(s, 'Test Shell')).toBe(false);
    expect(s.objects[find(s, 'Test Shell', 'battlefield')]!.attachedTo).toBe(bear);
  });
});
