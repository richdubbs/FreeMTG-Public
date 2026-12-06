/**
 * edh-e-123 (Commander group E, unclaimed cards of edh-e-100/102/103): the round's readings played through the engine with synthetic cards compiled by the game's default
 * compiler (invented names, design 6.10), in four-player games. Each test is named after the rule it checks, with its negative case. Scryfall rulings were fetched; CR cites were checked against the 2026-09-25 Comprehensive Rules text unless the record lists them as unverified.
 *
 *   CR 122.1, 702.62a-b, 608.2c, 611.2c   "You may exile it and put three time counters on it. If you do, exile up to one target creature and put three time counters on it. Each card
 *                                         exiled this way that doesn't have suspend gains suspend." (Sinister Concierge)
 *   CR 614.1a, 608.2n, 122.1, 702.62a-b   "Exile that card with three time counters on it instead of putting it into your graveyard as it resolves. Then if the exiled card doesn't have
 *                                         suspend, it gains suspend." (Gandalf of the Secret Fire)
 *   CR 121.1, 122.1, 202.3, 608.2d        "Draw two cards, then you may exile a nonland card from your hand with a number of time counters on it equal to its mana value. Then target
 *                                         opponent does the same. Cards exiled this way that don't have suspend gain suspend." (The Wedding of River Song)
 *   CR 607.2a, 608.2d, 601.2, 202.3       "You may cast any number of spells from among cards exiled with this artifact with total mana value X or less without paying their mana
 *                                         costs." (Rod of Absorption)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, listLegalActions, type CardDef, type GameState, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { mpScenario, passUntil } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const obj = (id: string): TargetChoice => ({ kind: 'object', id }) as TargetChoice;
const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const inExile = (s: GameState, name: string): string | undefined => s.zones.exile.find((id) => nameOf(s, id) === name);
const hasSuspend = (s: GameState, id: string): number => getChars(s, id).keywords.filter((k) => k.keyword === 'suspend').length;

interface Script { numbers?: number[]; yes?: boolean[]; targets?: TargetChoice[][]; objects?: (string[] | ((options: string[], s: GameState) => string[]))[] }
/** Answer the decisions that come up until someone has priority. */
function drive(s0: GameState, script: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 100 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: script.numbers?.shift() ?? p.min });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'chooseObjects') { const pick = script.objects?.shift(); const ids = typeof pick === 'function' ? pick(p.options as string[], s) : pick ?? (p.options as string[]).slice(0, p.min); s = answer(s, { kind: 'chooseObjects', ids }); }
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
/** Everyone passes until the stack is empty again, answering what comes up. */
function settle(s0: GameState, script: Script = {}): GameState {
  let s = drive(s0, script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 60; guard++) s = drive(act(s, { type: 'pass', player: s.pending.player }), script);
  return s;
}
const cast = (s: GameState, name: string, script: Script = {}, player: PlayerId = 'p1'): GameState => settle(drive(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), script), script);
/** The options of a choice whose card has this name. */
const named = (...ns: string[]) => (options: string[], s: GameState): string[] => options.filter((id) => ns.includes(nameOf(s, id)));

// ---- Sinister Concierge -----------------------------------------------------------------------------------------------------------------------------------------------------

const GLOOM = card('Test Gloom Imp', 'Creature — Imp', "When this creature dies, you may exile it and put three time counters on it. If you do, exile up to one target creature and put three time counters on it. Each card exiled this way that doesn't have suspend gains suspend.", { pt: ['1', '1'] });
const SMITE = card('Test Smite', 'Instant', 'Destroy target creature.');
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const SLOWPOKE = card('Test Slowpoke', 'Creature — Snail', 'Suspend 5—{0}', { pt: ['1', '1'] });

describe('CR 122.1, 702.62a-b, 608.2c: "you may exile it and put three time counters on it. If you do, exile up to one target creature and put three time counters on it. Each card exiled this way that doesn\'t have suspend gains suspend."', () => {
  const setup = (): GameState => mpScenario({
    defs: [GLOOM, SMITE, BEAR, SLOWPOKE],
    zones: { p1: { hand: ['Test Smite'], battlefield: ['Test Gloom Imp'] }, p2: { battlefield: ['Test Bear', 'Test Slowpoke'] }, p3: { battlefield: [] }, p4: { battlefield: [] } },
  });
  const kill = (s: GameState, script: Script): GameState => cast(s, 'Test Smite', { targets: [[obj(find(s, 'Test Gloom Imp', 'battlefield', 'p1'))]], ...script });
  it('is automated', () => expect(full(GLOOM)).toBe(true));
  it('you exile it and the chosen creature, each with three time counters, and each has suspend in exile', () => {
    const s0 = setup();
    const s = kill(s0, { yes: [true], targets: [[obj(find(s0, 'Test Gloom Imp', 'battlefield', 'p1'))], [obj(find(s0, 'Test Bear', 'battlefield', 'p2'))]] });
    const imp = inExile(s, 'Test Gloom Imp');
    const bear = inExile(s, 'Test Bear');
    expect(imp).toBeDefined();
    expect(bear).toBeDefined();
    expect(s.objects[imp!]!.counters['time']).toBe(3);
    expect(s.objects[bear!]!.counters['time']).toBe(3);
    expect(hasSuspend(s, imp!)).toBe(1);
    expect(hasSuspend(s, bear!)).toBe(1);
  });
  it('negative: not exiling it (a "no") leaves it in the graveyard and the creature on the battlefield', () => {
    const s0 = setup();
    const s = kill(s0, { yes: [false], targets: [[obj(find(s0, 'Test Gloom Imp', 'battlefield', 'p1'))], [obj(find(s0, 'Test Bear', 'battlefield', 'p2'))]] });
    expect(inExile(s, 'Test Gloom Imp')).toBeUndefined();
    expect(s.zones.graveyard.p1!.map((id) => nameOf(s, id))).toContain('Test Gloom Imp');
    expect(s.zones.battlefield.map((id) => nameOf(s, id))).toContain('Test Bear');
  });
  it('"up to one": with no creature chosen only it is exiled, with its counters and suspend', () => {
    const s0 = setup();
    const s = kill(s0, { yes: [true], targets: [[obj(find(s0, 'Test Gloom Imp', 'battlefield', 'p1'))], []] });
    const imp = inExile(s, 'Test Gloom Imp');
    expect(s.objects[imp!]!.counters['time']).toBe(3);
    expect(hasSuspend(s, imp!)).toBe(1);
    expect(s.zones.exile.length).toBe(1);
  });
  it('CR 702.62a: a card that has suspend already keeps its own (no second suspend is granted)', () => {
    const s0 = setup();
    const s = kill(s0, { yes: [true], targets: [[obj(find(s0, 'Test Gloom Imp', 'battlefield', 'p1'))], [obj(find(s0, 'Test Slowpoke', 'battlefield', 'p2'))]] });
    const slow = inExile(s, 'Test Slowpoke')!;
    expect(s.objects[slow]!.counters['time']).toBe(3);
    expect(hasSuspend(s, slow)).toBe(1);
  });
});

// ---- Gandalf of the Secret Fire -----------------------------------------------------------------------------------------------------------------------------------------

const WIZARD = card('Test Storm Wizard', 'Creature — Wizard', "Whenever you cast an instant or sorcery spell from your hand during an opponent's turn, exile that card with three time counters on it instead of putting it into your graveyard as it resolves. Then if the exiled card doesn't have suspend, it gains suspend.", { pt: ['2', '2'] });
const SIP = card('Test Sip', 'Instant', 'You gain 3 life.');
const GULP = card('Test Gulp', 'Sorcery', 'You gain 2 life.');
const WARDEN = card('Test Warden', 'Creature — Human', 'Flash', { pt: ['1', '1'] });

describe('CR 614.1a, 608.2n, 122.1, 702.62a-b: "exile that card with three time counters on it instead of putting it into your graveyard as it resolves. Then if the exiled card doesn\'t have suspend, it gains suspend."', () => {
  const setup = (): GameState => mpScenario({
    defs: [WIZARD, SIP, GULP, WARDEN],
    zones: { p1: { hand: ['Test Sip', 'Test Gulp', 'Test Warden'], battlefield: ['Test Storm Wizard'] }, p2: {}, p3: {}, p4: {} },
  });
  /** p2's turn, main phase, p1 holds priority after p2 passed (so p1 can cast instants). */
  const oppTurn = (s: GameState): GameState => passUntil(s, (t) => t.turn.activePlayer === 'p2' && t.turn.step === 'upkeep' && t.pending?.player === 'p1', 'p1 holds priority in p2 upkeep');
  it('is automated', () => expect(full(WIZARD)).toBe(true));
  it('the spell cast on an opponent\'s turn resolves (3 life), then is exiled with three time counters and has suspend', () => {
    const s0 = oppTurn(setup());
    const life = lifeOf(s0, 'p1');
    const s = cast(s0, 'Test Sip');
    expect(lifeOf(s, 'p1')).toBe(life + 3);
    const sip = inExile(s, 'Test Sip');
    expect(sip).toBeDefined();
    expect(s.objects[sip!]!.counters['time']).toBe(3);
    expect(hasSuspend(s, sip!)).toBe(1);
    expect(s.zones.graveyard.p1!.map((id) => nameOf(s, id))).not.toContain('Test Sip');
  });
  it('negative: a spell cast on your own turn goes to the graveyard as usual (the trigger is for an opponent\'s turn)', () => {
    const s = cast(setup(), 'Test Gulp');
    expect(inExile(s, 'Test Gulp')).toBeUndefined();
    expect(s.zones.graveyard.p1!.map((id) => nameOf(s, id))).toContain('Test Gulp');
  });
  it('negative: a creature spell is no instant or sorcery spell: it enters the battlefield', () => {
    const s = cast(oppTurn(setup()), 'Test Warden');
    expect(inExile(s, 'Test Warden')).toBeUndefined();
    expect(s.zones.battlefield.map((id) => nameOf(s, id))).toContain('Test Warden');
  });
});

// ---- The Wedding of River Song ----------------------------------------------------------------------------------------------------------------------------------------

const VOW = card('Test Time Vow', 'Sorcery', "Draw two cards, then you may exile a nonland card from your hand with a number of time counters on it equal to its mana value. Then target opponent does the same. Cards exiled this way that don't have suspend gain suspend.", { cost: '{0}' });
const TWO = card('Test Twofer', 'Sorcery', 'You gain 1 life.', { cost: '{1}{G}' });
const THREE = card('Test Threefer', 'Sorcery', 'You gain 1 life.', { cost: '{2}{G}' });
const FREE = card('Test Freebie', 'Sorcery', 'You gain 1 life.', { cost: '{0}' });
const SLOWPOKE2 = card('Test Slow Pet', 'Creature — Snail', 'Suspend 5—{0}', { cost: '{2}', pt: ['1', '1'] });

describe('CR 121.1, 122.1, 202.3, 608.2d, 702.62b: "Draw two cards, then you may exile a nonland card from your hand with a number of time counters on it equal to its mana value. Then target opponent does the same. Cards exiled this way that don\'t have suspend gain suspend."', () => {
  const setup = (): GameState => mpScenario({
    defs: [VOW, TWO, THREE, FREE, SLOWPOKE2],
    zones: { p1: { hand: ['Test Time Vow', 'Test Twofer', 'Plains'] }, p2: { hand: ['Test Threefer', 'Test Freebie', 'Test Slow Pet', 'Plains'] }, p3: { hand: ['Test Twofer'] }, p4: {} },
  });
  const handNames = (s: GameState, p: PlayerId): string[] => s.zones.hand[p]!.map((id) => nameOf(s, id));
  it('is automated', () => expect(full(VOW)).toBe(true));
  it('you draw two cards and exile a nonland card from your hand with time counters equal to its mana value; the chosen opponent does the same: draws two, then may exile one', () => {
    const s0 = setup();
    const s = cast(s0, 'Test Time Vow', { targets: [[{ kind: 'player', id: 'p2' } as TargetChoice]], yes: [true, true], objects: [named('Test Twofer', 'Test Threefer'), named('Test Twofer', 'Test Threefer')] }); // Test Twofer is your one nonland card; the opponent picks Test Threefer
    const two = inExile(s, 'Test Twofer');
    const three = inExile(s, 'Test Threefer');
    expect(s.objects[two!]!.counters['time']).toBe(2);
    expect(s.objects[three!]!.counters['time']).toBe(3);
    expect(hasSuspend(s, two!)).toBe(1);
    expect(hasSuspend(s, three!)).toBe(1);
    expect(s.zones.hand.p2!.length).toBe(s0.zones.hand.p2!.length + 2 - 1); // p2 drew two and exiled one (CR 608.2c: "does the same" is the whole instruction)
    expect(s.zones.hand.p1!.length).toBe(s0.zones.hand.p1!.length - 1 + 2 - 1); // the spell leaves, two drawn, one exiled
    expect(handNames(s, 'p3')).toEqual(['Test Twofer']);
  });
  it('negative: "may": declining exiles nothing from your hand (the opponent still may)', () => {
    const s = cast(setup(), 'Test Time Vow', { targets: [[{ kind: 'player', id: 'p2' } as TargetChoice]], yes: [false, true], objects: [named('Test Threefer')] });
    expect(inExile(s, 'Test Twofer')).toBeUndefined();
    expect(inExile(s, 'Test Threefer')).toBeDefined();
  });
  it('CR 202.3, 702.62b: a card with mana value 0 gains suspend but gets no time counter; a card with a suspend of its own keeps it', () => {
    const s = cast(setup(), 'Test Time Vow', { targets: [[{ kind: 'player', id: 'p2' } as TargetChoice]], yes: [false, true], objects: [named('Test Freebie')] });
    const free = inExile(s, 'Test Freebie')!;
    expect(s.objects[free]!.counters['time'] ?? 0).toBe(0);
    expect(hasSuspend(s, free)).toBe(1);
    const t = cast(setup(), 'Test Time Vow', { targets: [[{ kind: 'player', id: 'p2' } as TargetChoice]], yes: [false, true], objects: [named('Test Slow Pet')] });
    const pet = inExile(t, 'Test Slow Pet')!;
    expect(t.objects[pet]!.counters['time']).toBe(2);
    expect(hasSuspend(t, pet)).toBe(1);
  });
  it('negative: a land card cannot be chosen (nonland only)', () => {
    const s = cast(setup(), 'Test Time Vow', { targets: [[{ kind: 'player', id: 'p2' } as TargetChoice]], yes: [true, false], objects: [(options, st) => { expect(options.map((id) => nameOf(st, id))).not.toContain('Plains'); return named('Test Twofer')(options, st); }] });
    expect(inExile(s, 'Test Twofer')).toBeDefined();
  });
});

// ---- Rod of Absorption ------------------------------------------------------------------------------------------------------------------------------------------------

const ROD = card('Test Absorbing Rod', 'Artifact', "Whenever a player casts an instant or sorcery spell, exile it instead of putting it into a graveyard as it resolves.\n{X}, {T}, Sacrifice this artifact: You may cast any number of spells from among cards exiled with this artifact with total mana value X or less without paying their mana costs.", { cost: '{0}' });
const ONE = card('Test One', 'Instant', 'You gain 1 life.', { cost: '{1}' });
const TWOS = card('Test Two', 'Instant', 'You gain 2 life.', { cost: '{2}' });
const FOUR = card('Test Four', 'Sorcery', 'You gain 4 life.', { cost: '{4}' });

describe('CR 607.2a, 608.2d, 601.2, 202.3, 118.9: "You may cast any number of spells from among cards exiled with this artifact with total mana value X or less without paying their mana costs."', () => {
  it('is automated', () => expect(full(ROD)).toBe(true));
  it('the spells the Rod exiled can be cast free, any number of them up to a total mana value of X (3: the one and the two; not the four)', () => {
    let s = mpScenario({ defs: [ROD, ONE, TWOS, FOUR], zones: { p1: { hand: ['Test One', 'Test Two', 'Test Four'], battlefield: ['Test Absorbing Rod', ...Array<string>(12).fill('Plains')] }, p2: {}, p3: {}, p4: {} } });
    s = cast(s, 'Test One');
    s = cast(s, 'Test Two');
    s = cast(s, 'Test Four');
    expect(s.zones.exile.map((id) => nameOf(s, id)).sort()).toEqual(['Test Four', 'Test One', 'Test Two']);
    const life = lifeOf(s, 'p1');
    const rod = find(s, 'Test Absorbing Rod', 'battlefield', 'p1');
    const la = listLegalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === rod && !a.isMana);
    expect(la).toBeDefined();
    const script: Script = { numbers: [3], objects: [named('Test One', 'Test Two')] };
    s = settle(drive(act(s, la!.action), script), script);
    expect(lifeOf(s, 'p1')).toBe(life + 1 + 2);
    expect(inExile(s, 'Test Four')).toBeDefined();
    expect(s.zones.battlefield.map((id) => nameOf(s, id))).not.toContain('Test Absorbing Rod');
  });
  it('negative: the total of the chosen spells\' mana values may not pass X (X = 2 refuses the one and the two together, 3 > 2), and nothing is cast', () => {
    let s = mpScenario({ defs: [ROD, ONE, TWOS, FOUR], zones: { p1: { hand: ['Test One', 'Test Two'], battlefield: ['Test Absorbing Rod', ...Array<string>(12).fill('Plains')] }, p2: {}, p3: {}, p4: {} } });
    s = cast(cast(s, 'Test One'), 'Test Two');
    const rod = find(s, 'Test Absorbing Rod', 'battlefield', 'p1');
    const la = listLegalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === rod && !a.isMana);
    const script: Script = { numbers: [2], objects: [named('Test One', 'Test Two')] };
    expect(() => settle(drive(act(s, la!.action), script), script)).toThrow(/Action rejected/);
    const ok: Script = { numbers: [2], objects: [named('Test Two')] };
    const t = settle(drive(act(s, la!.action), ok), ok);
    expect(inExile(t, 'Test One')).toBeDefined();
    expect(inExile(t, 'Test Two')).toBeUndefined();
  });
});
