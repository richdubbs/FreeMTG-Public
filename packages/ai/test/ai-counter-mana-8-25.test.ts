/**
 * The bot counts a land that makes mana by removing a counter from itself (Gemstone Mine: "{T}, Remove a mining counter from this land: Add one mana of any
 * color.", CR 605.1a, 605.3a, 118.3; cited from memory, unverified) while the counter is there: it casts a spell that only that land's color makes castable.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';
import { manaUnits } from '../src/mana';
import { makeCtx } from '../src/context';

const card = (name: string, type: string, text: string, cost = '', extra: Record<string, unknown> = {}): CardDef => compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...extra } as unknown as OracleCard);
const MINE = card('Gemstone Mine', 'Land', 'This land enters with three mining counters on it.\n{T}, Remove a mining counter from this land: Add one mana of any color. If there are no mining counters on this land, sacrifice it.');
const DRAKE = card('Test Drake', 'Creature — Drake', 'Flying', '{1}{U}{U}', { power: '3', toughness: '3', keywords: ['Flying'] });

/** The bot (p1) decides until it casts the drake or 40 decisions pass; p2 passes. */
function botTurn(s: GameState): GameState {
  for (let n = 0; n < 40 && s.pending; n++) {
    if ((s.zones.stack.length > 0 && s.pending.kind !== 'payCost') || s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Drake')) break;
    const d = s.pending;
    s = act(s, d.player === 'p1' ? chooseAction(viewFor(s, 'p1'), d, 'seed') : { type: 'pass', player: d.player });
  }
  return s;
}

describe('the bot and Gemstone Mine', () => {
  it('counts its mana and casts the drake with it', () => {
    const s = scenario(['Plains', 'Island'], { p1: { battlefield: ['Plains', 'Island', { name: 'Gemstone Mine', counters: { mining: 2 } }], hand: ['Test Drake'] }, defs: [MINE, DRAKE] });
    const ctx = makeCtx(viewFor(s, 'p1'), s.pending!, 'seed');
    expect(manaUnits(ctx).filter((u) => u.includes('U')).length).toBe(2);
    const t = botTurn(s);
    const drake = [...t.zones.stack, ...t.zones.battlefield].some((id) => t.objects[id]?.defId === 'Test Drake');
    expect(drake).toBe(true);
    const mine = t.zones.battlefield.find((id) => t.objects[id]!.defId === 'Gemstone Mine');
    expect(t.objects[mine!]!.counters['mining']).toBe(1);
  });
  it('with no counter on it the mine is no source', () => {
    const s = scenario(['Plains', 'Island'], { p1: { battlefield: ['Plains', 'Island', { name: 'Gemstone Mine', counters: {} }], hand: ['Test Drake'] }, defs: [MINE, DRAKE] });
    const ctx = makeCtx(viewFor(s, 'p1'), s.pending!, 'seed');
    expect(manaUnits(ctx).length).toBe(2);
  });
});
