/**
 * "Look at target opponent's hand. You may exile a nonland card from it." (Invasion of Gobakhan's Siege trigger, CR 608.2d): the card taken is the
 * opponent's, so the bot exiles their best nonland card instead of choosing nothing.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type GameState } from '@openmtg/engine';
import { act, advanceTo, castAuto, find, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

const PROBE = {
  name: 'Gobakhan Probe', layout: 'normal', mana_cost: '{1}{W}', cmc: 2, type_line: 'Enchantment', colors: ['W'], color_identity: ['W'], keywords: [], oracle_id: 'test-gobakhan-probe',
  oracle_text: "When this enchantment enters, look at target opponent's hand. You may exile a nonland card from it. For as long as that card remains exiled, its owner may play it. A spell cast this way costs {2} more to cast.",
};

/** p2 (the bot) casts the probe; every decision is answered by the bot for p2 and by passing for p1 until p2 must choose from p1's hand. */
function toChoice(): GameState {
  const def = compileCard(PROBE as unknown as Parameters<typeof compileCard>[0]);
  let s = scenario(['Plains', 'Lightning Bolt', 'Grizzly Bears', 'Forest'], {
    defs: [def], stops: AI_STOPS, p1: { hand: ['Lightning Bolt', 'Grizzly Bears', 'Forest'], library: ['Forest', 'Forest'] }, p2: { hand: ['Gobakhan Probe'], battlefield: ['Plains', 'Plains'], library: ['Plains', 'Plains'] },
  });
  s = advanceTo(s, 2, 'main1');
  s = castAuto(s, 'Gobakhan Probe', { player: 'p2' });
  for (let i = 0; i < 30 && s.pending; i++) {
    const p = s.pending;
    if (p.kind === 'chooseObjects' && p.player === 'p2') return s;
    if (p.player === 'p2' || p.kind !== 'priority') { const v = viewFor(s, p.player); s = act(s, chooseAction(v, p, 'seed')); continue; }
    s = act(s, { type: 'pass', player: p.player });
  }
  throw new Error('no choice from the hand: ' + s.pending?.kind);
}

describe("the bot exiles a card from the opponent's hand when it may", () => {
  it('takes a nonland card (Lightning Bolt or Grizzly Bears), not nothing', () => {
    const s = toChoice();
    const v = viewFor(s, 'p2');
    const a = chooseAction(v, s.pending!, 'seed');
    if (a.type !== 'answer' || a.answer.kind !== 'chooseObjects') throw new Error(a.type);
    expect(a.answer.ids.length).toBe(1);
    expect([find(s, 'Lightning Bolt', 'hand', 'p1'), find(s, 'Grizzly Bears', 'hand', 'p1')]).toContain(a.answer.ids[0]);
  });
});
