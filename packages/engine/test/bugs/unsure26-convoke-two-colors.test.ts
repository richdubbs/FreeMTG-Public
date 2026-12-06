/**
 * CR 702.51a, 601.2h: convoke lets each chosen creature pay for {1} or for one mana of its color, and any assignment that pays the cost is allowed. A creature
 * of two colors is not spent on a symbol a creature of one color must pay: {W}{U} paid by Aven Mimeomancer (white and blue) and Elite Vanguard (white) is
 * paid (Vanguard the {W}, Mimeomancer the {U}), whichever order they are chosen in.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import type { PaymentOption } from '../../src/keywords/types';
import { answer, find, scenario, withStatics } from '../m5/helpers';
import { castCard, drive, spell } from '../m5/announce/support';

const convoke: PaymentOption = {
  key: 'convoke', describe: 'Tap an untapped creature you control', reduces: { generic: 1, colors: ['W', 'U', 'B', 'R', 'G'] },
  cost: { other: [{ kind: 'tapUntapped', filter: { types: ['Creature'] }, count: 1 }] },
};
const only = (o: PaymentOption) => ({ paymentOptions: (_g: unknown, id: string) => (id.length > 0 ? [o] : []) });

describe('CR 702.51a: a creature of two colors pays the symbol only it can pay', () => {
  for (const first of ['Aven Mimeomancer', 'Elite Vanguard']) {
    it(`{W}{U} by Aven Mimeomancer and Elite Vanguard (${first} named first)`, () => {
      const card = spell('Test WU Convoke', '{W}{U}', [], { type: 'Sorcery' });
      // a card with convoke in the game (Bennie Bracks in the library): the engine looks for payment options only when some card names one
      const s0 = scenario(['Aven Mimeomancer', 'Elite Vanguard', 'Bennie Bracks, Zoologist'], { p1: { hand: ['Test WU Convoke'], library: ['Bennie Bracks, Zoologist'], battlefield: ['Aven Mimeomancer', 'Elite Vanguard'] }, defs: [card] });
      const ids = [find(s0, first, 'battlefield'), find(s0, first === 'Elite Vanguard' ? 'Aven Mimeomancer' : 'Elite Vanguard', 'battlefield')];
      const s: GameState = withStatics(only(convoke), () => {
        const t = castCard(s0, 'Test WU Convoke');
        expect(t.pending).toMatchObject({ kind: 'chooseObjects', max: 2 });
        return drive(answer(t, { kind: 'chooseObjects', ids }), []);
      });
      expect(ids.every((id) => s.objects[id]!.tapped)).toBe(true);
      expect(s.zones.stack.length).toBe(1);
    });
  }
});
