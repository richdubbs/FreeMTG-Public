/**
 * edh-j-375: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, the cards' own wordings), in four-player
 * games. Each test is named after the rule it checks, with its negative case.
 *
 *   CR 700.2, 107.3, 608.2h   "{T}: Choose one. X is the number of spells you've cast this turn. • Scry X. • ~ deals X damage to target creature. • You gain X life." (Gnostro,
 *                             Voice of the Crags): X is read as the ability resolves, whichever mode is chosen
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { act as mact, answer as manswer, find, lifeOf, mpScenario, pass as mpass } from '../../m12/rules/helpers';
import { card, full } from '../cmd3/helpers';
import { activatedAbilities } from '../../../src/rules/abilities';

const bf = (s: GameState, defId: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId);

describe('CR 700.2, 107.3, 608.2h: "Choose one. X is the number of spells you\'ve cast this turn." over bullets (Gnostro, Voice of the Crags)', () => {
  const VOICE = card('Test Cragvoice', 'Artifact', '{T}: Choose one. X is the number of spells you\'ve cast this turn.\n• Scry X.\n• ~ deals X damage to target creature.\n• You gain X life.');
  const BLANK = card('Test Blank Spell', 'Instant', '');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['4', '4']);
  const game = (): GameState => mpScenario({
    defs: [VOICE, BLANK, BEAR],
    zones: { p1: { battlefield: ['Test Cragvoice'], hand: ['Test Blank Spell', 'Test Blank Spell'] }, p2: { battlefield: ['Test Bear'] } },
  });
  /** Casts `n` blank spells, then activates the voice choosing mode `mode`; every other decision is answered by `pick`. */
  function run(n: number, mode: number): GameState {
    let s = game();
    for (let i = 0; i < n; i++) {
      s = mact(s, { type: 'cast', player: 'p1', card: find(s, 'Test Blank Spell', 'hand', 'p1') } as never);
      for (let g = 0; g < 10 && s.zones.stack.length > 0; g++) s = mpass(s);
    }
    const voice = bf(s, 'Test Cragvoice')[0]!;
    s = mact(s, { type: 'activate', player: 'p1', source: voice, ability: activatedAbilities(s, s.objects[voice]!)[0]!.key } as never);
    for (let i = 0; i < 30; i++) {
      const p = s.pending as never as { kind: string; options?: unknown[] } | null;
      if (p === null || s.result) break;
      if (p.kind === 'chooseOption') s = manswer(s, { kind: 'chooseOption', ids: [String(mode)] });
      else if (p.kind === 'chooseTargets') s = manswer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bf(s, 'Test Bear')[0]! }] } as never);
      else if (p.kind === 'chooseObjects') s = manswer(s, { kind: 'chooseObjects', ids: [] });
      else if (p.kind === 'priority' && s.zones.stack.length > 0) s = mpass(s);
      else break;
    }
    return s;
  }

  it('compiles full: the ability fixes X first, the bullets read it', () => {
    expect(full(VOICE)).toBe(true);
    expect(JSON.stringify(VOICE.faces[0]!.abilities)).toContain('"ownFirst":true');
  });

  it('CR 608.2h: "You gain X life." gains as many life as spells were cast this turn (two spells: 2 life)', () => {
    const s = run(2, 2);
    expect(lifeOf(s, 'p1')).toBe(lifeOf(game(), 'p1') + 2);
  });

  it('CR 608.2h, negative: no spell cast this turn is X = 0, no life', () => {
    const s = run(0, 2);
    expect(lifeOf(s, 'p1')).toBe(lifeOf(game(), 'p1'));
  });

  it('CR 120.3, 608.2h: "deals X damage to target creature" deals that many (one spell: 1 damage on the 4/4)', () => {
    const s = run(1, 1);
    expect(s.objects[bf(s, 'Test Bear')[0]!]!.damage).toBe(1);
  });

  it('CR 700.2, negative: the mode not chosen does nothing (damage mode with life untouched)', () => {
    const s = run(2, 1);
    expect(lifeOf(s, 'p1')).toBe(lifeOf(game(), 'p1'));
  });
});

describe('CR 406.1, 608.2c, 608.2h, 202.3: "exile it, then exile cards ... until you exile a nonland card. ~ deals damage to each opponent equal to the difference between that spell\'s mana value and that nonland card\'s mana value. You may cast that card without paying its mana cost." (Lady Loki, Agent of Chaos)', () => {
  const TRICKSTER = card('Test Trickster', 'Creature — God', 'Whenever you cast your first instant, sorcery, or Villain spell each turn, exile it, then exile cards from the top of your library until you exile a nonland card. ~ deals damage to each opponent equal to the difference between that spell\'s mana value and that nonland card\'s mana value. You may cast that card without paying its mana cost.', ['2', '2']);
  const SPELL = card('Test Quick Spell', 'Instant', '', undefined, '{1}');
  const BIG = card('Test Big Bear', 'Creature — Bear', '', ['4', '4'], '{3}');
  const LAND = card('Test Dull Land', 'Land', '');
  const game = (): GameState => mpScenario({
    defs: [TRICKSTER, SPELL, BIG, LAND],
    zones: { p1: { battlefield: ['Test Trickster', 'Plains', 'Plains'], hand: ['Test Quick Spell', 'Test Quick Spell'], library: ['Test Dull Land', 'Test Dull Land', 'Test Big Bear', 'Test Dull Land'] /* the first listed card is on top; the draw step takes it */ } },
  });
  const castSpell = (s0: GameState, yes: boolean): GameState => {
    let s = mact(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Quick Spell', 'hand', 'p1') } as never);
    for (let i = 0; i < 40; i++) {
      const p = s.pending as never as { kind: string } | null;
      if (p === null || s.result) break;
      if (p.kind === 'payCost') s = manswer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'yesNo') s = manswer(s, { kind: 'yesNo', yes });
      else if (p.kind === 'chooseTargets') s = manswer(s, { kind: 'chooseTargets', targets: [] });
      else if (p.kind === 'priority' && s.zones.stack.length > 0) s = mpass(s);
      else break;
    }
    return s;
  };

  it('compiles full with its own template', () => {
    expect(full(TRICKSTER)).toBe(true);
    expect(JSON.stringify(TRICKSTER.faces[0]!.abilities)).toContain('lokiHit');
  });

  it('CR 608.2h: each opponent takes the difference of the two mana values (spell 1, card 3: 2 damage), the lands before the card are exiled, and the card is cast for free', () => {
    const s0 = game();
    const s = castSpell(s0, true);
    for (const o of ['p2', 'p3', 'p4']) expect(lifeOf(s, o)).toBe(lifeOf(s0, o) - 2);
    expect(lifeOf(s, 'p1')).toBe(lifeOf(s0, 'p1'));
    expect(bf(s, 'Test Big Bear').length).toBe(1);
    expect(s.zones.exile.some((id) => s.objects[id]!.defId === 'Test Dull Land')).toBe(true);
    expect(s.zones.exile.some((id) => s.objects[id]!.defId === 'Test Quick Spell')).toBe(true);
  });

  it('CR 601.2, may: declining to cast leaves the nonland card in exile, the damage is still dealt', () => {
    const s0 = game();
    const s = castSpell(s0, false);
    expect(lifeOf(s, 'p2')).toBe(lifeOf(s0, 'p2') - 2);
    expect(bf(s, 'Test Big Bear').length).toBe(0);
    expect(s.zones.exile.some((id) => s.objects[id]!.defId === 'Test Big Bear')).toBe(true);
  });

  it('CR 603.2, negative: only the first such spell each turn triggers (a second spell exiles nothing, no more damage)', () => {
    const s1 = castSpell(game(), true);
    const life = lifeOf(s1, 'p2');
    const exiled = s1.zones.exile.length;
    const s2 = castSpell(s1, true);
    expect(lifeOf(s2, 'p2')).toBe(life);
    expect(s2.zones.exile.length).toBeLessThanOrEqual(exiled);
  });
});
