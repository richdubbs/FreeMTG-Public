/**
 * Fact or Fiction (CR 608.2d): the pile the AI takes into its hand is read for what it needs: lands while it is short of them, not once it has plenty, and
 * a land of a color its hand can't cast without.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type Action, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { act, castAuto, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const oracle = (card: Partial<OracleCard> & { name: string }): CardDef => compileCard({ layout: 'normal', ...card } as OracleCard);
const fof = oracle({ name: 'Fact or Fiction', type_line: 'Instant', mana_cost: '{3}{U}', oracle_text: 'Reveal the top five cards of your library. An opponent separates those cards into two piles. Put one pile into your hand and the other into your graveyard.' });
const ai = (s: GameState): Action => { const v = viewFor(s, s.pending!.player); return chooseAction(v, v.pending!, 'piles'); };

/** p1 (the AI) casts Fact or Fiction; p2 makes `first` (names, in library order) the first pile; the label of the pile the AI takes. */
function takes(cards: string[], library: string[], first: number[], p1: { hand?: string[]; battlefield: string[] }): string {
  let s = scenario([...new Set([...cards, ...library, ...p1.battlefield, ...(p1.hand ?? [])])], { defs: [fof], p1: { hand: ['Fact or Fiction', ...(p1.hand ?? [])], battlefield: p1.battlefield, library } });
  s = castAuto(s, 'Fact or Fiction');
  for (let i = 0; i < 20 && s.pending; i++) {
    const d = s.pending;
    if (d.kind === 'chooseObjects' && /two piles/.test(d.prompt)) {
      const ids = d.options.filter((_, k) => first.includes(k));
      s = act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'chooseObjects', ids } });
      continue;
    }
    if (d.kind === 'chooseOption' && /choose a pile/.test(d.prompt)) {
      const a = ai(s) as { answer: { ids: string[] } };
      return d.options.find((o) => o.id === a.answer.ids[0])!.label;
    }
    s = act(s, { type: 'pass', player: d.player });
  }
  throw new Error('no pile choice');
}

describe('CR 608.2d: Fact or Fiction, the pile the AI takes', () => {
  it('flooded (eight lands out, two in hand): Counterspell over four more Islands', () => {
    const lands = ['Island', 'Island', 'Island', 'Island', 'Island', 'Island', 'Island', 'Island'];
    expect(takes(['Counterspell'], ['Island', 'Island', 'Island', 'Island', 'Counterspell'], [0, 1, 2, 3], { hand: ['Island', 'Island'], battlefield: lands })).toMatch(/Counterspell/);
  });
  it('short of a color (four Islands, two Lightning Bolts in hand): a Mountain and an Island over three Islands', () => {
    expect(takes(['Lightning Bolt', 'Mountain'], ['Mountain', 'Island', 'Island', 'Island', 'Island'], [0, 1], { hand: ['Lightning Bolt', 'Lightning Bolt'], battlefield: ['Island', 'Island', 'Island', 'Island'] })).toMatch(/Mountain/);
  });
  it('a big threat over two lands it does not need (six lands out)', () => {
    expect(takes(['Serra Angel'], ['Serra Angel', 'Island', 'Island', 'Island', 'Island'], [0], { battlefield: ['Plains', 'Plains', 'Island', 'Island', 'Island', 'Island'] })).toMatch(/Serra Angel/);
  });
});
