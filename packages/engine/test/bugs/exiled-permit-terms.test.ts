/**
 * The board's notice of the exiled cards a player may play (engine `exiledPermitsFor`, CR 611.2a-c, 607.2a, 305.9): how long each permission lasts ("this turn",
 * "until the end of your next turn", for as long as the card stays exiled), and a land card that a permission only lets be cast (Gonti, Lord of Luxury) is not
 * named, since a land is never cast. Also the other places a card may be played from: the top of the library (Future Sight) and the graveyard (Kess) are
 * offered as legal actions, which the prompt lists.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard, exiledPermitsFor, exiledPermittedFor, viewFor } from '../../src/index';
import { advanceTo, answer, castAuto, find, legal, pass, scenario } from '../m3/scenario';

const LIGHT_UP = compileCard({ name: 'Light Up the Stage', layout: 'normal', mana_cost: '{2}{R}', type_line: 'Sorcery', oracle_text: 'Exile the top two cards of your library. Until the end of your next turn, you may play those cards.', colors: ['R'], keywords: [] } as unknown as OracleCard) as CardDef;

/** Resolve the stack, answering a target (the opponent) and a pick (the first card offered). */
function resolve(s: GameState): GameState {
  for (let i = 0; i < 40 && s.pending; i++) {
    const d = s.pending;
    if (d.kind === 'priority') {
      if (s.zones.stack.length === 0) break;
      s = pass(s);
    } else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [(d as { options: string[] }).options[0]!] } as never);
    else throw new Error(`unexpected ${d.kind}`);
  }
  return s;
}
const terms = (s: GameState, p: 'p1' | 'p2') => exiledPermitsFor(viewFor(s, p), p);

describe('the exiled cards a player may play: how long, and only what can be played', () => {
  it('CR 611.2a: "until the end of your next turn" is said so, through the opponent\'s turn, and is "this turn" on that next turn', () => {
    let s: GameState = scenario(['Mountain', 'Lightning Bolt'], { p1: { hand: ['Light Up the Stage'], battlefield: ['Mountain', 'Mountain', 'Mountain'], library: ['Lightning Bolt', 'Mountain'] }, defs: [LIGHT_UP] });
    s = resolve(castAuto(s, 'Light Up the Stage'));
    const ids = s.zones.exile;
    expect(ids).toHaveLength(2);
    expect(terms(s, 'p1')).toEqual(ids.map((id) => ({ id, until: 'nextTurn', land: s.objects[id]!.defId === 'Mountain' })));
    s = advanceTo(s, 2, 'main1');
    expect(terms(s, 'p1').map((t) => t.until)).toEqual(['nextTurn', 'nextTurn']);
    expect(terms(s, 'p2')).toEqual([]);
    s = advanceTo(s, 3, 'main1');
    expect(terms(s, 'p1').map((t) => t.until)).toEqual(['turn', 'turn']);
    s = advanceTo(s, 4, 'main1');
    expect(terms(s, 'p1')).toEqual([]);
  });
  it('CR 305.9: a land Gonti exiled is not offered (it may only be cast); a spell is, for as long as it stays exiled, to Gonti\'s controller only', () => {
    let s = scenario(['Gonti, Lord of Luxury', 'Forest', 'Lightning Bolt', 'Swamp'], { p1: { hand: ['Gonti, Lord of Luxury'], battlefield: Array(4).fill('Swamp') }, p2: { library: ['Forest', 'Lightning Bolt', 'Forest', 'Forest'] } });
    s = resolve(castAuto(s, 'Gonti, Lord of Luxury'));
    expect(s.objects[s.zones.exile[0]!]!.defId).toBe('Forest');
    expect(exiledPermittedFor(viewFor(s, 'p1'), 'p1')).toEqual([]);
    let t = scenario(['Gonti, Lord of Luxury', 'Forest', 'Lightning Bolt', 'Swamp'], { p1: { hand: ['Gonti, Lord of Luxury'], battlefield: Array(5).fill('Swamp') }, p2: { library: ['Lightning Bolt', 'Forest', 'Forest', 'Forest'] } });
    t = resolve(castAuto(t, 'Gonti, Lord of Luxury'));
    const bolt = t.zones.exile[0]!;
    expect(terms(t, 'p1')).toEqual([{ id: bolt, until: 'longer', land: false }]);
    expect(terms(t, 'p2')).toEqual([]);
    expect(legal(t, 'p1').some((a) => a.object === bolt && a.kind === 'cast')).toBe(true); // a Swamp's black mana pays {R} (mana of any type)
  });
  it("CR 607.2a: the cards exiled with Hedonist's Trove (a static ability) last while it says so; its land may be played as a land", () => {
    let s = scenario(["Hedonist's Trove", 'Forest', 'Lightning Bolt', 'Swamp'], { p1: { hand: ["Hedonist's Trove"], battlefield: Array(7).fill('Swamp') }, p2: { graveyard: ['Forest', 'Lightning Bolt'] } });
    s = resolve(castAuto(s, "Hedonist's Trove"));
    const forest = find(s, 'Forest', 'exile', 'p2');
    const bolt = find(s, 'Lightning Bolt', 'exile', 'p2');
    expect(terms(s, 'p1')).toEqual([{ id: forest, until: 'longer', land: true }, { id: bolt, until: 'longer', land: false }]);
    expect(legal(s, 'p1').some((a) => a.object === forest)).toBe(true);
  });
  it('CR 401.5, 601.3: Future Sight\'s top card and Kess\'s graveyard instant are legal actions (the prompt lists them)', () => {
    let s = scenario(['Future Sight', 'Kess, Dissident Mage', 'Lightning Bolt', 'Mountain'], { p1: { battlefield: ['Future Sight', 'Kess, Dissident Mage', 'Mountain'], library: ['Lightning Bolt'], graveyard: ['Lightning Bolt'] } });
    const top = s.zones.library.p1![0]!;
    const gy = find(s, 'Lightning Bolt', 'graveyard', 'p1');
    expect(legal(s, 'p1').some((a) => a.object === top && a.kind === 'cast')).toBe(true);
    expect(legal(s, 'p1').some((a) => a.object === gy && a.kind === 'cast')).toBe(true);
    expect(terms(s, 'p1')).toEqual([]);
  });
});
