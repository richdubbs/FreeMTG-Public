/**
 * A by-hand step the bot controls (CR 608.2c): its own mandatory losses it can read are carried out with the least bad choice (Tomb of Annihilation's
 * Oubliette: "Discard a card and sacrifice a creature, an artifact, and a land."); any other text is left undone with a note, as before.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, viewFor, type GameState } from '@openmtg/engine';
import { find, scenario } from '../../engine/test/m3/scenario';
import { card, withAbilities } from '../../engine/test/m11/rules/helpers';
import { byHandParts } from '../src/byhand';
import { AI_STOPS, chooseAction } from '../src/index';

const OUBLIETTE = 'Discard a card and sacrifice a creature, an artifact, and a land.';
const byHand = (name: string, text: string) => withAbilities(card(name, '{0}', 'Sorcery', text), [{ kind: 'manual', shape: 'unknown', text, reason: 'test' } as never]);

/** p1 (the bot) casts the by-hand sorcery; both seats answer with the bot until the stack is empty again. */
function castAndResolve(text: string, p1: { hand: string[]; battlefield: string[] }): GameState {
  const def = byHand('Test Oubliette', text);
  const wall = card('Test Stubborn Wall', '{0}', 'Creature — Wall', "This creature can't be sacrificed.", ['0', '4']);
  let s = scenario(['Grizzly Bears', 'Ornithopter', 'Sol Ring', 'Serra Angel', 'Shivan Dragon', 'Island'], {
    stops: AI_STOPS, defs: [def, wall], p1: { hand: ['Test Oubliette', ...p1.hand], battlefield: p1.battlefield },
  });
  s = applyAction(s, { type: 'cast', player: 'p1', card: find(s, 'Test Oubliette', 'hand', 'p1') }).state;
  for (let n = 0; n < 40 && s.pending && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); n++) {
    const v = viewFor(s, s.pending.player);
    const r = applyAction(s, chooseAction(v, v.pending!, 'k' + n));
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}
const names = (s: GameState, zone: string) => Object.values(s.objects).filter((o) => o.owner === 'p1' && o.zone === zone).map((o) => s.defs[o.defId]!.name).sort();

describe('the bot carries out its own mandatory by-hand losses', () => {
  it('reads only texts made wholly of its own mandatory losses', () => {
    expect(byHandParts(OUBLIETTE)).toEqual([
      { kind: 'discard', count: 1 },
      { kind: 'sacrifice', items: [{ type: 'creature', count: 1 }, { type: 'artifact', count: 1 }, { type: 'land', count: 1 }] },
    ]);
    expect(byHandParts('Discard two cards, then you lose 3 life.')).toEqual([{ kind: 'discard', count: 2 }, { kind: 'lose', amount: 3 }]);
    for (const t of ['You may discard a card.', 'Each opponent discards a card.', 'Discard a card. If you do, draw two cards.', 'Sacrifice a nonland permanent.',
      'Discard X cards.', 'Target player sacrifices a creature.', 'Choose one — Discard a card; or sacrifice a land.']) expect(byHandParts(t), t).toBeNull();
  });

  it('Oubliette: discards its worst card and sacrifices a creature, an artifact and a land, each a different permanent, the cheapest of each', () => {
    const s = castAndResolve(OUBLIETTE, { hand: ['Island', 'Shivan Dragon'], battlefield: ['Serra Angel', 'Grizzly Bears', 'Ornithopter', 'Sol Ring', 'Island', 'Island'] });
    expect(names(s, 'graveyard')).toEqual(['Island', 'Ornithopter', 'Shivan Dragon', 'Sol Ring', 'Test Oubliette'].sort());
    // Ornithopter as the creature and Sol Ring as the artifact cost the bot less than Grizzly Bears and Ornithopter (ai/src/value.ts)
    expect(names(s, 'battlefield')).toEqual(['Grizzly Bears', 'Island', 'Serra Angel'].sort());
    expect(names(s, 'hand')).toEqual(['Island']); // the land is kept: one land is left on the battlefield
    expect(s.log.some((l) => /Ornithopter is sacrificed by hand/.test(l.text))).toBe(true);
  });

  it('with too few permanents it sacrifices what it can, never one permanent twice (an artifact creature counts once)', () => {
    const s = castAndResolve(OUBLIETTE, { hand: [], battlefield: ['Ornithopter', 'Island'] });
    expect(names(s, 'battlefield')).toEqual([]);
    expect(names(s, 'graveyard')).toEqual(['Island', 'Ornithopter', 'Test Oubliette'].sort());
  });

  it('CR 101.2: a creature that "can\'t be sacrificed" is passed over for one that can', () => {
    const s = castAndResolve('Sacrifice a creature.', { hand: [], battlefield: ['Test Stubborn Wall', 'Serra Angel'] });
    expect(names(s, 'battlefield')).toEqual(['Test Stubborn Wall']);
  });

  it('a text it cannot read for sure is still left undone with a note', () => {
    const s = castAndResolve('You may sacrifice a creature. If you do, draw two cards.', { hand: [], battlefield: ['Grizzly Bears', 'Island'] });
    expect(names(s, 'battlefield')).toEqual(['Grizzly Bears', 'Island'].sort());
    expect(s.log.some((l) => /resolves nothing by hand/.test(l.text))).toBe(true);
  });
});
