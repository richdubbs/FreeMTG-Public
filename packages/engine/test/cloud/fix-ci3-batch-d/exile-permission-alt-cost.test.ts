/**
 * CR 601.2b, 118.9, 702.109a: an effect that lets a player cast a card from exile ("Until end of turn, you may cast that card", Ragavan, Nimble Pilferer)
 * gives permission only: the player may cast the card for any alternative cost it has, so a Ragavan exiled this way may be cast for its dash cost.
 */
import { describe, expect, it } from 'vitest';
import { getChars, listLegalActions, type GameState } from '../../../src/index';
import { hasKeyword } from '../../../src/rules/characteristics';
import { act, answer, attackUnblocked, find, scenario, toStep } from '../../m4/helpers';

function exiledRagavan(): GameState {
  const s0 = scenario(['Ragavan, Nimble Pilferer', 'Mountain'], {
    p1: { battlefield: [{ name: 'Ragavan, Nimble Pilferer' }, 'Mountain', 'Mountain'] },
    p2: { library: ['Ragavan, Nimble Pilferer'] },
  } as never);
  const rag = find(s0, 'Ragavan, Nimble Pilferer', 'battlefield', 'p1');
  let s = attackUnblocked(s0, [rag]);
  s = toStep(s, 'main2');
  return s;
}

describe('CR 601.2b, 118.9: Ragavan exiles a card with dash', () => {
  it('the exiled Ragavan may be cast for its mana cost or for its dash cost', () => {
    const s = exiledRagavan();
    const exiled = s.zones.exile.find((id) => s.objects[id]!.owner === 'p2');
    expect(exiled).toBeDefined();
    const labels = listLegalActions(s, 'p1').filter((a) => a.action.type === 'cast' && (a.action as { card?: string }).card === exiled).map((a) => a.label);
    expect(labels.some((l) => !/dash/i.test(l))).toBe(true);
    expect(labels.some((l) => /dash/i.test(l))).toBe(true);
  });
  it('cast for its dash cost, it enters with haste under the caster', () => {
    let s = exiledRagavan();
    const exiled = s.zones.exile.find((id) => s.objects[id]!.owner === 'p2')!;
    const dash = listLegalActions(s, 'p1').find((a) => a.action.type === 'cast' && (a.action as { card?: string }).card === exiled && /dash/i.test(a.label))!;
    s = act(s, dash.action);
    for (let i = 0; i < 20 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.filter((id) => s.objects[id]?.owner === 'p2').slice(0, 1) }); // the legend rule: keep the one just cast
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    const rag = s.zones.battlefield.find((id) => s.objects[id]!.owner === 'p2' && getChars(s, id)!.name === 'Ragavan, Nimble Pilferer');
    expect(rag).toBeDefined();
    expect(s.objects[rag!]!.controller).toBe('p1');
    expect(hasKeyword(getChars(s, rag!)!, 'haste')).toBe(true);
    expect(s.log.some((l) => /casts Ragavan, Nimble Pilferer from exile with dash\./.test(l.text))).toBe(true);
  });
});

describe('CR 702.185a, 702.74a: warp casts only from the hand; evoke from wherever a permission allows', () => {
  const top = (s: GameState): string => s.zones.library['p1']![0]!;
  const ways = (s: GameState): string[] => listLegalActions(s, 'p1').filter((a) => a.action.type === 'cast' && (a.action as { card?: string }).card === top(s)).map((a) => String((a.action as { method?: string }).method ?? 'mana'));
  it('Future Sight: Sinister Cryologist on top may be cast for its mana cost, not its warp cost', () => {
    const s = scenario(['Sinister Cryologist', 'Future Sight', 'Island'], { p1: { battlefield: ['Future Sight', 'Island', 'Island', 'Island', 'Island', 'Island'], library: ['Sinister Cryologist'] } } as never);
    expect(ways(s)).toContain('mana');
    expect(ways(s)).not.toContain('warp');
    expect(() => act(s, { type: 'cast', player: 'p1', card: top(s), method: 'warp' } as never)).toThrow();
  });
  it('warp is still offered from the hand', () => {
    const s = scenario(['Sinister Cryologist', 'Island'], { p1: { hand: ['Sinister Cryologist'], battlefield: ['Island', 'Island', 'Island', 'Island'] } } as never);
    const id = find(s, 'Sinister Cryologist', 'hand', 'p1');
    expect(listLegalActions(s, 'p1').some((a) => (a.action as { card?: string; method?: string }).card === id && (a.action as { method?: string }).method === 'warp')).toBe(true);
  });
  it('Future Sight: Mulldrifter on top may be cast for its evoke cost', () => {
    const s = scenario(['Mulldrifter', 'Future Sight', 'Island'], { p1: { battlefield: ['Future Sight', 'Island', 'Island', 'Island', 'Island', 'Island'], library: ['Mulldrifter'] } } as never);
    expect(ways(s)).toContain('evoke');
  });
});
