import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../src/index';
import { act, answer, find, life, scenario } from '../m3/scenario';

// CR 614.12a, 118.12: a shock land put onto the battlefield tapped by a search (Farseek) may still pay 2 life, but paying can't untap it
const farseek = compileCard({ name: 'Farseek', layout: 'normal', mana_cost: '{1}{G}', type_line: 'Sorcery', colors: ['G'],
  oracle_text: 'Search your library for a Plains, Island, Swamp, or Mountain card, put it onto the battlefield tapped, then shuffle.' } as OracleCard);

function fetchGrave(): ReturnType<typeof scenario> {
  let s = scenario(['Watery Grave', 'Forest'], { defs: [farseek], p1: { hand: ['Farseek'], library: ['Watery Grave'], battlefield: ['Forest', 'Forest'] } });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Farseek', 'hand') });
  for (let i = 0; i < 12 && s.pending && !(s.pending.kind === 'chooseObjects' && /Search your library/.test((s.pending as { prompt: string }).prompt)); i++) {
    if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (s.pending.kind === 'priority') s = act(s, { type: 'pass', player: s.pending.player });
    else break;
  }
  expect(s.pending?.kind).toBe('chooseObjects');
  return answer(s, { kind: 'chooseObjects', ids: [find(s, 'Watery Grave', 'library')] });
}

describe('a shock land put onto the battlefield tapped', () => {
  it('says it enters tapped either way, and offers "Pay 2 life anyway" / "Don\'t pay"', () => {
    const s = fetchGrave();
    expect(s.pending).toMatchObject({ kind: 'yesNo', player: 'p1', yesLabel: 'Pay 2 life anyway', noLabel: "Don't pay" });
    expect((s.pending as { prompt: string }).prompt).toBe('As Watery Grave enters, you may pay 2 life. It enters tapped either way, because it is being put onto the battlefield tapped.');
  });
  it('paying still costs the life and the land is tapped; not paying keeps the life', () => {
    const paid = answer(fetchGrave(), { kind: 'yesNo', yes: true });
    expect(life(paid, 'p1')).toBe(18);
    expect(paid.objects[find(paid, 'Watery Grave', 'battlefield')]!.tapped).toBe(true);
    const kept = answer(fetchGrave(), { kind: 'yesNo', yes: false });
    expect(life(kept, 'p1')).toBe(20);
    expect(kept.objects[find(kept, 'Watery Grave', 'battlefield')]!.tapped).toBe(true);
  });
});
