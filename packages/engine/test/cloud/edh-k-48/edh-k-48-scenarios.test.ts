/**
 * Commander group E, part K=3, round edh-k-48: the round's card played through the engine with synthetic cards (invented names and wordings, design 6.10), compiled by the game's
 * default compiler. Alice (p1) is the active player of turn 1, Bob (p2) the other player. CR cites are from memory: unverified.
 *
 *   CR 701.20? (exile until), 406.1, 608.2c, 611.2b   chapters I-III: "Exile cards from the top of your library until you exile a legendary card. You may play that card for as long as this Saga remains on the
 *   battlefield. Put the rest of those exiled cards on the bottom of your library in a random order."
 *   CR 608.2c, 608.2d, 109.2, 115.3   chapter IV: "Choose up to two Wizards. You may exile all other creatures. If you do, this Saga deals 3 damage to you."
 */
import { describe, expect, it } from 'vitest';
import { listLegalActions, type GameState, type PlayerId } from '../../../src/index';
import { act, answer, card, cast as castSpell, drive, find, full, scenario, type Script } from '../r3-cost/support';
import { pass } from '../../m3/scenario';

const SAGA = card('Test Time Saga', 'Enchantment — Saga', '(As this Saga enters and after your draw step, add a lore counter. Sacrifice after IV.)\nI, II, III — Exile cards from the top of your library until you exile a legendary card. You may play that card for as long as this Saga remains on the battlefield. Put the rest of those exiled cards on the bottom of your library in a random order.\nIV — Choose up to two Wizards. You may exile all other creatures. If you do, this Saga deals 3 damage to you.');
const LEGEND = card('Test Legend', 'Legendary Creature — Bear', '', '{0}', ['2', '2']);
const FILLER = card('Test Filler', 'Sorcery', 'You gain 1 life.', '{0}');
const WIZ = card('Test Wizard', 'Creature — Wizard', '', '{0}', ['1', '1']);
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const defs = [SAGA, LEGEND, FILLER, WIZ, BEAR];
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const exileNames = (s: GameState): string[] => s.zones.exile.map((id) => nameOf(s, id)).sort();
const bfNames = (s: GameState, p: PlayerId): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => nameOf(s, id)).sort();
const playable = (s: GameState, id: string): boolean => listLegalActions(s, 'p1').some((a) => (a.kind === 'cast' || a.kind === 'playLand') && ((a as { card?: string }).card === id || (a as { object?: string }).object === id));

const cast = (s0: GameState, name: string, script: Script = {}, zone: 'hand' | 'exile' = 'hand'): GameState => (zone === 'hand' ? castSpell(s0, name, script) : drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'exile', 'p1') }), script));

/** Answer what comes up (in order, from `yes`; `pick` chooses objects by name) until someone has priority with an empty stack. */
function settle(s0: GameState, yes: boolean[] = [], pick: string[] = []): GameState {
  let s = s0;
  const q = [...yes];
  for (let i = 0; i < 80; i++) {
    const p = s.pending;
    if (p?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: q.shift() ?? false });
    else if (p?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (p.options as string[]).filter((id) => pick.includes(nameOf(s, id)) && p.options.length > 0).slice(0, p.max) });
    else if (p?.kind === 'order') s = answer(s, { kind: 'order', ids: (p as unknown as { items: { id: string }[] }).items.map((x) => x.id) });
    else if (p?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p?.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
    else if (p?.kind === 'priority') return s;
    else throw new Error(`unexpected ${p?.kind}: ${JSON.stringify(p).slice(0, 200)}`);
  }
  throw new Error('did not settle');
}

describe('Time Saga chapters I-III: exile until a legendary card, play it while the Saga stays, the rest to the bottom (CR 406.1, 608.2c, 611.2b)', () => {
  const lib = ['Test Filler', 'Test Filler', 'Test Legend', 'Test Filler'];
  const entered = (libOrder: string[] = lib): GameState => {
    const s0 = scenario([], { p1: { hand: ['Test Time Saga'], library: libOrder }, p2: {}, defs } as never);
    return settle(cast(s0, 'Test Time Saga'));
  };
  it('is automated', () => expect(full(SAGA)).toBe(true));
  it('chapter I exiles from the top until the legendary card; only that card stays in exile and may be played, the rest go to the bottom of the library', () => {
    const s = entered();
    expect(exileNames(s)).toEqual(['Test Legend']);
    expect(playable(s, find(s, 'Test Legend', 'exile'))).toBe(true);
    const library = s.zones.library['p1']!.map((id) => nameOf(s, id));
    expect(library.slice(-2)).toEqual(['Test Filler', 'Test Filler']); // the two exiled non-legendary cards, now on the bottom
    expect(library.length).toBe(24 - 1); // 4 scenario cards + 20 filler lands, one card (the legendary one) left the library for good; the Saga itself came from hand
  });
  it('the legendary card is really played (cast) from exile while the Saga is on the battlefield', () => {
    let s = entered();
    s = cast(s, 'Test Legend', {}, 'exile');
    s = settle(s);
    expect(bfNames(s, 'p1')).toContain('Test Legend');
  });
  it('negative: a non-legendary card that was exiled on the way is not playable (it went to the bottom of the library)', () => {
    const s = entered();
    expect(s.zones.exile.some((id) => nameOf(s, id) === 'Test Filler')).toBe(false);
  });
  it('negative: once the Saga has left the battlefield the exiled card is no longer playable', () => {
    const s0 = entered();
    const s = JSON.parse(JSON.stringify(s0)) as GameState;
    const sagaId = find(s, 'Test Time Saga', 'battlefield');
    s.zones.battlefield = s.zones.battlefield.filter((id) => id !== sagaId);
    s.zones.graveyard['p1']!.push(sagaId);
    s.objects[sagaId]!.zone = 'graveyard';
    expect(playable(s, find(s, 'Test Legend', 'exile'))).toBe(false);
  });
  it('no legendary card in the library: the whole library is exiled and then put back on the bottom, so the library is unchanged in size', () => {
    const s = entered(['Test Filler', 'Test Filler']);
    expect(exileNames(s)).toEqual([]);
    expect(s.zones.library['p1']!.length).toBe(22);
  });
});

describe('Time Saga chapter IV: choose up to two Wizards, you may exile all other creatures, if you do it deals damage to you (CR 608.2c, 608.2d, 109.2)', () => {
  const lore3 = { name: 'Test Time Saga', counters: { lore: 3 } };
  const atIV = (): GameState => {
    const s0 = scenario([], { p1: { battlefield: [lore3, 'Test Wizard', 'Test Wizard', 'Test Bear'] }, p2: { battlefield: ['Test Wizard', 'Test Bear'] }, defs } as never);
    let s = s0;
    for (let i = 0; i < 400 && s.pending?.kind !== 'chooseObjects'; i++) { // the lore counter is added as the precombat main phase begins: chapter IV asks its choice
      const d = s.pending;
      if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else s = pass(s);
    }
    return s;
  };
  const run = (yes: boolean[], pick: string[]): GameState => settle(atIV(), yes, pick);
  it('the Saga gets its fourth lore counter and chapter IV is asked', () => {
    const s = atIV();
    expect(s.pending?.kind).toBe('chooseObjects');
    expect(s.objects[find(s, 'Test Time Saga', 'battlefield')]!.counters['lore']).toBe(4);
    expect((s.pending as unknown as { options: string[] }).options.map((id) => nameOf(s, id)).sort()).toEqual(['Test Wizard', 'Test Wizard', 'Test Wizard']); // Wizards of any player, no Bear
  });
  it('choosing Wizards then exiling: every creature that is not chosen is exiled, the chosen Wizards stay (even the opponent\'s), and the Saga deals 3 to you', () => {
    const s = run([true], ['Test Wizard']);
    // two Wizards chosen out of the three on the battlefield (the choice takes the first two offered)
    const left = s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.faces.some((f) => /Creature/.test(f.typeLine ?? '')));
    expect(left.length).toBe(2);
    expect(left.every((id) => nameOf(s, id) === 'Test Wizard')).toBe(true);
    expect(life(s, 'p1')).toBe(17);
  });
  it('declining ("you may"): nothing is exiled and no damage is dealt (the negative case of "if you do")', () => {
    const s = run([false], ['Test Wizard']);
    expect(s.zones.battlefield.filter((id) => nameOf(s, id) === 'Test Bear').length).toBe(2);
    expect(life(s, 'p1')).toBe(20);
  });
  it('choosing none and exiling (Scryfall ruling 2023-10-13): all creatures are exiled', () => {
    const s = run([true], []);
    expect(s.zones.battlefield.some((id) => /Wizard|Bear/.test(nameOf(s, id)))).toBe(false);
    expect(life(s, 'p1')).toBe(17);
  });
});
