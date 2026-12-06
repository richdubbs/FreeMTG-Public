/**
 * Commander EDHREC top 30,000, round edh-j-320: the round's readings played through the engine with synthetic cards (invented names, design 6.10). CR cites from memory (unverified).
 *
 *   CR 614.1a, 614.6, 701.20a, 118.3   "If a player would draw a card, they reveal it instead. Then any other player may pay 2 life. If a player does, put that card into its owner's graveyard. Otherwise, that player draws a card." (Zur's Weirding)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { activate, cast, target } from '../../m5/cr-examples/helpers';
import { advanceTo, castAuto, legal, passBoth, scenario as scn } from '../../m3/scenario';
import { card, full, settle } from '../cmd3/helpers';

describe("Zur's Weirding: a draw is revealed and any other player may pay life to bin it", () => {
  const WEIRD = card('Test Prying Eyes', 'Enchantment', 'If a player would draw a card, they reveal it instead. Then any other player may pay 2 life. If a player does, put that card into its owner\'s graveyard. Otherwise, that player draws a card.');
  const game = (): GameState => scn(['Island'], { defs: [WEIRD], p1: { battlefield: ['Test Prying Eyes'] } });
  const hand = (s: GameState, p: string): number => s.zones.hand[p]!.length;
  const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
  const yard = (s: GameState, p: string): number => s.zones.graveyard[p]!.length;
  const toDraw = (s0: GameState, yes: boolean): GameState => {
    let s = advanceTo(s0, 2, 'draw');
    for (let g = 0; g < 10 && s.pending && s.pending.kind !== 'priority'; g++) s = settle(s, { yes });
    return s;
  };
  it('is full', () => expect(full(WEIRD)).toBe(true));
  it('the other player pays 2 life: the drawing player\'s card goes to their graveyard and is not drawn', () => {
    const s0 = game();
    const s = toDraw(s0, true);
    expect(hand(s, 'p2')).toBe(hand(s0, 'p2'));
    expect(yard(s, 'p2')).toBe(yard(s0, 'p2') + 1);
    expect(life(s, 'p1')).toBe(life(s0, 'p1') - 2);
  });
  it('negative: nobody pays, so the card is drawn and no life is lost', () => {
    const s0 = game();
    const s = toDraw(s0, false);
    expect(hand(s, 'p2')).toBe(hand(s0, 'p2') + 1);
    expect(yard(s, 'p2')).toBe(yard(s0, 'p2'));
    expect(life(s, 'p1')).toBe(life(s0, 'p1'));
  });
});

describe('Shared Fate: a draw exiles the top card of an opponent\'s library face down; its exiler, not its owner, may play it (CR 614.1a, 406.3, 607.2a)', () => {
  const FATE = card('Test Borrowed Hours', 'Enchantment', 'If a player would draw a card, that player exiles the top card of one of their opponents\' libraries face down instead.\nEach player may look at cards they exiled with this enchantment, and they may play lands and cast spells from among those cards.');
  const game = (): GameState => scn(['Island'], { defs: [FATE], p1: { battlefield: ['Test Borrowed Hours'], library: ['Island', 'Island'] } });
  const exiled = (s: GameState): string[] => s.zones.exile.map((x) => s.objects[x]!.id);
  const canPlay = (s: GameState, p: string, id: string): boolean => legal(s, p).some((a) => (a.kind === 'playLand' || a.kind === 'cast') && (a as { object?: string; card?: string }).object === id || (a as { card?: string }).card === id);
  it('is full', () => expect(full(FATE)).toBe(true));
  it('p2\'s draw exiles p1\'s top card face down instead; p2 (the exiler) may play it as a land, p1 (its owner) may not', () => {
    const s0 = game();
    const s1 = advanceTo(s0, 2, 'main1');
    const id = exiled(s1)[0]!;
    expect(exiled(s1).length).toBe(1);
    expect(s1.objects[id]!.faceDown).toBe(true);
    expect(s1.objects[id]!.owner).toBe('p1');
    expect(s1.zones.hand['p2']!.length).toBe(s0.zones.hand['p2']!.length); // nothing was drawn
    expect(s1.zones.library['p1']!.length).toBe(s0.zones.library['p1']!.length - 1);
    expect(canPlay(s1, 'p2', id)).toBe(true);
    expect(canPlay(s1, 'p1', id)).toBe(false);
  });
});

describe('Melira, the Living Cure: one poison counter instead, and no more this turn (CR 614.1a, 122.1f, 614.17)', () => {
  const MEL = card('Test Quiet Healer', 'Legendary Creature — Human Druid', 'If you would get one or more poison counters, instead you get one poison counter and you can\'t get additional poison counters this turn.', ['2', '2']);
  const BITE = card('Test Toxic Sip', 'Sorcery', 'You get three poison counters.');
  const poison = (s: GameState): number => s.players.find((x) => x.id === 'p1')!.poison;
  const sip = (s: GameState): GameState => passBoth(castAuto(s, 'Test Toxic Sip'));
  const game = (withMelira: boolean): GameState => scn(['Island'], { defs: [MEL, BITE], p1: { hand: ['Test Toxic Sip', 'Test Toxic Sip', 'Test Toxic Sip'], ...(withMelira ? { battlefield: ['Test Quiet Healer'] } : {}) } });
  it('is full', () => expect(full(MEL)).toBe(true));
  it('three poison counters become one, and a second gain the same turn gives none; the next turn gives one again', () => {
    let s = sip(game(true));
    expect(poison(s)).toBe(1);
    s = sip(s);
    expect(poison(s)).toBe(1);
    s = advanceTo(s, 3, 'main1');
    s = sip(s);
    expect(poison(s)).toBe(2);
  });
  it('negative: without the creature all three counters are taken', () => {
    expect(poison(sip(game(false)))).toBe(3);
  });
});

describe('Melira, the Living Cure: exile it, and the chosen creature or artifact comes back when it is put into a graveyard this turn (CR 603.7, 400.7)', () => {
  const MEL = card('Test Quiet Healer', 'Legendary Creature — Human Druid', 'If you would get one or more poison counters, instead you get one poison counter and you can\'t get additional poison counters this turn.\nExile this creature: Choose another target creature or artifact. When it\'s put into a graveyard this turn, return that card to the battlefield under its owner\'s control.', ['2', '2']);
  const BEAR = card('Test Plain Bear', 'Creature — Bear', '', ['2', '2']);
  const SMITE = card('Test Smite', 'Instant', 'Destroy target creature.');
  const game = (): GameState => scn(['Island'], { defs: [MEL, BEAR, SMITE], p1: { hand: ['Test Smite', 'Test Smite'], battlefield: ['Test Quiet Healer', 'Test Plain Bear'] } });
  const bears = (s: GameState): string[] => s.zones.battlefield.filter((x) => s.objects[x]!.defId === 'Test Plain Bear');
  it('is full', () => expect(full(MEL)).toBe(true));
  it('the bear destroyed this turn returns to the battlefield; Melira stays exiled', () => {
    let s = game();
    const bear = bears(s)[0]!;
    const healer = s.zones.battlefield.find((x) => s.objects[x]!.defId === 'Test Quiet Healer')!;
    s = activate(s, healer, [target(bear)]);
    s = passBoth(s); // the ability resolves: the delayed trigger is set up
    s = cast(s, 'Test Smite', [target(bears(s)[0]!)]);
    s = passBoth(s);
    for (let g = 0; g < 6 && s.zones.stack.length; g++) s = passBoth(s);
    expect(bears(s).length).toBe(1);
    expect(s.zones.battlefield.some((x) => s.objects[x]!.defId === 'Test Quiet Healer')).toBe(false);
  });
  it('negative: without the ability, a destroyed bear stays in the graveyard', () => {
    let s = game();
    s = cast(s, 'Test Smite', [target(bears(s)[0]!)]);
    s = passBoth(s);
    expect(bears(s).length).toBe(0);
  });
});

describe('Haldan, Avid Arcanist: play lands and cast noncreature spells from among your exiled cards with fetch counters (CR 601.3, 305.1, 609.4b)', () => {
  const HAL = card('Test Fetch Keeper', 'Legendary Creature — Human Wizard', 'You may play lands and cast noncreature spells from among cards you exiled that have fetch counters on them, and you may spend mana as though it were mana of any color to cast those spells.', ['1', '1']);
  const BOLT = card('Test Quick Bolt', 'Instant', 'Test Quick Bolt deals 1 damage to any target.', undefined, '{R}');
  const BEAR = card('Test Plain Bear', 'Creature — Bear', '', ['2', '2']);
  const game = (): GameState => scn(['Island'], { defs: [HAL, BOLT, BEAR], p1: { hand: ['Island', 'Test Quick Bolt', 'Test Plain Bear', 'Test Quick Bolt'], battlefield: ['Test Fetch Keeper', 'Island'] } });
  const exile = (s: GameState, name: string, kind: string | null, n = 0): GameState => {
    const t = structuredClone(s);
    const id = t.zones.hand['p1']!.filter((x) => t.objects[x]!.defId === name)[n]!;
    t.zones.hand['p1'] = t.zones.hand['p1']!.filter((x) => x !== id);
    t.zones.exile.push(id);
    t.objects[id]!.zone = 'exile';
    if (kind) t.objects[id]!.counters = { [kind]: 1 };
    return t;
  };
  const ids = (s: GameState, name: string): string => s.zones.exile.find((x) => s.objects[x]!.defId === name)!;
  const can = (s: GameState, id: string): boolean => legal(s, 'p1').some((a) => (a as { object?: string }).object === id && (a.kind === 'playLand' || a.kind === 'cast'));
  it('is full', () => expect(full(HAL)).toBe(true));
  it('an exiled land and a noncreature spell with a fetch counter can be played from exile; a creature spell cannot', () => {
    let s = exile(exile(exile(game(), 'Island', 'fetch'), 'Test Quick Bolt', 'fetch'), 'Test Plain Bear', 'fetch');
    expect(can(s, ids(s, 'Island'))).toBe(true);
    expect(can(s, ids(s, 'Test Quick Bolt'))).toBe(true); // {R} paid with the Island's blue mana (any color)
    expect(can(s, ids(s, 'Test Plain Bear'))).toBe(false);
  });
  it('negative: without a fetch counter, or with another kind, nothing can be played from exile', () => {
    const s = exile(exile(exile(game(), 'Island', null), 'Test Quick Bolt', 'time'), 'Test Plain Bear', 'fetch');
    expect(can(s, ids(s, 'Island'))).toBe(false);
    expect(can(s, ids(s, 'Test Quick Bolt'))).toBe(false);
  });
  it('negative: a card with a fetch counter that another player owns is not offered', () => {
    const s = exile(game(), 'Island', 'fetch');
    s.objects[ids(s, 'Island')]!.owner = 'p2';
    expect(can(s, ids(s, 'Island'))).toBe(false);
  });
});
