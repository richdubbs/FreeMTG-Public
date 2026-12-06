/**
 * The automatic payment counts a mana ability whose cost has an X it announces ("{1}, Remove X storage counters from this land: Add X mana in any
 * combination of {B} and/or {R}.", "{T}, Pay 2 life, Tap X untapped tokens you control: Add X mana in any combination of colors.", CR 107.1c, 601.2b,
 * 602.2b, 605.3a). It pays with the X and the types of mana it counted, so a payment it offers is the payment it makes: the player is not asked again
 * for an X or a type that could leave the cost unpaid.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState } from '../../src/index';
import { act, scenario } from '../m3/scenario';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));

/** Cast the only card in p1's hand and answer each payment with the automatic payment; the decisions asked on the way. */
function castAuto(s: GameState): { s: GameState; asked: string[] } {
  const cast = legalActions(s, 'p1').find((a) => a.action.type === 'cast');
  expect(cast, 'the spell is offered').toBeDefined();
  s = act(s, cast!.action);
  const asked: string[] = [];
  for (let i = 0; i < 6 && s.pending?.kind === 'payCost'; i++) {
    expect(s.pending.autoPayable, s.pending.prompt).toBe(true);
    s = act(s, { type: 'answer', player: 'p1', decisionId: s.pending.id, answer: { kind: 'payCost', auto: true } });
    if (s.pending && s.pending.kind !== 'payCost' && s.pending.kind !== 'priority') asked.push(`${s.pending.kind}: ${s.pending.prompt}`);
  }
  return { s, asked };
}

describe('the automatic payment with a mana ability whose cost announces an X', () => {
  it('Molten Slagheap with two storage counters, Swamp and Mountain pay {2}{B}{B}: X = 2, both {B}', () => {
    const s0 = scenario(['Swamp', 'Mountain'], {
      defs: [indexCard('Molten Slagheap'), indexCard('Nekrataal')],
      p1: { battlefield: ['Swamp', 'Mountain', { name: 'Molten Slagheap', counters: { storage: 2 } }], hand: ['Nekrataal'] },
    });
    const { s, asked } = castAuto(s0);
    expect(asked).toEqual([]);
    expect(s.pending?.kind).not.toBe('payCost');
    expect(s.zones.hand.p1!.some((id) => s.objects[id]!.defId === 'Nekrataal')).toBe(false);
  });
  it('Hazel of the Rootbloom with two untapped tokens and three lands pays {3}{B}{G}: X = 2', () => {
    const s0 = scenario(['Swamp', 'Forest'], {
      defs: [indexCard('Hazel of the Rootbloom'), indexCard("Windgrace's Judgment"), indexCard('Memnite')],
      p1: { battlefield: ['Swamp', 'Swamp', 'Forest', 'Hazel of the Rootbloom', 'Memnite', 'Memnite'], hand: ["Windgrace's Judgment"] },
      p2: { battlefield: ['Memnite'] },
    });
    for (const id of s0.zones.battlefield) if (s0.objects[id]!.defId === 'Memnite' && s0.objects[id]!.controller === 'p1') s0.objects[id]!.kind = 'token';
    const cast = legalActions(s0, 'p1').find((a) => a.action.type === 'cast')!;
    let s = act(s0, cast.action);
    // Windgrace's Judgment: "For any number of opponents, destroy target nonland permanent that player controls."
    for (let i = 0; i < 4 && s.pending && s.pending.kind !== 'payCost'; i++) {
      const d = s.pending;
      if (d.kind === 'chooseTargets') s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseTargets', targets: [] } });
      else if (d.kind === 'chooseNumber') s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseNumber', n: d.max } });
      else break;
    }
    expect(s.pending?.kind).toBe('payCost');
    const asked: string[] = [];
    for (let i = 0; i < 4 && s.pending?.kind === 'payCost'; i++) {
      s = act(s, { type: 'answer', player: 'p1', decisionId: s.pending.id, answer: { kind: 'payCost', auto: true } });
      if (s.pending && s.pending.kind !== 'payCost' && s.pending.kind !== 'priority') asked.push(`${s.pending.kind}: ${s.pending.prompt}`);
    }
    expect(asked).toEqual([]);
    expect(s.zones.stack.some((id) => s.objects[id]!.defId === "Windgrace's Judgment")).toBe(true);
  });
});
