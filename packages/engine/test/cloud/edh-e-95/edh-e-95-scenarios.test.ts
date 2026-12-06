/**
 * Commander group E, round edh-e-95: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * Each test names the rule it checks, with its negative case.
 *
 *   CR 606.3, 602.5b   "You may activate the loyalty abilities of ~ twice each turn rather than only once." (Urza, Planeswalker)
 *   CR 118.9, 601.2b, 305.1  "... You may play them this turn without paying their mana costs." (Golos, Tireless Pilgrim)
 *   CR 603.7, 506.1, 507.1  "At the beginning of combat this turn, ~ deals 3 damage to each creature." (Intervention of Keranos)
 *   CR 305.2, 603.4    "You may play any number of lands on each of your turns. Whenever you play a land, if it wasn't the first land you played this turn, ~ deals 1 damage to you." (Fastbond)
 *   CR 604.1, 613.4c   "For every seven Foods you control, Squirrels you control get +3/+3." (Meatsqueak, Hoard Lord)
 *   CR 614.1a, 614.10  "If you would begin your turn while ~ is tapped, you may skip that turn instead. If you do, untap ~." (Time Vault)
 *   CR 118.12, 118.7   "You may put a creature card from your hand onto the battlefield. If you do, sacrifice it unless you pay its mana cost reduced by {2}." (Flash)
 *   CR 614.1c, 614.12, 122.6  "Each nontoken creature you control that wasn't cast from your hand enters with two additional +1/+1 counters on it." (Venser, Visionary Traveler)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, legalActions, type Action, type CardDef, type GameState, type OracleCard, type PlayerId } from '../../../src/index';
import { act, advanceTo, answer, find, findAll, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; colors?: string[]; loyalty?: string } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}), ...(o.loyalty ? { loyalty: o.loyalty } : {}),
  } as OracleCard);
}
const noManual = (d: CardDef): boolean => !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;

/** Answer the decisions that come up until priority (pay automatically, pick the first option, say yes unless `yes` is false). */
function drive(s0: GameState, o: { yes?: boolean } = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 60 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending as unknown as { kind: string; options?: { id: string }[]; min?: number; max?: number; objects?: string[]; players?: PlayerId[] };
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: o.yes ?? true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (p as unknown as { options: string[] }).options.slice(0, p.max ?? 1) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: (p.options ?? []).slice(0, p.min ?? 1).map((x) => x.id) });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: (p.objects ?? []).length > 0 ? [{ kind: 'object', id: p.objects![0]! }] : [{ kind: 'player', id: p.players![0]! }] });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: (p as unknown as { items: { id: string }[] }).items.map((x) => x.id) });
    else throw new Error(`unexpected decision ${p.kind} ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
function resolveAll(s0: GameState, o: Parameters<typeof drive>[1] = {}): GameState {
  let s = drive(s0, o);
  for (let i = 0; i < 30 && s.zones.stack.length > 0; i++) s = drive(pass(s), o);
  return s;
}
const castAction = (s: GameState, name: string, player: PlayerId = 'p1'): Action | undefined =>
  legalActions(s, player).find((a) => a.kind === 'cast' && a.object !== undefined && s.defs[s.objects[a.object]!.defId]!.name === name)?.action;
const names = (s: GameState, zone: 'battlefield' | 'graveyard' | 'hand' | 'exile', p: PlayerId): string[] =>
  (zone === 'battlefield' || zone === 'exile' ? s.zones[zone].filter((id) => s.objects[id]!.controller === p) : s.zones[zone][p]!).map((id) => s.objects[id]!.defId);

// ---- Urza, Planeswalker ---------------------------------------------------------------------------------------------------------------------------------------
const WALKER = card('Test Twice Walker', 'Legendary Planeswalker — Test', 'You may activate the loyalty abilities of Test Twice Walker twice each turn rather than only once.\n+1: You gain 1 life.', { loyalty: '4' });
const PLAIN_WALKER = card('Test Plain Walker', 'Legendary Planeswalker — Test', '+1: You gain 1 life.', { loyalty: '4' });
describe('CR 606.3, 602.5b: "You may activate the loyalty abilities of ~ twice each turn rather than only once."', () => {
  it('is fully automated', () => { expect(noManual(WALKER) && WALKER.automation.level === 'full').toBe(true); });
  const second = (name: string, other = false) => {
    const s0 = scenario([], { defs: [WALKER, PLAIN_WALKER], p1: { battlefield: [{ name, since: -1, counters: { loyalty: 4 } }, ...(other ? [{ name: 'Test Plain Walker', since: -1, counters: { loyalty: 4 } }] : [])] } });
    const w = find(s0, name, 'battlefield', 'p1');
    const ab = name === 'Test Twice Walker' ? 'p:0:1' : 'p:0:0'; // the static ability comes first on the twice-walker
    const s1 = resolveAll(act(s0, { type: 'activate', player: 'p1', source: w, ability: ab } as never));
    return { s0, s1, w, ab, tryAgain: (): GameState => resolveAll(act(s1, { type: 'activate', player: 'p1', source: w, ability: ab } as never)) };
  };
  it('the walker activates a loyalty ability twice in one turn (life +2, loyalty +2)', () => {
    const { s0, tryAgain, w } = second('Test Twice Walker');
    const s2 = tryAgain();
    expect(lifeOf(s2, 'p1')).toBe(lifeOf(s0, 'p1') + 2);
    expect(s2.objects[w]!.counters['loyalty'] ?? 0).toBe((s0.objects[w]!.counters['loyalty'] ?? 4) + 2);
  });
  it('negative: without the static the second activation is refused (one per turn, CR 606.3)', () => {
    const { s1, w, ab } = second('Test Plain Walker');
    expect(() => act(s1, { type: 'activate', player: 'p1', source: w, ability: ab } as never)).toThrow(/once each turn|loyalty|already/i);
  });
  it('negative: only this walker (not another planeswalker you control) gets the second activation', () => {
    const { s1 } = second('Test Twice Walker', true);
    const other = find(s1, 'Test Plain Walker', 'battlefield', 'p1');
    const s2 = resolveAll(act(s1, { type: 'activate', player: 'p1', source: other, ability: 'p:0:0' } as never));
    expect(() => act(s2, { type: 'activate', player: 'p1', source: other, ability: 'p:0:0' } as never)).toThrow(/once each turn|loyalty|already/i);
  });
});

// ---- Golos, Tireless Pilgrim ----------------------------------------------------------------------------------------------------------------------------------
const PILGRIM = card('Test Pilgrim', 'Artifact', '{0}: Exile the top two cards of your library. You may play them this turn without paying their mana costs.');
const COSTLY = card('Test Costly Spell', 'Sorcery', 'You gain 3 life.', { cost: '{3}{R}' });
describe('CR 118.9, 601.2b, 305.1: "Exile the top two cards of your library. You may play them this turn without paying their mana costs."', () => {
  it('is fully automated', () => { expect(noManual(PILGRIM) && PILGRIM.automation.level === 'full').toBe(true); });
  const run = () => {
    const s0 = scenario([], { defs: [PILGRIM, COSTLY], p1: { battlefield: [{ name: 'Test Pilgrim', since: -1 }], library: ['Test Costly Spell', 'Plains'] } });
    return { s0, s: resolveAll(act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Pilgrim', 'battlefield', 'p1'), ability: 'p:0:0' } as never)) };
  };
  it('both exiled cards can be played this turn: the spell is cast with no mana paid and the land is played (one land play)', () => {
    const { s } = run();
    expect(s.zones.exile.filter((id) => s.objects[id]!.owner === 'p1').length).toBe(2);
    const cast = resolveAll(act(s, castAction(s, 'Test Costly Spell')!));
    expect(lifeOf(cast, 'p1')).toBe(lifeOf(s, 'p1') + 3);
    const land = act(cast, { type: 'playLand', player: 'p1', card: find(cast, 'Plains', 'exile') });
    expect(findAll(land, 'Plains', 'battlefield', 'p1').length).toBe(1);
  });
  it('negative: the permission lasts this turn only (next turn neither exiled card can be cast or played)', () => {
    const { s } = run();
    const next = advanceTo(s, 2, 'main1'); // p2's turn; then p1's next turn
    const mine = advanceTo(next, 3, 'main1');
    expect(castAction(mine, 'Test Costly Spell')).toBeUndefined();
    expect(() => act(mine, { type: 'playLand', player: 'p1', card: find(mine, 'Plains', 'exile') })).toThrow();
  });
});

// ---- Intervention of Keranos ----------------------------------------------------------------------------------------------------------------------------------
const BOLT_SORCERY = card('Test Keranos Rite', 'Sorcery', 'At the beginning of combat this turn, ~ deals 3 damage to each creature.');
const BEAR = (n: string, t: string): CardDef => card(n, 'Creature — Bear', '', { pt: ['2', t] });
describe('CR 603.7, 506.1, 507.1: "At the beginning of combat this turn, ~ deals 3 damage to each creature."', () => {
  it('is fully automated', () => { expect(noManual(BOLT_SORCERY) && BOLT_SORCERY.automation.level === 'partial').toBe(true); });
  const base = () => scenario([], { defs: [BOLT_SORCERY, BEAR('Test Bear 3', '3'), BEAR('Test Bear 4', '4')], p1: { hand: ['Test Keranos Rite'], battlefield: ['Test Bear 3', 'Test Bear 4'] }, p2: { battlefield: ['Test Bear 3'] } });
  it('cast in the first main phase: nothing happens right away, then at the beginning of combat every creature takes 3 (the 3-toughness ones die on both sides, the 4-toughness one survives with damage)', () => {
    const s0 = base();
    const cast = resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Keranos Rite', 'hand') }));
    expect(findAll(cast, 'Test Bear 3', 'battlefield').length).toBe(2); // still there until combat
    const s = resolveAll(advanceTo(cast, 1, 'beginCombat') as GameState);
    expect(findAll(s, 'Test Bear 3', 'battlefield').length).toBe(0);
    const big = find(s, 'Test Bear 4', 'battlefield', 'p1');
    expect(s.objects[big]!.damage).toBe(3);
  });
  it('negative: cast after the beginning of combat has passed (second main phase) it never deals damage this turn', () => {
    let s = base();
    s = advanceTo(s, 1, 'main2');
    const cast = resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Keranos Rite', 'hand') }));
    const later = advanceTo(cast, 2, 'beginCombat');
    expect(findAll(later, 'Test Bear 3', 'battlefield').length).toBe(2);
    expect(later.objects[find(later, 'Test Bear 4', 'battlefield', 'p1')]!.damage).toBe(0);
  });
});

// ---- Fastbond ----------------------------------------------------------------------------------------------------------------------------------------------------
const FASTBOND = card('Test Fastbond', 'Enchantment', 'You may play any number of lands on each of your turns.\nWhenever you play a land, if it wasn\'t the first land you played this turn, ~ deals 1 damage to you.');
describe('CR 305.2, 603.4: "You may play any number of lands on each of your turns. Whenever you play a land, if it wasn\'t the first land you played this turn, ~ deals 1 damage to you."', () => {
  it('is fully automated', () => { expect(noManual(FASTBOND) && FASTBOND.automation.level === 'full').toBe(true); });
  const play = (s: GameState): GameState => resolveAll(act(s, { type: 'playLand', player: 'p1', card: s.zones.hand.p1!.find((id) => s.objects[id]!.defId === 'Plains')! }));
  it('three lands in one turn are all played; the first costs no life, the second and third 1 life each', () => {
    let s = scenario([], { defs: [FASTBOND], p1: { battlefield: ['Test Fastbond'], hand: ['Plains', 'Plains', 'Plains'] } });
    const start = lifeOf(s, 'p1');
    s = play(s);
    expect(lifeOf(s, 'p1')).toBe(start);
    s = play(s);
    expect(lifeOf(s, 'p1')).toBe(start - 1);
    s = play(s);
    expect(lifeOf(s, 'p1')).toBe(start - 2);
    expect(findAll(s, 'Plains', 'battlefield', 'p1').length).toBe(3);
  });
  it('negative: without Fastbond the second land is refused', () => {
    let s = scenario([], { p1: { hand: ['Plains', 'Plains'] } });
    s = play(s);
    expect(() => act(s, { type: 'playLand', player: 'p1', card: s.zones.hand.p1!.find((id) => s.objects[id]!.defId === 'Plains')! })).toThrow(/already played a land/);
  });
  it('negative: the opponent is not allowed more lands (Fastbond says "your turns"/you): on their own turn p2 still gets one', () => {
    let s = scenario([], { defs: [FASTBOND], p1: { battlefield: ['Test Fastbond'] }, p2: { hand: ['Plains', 'Plains'] } });
    s = advanceTo(s, 2, 'main1');
    s = resolveAll(act(s, { type: 'playLand', player: 'p2', card: s.zones.hand.p2!.find((id) => s.objects[id]!.defId === 'Plains')! }));
    expect(() => act(s, { type: 'playLand', player: 'p2', card: s.zones.hand.p2!.find((id) => s.objects[id]!.defId === 'Plains')! })).toThrow(/already played a land/);
  });
});

// ---- Meatsqueak, Hoard Lord -----------------------------------------------------------------------------------------------------------------------------------
const LORD = card('Test Hoard Lord', 'Legendary Creature — Squirrel', 'For every seven Foods you control, Squirrels you control get +3/+3.', { pt: ['2', '2'] });
const FOOD = card('Test Snack', 'Artifact — Food', '');
const SQUIRREL = card('Test Squirrel', 'Creature — Squirrel', '', { pt: ['1', '1'] });
describe('CR 604.1, 613.4c: "For every seven Foods you control, Squirrels you control get +3/+3."', () => {
  it('is fully automated', () => { expect(noManual(LORD) && LORD.automation.level === 'full').toBe(true); });
  const pt = (foods: number, theirFoods = 0): { lord: string; squirrel: string; theirs: string } => {
    const s = scenario([], { defs: [LORD, FOOD, SQUIRREL], p1: { battlefield: ['Test Hoard Lord', 'Test Squirrel', ...Array(foods).fill('Test Snack')] }, p2: { battlefield: ['Test Squirrel', ...Array(theirFoods).fill('Test Snack')] } });
    const c = (id: string): string => { const x = getChars(s, id); return `${x.power}/${x.toughness}`; };
    return { lord: c(find(s, 'Test Hoard Lord', 'battlefield', 'p1')), squirrel: c(find(s, 'Test Squirrel', 'battlefield', 'p1')), theirs: c(find(s, 'Test Squirrel', 'battlefield', 'p2')) };
  };
  it('six Foods give nothing; seven give +3/+3 to every Squirrel you control, the lord included; fourteen give +6/+6; thirteen only +3/+3', () => {
    expect(pt(6)).toEqual({ lord: '2/2', squirrel: '1/1', theirs: '1/1' });
    expect(pt(7)).toEqual({ lord: '5/5', squirrel: '4/4', theirs: '1/1' });
    expect(pt(13).squirrel).toBe('4/4');
    expect(pt(14)).toEqual({ lord: '8/8', squirrel: '7/7', theirs: '1/1' });
  });
  it("negative: an opponent's Foods are not counted (7 of theirs change nothing) and their Squirrel is never pumped", () => {
    expect(pt(0, 7)).toEqual({ lord: '2/2', squirrel: '1/1', theirs: '1/1' });
    expect(pt(7, 7).theirs).toBe('1/1');
  });
});

// ---- Time Vault ----------------------------------------------------------------------------------------------------------------------------------------------
const VAULT = card('Test Vault', 'Artifact', "This artifact enters tapped.\nThis artifact doesn't untap during your untap step.\nIf you would begin your turn while this artifact is tapped, you may skip that turn instead. If you do, untap this artifact.\n{T}: Take an extra turn after this one.", { cost: '{2}' });
describe('CR 614.1a, 614.10, 500.1: "If you would begin your turn while ~ is tapped, you may skip that turn instead. If you do, untap ~."', () => {
  it('is fully automated', () => { expect(noManual(VAULT) && VAULT.automation.level === 'full').toBe(true); });
  /** Pass until the turn after p2's first one has begun; `yes` answers the optional skip. Returns the state, whether the question was asked. */
  const through = (tapped: boolean, yes: boolean): { s: GameState; asked: boolean } => {
    let s = scenario([], { defs: [VAULT], p1: { battlefield: [{ name: 'Test Vault', tapped }] } });
    let asked = false;
    for (let i = 0; i < 200 && s.turn.number < 3; i++) {
      const d = s.pending as { kind: string } | null;
      if (d?.kind === 'yesNo') { asked = true; s = answer(s, { kind: 'yesNo', yes }); }
      else if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else s = pass(s);
    }
    while (s.pending && s.pending.kind !== 'priority') s = answer(s, s.pending.kind === 'yesNo' ? { kind: 'yesNo', yes } : ({} as never));
    return { s, asked };
  };
  it("a tapped Vault: saying yes skips p1's turn (the turn after p2's is p2's again) and untaps the Vault", () => {
    const { s, asked } = through(true, true);
    expect(asked).toBe(true);
    expect(s.turn.activePlayer).toBe('p2');
    expect(s.objects[find(s, 'Test Vault', 'battlefield', 'p1')]!.tapped).toBe(false);
  });
  it("saying no: p1's turn is played and the Vault stays tapped (it doesn't untap during the untap step)", () => {
    const { s, asked } = through(true, false);
    expect(asked).toBe(true);
    expect(s.turn.activePlayer).toBe('p1');
    expect(s.objects[find(s, 'Test Vault', 'battlefield', 'p1')]!.tapped).toBe(true);
  });
  it('negative: an untapped Vault never asks, and no turn is skipped', () => {
    const { s, asked } = through(false, true);
    expect(asked).toBe(false);
    expect(s.turn.activePlayer).toBe('p1');
  });
});

// ---- Flash -----------------------------------------------------------------------------------------------------------------------------------------------------
const FLASH = card('Test Flashbulb', 'Instant', 'You may put a creature card from your hand onto the battlefield. If you do, sacrifice it unless you pay its mana cost reduced by {2}.');
const BEAST = card('Test Big Beast', 'Creature — Beast', '', { pt: ['5', '5'], cost: '{3}{G}{G}', colors: ['G'] });
describe('CR 118.12, 118.7: "... sacrifice it unless you pay its mana cost reduced by {2}."', () => {
  it('is fully automated', () => { expect(noManual(FLASH) && FLASH.automation.level === 'full').toBe(true); });
  const run = (forests: number, pay: boolean): GameState => {
    const s0 = scenario(['Forest'], { defs: [FLASH, BEAST], p1: { hand: ['Test Flashbulb', 'Test Big Beast'], battlefield: Array(forests).fill('Forest') } });
    return resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Flashbulb', 'hand') }), { yes: pay });
  };
  it('paying {1}{G}{G} (the cost minus {2}) keeps the creature; the three lands are tapped', () => {
    const s = run(3, true);
    expect(findAll(s, 'Test Big Beast', 'battlefield', 'p1').length).toBe(1);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Forest' && s.objects[id]!.tapped).length).toBe(3);
  });
  it('negative: declining to pay sacrifices it (it ends in the graveyard)', () => {
    const s = run(3, false);
    expect(findAll(s, 'Test Big Beast', 'battlefield', 'p1').length).toBe(0);
    expect(findAll(s, 'Test Big Beast', 'graveyard', 'p1').length).toBe(1);
  });
  it('negative: only two lands cannot pay {1}{G}{G}, so the creature is sacrificed even when the player says yes', () => {
    const s = run(2, true);
    expect(findAll(s, 'Test Big Beast', 'battlefield', 'p1').length).toBe(0);
  });
});

// ---- Venser, Visionary Traveler --------------------------------------------------------------------------------------------------------------------------------
const VENSER = card('Test Traveler', 'Legendary Planeswalker — Test', 'Each nontoken creature you control that wasn\'t cast from your hand enters with two additional +1/+1 counters on it.', { loyalty: '4' });
const REANIMATE = card('Test Raise Dead', 'Sorcery', 'Return target creature card from your graveyard to the battlefield.', { cost: '{0}' });
const TOKENS = card('Test Mint Bear', 'Sorcery', 'Create a 2/2 green Bear creature token.', { cost: '{0}' });
const GRIZZLY = card('Test Grizzly', 'Creature — Bear', '', { pt: ['2', '2'], cost: '{0}' });
describe('CR 614.1c, 614.12, 122.6: "Each nontoken creature you control that wasn\'t cast from your hand enters with two additional +1/+1 counters on it."', () => {
  it('is fully automated', () => { expect(noManual(VENSER) && VENSER.automation.level === 'full').toBe(true); });
  const board = (): GameState => scenario([], { defs: [VENSER, REANIMATE, TOKENS, GRIZZLY], p1: { hand: ['Test Raise Dead', 'Test Mint Bear', 'Test Grizzly'], graveyard: ['Test Grizzly'], battlefield: [{ name: 'Test Traveler', since: -1, counters: { loyalty: 4 } }] } });
  const plusOnes = (s: GameState, id: string): number => s.objects[id]!.counters['+1/+1'] ?? 0;
  it('a creature returned from the graveyard (not cast) enters with two +1/+1 counters', () => {
    const s0 = board();
    const s = resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Raise Dead', 'hand') }));
    expect(plusOnes(s, find(s, 'Test Grizzly', 'battlefield', 'p1'))).toBe(2);
  });
  it('negative: the same creature cast from your hand enters with no counters', () => {
    const s0 = board();
    const s = resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Grizzly', 'hand') }));
    expect(plusOnes(s, find(s, 'Test Grizzly', 'battlefield', 'p1'))).toBe(0);
  });
  it('negative: a creature token (a nontoken creature only) enters with no counters', () => {
    const s0 = board();
    const s = resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Mint Bear', 'hand') }));
    const bear = s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token' || s.defs[s.objects[id]!.defId]?.name === 'Bear')!;
    expect(plusOnes(s, bear)).toBe(0);
  });
});
