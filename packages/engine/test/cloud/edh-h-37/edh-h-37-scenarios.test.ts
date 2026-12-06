/**
 * edh-h-37 (Commander group F, round edh-h-37): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (cited from memory: unverified).
 *
 *   CR 707.2, 613.1a, 608.2c   "If it's a creature card, the player puts the card into their graveyard and ~ becomes a copy of that card." (Shapeshifter's Marrow)
 *   CR 509.1b, 506.2, 108.3    "Enchanted creature gets +2/+2 and can't be blocked unless it's attacking its owner or a permanent its owner controls." (Become the Pilot)
 *   CR 118.9, 601.2h, 106.6    "You may pay {R}{G} rather than pay this spell's mana cost. Spend only mana produced by Treasures to cast it this way." (Security Rhox)
 *   CR 604.1, 613.1, 105.3     "As long as <condition>, ~ gets +3/+3, is black, has trample, and has "<ability>"." (Wayward Angel)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, TargetChoice } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find, findAll, pass, put, scenario } from '../../m3/scenario';
import { applyAction } from '../../../src/index';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';
import { card, full } from '../cmd3/helpers';
import { mpScenario } from '../../m12/rules/helpers';

type Pending = NonNullable<GameState['pending']>;
const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const zone = (s: GameState, z: 'hand' | 'graveyard' | 'library', p: string): string[] => s.zones[z][p]!.map((id) => defOf(s, id)).filter((n) => n !== 'Plains').sort();
const field = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => defOf(s, id)).filter((n) => n !== 'Plains').sort();
/** Passes priority and answers every decision by its default until `done` holds (pay automatically, keep the order offered, say no, take the fewest objects). */
function driveUntil(s0: GameState, done: (s: GameState) => boolean, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 400 && s.pending && !done(s); i++) {
    const p = s.pending;
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}

const BEAR = card('Test Bear', 'Creature — Bear', 'Trample', ['2', '2'], '{1}{G}');
const TRINKET = card('Test Trinket', 'Artifact', '', undefined, '{1}');

describe('CR 707.2, 613.1a, 608.2c: "At the beginning of each opponent\'s upkeep, that player reveals the top card of their library. If it\'s a creature card, the player puts the card into their graveyard and ~ becomes a copy of that card."', () => {
  const MARROW = card('Test Marrow', 'Enchantment', "At the beginning of each opponent's upkeep, that player reveals the top card of their library. If it's a creature card, the player puts the card into their graveyard and this enchantment becomes a copy of that card.", undefined, '{2}{U}{U}');
  const defs = [MARROW, BEAR, TRINKET];
  /** p1 controls the Marrow; the game runs to p2's first main phase with `top` on top of p2's library. */
  const run = (top: string): GameState => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Marrow'] } });
    put(s0, 'p2', 'library', top);
    const lib = s0.zones.library['p2']!;
    lib.unshift(lib.pop()!); // `put` appends: bring the card to the top
    return driveUntil(s0, (s) => s.turn.activePlayer === 'p2' && s.turn.step === 'main1' && s.zones.stack.length === 0);
  };
  it('is full', () => expect(full(MARROW)).toBe(true));
  it('a creature card: it goes to its owner\'s graveyard and the enchantment becomes a copy of it (a 2/2 Bear creature with trample, no longer an enchantment, without its own ability)', () => {
    const s = run('Test Bear');
    expect(zone(s, 'graveyard', 'p2')).toEqual(['Test Bear']);
    const marrow = find(s, 'Test Marrow', 'battlefield', 'p1');
    const c = getChars(s, marrow)!;
    expect(c.names).toContain('Test Bear');
    expect(c.types).toEqual(['Creature']);
    expect(`${c.power}/${c.toughness}`).toBe('2/2');
    expect(s.objects[marrow]!.controller).toBe('p1');
    // the copy has no such ability: at p2's next upkeep nothing more is revealed or moved
    const later = driveUntil(driveUntil(s, (x) => x.turn.activePlayer === 'p1'), (x) => x.turn.activePlayer === 'p2' && x.turn.step === 'main1' && x.zones.stack.length === 0);
    expect(zone(later, 'graveyard', 'p2')).toEqual(['Test Bear']);
  });
  it('not a creature card: it stays on top of the library (drawn in the draw step) and the enchantment is unchanged', () => {
    const s = run('Test Trinket');
    expect(zone(s, 'graveyard', 'p2')).toEqual([]);
    expect(zone(s, 'hand', 'p2')).toEqual(['Test Trinket']);
    expect(getChars(s, find(s, 'Test Marrow', 'battlefield', 'p1'))!.types).toEqual(['Enchantment']);
  });
  it('its controller\'s own upkeep does not trigger it', () => {
    const s0 = mpScenario({ players: 3, defs, zones: { p2: { battlefield: ['Test Marrow'] } } });
    put(s0, 'p2', 'library', 'Test Bear');
    const lib = s0.zones.library['p2']!;
    lib.unshift(lib.pop()!);
    const s = driveUntil(s0, (x) => x.turn.activePlayer === 'p2' && x.turn.step === 'main1' && x.zones.stack.length === 0);
    expect(zone(s, 'graveyard', 'p2')).toEqual([]);
    expect(getChars(s, find(s, 'Test Marrow', 'battlefield', 'p2'))!.types).toEqual(['Enchantment']);
  });
});

describe('CR 604.1, 613.1, 105.3: "As long as there are seven or more cards in your graveyard, ~ gets +3/+3, is black, has trample, and has "At the beginning of your upkeep, sacrifice a creature.""', () => {
  const ANGEL = card('Test Angel', 'Creature — Angel', 'Flying\nAs long as there are seven or more cards in your graveyard, this creature gets +3/+3, is black, has trample, and has "At the beginning of your upkeep, sacrifice a creature."', ['4', '4'], '{2}{W}{W}');
  const defs = [ANGEL, BEAR, TRINKET];
  const seven = Array(7).fill('Test Trinket') as string[];
  it('is full', () => expect(full(ANGEL)).toBe(true));
  it('with six cards in the graveyard it is a 4/4 with its printed colors and no trample; with seven it is 7/7, black only, has trample', () => {
    const six = scenario([], { defs, p1: { battlefield: ['Test Angel'], graveyard: seven.slice(1) } });
    const a = getChars(six, find(six, 'Test Angel', 'battlefield'))!;
    expect(`${a.power}/${a.toughness}`).toBe('4/4');
    expect(a.colors).not.toContain('B');
    expect(a.keywords.some((k) => k.keyword === 'trample')).toBe(false);
    const s = scenario([], { defs, p1: { battlefield: ['Test Angel'], graveyard: seven } });
    const b = getChars(s, find(s, 'Test Angel', 'battlefield'))!;
    expect(`${b.power}/${b.toughness}`).toBe('7/7');
    expect(b.colors).toEqual(['B']);
    expect(b.keywords.some((k) => k.keyword === 'trample')).toBe(true);
    expect(b.keywords.some((k) => k.keyword === 'flying')).toBe(true);
  });
  it('the granted upkeep trigger makes its controller sacrifice a creature at their upkeep only while the condition holds; an opponent\'s graveyard does not count', () => {
    const run = (mine: string[], theirs: string[]): GameState => {
      const s0 = scenario([], { defs, p1: { battlefield: ['Test Angel', 'Test Bear'], graveyard: mine }, p2: { graveyard: theirs } });
      return driveUntil(driveUntil(s0, (x) => x.turn.activePlayer === 'p2'), (x) => x.turn.activePlayer === 'p1' && x.turn.step === 'main1' && x.zones.stack.length === 0);
    };
    expect(field(run(seven, []), 'p1').length).toBe(1); // one of the two creatures was sacrificed at p1's next upkeep
    expect(field(run(seven.slice(1), seven), 'p1')).toEqual(['Test Angel', 'Test Bear']);
  });
});

describe('CR 509.1b, 506.2, 108.3: "You control enchanted creature. Enchanted creature gets +2/+2 and can\'t be blocked unless it\'s attacking its owner or a permanent its owner controls."', () => {
  const PILOT = card('Test Pilot', 'Enchantment — Aura', "Enchant creature\nYou control enchanted creature.\nEnchanted creature gets +2/+2 and can't be blocked unless it's attacking its owner or a permanent its owner controls.", undefined, '{0}');
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4'], '{0}');
  const defs = [PILOT, BEAR, OGRE];
  /** Three players. p1 puts the Aura on p2's Ogre (owned by p2), now controls it, and attacks `defender` with it on its next turn; the game stops at that player's declaration of blockers. */
  const attack = (defender: string): { s: GameState; ogre: ObjectId } => {
    const s0 = mpScenario({ players: 3, defs, zones: { p1: { hand: ['Test Pilot'] }, p2: { battlefield: ['Test Ogre', 'Test Bear'] }, p3: { battlefield: ['Test Bear'] } } });
    const ogre = find(s0, 'Test Ogre', 'battlefield', 'p2');
    let s = driveUntil(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Pilot', 'hand', 'p1') }), (x) => x.zones.stack.length === 0 && x.pending?.kind === 'priority',
      (p) => (p.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: ogre }] as TargetChoice[] } : undefined));
    expect(s.objects[ogre]!.controller).toBe('p1');
    expect(String(getChars(s, ogre)!.power)).toBe('6');
    // the Ogre came under p1's control this turn (CR 302.6): attack on p1's next turn
    s = driveUntil(driveUntil(s, (x) => x.turn.activePlayer === 'p2'), (x) => x.turn.activePlayer === 'p1' && x.turn.step === 'main1' && x.zones.stack.length === 0);
    s = declareAttackers(toDeclareAttackers(s), [[ogre, defender]]);
    return { s, ogre };
  };
  it('is full', () => expect(full(PILOT)).toBe(true));
  it('attacking a player who is not its owner: it can\'t be blocked (that player\'s creature is never offered as a blocker of it) and deals its 6 damage', () => {
    const { s, ogre } = attack('p3');
    const before = s.players.find((p) => p.id === 'p3')!.life;
    const end = driveUntil(s, (x) => x.turn.step === 'main2', (p, g) => {
      if (p.kind !== 'declareBlockers') return undefined;
      expect(() => declareBlockers(g, [[find(g, 'Test Bear', 'battlefield', 'p3'), ogre]])).toThrow();
      return undefined;
    });
    expect(end.players.find((p) => p.id === 'p3')!.life).toBe(before - 6);
  });
  it('attacking its owner: it can be blocked', () => {
    const { s: s1, ogre } = attack('p2');
    const s = toDeclareBlockers(s1);
    expect(s.pending?.player).toBe('p2');
    expect(() => declareBlockers(s, [[find(s, 'Test Bear', 'battlefield', 'p2'), ogre]])).not.toThrow();
  });
});

describe('CR 118.9, 601.2h, 106.6: "You may pay {R}{G} rather than pay this spell\'s mana cost. Spend only mana produced by Treasures to cast it this way."', () => {
  const RHOX = card('Test Rhox', 'Creature — Rhino', "You may pay {R}{G} rather than pay this spell's mana cost. Spend only mana produced by Treasures to cast it this way.", ['5', '4'], '{2}{W}{W}');
  const TREASURE = card('Test Hoard', 'Artifact — Treasure', '{T}, Sacrifice this artifact: Add one mana of any color.', undefined, '{0}');
  const ROCK = card('Test Rock', 'Artifact', '{T}: Add one mana of any color.', undefined, '{0}');
  const defs = [RHOX, TREASURE, ROCK];
  /** Tries to cast the Rhox for its alternative cost (or its mana cost); returns the state after it resolved, or the refusal. */
  const cast = (battlefield: string[], method?: string): { s?: GameState; error?: string } => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Rhox'], battlefield } });
    const r = applyAction(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Rhox', 'hand', 'p1'), ...(method !== undefined ? { method } : {}) });
    if (r.error) return { error: r.error.message };
    try {
      return { s: driveUntil(r.state, (x) => x.zones.stack.length === 0 && x.pending?.kind === 'priority') };
    } catch (e) { return { error: String(e) }; }
  };
  it('is full', () => expect(full(RHOX)).toBe(true));
  it('two Treasures pay {R}{G}: the Rhox is cast for the alternative cost and both Treasures are sacrificed', () => {
    const { s, error } = cast(['Test Hoard', 'Test Hoard'], 'alternativeSpendOnly');
    expect(error).toBeUndefined();
    expect(field(s!, 'p1')).toEqual(['Test Rhox']);
    expect(zone(s!, 'graveyard', 'p1')).toEqual(['Test Hoard', 'Test Hoard']);
  });
  it('mana of other sources can\'t pay the alternative cost: two mana rocks, or one Treasure and one rock, are refused', () => {
    expect(cast(['Test Rock', 'Test Rock'], 'alternativeSpendOnly').error).toBeDefined();
    expect(cast(['Test Hoard', 'Test Rock'], 'alternativeSpendOnly').error).toBeDefined();
  });
  it('another effect\'s alternative cost is not "this way": cast by an effect that says "by paying {1} rather than paying its mana cost", any mana pays (review)', () => {
    const ORACLE = card('Test Oracle', 'Sorcery', "Reveal the top card of your library. If it's a nonland card, you may cast it by paying {1} rather than paying its mana cost.", undefined, '{0}');
    expect(full(ORACLE)).toBe(true);
    const s0 = scenario([], { defs: [...defs, ORACLE], p1: { hand: ['Test Oracle'], battlefield: ['Test Rock'] } });
    put(s0, 'p1', 'library', 'Test Rhox');
    const lib = s0.zones.library['p1']!;
    lib.unshift(lib.pop()!);
    const s = driveUntil(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Oracle', 'hand', 'p1') }), (x) => x.zones.stack.length === 0 && x.pending?.kind === 'priority',
      (p) => (p.kind === 'yesNo' ? { kind: 'yesNo', yes: true } : undefined));
    expect(field(s, 'p1')).toContain('Test Rhox');
  });
  it('the limit is only for the alternative cost: the mana cost is paid with any mana', () => {
    const { s, error } = cast(['Test Rock', 'Test Rock', 'Test Rock', 'Test Rock']);
    expect(error).toBeUndefined();
    expect(field(s!, 'p1')).toContain('Test Rhox');
    expect(findAll(s!, 'Test Rock', 'battlefield', 'p1').every((id) => s!.objects[id]!.tapped)).toBe(true);
  });
});
