import { describe, expect, it } from 'vitest';
import { compileCard, listLegalActions, viewFor, type GameState, type OracleCard, type PlayerId } from '../../src/index';
import { advanceTo, answer, castAuto, pass, scenario } from '../m3/scenario';

// Who sees the top card of a library (CR 401.2, 401.5) and whether it may be played from there (CR 601.3, 305.1), for real cards: a card that lets only its
// controller look (Experimental Frenzy, Bolas's Citadel, Precognition Field) keeps it a card back for the opponent and a spectator; "play with the top card
// revealed" (Future Sight) shows it to everybody; scry leaves the kept card known to the scrying player only.
const SCRY = compileCard({ name: 'Test Scry', layout: 'normal', mana_cost: '{U}', type_line: 'Instant', colors: ['U'], oracle_text: 'Scry 2.' } as OracleCard);
const LIB = ['Grizzly Bears', 'Hill Giant', 'Serra Angel', 'Shivan Dragon'];
const topFor = (s: GameState, v: PlayerId | null): string => {
  const view = viewFor(s, v);
  const o = view.objects[view.zones.library['p1']![0]!];
  return (o && view.defs[o.defId]?.name) || 'hidden';
};
const fromLibrary = (s: GameState): string[] => listLegalActions(s, 'p1').map((a) => (a as { label?: string }).label ?? '').filter((l) => / from library$/.test(l));

describe('top card of the library: right audience, playable when allowed', () => {
  it.each([
    ['Experimental Frenzy', 'Forest', false, ['Play Forest from library']],
    ['Experimental Frenzy', 'Shock', false, ['Cast Shock from library']],
    ["Bolas's Citadel", 'Grizzly Bears', false, ['Cast Grizzly Bears from library']],
    ['Precognition Field', 'Shock', false, ['Cast Shock from library']],
    ['Precognition Field', 'Grizzly Bears', false, []],
    ['Future Sight', 'Forest', true, ['Play Forest from library']],
  ] as const)('%s with %s on top', (card, first, everyone, actions) => {
    let s: GameState = scenario([card, 'Mountain', 'Shock', 'Forest', ...LIB], { p1: { library: [first, ...LIB], battlefield: [card, 'Mountain', 'Mountain', 'Mountain'] } });
    s = advanceTo(s, 1, 'main1');
    expect(topFor(s, 'p1')).toBe(first);
    expect(topFor(s, 'p2')).toBe(everyone ? first : 'hidden');
    expect(topFor(s, null)).toBe(everyone ? first : 'hidden');
    expect(fromLibrary(s)).toEqual(actions);
  });

  it('Scry 2, both kept on top: the scrying player still sees the top card, the opponent does not; the count is the same for both', () => {
    let s: GameState = scenario(['Island', ...LIB], { defs: [SCRY], p1: { hand: ['Test Scry'], library: LIB, battlefield: ['Island'] } });
    s = advanceTo(s, 1, 'main1');
    s = castAuto(s, 'Test Scry', { player: 'p1' });
    for (let i = 0; i < 20 && s.zones.stack.length > 0 && s.pending; i++) {
      const d = s.pending as { kind: string; items?: { id: string }[] };
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [] } as never);
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items!.map((x) => x.id) });
      else throw new Error('unexpected ' + d.kind);
    }
    expect(topFor(s, 'p1')).not.toBe('hidden');
    expect(topFor(s, 'p2')).toBe('hidden');
    expect(viewFor(s, 'p2').zones.library['p1']!.length).toBe(viewFor(s, 'p1').zones.library['p1']!.length);
  });
});
