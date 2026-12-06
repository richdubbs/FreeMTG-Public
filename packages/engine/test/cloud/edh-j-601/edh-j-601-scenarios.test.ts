/**
 * Round edh-j-601: Booby Trap, played through the engine with synthetic cards (the printed wording), compiled by the game's default compiler, in a 4-player game.
 *
 *   CR 614.12a, 607.2d, 201.3  "As this artifact enters, choose an opponent and a card name other than a basic land card name."
 *   CR 701.20a, 121.2          "The chosen player reveals each card they draw."
 *   CR 603.2, 701.21a, 120.3   "When the chosen player draws a card with the chosen name, sacrifice this artifact. If you do, this artifact deals 10 damage to that player."
 *                              (rulings: only the chosen player's draws count; the sacrifice is not optional; the damage is dealt only if it was sacrificed)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type PlayerId } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { lifeOf, mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [] } as never);
}
const TRAP = card('Test Snare', 'Artifact', 'As this artifact enters, choose an opponent and a card name other than a basic land card name.\nThe chosen player reveals each card they draw.\nWhen the chosen player draws a card with the chosen name, sacrifice this artifact. If you do, this artifact deals 10 damage to that player.');
const BAIT = card('Test Bait', 'Instant', '');
const OTHER = card('Test Other', 'Instant', '');
const GUST = card('Test Gust', 'Sorcery', 'Each player draws a card.');
const defs = [TRAP, BAIT, OTHER, GUST];

function drive(s0: GameState, opponent: PlayerId, name: string): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseOption') {
      const opts = (p as unknown as { options: { id: string }[] }).options;
      s = answer(s, { kind: 'chooseOption', ids: [opts.find((o) => o.id === opponent)?.id ?? opts[0]!.id] });
    } else if (p.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = act(s, { type: 'pass', player: p.player }); }
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
const bf = (s: GameState, name: string): string[] => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === name);
const handNames = (s: GameState, p: PlayerId): string[] => s.zones.hand[p]!.map((id) => s.defs[s.objects[id]!.defId]!.name);

/** p1 casts the Snare naming `name` against `opponent`; `tops` are the top cards of each library. */
function setup(opponent: PlayerId, name: string, tops: Partial<Record<PlayerId, string>>): GameState {
  const s0 = mpScenario({ defs, zones: {
    p1: { hand: ['Test Snare', 'Test Gust', 'Test Gust'], library: tops.p1 ? [tops.p1] : [] },
    p2: { library: tops.p2 ? [tops.p2] : [] },
    p3: { library: tops.p3 ? [tops.p3] : [] },
    p4: { library: tops.p4 ? [tops.p4] : [] },
  } });
  return drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Snare', 'hand', 'p1') }), opponent, name);
}
const gust = (s: GameState): GameState => drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Gust', 'hand', 'p1') }), 'p2', 'Test Bait');

describe('Booby Trap: the abilities are automated', () => {
  it('compiles full as a replacement that chooses, a reveal rule and a draw trigger', () => {
    expect(TRAP.automation.level).toBe('full');
    const abs = TRAP.faces[0]!.abilities as unknown as { kind: string }[];
    expect(abs.map((a) => a.kind)).toEqual(['static', 'static', 'triggered']);
  });
});

describe('Booby Trap: "When the chosen player draws a card with the chosen name"', () => {
  it('the chosen opponent draws the named card: it is sacrificed and deals 10 damage to that player only', () => {
    const s1 = setup('p2', 'Test Bait', { p2: 'Test Bait' });
    expect(bf(s1, 'Test Snare')).toHaveLength(1);
    const before = [lifeOf(s1, 'p1'), lifeOf(s1, 'p2'), lifeOf(s1, 'p3'), lifeOf(s1, 'p4')];
    const s = gust(s1);
    expect(bf(s, 'Test Snare')).toHaveLength(0);
    expect(s.zones.graveyard.p1!.map((id) => s.defs[s.objects[id]!.defId]!.name)).toContain('Test Snare');
    expect(lifeOf(s, 'p2')).toBe(before[1]! - 10);
    expect(lifeOf(s, 'p1')).toBe(before[0]);
    expect(lifeOf(s, 'p3')).toBe(before[2]);
    expect(lifeOf(s, 'p4')).toBe(before[3]);
  });

  it('works against any opponent chosen, not only the first: the chosen player is the one who is hit', () => {
    const s1 = setup('p3', 'Test Bait', { p3: 'Test Bait', p2: 'Test Bait' });
    const s = gust(s1);
    expect(bf(s, 'Test Snare')).toHaveLength(0);
    expect(lifeOf(s, 'p3')).toBe(lifeOf(s1, 'p3') - 10);
    expect(lifeOf(s, 'p2')).toBe(lifeOf(s1, 'p2'));
  });

  it('negative: the chosen player draws a card with another name: nothing happens', () => {
    const s1 = setup('p2', 'Test Bait', { p2: 'Test Other' });
    const s = gust(s1);
    expect(bf(s, 'Test Snare')).toHaveLength(1);
    expect(lifeOf(s, 'p2')).toBe(lifeOf(s1, 'p2'));
  });

  it('negative: a player who was not chosen draws the named card: nothing happens (an opponent, and its controller)', () => {
    const s1 = setup('p2', 'Test Bait', { p1: 'Test Bait', p3: 'Test Bait', p4: 'Test Bait', p2: 'Test Other' });
    const s = gust(s1);
    expect(bf(s, 'Test Snare')).toHaveLength(1);
    for (const p of ['p1', 'p2', 'p3', 'p4'] as PlayerId[]) expect(lifeOf(s, p)).toBe(lifeOf(s1, p));
  });

  it('negative: the chosen player puts the named card into hand some way other than drawing: no trigger (the card is not drawn)', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Snare'] }, p2: { graveyard: ['Test Bait'] } } });
    const s1 = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Snare', 'hand', 'p1') }), 'p2', 'Test Bait');
    expect(bf(s1, 'Test Snare')).toHaveLength(1);
    // the card moves from the graveyard to the hand without a draw
    const id = find(s1, 'Test Bait', 'graveyard', 'p2');
    const s = structuredClone(s1);
    s.zones.graveyard.p2 = s.zones.graveyard.p2!.filter((x) => x !== id);
    s.zones.hand.p2!.push(id);
    s.objects[id]!.zone = 'hand';
    expect(bf(s, 'Test Snare')).toHaveLength(1);
    expect(lifeOf(s, 'p2')).toBe(lifeOf(s1, 'p2'));
  });

  it('several draw triggers of one source for one multi-card draw need no ordering decision (CR 603.3b)', () => {
    const GAIN = card('Test Gain', 'Artifact', 'Whenever you draw a card, you gain 1 life.');
    const TWO = card('Test Two', 'Sorcery', 'Draw two cards.');
    const s0 = mpScenario({ defs: [GAIN, TWO], zones: { p1: { hand: ['Test Two'], battlefield: ['Test Gain'] } } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Two', 'hand', 'p1') });
    for (let g = 0; g < 20 && s.pending; g++) {
      expect(s.pending.kind).not.toBe('order');
      if (s.pending.kind === 'priority') { if (s.zones.stack.length === 0) break; s = act(s, { type: 'pass', player: s.pending.player }); } else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true }); else break;
    }
    expect(lifeOf(s, 'p1')).toBe(lifeOf(s0, 'p1') + 2);
  });

  it('a name that is not the card drawn is never hit: choosing the other name spares the bait', () => {
    const s1 = setup('p2', 'Test Other', { p2: 'Test Bait' });
    const s = gust(s1);
    expect(bf(s, 'Test Snare')).toHaveLength(1);
    expect(lifeOf(s, 'p2')).toBe(lifeOf(s1, 'p2'));
  });
});

describe('Booby Trap: "The chosen player reveals each card they draw"', () => {
  it('every card the chosen player draws is shown to the other players, whatever it is; the others\' draws are not', () => {
    const s1 = setup('p2', 'Test Bait', { p2: 'Test Other', p3: 'Test Other' });
    const s = gust(s1);
    const drawn = (p: PlayerId): string[] => s.zones.hand[p]!.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Other');
    const p2Card = s.objects[drawn('p2')[0]!]!;
    expect([...(p2Card.revealedTo ?? [])].sort()).toEqual(['p1', 'p3', 'p4']);
    expect(handNames(s, 'p2')).toContain('Test Other');
    const p3Card = s.objects[drawn('p3')[0]!]!;
    expect(p3Card.revealedTo ?? []).toEqual([]);
  });

  it('with the Snare gone the chosen player\'s later draws are hidden again (the rule goes with the permanent)', () => {
    const s1 = setup('p2', 'Test Bait', { p2: 'Test Bait' });
    const s2 = gust(s1); // the Snare is sacrificed
    expect(bf(s2, 'Test Snare')).toHaveLength(0);
    const known = new Set(s2.zones.hand.p2!);
    const s = gust(s2);
    const fresh = s.zones.hand.p2!.filter((id) => !known.has(id));
    expect(fresh).toHaveLength(1);
    expect(s.objects[fresh[0]!]!.revealedTo ?? []).toEqual([]);
  });
});
