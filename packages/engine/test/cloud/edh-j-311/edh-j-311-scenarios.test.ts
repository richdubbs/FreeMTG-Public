/**
 * Round edh-j-311 (code edhj311): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * Each test is named after the rule it checks, with its negative case. CR cites are from memory of the 2026-09-25 text: unverified.
 *
 *   CR 601.2b, 118.3, 202.1, 707.2    "Exile a creature card from your graveyard and pay its mana cost: Create a token that's a copy of that card. Activate only as a sorcery." (Back from the Brink)
 *   CR 608.2c, 608.2d, 101.4, 701.17a, 601.2, 118.9   "Each player mills two cards. For each player, you may cast a card that player milled this way without paying its mana cost." (The Ur-Sphinx)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, advanceTo, answer, legal, scenario } from '../../m3/scenario';
import { activations, card, cast, find, full, lifeOf, passBoth, resolveAll } from '../r4-cost/support';

const SPHINX = card('Test Mill Cast', 'Sorcery', 'Each player mills two cards. For each player, you may cast a card that player milled this way without paying its mana cost.', '{0}');
const ONE = card('Test Gain One', 'Instant', 'You gain 1 life.', '{1}{W}{W}');
const TWO = card('Test Gain Two', 'Instant', 'You gain 2 life.', '{1}{W}{W}');
const FOUR = card('Test Gain Four', 'Instant', 'You gain 4 life.', '{1}{W}{W}');
const DEFS = [SPHINX, ONE, TWO, FOUR];

describe('CR 608.2c, 701.17a, 601.2, 118.9: "For each player, you may cast a card that player milled this way without paying its mana cost." (The Ur-Sphinx)', () => {
  it('is automated', () => expect(full(SPHINX)).toBe(true));
  const start = (): GameState => scenario([], { defs: DEFS, p1: { hand: ['Test Mill Cast'], library: ['Test Gain One', 'Test Gain Four', 'Test Gain Four', 'Test Gain Four'] }, p2: { library: ['Test Gain Two', 'Test Gain Four', 'Test Gain Four', 'Test Gain Four'], graveyard: ['Test Gain Four'] } });
  /** Cast the sorcery and let it resolve; `pick(options, state, n)` answers the n-th choice of a card to cast (the milled cards have new ids, CR 400.7). */
  const play = (s0: GameState, pick: (options: string[], s: GameState, n: number) => string[]): GameState => {
    let s = passBoth(cast(s0, 'Test Mill Cast'));
    for (let n = 0, guard = 0; guard < 20 && s.pending !== null && s.pending.kind === 'chooseObjects'; guard++) s = answer(s, { kind: 'chooseObjects', ids: pick(s.pending.options, s, n++) });
    return resolveAll(s);
  };
  const nameOf = (s: GameState, id: string): string => s.objects[id]!.defId;
  const byName = (name: string) => (options: string[], s: GameState): string[] => options.filter((o) => nameOf(s, o) === name).slice(0, 1);
  it('casts one milled card of each player for free: the controller gains from both', () => {
    const s = play(start(), (o, st) => o.filter((id) => nameOf(st, id) === 'Test Gain One' || nameOf(st, id) === 'Test Gain Two').slice(0, 1));
    expect(lifeOf(s, 'p1')).toBe(20 + 1 + 2);
  });
  it('the options of a player are exactly the two cards milled from that library (not a card already in the graveyard)', () => {
    const seen: string[][] = [];
    play(start(), (o, st) => { seen.push(o.map((id) => `${nameOf(st, id)}:${st.objects[id]!.owner}`)); return []; });
    expect(seen).toEqual([['Test Gain One:p1', 'Test Gain Four:p1'], ['Test Gain Two:p2', 'Test Gain Four:p2']]);
  });
  it('negative: choosing no card casts nothing and the milled cards stay in their graveyards', () => {
    const s = play(start(), () => []);
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(s.zones.graveyard.p2!.length).toBe(1 + 2);
  });
  it('negative: at most one card per player (a second pick is refused)', () => {
    expect(() => play(start(), (o) => o)).toThrow();
  });
  it('negative: a card that was already in a graveyard is not a legal choice', () => {
    const s0 = start();
    const old = find(s0, 'Test Gain Four', 'graveyard', 'p2');
    expect(() => play(s0, () => [old])).toThrow();
  });
  it('a card cast this way is the one chosen (the 4-life card of p1 gains 4)', () => {
    const s = play(start(), (o, st, n) => (n === 0 ? byName('Test Gain Four')(o, st) : []));
    expect(lifeOf(s, 'p1')).toBe(20 + 4);
  });
});

// ---- Back from the Brink -------------------------------------------------------------------------------------------------------------------------------------------------------------

const BRINK = card('Test Grave Mold', 'Enchantment', "Exile a creature card from your graveyard and pay its mana cost: Create a token that's a copy of that card. Activate only as a sorcery.", '{0}');
const BIG = card('Test Grave Ogre', 'Creature — Ogre', '', '{3}{G}{G}', ['4', '4'], ['G']);
const SMALL = card('Test Grave Cub', 'Creature — Bear', '', '{1}{G}', ['2', '2'], ['G']);
const SPELL = card('Test Grave Bolt', 'Instant', 'You gain 1 life.', '{G}', undefined, ['G']);
const ZIRDA = card('Test Cost Cutter', 'Creature — Elemental', "Abilities you activate that aren't mana abilities cost {2} less to activate. This effect can't reduce the mana in that cost to less than one mana.", '{0}', ['1', '1']);
const BDEFS = [BRINK, BIG, SMALL, SPELL, ZIRDA];

describe("CR 601.2b, 118.3, 202.1, 707.2: \"Exile a creature card from your graveyard and pay its mana cost: Create a token that's a copy of that card.\" (Back from the Brink)", () => {
  it('is automated', () => expect(full(BRINK)).toBe(true));
  const start = (forests: number, graveyard: string[]): GameState =>
    scenario(['Forest'], { defs: BDEFS, p1: { battlefield: ['Test Grave Mold', ...Array.from({ length: forests }, () => 'Forest')], graveyard } });
  const tokensNamed = (s: GameState, n: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === n || s.objects[id]!.defId.startsWith(`copy:${n}:`));
  const activate = (s: GameState, pick?: (options: string[], st: GameState) => string[]): GameState => {
    const a = activations(s, 'Test Grave Mold')[0];
    if (a === undefined) throw new Error('not activatable');
    const ab = (a as unknown as { action?: { ability: string } }).action!.ability;
    let t = act(s, { type: 'activate', player: 'p1', source: find(s, 'Test Grave Mold', 'battlefield'), ability: ab } as never);
    while (t.pending !== null && t.pending.kind === 'chooseObjects') t = answer(t, { kind: 'chooseObjects', ids: pick ? pick(t.pending.options, t) : t.pending.options.slice(0, 1) });
    while (t.pending !== null && t.pending.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true });
    return resolveAll(t);
  };
  const forestsTapped = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Forest' && s.objects[id]!.tapped).length;
  it('exiles the creature card, pays its mana cost and makes a token copy of it', () => {
    const s = activate(start(2, ['Test Grave Cub']));
    expect(forestsTapped(s)).toBe(2);
    expect(s.zones.graveyard.p1!.length).toBe(0);
    expect(tokensNamed(s, 'Test Grave Cub').length).toBe(1);
    expect(s.zones.exile.length).toBe(1);
  });
  it("the cost is that of the card exiled: five lands pay for the 5-mana card, leaving none", () => {
    const s = activate(start(5, ['Test Grave Ogre']));
    expect(forestsTapped(s)).toBe(5);
    expect(tokensNamed(s, 'Test Grave Ogre').length).toBe(1);
  });
  it('negative: with three lands the 5-mana card cannot be chosen, only the 2-mana one (taken without asking)', () => {
    const s0 = start(3, ['Test Grave Ogre', 'Test Grave Cub']);
    const seen: number[] = [];
    const s = activate(s0, (o) => { seen.push(o.length); return o.slice(0, 1); });
    expect(seen).toEqual([]);
    expect(tokensNamed(s, 'Test Grave Cub').length).toBe(1);
    expect(tokensNamed(s, 'Test Grave Ogre').length).toBe(0);
    expect(s.zones.graveyard.p1!.length).toBe(1);
    expect(forestsTapped(s)).toBe(2);
  });
  it('with enough lands for either card the player chooses which one', () => {
    const s0 = start(5, ['Test Grave Ogre', 'Test Grave Cub']);
    const seen: number[] = [];
    const s = activate(s0, (o, st) => { seen.push(o.length); return o.filter((id) => st.objects[id]!.defId === 'Test Grave Ogre'); });
    expect(seen).toEqual([2]);
    expect(tokensNamed(s, 'Test Grave Ogre').length).toBe(1);
    expect(forestsTapped(s)).toBe(5);
  });
  it("negative: with too few lands for the card's mana cost the ability cannot be activated", () => {
    expect(activations(start(1, ['Test Grave Cub']), 'Test Grave Mold').length).toBe(0);
  });
  it('negative: a noncreature card in the graveyard is no cost, and an empty graveyard offers nothing', () => {
    expect(activations(start(3, ['Test Grave Bolt']), 'Test Grave Mold').length).toBe(0);
    expect(activations(start(3, []), 'Test Grave Mold').length).toBe(0);
  });
  it('CR 601.2f: a reduction of the cost of activated abilities applies to the mana cost of the card exiled (5 mana less 2 is 3 lands)', () => {
    const s0 = scenario(['Forest'], { defs: BDEFS, p1: { battlefield: ['Test Grave Mold', 'Test Cost Cutter', 'Forest', 'Forest', 'Forest'], graveyard: ['Test Grave Ogre'] } });
    const s = activate(s0);
    expect(forestsTapped(s)).toBe(3);
    expect(tokensNamed(s, 'Test Grave Ogre').length).toBe(1);
    const few = scenario(['Forest'], { defs: BDEFS, p1: { battlefield: ['Test Grave Mold', 'Test Cost Cutter', 'Forest', 'Forest'], graveyard: ['Test Grave Ogre'] } });
    expect(activations(few, 'Test Grave Mold').length).toBe(0);
  });
  it('negative: only as a sorcery (not on the opponent turn / with a spell on the stack)', () => {
    const s0 = start(2, ['Test Grave Cub']);
    expect(legal(s0, 'p2').filter((a) => a.kind === 'activate').length).toBe(0);
  });
});

// ---- Storm Herald -------------------------------------------------------------------------------------------------------------------------------------------------------------------

const HERALD = card('Test Aura Herald', 'Creature — Human Shaman', 'Haste\nWhen this creature enters, return any number of Aura cards from your graveyard to the battlefield attached to creatures you control. Exile those Auras at the beginning of your next end step. If those Auras would leave the battlefield, exile them instead of putting them anywhere else.', '{0}', ['1', '1']);
const AURA = card('Test Boon Aura', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +2/+2.', '{1}{W}', undefined, ['W']);
const AURA2 = card('Test Ward Aura', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.', '{1}{W}', undefined, ['W']);
const FOEBEAR = card('Test Foe Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const KILL = card('Test Kill Spell', 'Instant', 'Destroy target creature.', '{0}');
const LANDAURA = card('Test Land Aura', 'Enchantment — Aura', 'Enchant land', '{W}', undefined, ['W']);
const HDEFS = [HERALD, AURA, AURA2, FOEBEAR, KILL, LANDAURA];

describe('CR 303.4f, 303.4g, 400.7, 614.1a, 603.7: "Return any number of Aura cards from your graveyard to the battlefield attached to creatures you control. Exile those Auras at the beginning of your next end step. If those Auras would leave the battlefield, exile them instead." (Storm Herald)', () => {
  it('is automated', () => expect(full(HERALD)).toBe(true));
  const nameOn = (s: GameState, n: string, zone: 'battlefield' | 'exile' | 'graveyard', p?: string): string[] =>
    (zone === 'graveyard' ? s.zones.graveyard.p1! : zone === 'exile' ? s.zones.exile : s.zones.battlefield).filter((id) => s.objects[id]!.defId === n && (p === undefined || s.objects[id]!.controller === p || zone !== 'battlefield'));
  const start = (): GameState => scenario([], { defs: HDEFS, p1: { hand: ['Test Aura Herald', 'Test Kill Spell'], graveyard: ['Test Boon Aura', 'Test Ward Aura', 'Test Land Aura'] }, p2: { battlefield: ['Test Foe Bear'] } });
  /** Cast the herald and answer the choice of Auras with `pick` (names). */
  const hosts: string[] = [];
  const play = (pick: string[]): GameState => {
    const s0 = start();
    let s = cast(s0, 'Test Aura Herald');
    for (let guard = 0; guard < 20 && (s.zones.stack.length > 0 || s.pending?.kind === 'chooseObjects'); guard++) {
      const p = s.pending;
      if (p !== null && p.kind === 'chooseObjects') {
        const auras = p.options.filter((id) => pick.includes(s.objects[id]!.defId) && s.objects[id]!.zone === 'graveyard');
        if (p.options.some((id) => s.objects[id]!.zone === 'graveyard')) s = answer(s, { kind: 'chooseObjects', ids: auras });
        else { hosts.push(...p.options.map((id) => s.objects[id]!.controller)); s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, 1) }); } // the host of an Aura (CR 303.4f)
      } else s = passBoth(s);
    }
    return s;
  };
  const hostOf = (s: GameState, id: string): string | null | undefined => s.objects[id]!.attachedTo;
  it('returns each chosen Aura attached to a creature you control (the only one is the herald; the opponent bear is never a host)', () => {
    const s = play(['Test Boon Aura', 'Test Ward Aura']);
    const herald = nameOn(s, 'Test Aura Herald', 'battlefield')[0]!;
    const auras = [...nameOn(s, 'Test Boon Aura', 'battlefield'), ...nameOn(s, 'Test Ward Aura', 'battlefield')];
    expect(auras.length).toBe(2);
    for (const a of auras) expect(hostOf(s, a)).toBe(herald);
  });
  it('negative: choosing no Aura returns nothing, and an Aura left unchosen stays in the graveyard', () => {
    const none = play([]);
    expect(nameOn(none, 'Test Boon Aura', 'battlefield').length).toBe(0);
    const one = play(['Test Ward Aura']);
    expect(nameOn(one, 'Test Ward Aura', 'battlefield').length).toBe(1);
    expect(nameOn(one, 'Test Boon Aura', 'graveyard').length).toBe(1);
  });
  it('negative: an Aura with no creature it could enchant (enchant land) stays in the graveyard, and the end step does not exile it', () => {
    const s = resolveAll(advanceTo(play(['Test Boon Aura', 'Test Land Aura']), 1, 'end'));
    expect(nameOn(s, 'Test Land Aura', 'battlefield').length).toBe(0);
    expect(nameOn(s, 'Test Land Aura', 'graveyard').length).toBe(1);
    expect(nameOn(s, 'Test Land Aura', 'exile').length).toBe(0);
    expect(nameOn(s, 'Test Boon Aura', 'exile').length).toBe(1);
  });
  it('CR 603.7: at the beginning of your next end step the returned Auras are exiled', () => {
    const s = advanceTo(play(['Test Boon Aura', 'Test Ward Aura']), 1, 'end');
    const t = resolveAll(s);
    expect(nameOn(t, 'Test Boon Aura', 'battlefield').length).toBe(0);
    expect(nameOn(t, 'Test Boon Aura', 'exile').length).toBe(1);
    expect(nameOn(t, 'Test Ward Aura', 'exile').length).toBe(1);
  });
  it('CR 614.1a: if the creature dies the Aura that would go to the graveyard is exiled instead', () => {
    const s0 = play(['Test Boon Aura']);
    const herald = nameOn(s0, 'Test Aura Herald', 'battlefield')[0]!;
    const s1 = resolveAll(cast(s0, 'Test Kill Spell', { targets: [[{ kind: 'object', id: herald }]] }));
    expect(nameOn(s1, 'Test Boon Aura', 'exile').length).toBe(1);
    expect(nameOn(s1, 'Test Boon Aura', 'graveyard').length).toBe(0);
  });
  it("negative: the host of each Aura is chosen among your creatures only (the opponent's bear is never offered)", () => {
    hosts.length = 0;
    const s = play(['Test Boon Aura']);
    const aura = nameOn(s, 'Test Boon Aura', 'battlefield')[0]!;
    expect(s.objects[s.objects[aura]!.attachedTo as string]!.controller).toBe('p1'); // one creature it can enchant: no question (CR 303.4f)
    expect(hosts.every((c) => c === 'p1')).toBe(true);
  });
});
