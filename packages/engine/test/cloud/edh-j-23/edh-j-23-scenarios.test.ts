/**
 * edh-j-23 (Commander group B/D, part 3, second round): the round's engine concepts played through the engine with synthetic cards compiled by the game's default compiler (invented names,
 * the cards' wordings, design 6.10). CR cites from memory (unverified).
 *
 *   CR 107.3a, 601.2b, 602.2b, 605.3b   "{X}, {T}, Sacrifice this artifact: Add X mana in any combination of colors.": a mana ability whose X is the {X} of its own mana cost
 *                                       (rules/mana.ts#manaXCost): X is announced as it is activated (0 up to what can be paid), the cost is paid with it, the mana is X; no stack
 */
import { describe, expect, it } from 'vitest';
import { act, answer, find, scenario } from '../../m3/scenario';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';

function card(name: string, type: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{1}', type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const automated = (d: CardDef): boolean => !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const poolOf = (s: GameState): string => s.players[0]!.manaPool.map((u) => u.type).sort().join('');

const ROCKETS = card('Test Rockets', 'Artifact', 'Test Rockets enters tapped.\n{X}, {T}, Sacrifice Test Rockets: Add X mana in any combination of colors.\nWhen Test Rockets is put into a graveyard from the battlefield, draw a card.');

/** Activate the (one) mana ability of `source`, answering the X asked with `x` and any payment automatically; returns the state and the maximum X offered. */
function run(s0: GameState, source: ObjectId, x: number): { s: GameState; max: number | undefined } {
  const a = legalActions(s0, 'p1').find((l) => l.kind === 'activate' && l.isMana === true && l.object === source);
  if (!a) throw new Error('no mana ability offered');
  let max: number | undefined;
  let s = act(s0, a.action);
  for (let guard = 0; guard < 20 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const d = s.pending as unknown as { kind: string; max?: number; options?: string[] };
    if (d.kind === 'chooseNumber') { max = d.max; s = answer(s, { kind: 'chooseNumber', n: x }); }
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseColor') s = answer(s, { kind: 'chooseColor', color: 'R' });
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  return { s, max };
}

describe('CR 107.3a, 602.2b, 605.3b: "{X}, {T}, Sacrifice ~: Add X mana in any combination of colors." (manaXCost)', () => {
  const setup = (forests: number): { s: GameState; id: ObjectId } => {
    const s = scenario(['Forest'], { p1: { battlefield: ['Test Rockets', ...Array(forests).fill('Forest')] }, defs: [ROCKETS] });
    return { s, id: find(s, 'Test Rockets', 'battlefield', 'p1') };
  };
  it('is automated', () => expect(automated(ROCKETS)).toBe(true));
  it('with three Forests and X = 2: two Forests pay the {X}, the Rockets are sacrificed, two mana of the chosen colors are added at once (no stack), a card is drawn', () => {
    const { s: s0, id } = setup(3);
    const hand0 = s0.zones.hand['p1']!.length;
    const { s, max } = run(s0, id, 2);
    expect(max).toBe(3);
    expect(poolOf(s)).toBe('RR');
    expect(s.zones.battlefield.includes(id)).toBe(false);
    // only the draw trigger of the sacrificed artifact is on the stack: the mana ability itself never used it (CR 605.3b)
    expect(s.zones.stack.length).toBe(1);
    expect(s.zones.battlefield.filter((o) => s.objects[o]!.tapped).length).toBe(2);
    let t = s;
    for (let i = 0; i < 6 && t.zones.stack.length > 0; i++) t = act(t, { type: 'pass', player: t.pending!.player });
    expect(t.zones.hand['p1']!.length).toBe(hand0 + 1);
  });
  it('negative: X = 0 sacrifices it for no mana, and nothing is tapped', () => {
    const { s: s0, id } = setup(2);
    const { s } = run(s0, id, 0);
    expect(poolOf(s)).toBe('');
    expect(s.zones.battlefield.includes(id)).toBe(false);
    expect(s.zones.battlefield.filter((o) => s.objects[o]!.tapped).length).toBe(0);
  });
  it('negative: X can not exceed the mana left to pay it (no Forests: nothing to ask, X is 0)', () => {
    const { s: s0, id } = setup(0);
    const { s, max } = run(s0, id, 5);
    expect(max).toBeUndefined();
    expect(poolOf(s)).toBe('');
  });
});
