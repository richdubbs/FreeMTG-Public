/**
 * Commander lane E, round edh-e-156 (code edhe156), concept "chosen-color land mana": a land tapped for mana produces mana of a color its controller chooses
 * (CR 106.12, 614.1a, 106.1b), played with synthetic cards (invented names, the printed wordings), compiled by the default compiler, in four-player games.
 *
 *   Pulse of Llanowar  "If a basic land you control is tapped for mana, it produces mana of a color of your choice instead of any other type."
 *   Harvest Mage       "Until end of turn, if you tap a land for mana, it produces one mana of a color of your choice instead of any other type and amount."
 *   Hall of Gemstone   "At the beginning of each player's upkeep, that player chooses a color. Until end of turn, lands tapped for mana produce mana of the chosen color instead of any other color."
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities } from '../../../src/rules/abilities';
import { applyAction, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act as mact, answer as manswer, mpScenario, pass as mpass } from '../../m12/rules/helpers';
import { card, full } from '../cmd3/helpers';
import { Game } from '../../../src/core/game';
import { activateManaAbility } from '../../../src/rules/mana';
import { run } from './helpers';

const bf = (s: GameState, defId: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && (p === undefined || s.objects[id]!.controller === p));
const poolOf = (s: GameState, p: PlayerId = 'p1'): string => s.players.find((x) => x.id === p)!.manaPool.map((u) => u.type).sort().join('');
const tap = (s0: GameState, name: string, p: PlayerId = 'p1', opts?: { color?: string; colors?: string[] }): GameState => {
  const id = bf(s0, name, p)[0]!;
  const g = new Game(structuredClone(s0));
  activateManaAbility(g, p, id, activatedAbilities(g.s, g.s.objects[id]!).find((a) => a.def.kind === 'activated')!.key, opts as never);
  return g.s;
};
const blocked = (s: GameState, name: string): boolean => {
  const id = s.zones.hand['p1']!.find((i) => s.objects[i]!.defId === name)!;
  const r = applyAction(s, { type: 'cast', player: 'p1', card: id });
  return r.error !== undefined || (r.state.pending?.kind === 'payCost' && (r.state.pending as unknown as { autoPayable?: boolean }).autoPayable === false);
};

const PULSE = card('Test Verdant Pulse', 'Enchantment', 'If a basic land you control is tapped for mana, it produces mana of a color of your choice instead of any other type.', undefined, '{3}{G}');
const MAGE = card('Test Harvest Sprite', 'Creature — Human Spellshaper', '{G}, {T}, Discard a card: Until end of turn, if you tap a land for mana, it produces one mana of a color of your choice instead of any other type and amount.', ['1', '1'], '{1}{G}');
const HALL = card('Test Hall of Colors', 'World Enchantment', 'At the beginning of each player\'s upkeep, that player chooses a color. Until end of turn, lands tapped for mana produce mana of the chosen color instead of any other color.', undefined, '{2}{G}');
const TEMPLE = card('Test Twin Temple', 'Land', '{T}: Add {C}{C}.');
const WASTES = card('Test Barren Flat', 'Basic Land', '{T}: Add {C}.');
const ROCK = card('Test Green Stone', 'Artifact', '{T}: Add {G}.', undefined, '{1}');
const RED = card('Test Red Imp', 'Creature — Imp', '', ['1', '1'], '{R}');
const REDRED = card('Test Red Twin', 'Creature — Imp', '', ['2', '2'], '{R}{R}');
const BLUE = card('Test Blue Fish', 'Creature — Fish', '', ['1', '1'], '{U}');
const DOUBLER = card('Test Echo Basin', 'Enchantment', 'If you tap a permanent for mana, it produces twice as much of that mana instead.', undefined, '{4}{G}');
const DOUBLE = card('Test Twin Grove', 'Basic Land — Forest', '{T}: Add {G}{G}.');
const CTEMPLE = card('Test Twin Temple2', 'Land', '{T}: Add {C}{C}.');
const defs = [DOUBLE, CTEMPLE, PULSE, MAGE, HALL, TEMPLE, WASTES, ROCK, RED, REDRED, BLUE, DOUBLER];

describe('edh-e-156: compile full', () => {
  it('Pulse, Mage and Hall compile fully automated', () => { for (const d of [PULSE, MAGE, HALL]) expect(full(d), d.name).toBe(true); });
});

describe('edh-e-156: Pulse of Llanowar (CR 106.12, 614.1a, 106.1b)', () => {
  it('a basic land you control produces mana of the color you choose, the amount unchanged', () => {
    const s0 = mpScenario({ defs, cards: ['Forest'], zones: { p1: { battlefield: ['Test Verdant Pulse', 'Forest', 'Test Barren Flat'] } } });
    expect(poolOf(tap(s0, 'Forest', 'p1', { color: 'R' }))).toBe('R');
    expect(poolOf(tap(s0, 'Forest', 'p1', { color: 'U' }))).toBe('U');
    expect(poolOf(tap(s0, 'Test Barren Flat', 'p1', { color: 'W' }))).toBe('W'); // a colorless basic land: "instead of any other type"
  });
  it('negative: a nonbasic land, a nonland source and an opponent\'s basic land are unchanged', () => {
    const s0 = mpScenario({ defs, cards: ['Forest'], zones: { p1: { battlefield: ['Test Verdant Pulse', 'Test Twin Temple', 'Test Green Stone'] }, p2: { battlefield: ['Forest'] } } });
    expect(poolOf(tap(s0, 'Test Twin Temple'))).toBe('CC');
    expect(poolOf(tap(s0, 'Test Green Stone'))).toBe('G');
    const opp = bf(s0, 'Forest', 'p2')[0]!;
    const g = new Game(structuredClone(s0));
    activateManaAbility(g, 'p2', opp, activatedAbilities(g.s, g.s.objects[opp]!)[0]!.key);
    expect(poolOf(g.s, 'p2')).toBe('G');
  });
  it('negative: without the enchantment a Forest makes {G} whatever color is asked for', () => {
    const s0 = mpScenario({ defs, cards: ['Forest'], zones: { p1: { battlefield: ['Forest'] } } });
    expect(poolOf(tap(s0, 'Forest'))).toBe('G');
    expect(poolOf(tap(s0, 'Forest', 'p1', { color: 'R' }))).toBe('G');
  });
  it('CR 601.2g: the automatic payment plans a Forest as any color: a {R} spell and a {U} spell are castable, two {R} from one Forest are not', () => {
    const s0 = mpScenario({ defs, cards: ['Forest'], zones: { p1: { battlefield: ['Test Verdant Pulse', 'Forest'], hand: ['Test Red Imp', 'Test Red Twin', 'Test Blue Fish'] } } });
    for (const n of ['Test Red Imp', 'Test Blue Fish']) {
      const id = s0.zones.hand['p1']!.find((i) => s0.objects[i]!.defId === n)!;
      const s = run(mact(s0, { type: 'cast', player: 'p1', card: id }));
      expect(bf(s, n).length, n).toBe(1);
    }
    expect(blocked(s0, 'Test Red Twin')).toBe(true);
    const plain = mpScenario({ defs, cards: ['Forest'], zones: { p1: { battlefield: ['Forest'], hand: ['Test Red Imp'] } } });
    expect(blocked(plain, 'Test Red Imp')).toBe(true); // without Pulse a Forest can't pay {R}
  });
  it('with a doubler of the mana a land is tapped for, the chosen color comes twice (color changed, amount not, CR 616.1)', () => {
    const s0 = mpScenario({ defs, cards: ['Forest'], zones: { p1: { battlefield: ['Test Verdant Pulse', 'Test Echo Basin', 'Forest'] } } });
    expect(poolOf(tap(s0, 'Forest', 'p1', { color: 'R' }))).toBe('RR');
  });
});

describe('edh-e-156: review fixes', () => {
  it('Pulse ruling 2004-10-04: all the mana of one basic land is ONE chosen color (never two colors from one land)', () => {
    const s0 = mpScenario({ defs, zones: { p1: { battlefield: ['Test Verdant Pulse', 'Test Twin Grove'] } } });
    expect(poolOf(tap(s0, 'Test Twin Grove', 'p1', { colors: ['R', 'U'] }))).toBe('RR');
  });
  it('Hall of Gemstone ruling 2016-08-23: colorless mana is not affected (a {C}{C} land still makes {C}{C}; a colored land makes the chosen color)', () => {
    const s0 = mpScenario({ defs, cards: ['Forest'], zones: { p1: { battlefield: ['Test Hall of Colors', 'Forest', 'Test Twin Temple2'] } } });
    let c: GameState = s0;
    for (let i = 0; i < 80 && c.pending?.kind !== 'chooseColor'; i++) c = mpass(c);
    let s = manswer(c, { kind: 'chooseColor', color: 'R' } as never);
    s = run(s, { until: (x) => x.turn.step === 'main1' && x.turn.activePlayer === 'p2' });
    expect(poolOf(tap(s, 'Forest', 'p1'))).toBe('R');
    expect(poolOf(tap(s, 'Test Twin Temple2', 'p1'))).toBe('CC');
  });
});

describe('edh-e-156: Harvest Mage (CR 106.12, 614.1a, 106.1b, 611.2a)', () => {
  const resolveMage = (s0: GameState): GameState => {
    const mage = bf(s0, 'Test Harvest Sprite')[0]!;
    const ab = activatedAbilities(s0, s0.objects[mage]!).find((a) => a.def.kind === 'activated' && !a.def.isMana)!;
    return run(mact(s0, { type: 'activate', player: 'p1', source: mage, ability: ab.key } as never));
  };
  const base = (): GameState => mpScenario({ defs, cards: ['Forest', 'Mountain'], zones: { p1: { battlefield: ['Test Harvest Sprite', 'Forest', 'Test Twin Temple', 'Mountain'], hand: ['Test Blue Fish'] } } });
  it('until end of turn each land you tap makes ONE mana of the color you choose, whatever it would make', () => {
    const s = resolveMage(base());
    expect(s.zones.graveyard['p1']!.length).toBe(1); // the discarded card
    expect(poolOf(tap(s, 'Test Twin Temple', 'p1', { color: 'U' }))).toBe('U'); // {C}{C} becomes one {U}
    expect(poolOf(tap(s, 'Mountain', 'p1', { color: 'G' }))).toBe('G');
  });
  it('CR 601.2g: the planner uses it: a {U} spell is castable with a Mountain while it lasts, and not before', () => {
    const s0 = mpScenario({ defs, cards: ['Forest', 'Mountain'], zones: { p1: { battlefield: ['Test Harvest Sprite', 'Forest', 'Mountain'], hand: ['Test Blue Fish', 'Test Blue Fish'] } } });
    expect(blocked(s0, 'Test Blue Fish')).toBe(true);
    const s = resolveMage(s0);
    expect(s.zones.graveyard['p1']!.length).toBe(1); // discarded to the Mage's cost
    expect(blocked(s, 'Test Blue Fish')).toBe(false);
  });
  it('negative: before the ability (and for an opponent\'s lands) lands are unchanged', () => {
    const s0 = base();
    expect(poolOf(tap(s0, 'Test Twin Temple'))).toBe('CC');
    const s = resolveMage(s0);
    const opp = mpScenario({ defs, cards: ['Forest'], zones: { p1: { battlefield: ['Test Harvest Sprite', 'Forest'], hand: ['Test Blue Fish'] }, p2: { battlefield: ['Forest'] } } });
    const s2 = resolveMage(opp);
    const o = bf(s2, 'Forest', 'p2')[0]!;
    const g = new Game(structuredClone(s2));
    activateManaAbility(g, 'p2', o, activatedAbilities(g.s, g.s.objects[o]!)[0]!.key);
    expect(poolOf(g.s, 'p2')).toBe('G');
    expect(s).toBeDefined();
  });
});

describe('edh-e-156: Hall of Gemstone (CR 106.12, 607.2d, 611.2a, 614.1a)', () => {
  const s0 = (): GameState => mpScenario({ defs, cards: ['Forest', 'Mountain'], zones: { p1: { battlefield: ['Test Hall of Colors', 'Forest'] }, p2: { battlefield: ['Mountain'] } } });
  /** Pass until a color is asked; returns that state (the decision's player is checked by the caller). */
  const toChoice = (s: GameState, active: PlayerId): GameState => {
    let x = s;
    for (let i = 0; i < 80 && !(x.pending?.kind === 'chooseColor'); i++) {
      if (x.pending?.kind !== 'priority') throw new Error(`unexpected ${x.pending?.kind}`);
      x = mpass(x);
    }
    expect(x.pending?.kind).toBe('chooseColor');
    expect(x.turn.activePlayer).toBe(active);
    return x;
  };
  it('the active player (not the controller) chooses at the beginning of their upkeep; until end of turn EVERY land produces that color, whoever taps it', () => {
    const c = toChoice(s0(), 'p2');
    expect((c.pending as unknown as { player: PlayerId }).player).toBe('p2');
    let s = manswer(c, { kind: 'chooseColor', color: 'R' } as never);
    s = run(s, { until: (x) => x.turn.step === 'main1' && x.turn.activePlayer === 'p2' });
    expect(s.turn.activePlayer).toBe('p2');
    expect(poolOf(tap(s, 'Forest', 'p1'))).toBe('R'); // p1's Forest, tapped by p1 during p2's turn: still the chosen color
    const opp = bf(s, 'Mountain', 'p2')[0]!;
    const g = new Game(structuredClone(s));
    activateManaAbility(g, 'p2', opp, activatedAbilities(g.s, g.s.objects[opp]!)[0]!.key);
    expect(poolOf(g.s, 'p2')).toBe('R');
  });
  it('a different color chosen gives that color (the choice is read when the effect begins)', () => {
    const c = toChoice(s0(), 'p2');
    let s = manswer(c, { kind: 'chooseColor', color: 'W' } as never);
    s = run(s, { until: (x) => x.turn.step === 'main1' && x.turn.activePlayer === 'p2' });
    expect(poolOf(tap(s, 'Forest', 'p1'))).toBe('W');
  });
  it('negative: the effect ends with the turn (the next upkeep asks again), and before any upkeep a Forest makes {G}', () => {
    expect(poolOf(tap(s0(), 'Forest'))).toBe('G');
    const c = toChoice(s0(), 'p2');
    let s = manswer(c, { kind: 'chooseColor', color: 'R' } as never);
    s = run(s, { until: (x) => x.turn.step === 'main1' && x.turn.activePlayer === 'p2' });
    const c2 = toChoice(s, 'p3'); // p3's upkeep: p3 chooses
    expect((c2.pending as unknown as { player: PlayerId }).player).toBe('p3');
    const s2 = manswer(c2, { kind: 'chooseColor', color: 'U' } as never);
    const s3 = run(s2, { until: (x) => x.turn.step === 'main1' && x.turn.activePlayer === 'p3' });
    expect(poolOf(tap(s3, 'Forest', 'p1'))).toBe('U'); // the new turn's color, not the earlier R
  });
});
