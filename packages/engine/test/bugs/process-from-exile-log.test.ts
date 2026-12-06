/**
 * Processors (Battle for Zendikar, CR 406, 701.13): "put a card an opponent owns from exile into that player's graveyard". The card that leaves exile is named with
 * where it came from, so "Grizzly Bears is put into its owner's graveyard" is not read as the creature of that name on the battlefield dying.
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState } from '../../src/index';
import { answer, find, pass } from '../m5/helpers';
import { cast } from '../m5/cr-examples/helpers';
import { scenario } from '../m3/scenario';

describe('a card put from exile into a graveyard', () => {
  it('Ruin Processor: the processed card is said to come from exile', () => {
    const s0: GameState = scenario(['Ruin Processor', 'Swamp', 'Grizzly Bears'], {
      p1: { hand: ['Ruin Processor'], battlefield: Array(7).fill('Swamp') },
      p2: { battlefield: ['Grizzly Bears'], exile: ['Grizzly Bears'] },
    });
    const bears = find(s0, 'Grizzly Bears', 'battlefield');
    const before = s0.log.length;
    let s = cast(s0, 'Ruin Processor');
    for (let i = 0; i < 30 && s.pending; i++) {
      const d = s.pending;
      let a: DecisionAnswer | undefined;
      if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); continue; }
      if (d.kind === 'chooseTargets') a = { kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] };
      else if (d.kind === 'yesNo') a = { kind: 'yesNo', yes: true };
      else if (d.kind === 'payCost') a = { kind: 'payCost', auto: true };
      else if (d.kind === 'order') a = { kind: 'order', ids: d.items.map((x) => x.id) };
      else if (d.kind === 'chooseObjects') a = { kind: 'chooseObjects', ids: d.options.slice(0, Math.max(1, d.min)) };
      else throw new Error('unexpected question ' + d.kind);
      s = answer(s, a);
    }
    const lines = s.log.slice(before).map((e) => e.text);
    expect(lines).toContain("Grizzly Bears is put into its owner's graveyard from exile.");
    expect(s.zones.exile.length).toBe(0);
  });
});
