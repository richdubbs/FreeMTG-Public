/**
 * Commander group F, third wave, round edh-h-10: each reading of the round played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names and wordings, design 6.10), each with its negative case. CR cites from memory (unverified).
 *
 *   CR 508.1c, 506.5       "~ can't attack unless a white or blue creature also attacks." (sta.edhh10.self.cantAttack.unlessDescribedAlso; Scarred Puma)
 *   CR 701.30b-c, 603.2    "Whenever you clash, ... If you won, ..." (the condition eventClashWon; Rebellion of the Flamekin, Entangling Trap)
 *   CR 305.7, 205.1a       "{X}{U}, {T}, Discard a card: X target lands become Islands until end of turn." (eff.edhh10.become.subtype.plural; Deepwood Elder)
 *   CR 601.2h, 106.1b      "When you cast this spell, if {C} wasn't spent to cast it, ..." (the negated wasCast.spent; Wumpus Aberration)
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find, life, pass, scenario } from '../../m3/scenario';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const on = (s: GameState, name: string, who?: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name && (who === undefined || s.objects[id]!.controller === who))!;
const all = (s: GameState, name: string): ObjectId[] => s.zones.battlefield.filter((id) => nameOf(s, id) === name);
const tokensOf = (s: GameState, p: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === p);
const hasHaste = (s: GameState, id: ObjectId): boolean => getChars(s, id)!.keywords.some((k) => k.keyword === 'haste');
const subtypes = (s: GameState, id: ObjectId): string => [...getChars(s, id)!.subtypes].sort().join(' ');

interface Picks { yes?: boolean; targets?: ObjectId[]; x?: number }
/** Answer the decisions in front of us until a player has priority (payments automatic; yes/no: `yes`; targets: all of `targets` at once). */
function settle(s0: GameState, p: Picks = {}): GameState {
  let s = s0;
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 30; guard++) {
    const d = s.pending as unknown as { kind: string; options: string[]; min: number };
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: p.yes ?? true });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: (p.targets ?? []).map((id) => ({ kind: 'object' as const, id })) } as never);
    else if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.x ?? d.min } as never);
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.min) });
    else break;
  }
  return s;
}
function resolveAll(s0: GameState, p: Picks = {}): GameState {
  let s = settle(s0, p);
  for (let guard = 0; s.zones.stack.length > 0 && guard < 30; guard++) s = settle(s.pending?.kind === 'priority' ? pass(s) : s, p);
  return s;
}
const cast = (s: GameState, name: string, player: PlayerId = 'p1'): GameState => act(s, { type: 'cast', player, card: find(s, name, 'hand', player) } as never);

describe('CR 508.1c, 506.5: "~ can\'t attack unless a white or blue creature also attacks." (Scarred Puma)', () => {
  const CAT = card('Test Wary Cat', 'Creature — Cat', "Test Wary Cat can't attack unless a white or blue creature also attacks.", { pt: ['2', '1'], colors: ['R'] });
  const BLUE_CAT = card('Test Azure Cat', 'Creature — Cat', "Test Azure Cat can't attack unless a white or blue creature also attacks.", { pt: ['2', '1'], colors: ['U'] });
  const BLUE = card('Test Blue Beast', 'Creature — Beast', '', { pt: ['1', '1'], colors: ['U'] });
  const GOLD = card('Test Gold Beast', 'Creature — Beast', '', { pt: ['1', '1'], colors: ['W', 'B'] });
  const RED = card('Test Red Beast', 'Creature — Beast', '', { pt: ['5', '5'], colors: ['R'] });
  const D = [CAT, BLUE_CAT, BLUE, GOLD, RED];
  const attackers = (mine: string[]): GameState => toDeclareAttackers(scenario([], { defs: D, p1: { battlefield: mine } }));
  it('is full', () => expect(full(CAT), JSON.stringify(CAT.automation)).toBe(true));
  it('attacks together with a blue creature', () => {
    let s = attackers(['Test Wary Cat', 'Test Blue Beast']);
    s = settle(declareAttackers(s, [[on(s, 'Test Wary Cat')], [on(s, 'Test Blue Beast')]]));
    expect(s.combat?.attackers.length).toBe(2);
  });
  it('a creature that is white and another color is a white creature (CR 105.2)', () => {
    let s = attackers(['Test Wary Cat', 'Test Gold Beast']);
    s = settle(declareAttackers(s, [[on(s, 'Test Wary Cat')], [on(s, 'Test Gold Beast')]]));
    expect(s.combat?.attackers.length).toBe(2);
  });
  it('negative: alone it can not attack', () => {
    const s = attackers(['Test Wary Cat', 'Test Blue Beast']);
    expect(() => declareAttackers(s, [[on(s, 'Test Wary Cat')]])).toThrow();
  });
  it('negative: a creature of another color attacking with it is not enough', () => {
    const s = attackers(['Test Wary Cat', 'Test Red Beast']);
    expect(() => declareAttackers(s, [[on(s, 'Test Wary Cat')], [on(s, 'Test Red Beast')]])).toThrow();
  });
  it('negative: a blue creature that stays home is not enough ("also attacks")', () => {
    const s = attackers(['Test Wary Cat', 'Test Blue Beast', 'Test Red Beast']);
    expect(() => declareAttackers(s, [[on(s, 'Test Wary Cat')], [on(s, 'Test Red Beast')]])).toThrow();
  });
  it('negative: its own color never counts ("also": another creature)', () => {
    const s = attackers(['Test Azure Cat', 'Test Red Beast']);
    expect(() => declareAttackers(s, [[on(s, 'Test Azure Cat')]])).toThrow();
    expect(() => declareAttackers(s, [[on(s, 'Test Azure Cat')], [on(s, 'Test Red Beast')]])).toThrow();
  });
  it('two of them that are blue let each other attack', () => {
    let s = attackers(['Test Azure Cat', 'Test Azure Cat']);
    s = settle(declareAttackers(s, all(s, 'Test Azure Cat').map((id) => [id] as [ObjectId])));
    expect(s.combat?.attackers.length).toBe(2);
  });
  it('the other creatures attack without it', () => {
    let s = attackers(['Test Wary Cat', 'Test Red Beast']);
    s = settle(declareAttackers(s, [[on(s, 'Test Red Beast')]]));
    expect(s.combat?.attackers.length).toBe(1);
  });
});

describe('CR 701.30b-c, 603.2: "Whenever you clash, ... If you won, ..." reads the result of the clash that triggered it (Rebellion of the Flamekin, Entangling Trap)', () => {
  const REBEL = card('Test Rebel Banner', 'Enchantment', 'Whenever you clash, you may pay {1}. If you do, create a 2/2 green Bear creature token. If you won, that token gains haste until end of turn.');
  const SNARE = card('Test Snare', 'Enchantment', "Whenever you clash, tap target creature an opponent controls. If you won, that creature doesn't untap during its controller's next untap step.");
  const DUEL = card('Test Duel', 'Instant', 'Clash with an opponent.');
  const ONE = card('Test Pebble', 'Artifact', '', { cost: '{1}' });
  const FIVE = card('Test Boulder', 'Artifact', '', { cost: '{5}' });
  const WASTES = card('Test Wastes', 'Land', '{T}: Add {C}.');
  const BEAR = card('Test Plain Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
  const D = [REBEL, SNARE, DUEL, ONE, FIVE, WASTES, BEAR];
  it('both are full', () => {
    expect(full(REBEL), JSON.stringify(REBEL.automation)).toBe(true);
    expect(full(SNARE), JSON.stringify(SNARE.automation)).toBe(true);
    expect(JSON.stringify(REBEL.faces)).toContain('{"op":"if","cond":{"cond":"eventClashWon"}');
  });
  const banner = (mine: string, theirs: string, yes = true): GameState => {
    const s = scenario([], { defs: D, p1: { battlefield: ['Test Rebel Banner', 'Test Wastes'], hand: ['Test Duel'], library: [mine] }, p2: { library: [theirs] } });
    return resolveAll(settle(cast(s, 'Test Duel'), { yes }), { yes });
  };
  it('a clash you won: pay {1}, the token is created and has haste', () => {
    const s = banner('Test Boulder', 'Test Pebble');
    expect(tokensOf(s, 'p1').length).toBe(1);
    expect(hasHaste(s, tokensOf(s, 'p1')[0]!)).toBe(true);
    expect(s.objects[on(s, 'Test Wastes')]!.tapped).toBe(true);
  });
  it('negative: a clash you lost: the token is created without haste', () => {
    const s = banner('Test Pebble', 'Test Boulder');
    expect(tokensOf(s, 'p1').length).toBe(1);
    expect(hasHaste(s, tokensOf(s, 'p1')[0]!)).toBe(false);
  });
  it('negative: a tie has no winner (CR 701.30c): no haste', () => {
    const s = banner('Test Pebble', 'Test Pebble');
    expect(tokensOf(s, 'p1').length).toBe(1);
    expect(hasHaste(s, tokensOf(s, 'p1')[0]!)).toBe(false);
  });
  it('negative: not paying {1} makes no token, won or not', () => {
    const s = banner('Test Boulder', 'Test Pebble', false);
    expect(tokensOf(s, 'p1').length).toBe(0);
    expect(s.objects[on(s, 'Test Wastes')]!.tapped).toBe(false);
  });
  const untapOfP2 = (s0: GameState): GameState => {
    let s = s0;
    for (let guard = 0; !(s.turn.number === 2 && s.turn.step === 'main1') && guard < 200; guard++) s = s.pending?.kind === 'priority' ? pass(s) : settle(s, { yes: false });
    return s;
  };
  const snare = (mine: string, theirs: string): GameState => {
    const s = scenario([], { defs: D, p1: { battlefield: ['Test Snare'], hand: ['Test Duel'], library: [mine] }, p2: { battlefield: ['Test Plain Bear'], library: [theirs, 'Test Pebble', 'Test Pebble'] } });
    const bear = on(s, 'Test Plain Bear', 'p2');
    return resolveAll(settle(cast(s, 'Test Duel'), { targets: [bear] }), { targets: [bear] });
  };
  it('a clash you won: the target is tapped and stays tapped through its controller\'s next untap step', () => {
    let s = snare('Test Boulder', 'Test Pebble');
    const bear = on(s, 'Test Plain Bear', 'p2');
    expect(s.objects[bear]!.tapped).toBe(true);
    s = untapOfP2(s);
    expect(s.turn.activePlayer).toBe('p2');
    expect(s.objects[bear]!.tapped).toBe(true);
  });
  it('negative: a clash you lost: the target is tapped, and untaps as usual', () => {
    let s = snare('Test Pebble', 'Test Boulder');
    const bear = on(s, 'Test Plain Bear', 'p2');
    expect(s.objects[bear]!.tapped).toBe(true);
    s = untapOfP2(s);
    expect(s.turn.activePlayer).toBe('p2');
    expect(s.objects[bear]!.tapped).toBe(false);
  });
  it('as the opponent of another player\'s clash you clash too, with your own result (CR 701.30b): the caster won, you lost, no haste', () => {
    let s = scenario([], { defs: D, p1: { battlefield: ['Test Rebel Banner', 'Test Wastes'], library: ['Test Pebble'] }, p2: { hand: ['Test Duel'], library: ['Test Boulder'] } });
    s = pass(s);
    s = resolveAll(settle(cast(s, 'Test Duel', 'p2')));
    expect(tokensOf(s, 'p1').length).toBe(1);
    expect(hasHaste(s, tokensOf(s, 'p1')[0]!)).toBe(false);
  });
  it('as the opponent of another player\'s clash that you won: haste', () => {
    let s = scenario([], { defs: D, p1: { battlefield: ['Test Rebel Banner', 'Test Wastes'], library: ['Test Boulder'] }, p2: { hand: ['Test Duel'], library: ['Test Pebble'] } });
    s = pass(s);
    s = resolveAll(settle(cast(s, 'Test Duel', 'p2')));
    expect(tokensOf(s, 'p1').length).toBe(1);
    expect(hasHaste(s, tokensOf(s, 'p1')[0]!)).toBe(true);
  });
});

describe('CR 305.7, 205.1a, 601.2c, 107.3a: "{X}{U}, {T}, Discard a card: X target lands become Islands until end of turn." (Deepwood Elder)', () => {
  const ELDER = card('Test Tide Elder', 'Creature — Dryad', '{X}{U}, {T}, Discard a card: X target lands become Islands until end of turn.', { pt: ['2', '2'] });
  const ISLAND = card('Island', 'Basic Land — Island', '{T}: Add {U}.');
  const MOUNTAIN = card('Mountain', 'Basic Land — Mountain', '{T}: Add {R}.');
  const WASTES = card('Test Wastes', 'Land', '{T}: Add {C}.');
  const JUNK = card('Test Junk', 'Artifact', '');
  const D = [ELDER, ISLAND, MOUNTAIN, WASTES, JUNK];
  const game = (): GameState => scenario([], { defs: D, p1: { battlefield: ['Test Tide Elder', 'Island', 'Test Wastes', 'Test Wastes'], hand: ['Test Junk', 'Test Junk'] }, p2: { battlefield: ['Mountain', 'Mountain', 'Mountain'] } });
  const run = (s0: GameState, x: number, targets: ObjectId[]): GameState => {
    const src = on(s0, 'Test Tide Elder');
    const p: Picks = { x, targets };
    return resolveAll(settle(act(s0, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s0, s0.objects[src]!)[0]!.key } as never), p), p);
  };
  it('is full', () => expect(full(ELDER), JSON.stringify(ELDER.automation)).toBe(true));
  it('X = 2: the two target lands are Islands and nothing else until end of turn; the third is untouched; a card was discarded', () => {
    const s0 = game();
    const [a, b, c] = all(s0, 'Mountain');
    let s = run(s0, 2, [a!, b!]);
    expect(subtypes(s, a!)).toBe('Island');
    expect(subtypes(s, b!)).toBe('Island');
    expect(subtypes(s, c!)).toBe('Mountain');
    expect(s.zones.hand['p1']!.length).toBe(1);
    expect(s.objects[on(s, 'Test Tide Elder')]!.tapped).toBe(true);
    for (let guard = 0; s.turn.number === 1 && guard < 200; guard++) s = s.pending?.kind === 'priority' ? pass(s) : settle(s, { yes: false });
    expect(subtypes(s, a!)).toBe('Mountain');
  });
  it('X = 1: one target', () => {
    const s0 = game();
    const [a, b] = all(s0, 'Mountain');
    const s = run(s0, 1, [a!]);
    expect(subtypes(s, a!)).toBe('Island');
    expect(subtypes(s, b!)).toBe('Mountain');
  });
  it('negative: the number of targets is X: one target for X = 2 is refused (CR 601.2c)', () => {
    const s0 = game();
    const [a] = all(s0, 'Mountain');
    expect(() => run(s0, 2, [a!])).toThrow();
  });
  it('negative: a permanent that is not a land is no target', () => {
    const s0 = game();
    expect(() => run(s0, 1, [on(s0, 'Test Tide Elder')])).toThrow();
  });
});

describe('CR 601.2h, 106.1b, 603.4: "When you cast this spell, if {C} wasn\'t spent to cast it, you gain 3 life." (Wumpus Aberration)', () => {
  const BEAST = card('Test Void Beast', 'Creature — Eldrazi Beast', "When you cast this spell, if {C} wasn't spent to cast it, you gain 3 life.", { pt: ['4', '4'], cost: '{1}' });
  const HEAT = card('Test Heat Beast', 'Creature — Beast', "When this creature enters, if {R} wasn't spent to cast it, you gain 3 life.", { pt: ['4', '4'], cost: '{1}' });
  const WASTES = card('Test Wastes', 'Land', '{T}: Add {C}.');
  const MOUNTAIN = card('Mountain', 'Basic Land — Mountain', '{T}: Add {R}.');
  const D = [BEAST, HEAT, WASTES, MOUNTAIN];
  const play = (name: string, land: string): number => {
    const s0 = scenario([], { defs: D, p1: { battlefield: [land], hand: [name] } });
    const l0 = life(s0, 'p1');
    const s = resolveAll(settle(cast(s0, name)));
    expect(s.zones.battlefield.some((id) => nameOf(s, id) === name)).toBe(true);
    return life(s, 'p1') - l0;
  };
  it('both are full', () => {
    expect(full(BEAST), JSON.stringify(BEAST.automation)).toBe(true);
    expect(full(HEAT), JSON.stringify(HEAT.automation)).toBe(true);
  });
  it('cast with red mana: no {C} was spent, the ability triggers', () => expect(play('Test Void Beast', 'Mountain')).toBe(3));
  it('negative: cast with colorless mana: {C} was spent, the intervening "if" stops it', () => expect(play('Test Void Beast', 'Test Wastes')).toBe(0));
  it('the same condition on an enters trigger, for a color: paid with {C}, no {R} was spent', () => expect(play('Test Heat Beast', 'Test Wastes')).toBe(3));
  it('negative: paid with {R}', () => expect(play('Test Heat Beast', 'Mountain')).toBe(0));
});
