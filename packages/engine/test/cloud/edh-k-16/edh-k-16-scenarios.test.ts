/**
 * edh-k-16 (Commander group E worker K=1): the round's readings played through the engine with synthetic cards (invented names, design 6.10). CR cites from memory: unverified.
 *   CR 607.2a, 606.4, 107.3  "-X: Put a creature card with mana value X exiled with ~ onto the battlefield under your control. That creature is a Horror in addition to its other types."
 *   CR 400.1, 404.1          "-10: Exile all cards from all opponents' hands and graveyards."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, legalActions, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, scenario } from '../../m3/scenario';
import { passUntil } from '../../m4/helpers';
import { full, resolveAll, settle } from '../cmd3/helpers';

const mk = (name: string, type: string, text: string, cost = '{0}', extra: Record<string, unknown> = {}): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...extra } as OracleCard);
const WEAVER = mk('Test Weaver', 'Legendary Planeswalker — Test', "+1: Exile the top two cards of target opponent's library.\n−X: Put a creature card with mana value X exiled with Test Weaver onto the battlefield under your control. That creature is a Horror in addition to its other types.\n−6: Exile all cards from all opponents' hands and graveyards.", '{0}', { loyalty: '7' });
const ONE = mk('Test One', 'Creature — Bear', '', '{1}', { power: '1', toughness: '1' });
const TWO = mk('Test Two', 'Creature — Bear', '', '{2}', { power: '2', toughness: '2' });
const SPELL = mk('Test Spell', 'Sorcery', 'You gain 1 life.');
const DEFS = [WEAVER, ONE, TWO, SPELL];

const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const abilityIndex = (s: GameState, re: RegExp) => legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object !== undefined && nameOf(s, a.object) === 'Test Weaver' && re.test(a.label));

describe('the synthetic planeswalker is automated', () => {
  it('plays fully', () => expect(full(WEAVER), JSON.stringify(WEAVER.automation)).toBe(true));
});

const TARGET = { targets: [{ kind: 'player' as const, id: 'p2' }] };
const ownMain = (s: GameState): boolean => s.turn.activePlayer === 'p1' && s.turn.step === 'main1' && s.pending?.kind === 'priority' && s.turn.number > 1;
const exiledNames = (s: GameState): string[] => s.zones.exile.map((id) => nameOf(s, id)).sort();
const onBattlefield = (s: GameState, name: string): string | undefined => s.zones.battlefield.find((id) => nameOf(s, id) === name);

describe('CR 607.2a, 107.3: -X puts a creature card with mana value X exiled with ~ onto the battlefield, as a Horror', () => {
  /** Turn 1: +1 exiles the top two cards of p2's library (linked); then p1's next turn begins. */
  const afterPlus = (library: string[]): GameState => {
    let s = scenario([], { defs: DEFS, p1: { battlefield: [{ name: 'Test Weaver', counters: { loyalty: 7 } } as never] }, p2: { library } });
    s = resolveAll(settle(act(s, abilityIndex(s, /Exile the top two/i)!.action), TARGET), TARGET);
    expect(exiledNames(s)).toEqual(library.slice(0, 2).sort());
    return passUntil(s, ownMain, 'p1\'s next main phase', 200);
  };
  const minusX = (s: GameState, x: number): GameState => {
    const a = abilityIndex(s, /-X:/)!;
    let t = act(s, a.action);
    // announce X, then the resolution chooses the card
    for (let i = 0; i < 8 && t.pending && t.pending.kind !== 'priority'; i++) {
      const d = t.pending as { kind: string; min?: number; options?: unknown };
      if (d.kind === 'chooseNumber') t = answer(t, { kind: 'chooseNumber', n: x });
      else t = settle(t);
    }
    return t;
  };
  it('X = 2 puts the mana value 2 creature onto the battlefield under your control, as a Horror; the mana value 1 creature stays exiled', () => {
    const s = minusX(afterPlus(['Test One', 'Test Two', 'Test Spell', 'Test Spell']), 2);
    const t = resolveAll(s);
    const two = onBattlefield(t, 'Test Two')!;
    expect(two, 'Test Two is on the battlefield').toBeDefined();
    expect(t.objects[two]!.controller).toBe('p1');
    expect(getChars(t, two)!.subtypes).toContain('Horror');
    expect(getChars(t, two)!.subtypes, 'its other types stay').toContain('Bear');
    expect(exiledNames(t)).toEqual(['Test One']);
  });
  it('X = 3 finds no card of that mana value: nothing enters and both stay exiled', () => {
    const t = resolveAll(minusX(afterPlus(['Test One', 'Test Two', 'Test Spell', 'Test Spell']), 3));
    expect(onBattlefield(t, 'Test One')).toBeUndefined();
    expect(onBattlefield(t, 'Test Two')).toBeUndefined();
    expect(exiledNames(t)).toEqual(['Test One', 'Test Two']);
  });
  it('a card of the right mana value that was not exiled with the planeswalker (in the opponent\'s exile from elsewhere) is not offered', () => {
    let s = scenario([], { defs: DEFS, p1: { battlefield: [{ name: 'Test Weaver', counters: { loyalty: 7 } } as never] }, p2: { exile: ['Test Two'] } });
    s = passUntil(s, (x) => false || x.turn.number >= 1, 'x');
    const t = resolveAll(minusX(s, 2));
    expect(onBattlefield(t, 'Test Two')).toBeUndefined();
  });
});

describe('CR 400.1, 404.1: -6 exiles all cards from all opponents\' hands and graveyards', () => {
  it('exiles the opponent\'s hand and graveyard and nothing of yours', () => {
    const s = scenario([], { defs: DEFS, p1: { battlefield: [{ name: 'Test Weaver', counters: { loyalty: 7 } } as never], hand: ['Test One'], graveyard: ['Test Two'] }, p2: { hand: ['Test One', 'Test Spell'], graveyard: ['Test Two'], library: ['Test Spell'] } });
    const t = resolveAll(act(s, abilityIndex(s, /-6:/)!.action));
    expect(t.zones.hand.p2).toEqual([]);
    expect(t.zones.graveyard.p2).toEqual([]);
    expect(exiledNames(t)).toEqual(['Test One', 'Test Spell', 'Test Two']);
    expect(t.zones.hand.p1!.map((id) => nameOf(t, id))).toEqual(['Test One']);
    expect(t.zones.graveyard.p1!.map((id) => nameOf(t, id))).toEqual(['Test Two']);
    expect(t.zones.library.p2!.length, 'the library is untouched').toBe(s.zones.library.p2!.length);
  });
});
