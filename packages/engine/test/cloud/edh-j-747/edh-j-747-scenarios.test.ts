/**
 * Round edh-j-747: Cryptic Spires ("As you create your deck, circle two of the colors below. ... {T}: Add one mana of either of the circled colors."), played through the engine with a
 * synthetic card (invented name, design 6.10). A deck here records no circled colors, so the land enters tapped and its mana ability adds nothing (no color is circled; CR 106.1 and the
 * empty commander identity of CR 903.4f are the precedent). CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { act, card, full, legal, scenario } from '../r3-cost/support';

const SPIRES = card('Test Spires', 'Land', 'As you create your deck, circle two of the colors below.\nThis land enters tapped.\n{T}: Add one mana of either of the circled colors.');
const SPELL = card('Test Cub', 'Creature — Bear', '', '{G}', ['2', '2'], ['G']);
const start = () => scenario(['Forest'], { defs: [SPIRES, SPELL], p1: { hand: ['Test Cub'], battlefield: [{ name: 'Test Spires', since: -1 } as never] }, p2: {} });

describe('Cryptic Spires', () => {
  it('is fully automated', () => expect(full(SPIRES), JSON.stringify(SPIRES.automation)).toBe(true));
  it('with no circled color the land makes no mana: a green spell can not be cast with it', () => {
    const s = start();
    const cast = legal(s, 'p1', 'cast').find((x) => s.objects[x.object!]!.defId === 'Test Cub');
    expect(cast).toBeUndefined();
  });
  it('negative: the land is not a mana of any color: activating its ability puts nothing in the pool', () => {
    const s0 = start();
    const a = legal(s0, 'p1', 'activate').find((x) => s0.objects[x.object!]!.defId === 'Test Spires');
    if (a === undefined) return; // the land offers no activation (also no mana)
    const s = act(s0, a.action);
    const pool = s.players.find((p) => p.id === 'p1')!.manaPool as unknown;
    expect(JSON.stringify(pool)).not.toMatch(/[1-9]/);
  });
});
