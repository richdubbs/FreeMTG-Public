/**
 * Cascade (CR 702.85a) and discover (CR 701.57a) exile cards face up until a hit, then put the rest on the bottom in a random order at once. The log names
 * every card exiled (not only the one found) to every player, and a miss says the whole library was exiled.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { answer, castAuto, pass, scenario } from '../m3/scenario';

function card(name: string, cost: string, type: string, text: string, pt: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], power: pt[0], toughness: pt[1] } as OracleCard);
}
const ELF = card('Bloodbraid Elf', '{2}{R}{G}', 'Creature — Elf Berserker', 'Cascade (When you cast this spell, exile cards from the top of your library until you exile a nonland card that costs less. You may cast it without paying its mana cost. Put the exiled cards on the bottom of your library in a random order.)\nHaste', ['3', '2']);
const APPRAISER = card('Geological Appraiser', '{2}{R}{R}', 'Creature — Human Artificer', 'When Geological Appraiser enters, if you cast it, discover 3. (Exile cards from the top of your library until you exile a nonland card with mana value 3 or less. Cast it without paying its mana cost or put it into your hand. Put the rest on the bottom in a random order.)', ['3', '2']);
const LANDS = ['Mountain', 'Mountain', 'Forest', 'Forest'];
const CARDS = ['Mountain', 'Forest', 'Hill Giant', 'Grizzly Bears'];

const lines = (s: GameState, p: 'p1' | 'p2'): string[] => viewFor(s, p).log.filter((e) => e.turn === s.turn.number).map((e) => e.text);
function settle(s: GameState): GameState {
  for (let i = 0; i < 8 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}

describe('cascade and discover name every card they exile', () => {
  it('CR 702.85a: Bloodbraid Elf names the lands and the too-big spell it exiled, the card found, and the rest going to the bottom', () => {
    let s = scenario(CARDS, { defs: [ELF], p1: { hand: ['Bloodbraid Elf'], battlefield: LANDS, library: ['Forest', 'Hill Giant', 'Grizzly Bears'] } });
    s = settle(castAuto(s, 'Bloodbraid Elf'));
    expect(s.pending).toMatchObject({ kind: 'yesNo', player: 'p1', prompt: 'Cast Grizzly Bears without paying its mana cost?', noLabel: "Don't cast it" });
    for (const p of ['p1', 'p2'] as const) expect(lines(s, p)).toContain('Alice cascades (mana value less than 4): 3 cards exiled (Forest, Hill Giant, Grizzly Bears), stopping at Grizzly Bears.');
    s = answer(s, { kind: 'yesNo', yes: false });
    expect(lines(s, 'p2')).toContain('3 exiled cards are put on the bottom of the library in a random order.');
  });

  it('CR 702.85a: a miss says the whole library was exiled', () => {
    let s = scenario(CARDS, { defs: [ELF], p1: { hand: ['Bloodbraid Elf'], battlefield: LANDS, library: ['Forest', 'Hill Giant'] } });
    s.zones.library.p1 = s.zones.library.p1!.filter((id) => s.objects[id]!.defId !== 'Plains');
    s = settle(castAuto(s, 'Bloodbraid Elf'));
    expect(lines(s, 'p2')).toContain('Alice cascades (mana value less than 4): 2 cards exiled (Forest, Hill Giant), no card found: the whole library was exiled.');
  });

  it('CR 701.57a: Geological Appraiser names what discover exiled; declining puts the card found into the hand', () => {
    let s = scenario(CARDS, { defs: [APPRAISER], p1: { hand: ['Geological Appraiser'], battlefield: LANDS, library: ['Mountain', 'Hill Giant', 'Grizzly Bears'] } });
    s = settle(castAuto(s, 'Geological Appraiser'));
    expect(s.pending).toMatchObject({ kind: 'yesNo', prompt: 'Cast Grizzly Bears without paying its mana cost?', noLabel: "Don't cast it: put it into your hand" });
    expect(lines(s, 'p2')).toContain('Alice discovers 3: 3 cards exiled (Mountain, Hill Giant, Grizzly Bears), stopping at Grizzly Bears.');
    s = answer(s, { kind: 'yesNo', yes: false });
    expect(lines(s, 'p2')).toContain('Alice puts Grizzly Bears into their hand.');
  });
});
