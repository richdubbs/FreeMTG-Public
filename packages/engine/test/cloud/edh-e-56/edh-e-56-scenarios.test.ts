/**
 * Commander group E, second batch, group hand-draw, round edh-e-56 (code edhe56): the round's readings played through the engine with synthetic cards compiled by the game's
 * default compiler (invented names and wordings, design 6.10), in four-player games. Each test is named after the rule it checks, with its negative case. CR cites were checked against
 * the Comprehensive Rules text of 2026-09-25 (media.wizards.com), and the Scryfall rulings of the real cards were read (2026-11-07).
 *
 *   CR 701.6a, 603.2, 707.10    "Whenever a spell you've cast is countered, draw a card."
 *   CR 701.9a, 608.2c           "Target player draws a card, then discards a card. If that player discards an artifact card this way, untap this creature."
 *   CR 701.27a, 701.26b         "{T}: Draw a card, then discard a card. If a creature card is discarded this way, untap this creature, then transform it."
 *   CR 120.3, 608.2d            "When this creature enters, you may have this creature deal 2 damage to another creature you control. If you do, draw a card."
 *   CR 205.2a, 603.12, 608.2h   "At the beginning of combat on your turn, you may discard a card. When you do, this creature deals X damage to any target, where X is the number of card types the discarded card has."
 *   CR 701.24a, 603.7           "Shuffle a card from your hand into your library. If you do, draw two cards at the beginning of the next turn's upkeep."
 *   CR 118.12, 701.21a, 701.9a  "When this creature enters, you may sacrifice a creature or discard a creature card. If you do, draw a card."
 *   CR 701.17a, 608.2d          "Whenever this creature enters or attacks, mill five cards. You may put a creature card and/or a land card from among them into your hand."
 *   CR 601.2a, 603.4, 707.10    "Whenever this creature or another creature you control enters, if you cast it from anywhere other than your hand, it gets +2/+0 and gains haste until end of turn."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type PlayerId, type TargetChoice } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const defName = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const handOf = (s: GameState, p: PlayerId): string[] => s.zones.hand[p]!.map((id) => defName(s, id));
const gyOf = (s: GameState, p: PlayerId): string[] => s.zones.graveyard[p]!.map((id) => defName(s, id));
const onField = (s: GameState, name: string): ObjectId | undefined => s.zones.battlefield.find((id) => defName(s, id) === name);
const player = (id: PlayerId): TargetChoice => ({ kind: 'player', id }) as TargetChoice;
const object = (id: ObjectId): TargetChoice => ({ kind: 'object', id }) as TargetChoice;

interface Script { yes?: boolean[]; targets?: TargetChoice[][]; pick?: string[]; seen?: string[][] }
/** Answer the decisions that come up until someone has priority. `pick` names (in order) the cards chosen among the options of each object choice; `seen` records the option names offered. */
function drive(s0: GameState, script: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 100 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.min });
    else if (p.kind === 'chooseObjects') {
      script.seen?.push(p.options.map((o) => defName(s, o)));
      const want = script.pick?.shift();
      const ids = want === undefined || want === '' ? p.options.slice(0, p.min) : p.options.filter((o) => defName(s, o) === want).slice(0, Math.max(p.min, 1));
      s = answer(s, { kind: 'chooseObjects', ids });
    }
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
function settle(s0: GameState, script: Script = {}): GameState {
  let s = drive(s0, script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 60; guard++) s = drive(act(s, { type: 'pass', player: s.pending.player }), script);
  return s;
}
const cast = (s: GameState, name: string, script: Script = {}, who: PlayerId = 'p1'): GameState => settle(drive(act(s, { type: 'cast', player: who, card: find(s, name, 'hand', who) }), script), script);
const pt = (s: GameState, id: ObjectId): string => { const c = getChars(s, id)!; return `${c.power}/${c.toughness}`; };
const hasHaste = (s: GameState, id: ObjectId): boolean => getChars(s, id)!.abilities.some((a) => JSON.stringify(a).includes('"keyword":"haste"'));
/** Pass priority (all players in turn) while the stack is empty and the step is `step`: the game moves on to the next step. */
const leaveStep = (s0: GameState, step: string): GameState => { let s = s0; for (let g = 0; g < 8 && s.pending?.kind === 'priority' && s.zones.stack.length === 0 && s.turn.step === step; g++) s = act(s, { type: 'pass', player: s.pending.player }); return s; };

const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const GIANT = card('Test Giant', 'Creature — Giant', '', { pt: ['4', '4'] });
const FOREST = card('Forest', 'Basic Land — Forest', '');
const TRINKET = card('Test Trinket', 'Artifact', '');
const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '', { pt: ['2', '2'] });

// ---- "Whenever a spell you've cast is countered, draw a card." -----------------------------------------------------------------------------------------------------------------------

const PRESENCE = card('Test Presence', 'Enchantment', "Whenever a spell you've cast is countered, draw a card.");
const GAIN = card('Test Gain', 'Instant', 'You gain 1 life.');
const NEGATE = card('Test Negate', 'Instant', 'Counter target spell.');
const PUMP = card('Test Pump', 'Instant', 'Target creature gets +1/+1 until end of turn.');
const SLAY = card('Test Slay', 'Instant', 'Destroy target creature.');

describe("CR 701.6a, 603.2, 707.10: \"Whenever a spell you've cast is countered, draw a card.\"", () => {
  const defs = [PRESENCE, GAIN, NEGATE, PUMP, SLAY, BEAR, FOREST];
  const setup = (): GameState => mpScenario({ defs, zones: { p1: { hand: ['Test Gain', 'Test Negate'], battlefield: ['Test Presence'] }, p2: { hand: ['Test Gain', 'Test Negate'] } } });
  const stackTop = (s: GameState): ObjectId => s.zones.stack[s.zones.stack.length - 1]!;
  it('is automated', () => expect(full(PRESENCE)).toBe(true));
  it('your spell countered by an opponent: you draw a card', () => {
    let s = drive(act(setup(), { type: 'cast', player: 'p1', card: find(setup(), 'Test Gain', 'hand', 'p1') }));
    const h0 = handOf(s, 'p1').length;
    const gain = stackTop(s);
    s = act(s, { type: 'pass', player: 'p1' });
    s = drive(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Negate', 'hand', 'p2') }), { targets: [[object(gain)]] });
    s = settle(s);
    expect(lifeOf(s, 'p1')).toBe(20); // Test Gain was countered
    expect(handOf(s, 'p1').length).toBe(h0 + 1);
  });
  it("negative: an opponent's spell countered by you is not a spell you've cast: no card", () => {
    const s0 = setup();
    let s = act(s0, { type: 'pass', player: 'p1' }); // p1 passes with an empty stack: Bob may cast an instant
    s = drive(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Gain', 'hand', 'p2') }));
    const theirs = stackTop(s);
    for (const who of ['p2', 'p3', 'p4'] as const) s = act(s, { type: 'pass', player: who });
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p1' });
    const h0 = handOf(s, 'p1').length;
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Negate', 'hand', 'p1') }), { targets: [[object(theirs)]] });
    s = settle(s);
    expect(lifeOf(s, 'p2')).toBe(20); // their Test Gain was countered
    expect(handOf(s, 'p1').length).toBe(h0 - 1); // the counterspell left the hand, nothing was drawn
  });
  it("negative (ruling 2018-04-27): a spell that does not resolve because its target became illegal is not countered: no card", () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Pump'], battlefield: ['Test Presence', 'Test Bear'] }, p2: { hand: ['Test Slay'] } } });
    const bear = onField(s0, 'Test Bear')!;
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Pump', 'hand', 'p1') }), { targets: [[object(bear)]] });
    s = act(s, { type: 'pass', player: 'p1' });
    const h0 = handOf(s, 'p1').length;
    s = drive(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Slay', 'hand', 'p2') }), { targets: [[object(bear)]] });
    s = settle(s);
    expect(onField(s, 'Test Bear')).toBeUndefined();
    expect(handOf(s, 'p1').length).toBe(h0);
  });
  it('negative: your spell that resolves draws nothing', () => {
    const s0 = setup();
    const s = cast(s0, 'Test Gain');
    expect(lifeOf(s, 'p1')).toBe(21);
    expect(handOf(s, 'p1').length).toBe(handOf(s0, 'p1').length - 1);
  });
});

// ---- "If that player discards an artifact card this way, untap this creature." ---------------------------------------------------------------------------------------------------------

const AUGUR = card('Test Augur', 'Creature — Wizard', 'Test Augur: {T}: Target player draws a card, then discards a card. If that player discards an artifact card this way, untap this creature.'.replace('Test Augur: ', ''), { pt: ['1', '1'] });

describe('CR 701.9a, 608.2c: "{T}: Target player draws a card, then discards a card. If that player discards an artifact card this way, untap this creature."', () => {
  const defs = [AUGUR, TRINKET, BEAR, FOREST];
  const setup = (opp = false): GameState => mpScenario({ defs, zones: { p1: { battlefield: ['Test Augur'], hand: opp ? [] : ['Test Trinket'] }, p2: { hand: opp ? ['Test Trinket'] : [] } } });
  const tapped = (s: GameState): boolean => s.objects[onField(s, 'Test Augur')!]!.tapped;
  const run = (s0: GameState, who: PlayerId, pick: string): GameState => {
    const augur = onField(s0, 'Test Augur')!;
    return settle(drive(act(s0, { type: 'activate', player: 'p1', source: augur, ability: 'p:0:0' }), { targets: [[player(who)]], pick: [pick, pick] }), { pick: [pick] });
  };
  it('is automated', () => expect(full(AUGUR)).toBe(true));
  it('you discard the artifact card: the Augur untaps', () => {
    const s = run(setup(), 'p1', 'Test Trinket');
    expect(gyOf(s, 'p1')).toContain('Test Trinket');
    expect(tapped(s)).toBe(false);
  });
  it('another player discards the artifact card (that player, not you): the Augur untaps', () => {
    const s = run(setup(true), 'p2', 'Test Trinket');
    expect(gyOf(s, 'p2')).toContain('Test Trinket');
    expect(tapped(s)).toBe(false);
  });
  it('negative: the card discarded is not an artifact: the Augur stays tapped', () => {
    const s = run(setup(), 'p1', 'Plains');
    expect(gyOf(s, 'p1')).toEqual(['Plains']);
    expect(tapped(s)).toBe(true);
  });
});

// ---- "{T}: Draw a card, then discard a card. If a creature card is discarded this way, untap this creature, then transform it." ----------------------------------------------------------------

const SCHOLAR_TEXT = '{T}: Draw a card, then discard a card. If a creature card is discarded this way, untap this creature, then transform it.';
const SCHOLAR = compileCard({ name: 'Test Scholar // Test Brute', layout: 'transform', mana_cost: '{0}', type_line: 'Creature — Human // Creature — Human', colors: [], card_faces: [
  { name: 'Test Scholar', mana_cost: '{0}', type_line: 'Creature — Human', oracle_text: SCHOLAR_TEXT, power: '0', toughness: '1', colors: [] },
  { name: 'Test Brute', mana_cost: '', type_line: 'Creature — Human', oracle_text: '', power: '5', toughness: '4', colors: [] },
] } as never);

describe('CR 701.27a, 701.26b: "{T}: Draw a card, then discard a card. If a creature card is discarded this way, untap this creature, then transform it."', () => {
  const defs = [SCHOLAR, BEAR, FOREST];
  const setup = (): GameState => mpScenario({ defs, zones: { p1: { battlefield: ['Test Scholar // Test Brute'], hand: ['Test Bear'] } } });
  const scholar = (s: GameState): ObjectId => s.zones.battlefield.find((id) => defName(s, id).startsWith('Test Scholar'))!;
  const run = (pick: string): GameState => { const s0 = setup(); const sc = { pick: [pick] }; return settle(drive(act(s0, { type: 'activate', player: 'p1', source: scholar(s0), ability: 'p:0:0' }), sc), sc); };
  it('is automated', () => expect(SCHOLAR.faces[0]!.abilities.every((a) => a.kind !== 'manual')).toBe(true));
  it('a creature card discarded: the Scholar untaps and transforms (it, the Scholar itself, not the discarded card)', () => {
    const s = run('Test Bear');
    const id = scholar(s);
    expect(s.objects[id]!.face).toBe(1);
    expect(s.objects[id]!.tapped).toBe(false);
    expect(gyOf(s, 'p1')).toEqual(['Test Bear']);
  });
  it('negative: a land card discarded: still tapped and not transformed', () => {
    const s = run('Plains');
    const id = scholar(s);
    expect(s.objects[id]!.face).toBe(0);
    expect(s.objects[id]!.tapped).toBe(true);
  });
});

// ---- "you may have this creature deal 2 damage to another creature you control. If you do, draw a card." -----------------------------------------------------------------------------------

const GUARD = card('Test Guard', 'Creature — Noble', 'When this creature enters, you may have this creature deal 2 damage to another creature you control. If you do, draw a card.', { pt: ['3', '3'] });

describe('CR 120.3, 608.2d: "When this creature enters, you may have this creature deal 2 damage to another creature you control. If you do, draw a card."', () => {
  const defs = [GUARD, BEAR, GIANT, FOREST];
  const setup = (): GameState => mpScenario({ defs, zones: { p1: { hand: ['Test Guard'], battlefield: ['Test Giant'] }, p2: { battlefield: ['Test Bear'] } } });
  it('is automated', () => expect(full(GUARD)).toBe(true));
  it('yes: the one other creature you control (never the opponent\'s Bear, never the Guard itself) is dealt 2 damage and you draw a card', () => {
    const s0 = setup();
    const s = cast(s0, 'Test Guard', { yes: [true] });
    expect(s.objects[onField(s, 'Test Giant')!]!.damage).toBe(2);
    expect(s.objects[onField(s, 'Test Bear')!]!.damage).toBe(0);
    expect(s.objects[onField(s, 'Test Guard')!]!.damage).toBe(0);
    expect(handOf(s, 'p1').length).toBe(handOf(s0, 'p1').length); // cast one, drew one
  });
  it('negative: creature cards in your hand or graveyard are no choice: with Giant and Bear cards there and a second Giant on the battlefield, only the battlefield Giants are offered', () => {
    const seen: string[][] = [];
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Guard', 'Test Bear'], graveyard: ['Test Bear'], battlefield: ['Test Giant', 'Test Giant'] } } });
    const s = cast(s0, 'Test Guard', { yes: [true], seen });
    expect(seen.flat()).toEqual(['Test Giant', 'Test Giant']);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.damage === 2).length).toBe(1);
    expect(handOf(s, 'p1')).toContain('Test Bear');
  });
  it('negative: the "may" declined: no damage and no card', () => {
    const s0 = setup();
    const s = cast(s0, 'Test Guard', { yes: [false] });
    expect(s.objects[onField(s, 'Test Giant')!]!.damage).toBe(0);
    expect(handOf(s, 'p1').length).toBe(handOf(s0, 'p1').length - 1);
  });
  it('with no other creature you control there is nothing to choose, so the optional part is not done and no card is drawn (CR 608.2d; ruling 2019-10-04 "if you chose one")', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Guard'] }, p2: { battlefield: ['Test Bear'] } } });
    const s = cast(s0, 'Test Guard', { yes: [true] });
    expect(s.objects[onField(s, 'Test Bear')!]!.damage).toBe(0);
    expect(handOf(s, 'p1').length).toBe(handOf(s0, 'p1').length - 1); // no card drawn
  });
});

// ---- "At the beginning of combat on your turn, you may discard a card. When you do, ... X damage ... number of card types the discarded card has." ---------------------------------------------

const MANTICORE = card('Test Manticore', 'Enchantment Creature — Manticore', 'At the beginning of combat on your turn, you may discard a card. When you do, this creature deals X damage to any target, where X is the number of card types the discarded card has.', { pt: ['4', '4'] });

describe('CR 205.2a, 603.12, 608.2h: "..., you may discard a card. When you do, this creature deals X damage to any target, where X is the number of card types the discarded card has."', () => {
  const defs = [MANTICORE, GOLEM, BEAR, TRINKET, FOREST];
  const setup = (): GameState => mpScenario({ defs, zones: { p1: { battlefield: ['Test Manticore'], hand: ['Test Golem', 'Test Bear', 'Forest'] } } });
  const toCombat = (s0: GameState, script: Script): GameState => settle(drive(leaveStep(s0, 'main1'), script), script);
  it('is automated', () => expect(full(MANTICORE)).toBe(true));
  it('discarding an artifact creature card (two card types): 2 damage', () => {
    const s = toCombat(setup(), { yes: [true], pick: ['Test Golem'], targets: [[player('p2')]] });
    expect(lifeOf(s, 'p2')).toBe(18);
    expect(gyOf(s, 'p1')).toEqual(['Test Golem']);
  });
  it('discarding a creature card (one card type): 1 damage; a land card: 1 damage', () => {
    expect(lifeOf(toCombat(setup(), { yes: [true], pick: ['Test Bear'], targets: [[player('p2')]] }), 'p2')).toBe(19);
    expect(lifeOf(toCombat(setup(), { yes: [true], pick: ['Forest'], targets: [[player('p2')]] }), 'p2')).toBe(19);
  });
  it('negative: the "may" declined: nothing is discarded and no damage is dealt', () => {
    const s = toCombat(setup(), { yes: [false] });
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(gyOf(s, 'p1')).toEqual([]);
  });
});

// ---- "Shuffle a card from your hand into your library. If you do, draw two cards at the beginning of the next turn's upkeep." ---------------------------------------------------------------------

const LEGACY = card('Test Legacy', 'Instant', "Shuffle a card from your hand into your library. If you do, draw two cards at the beginning of the next turn's upkeep.");

describe("CR 701.24a, 603.7: \"Shuffle a card from your hand into your library. If you do, draw two cards at the beginning of the next turn's upkeep.\"", () => {
  const defs = [LEGACY, BEAR, FOREST];
  /** Pass until the next turn's upkeep has begun and its triggers have resolved. */
  const nextUpkeep = (s0: GameState): GameState => {
    let s = s0;
    const turn = s.turn.number;
    for (let g = 0; g < 200 && !(s.turn.number > turn && s.turn.step === 'upkeep' && s.zones.stack.length === 0); g++) s = s.pending?.kind === 'priority' ? act(s, { type: 'pass', player: s.pending.player }) : drive(s);
    return s;
  };
  const withoutPlains = (s: GameState): GameState => { const t = structuredClone(s); t.zones.hand['p1'] = t.zones.hand['p1']!.filter((id) => defName(t, id) !== 'Plains'); return t; };
  it('is automated', () => expect(full(LEGACY)).toBe(true));
  it("a card shuffled away: you draw two cards when the next turn's upkeep begins (not before)", () => {
    const s0 = withoutPlains(mpScenario({ defs, zones: { p1: { hand: ['Test Legacy', 'Test Bear'] } } }));
    const s1 = cast(s0, 'Test Legacy', { pick: ['Test Bear'] });
    expect(handOf(s1, 'p1')).toEqual([]);
    const s2 = nextUpkeep(s1);
    expect(s2.turn.activePlayer).not.toBe('p1');
    expect(handOf(s2, 'p1').length).toBe(2);
  });
  it('negative: no card in hand to shuffle: the "if you do" fails and nothing is drawn later', () => {
    const s0 = withoutPlains(mpScenario({ defs, zones: { p1: { hand: ['Test Legacy'] } } }));
    const s1 = cast(s0, 'Test Legacy');
    const s2 = nextUpkeep(s1);
    expect(s2.turn.number).toBeGreaterThan(s0.turn.number);
    expect(handOf(s2, 'p1').length).toBe(0);
  });
});

// ---- "you may sacrifice a creature or discard a creature card. If you do, draw a card." ----------------------------------------------------------------------------------------------------------

const LURKER = card('Test Lurker', 'Creature — Horror', 'When this creature enters, you may sacrifice a creature or discard a creature card. If you do, draw a card.', { pt: ['2', '2'] });

describe('CR 118.12, 701.21a, 701.9a: "When this creature enters, you may sacrifice a creature or discard a creature card. If you do, draw a card."', () => {
  const defs = [LURKER, BEAR, GIANT, FOREST];
  it('is automated', () => expect(full(LURKER)).toBe(true));
  it('sacrificing a creature: it is sacrificed and you draw', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Lurker', 'Forest'], battlefield: ['Test Bear'] } } });
    const s = cast(s0, 'Test Lurker', { yes: [true, true, true], pick: ['Test Bear', 'Test Bear'] });
    expect(onField(s, 'Test Bear')).toBeUndefined();
    expect(handOf(s, 'p1').length).toBe(handOf(s0, 'p1').length); // cast one, drew one
  });
  it('discarding a creature card (the alternative): the card is discarded and you draw; a land card is never a choice', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Lurker', 'Test Giant', 'Forest'] } } });
    const seen: string[][] = [];
    const s = cast(s0, 'Test Lurker', { yes: [false, true, true], pick: ['Test Giant'], seen });
    expect(seen.flat()).not.toContain('Forest');
    expect(gyOf(s, 'p1')).toContain('Test Giant');
    expect(gyOf(s, 'p1')).not.toContain('Forest');
    expect(handOf(s, 'p1')).toContain('Forest');
  });
  it('negative: nothing paid: no card is drawn', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Lurker', 'Test Giant'], battlefield: ['Test Bear'] } } });
    const s = cast(s0, 'Test Lurker', { yes: [false, false, false] });
    expect(onField(s, 'Test Bear')).toBeDefined();
    expect(handOf(s, 'p1').length).toBe(handOf(s0, 'p1').length - 1); // only the Lurker left the hand: nothing drawn
    expect(handOf(s, 'p1')).toContain('Test Giant');
  });
});

// ---- "mill five cards. You may put a creature card and/or a land card from among them into your hand." ------------------------------------------------------------------------------------------

const TITAN = card('Test Titan', 'Creature — Zombie', 'Whenever this creature enters or attacks, mill five cards. You may put a creature card and/or a land card from among them into your hand.', { pt: ['5', '5'] });

describe('CR 701.17a, 608.2d: "mill five cards. You may put a creature card and/or a land card from among them into your hand."', () => {
  const defs = [TITAN, BEAR, GIANT, FOREST, TRINKET];
  const setup = (): GameState => mpScenario({ defs, zones: { p1: { hand: ['Test Titan'], library: ['Plains', 'Test Bear', 'Test Giant', 'Forest', 'Test Trinket', 'Forest'] } } }); // (the first card is the one drawn for the turn)
  it('is automated', () => expect(full(TITAN)).toBe(true));
  it('one creature card and one land card of the milled cards go to your hand, the rest stay in the graveyard', () => {
    const s = cast(setup(), 'Test Titan', { pick: ['Test Giant', 'Forest'] });
    expect(handOf(s, 'p1').sort()).toEqual(['Forest', 'Plains', 'Test Giant']); // (the Plains is the card drawn for the turn)
    expect(gyOf(s, 'p1').sort()).toEqual(['Forest', 'Test Bear', 'Test Trinket']);
  });
  it('negative: at most one of each description (two creature cards is not offered as the second choice) and cards that were not milled are never offered', () => {
    const seen: string[][] = [];
    cast(setup(), 'Test Titan', { pick: ['Test Giant', 'Forest'], seen });
    expect(seen[0]!.sort()).toEqual(['Test Bear', 'Test Giant']);
    expect(seen[1]!.sort()).toEqual(['Forest', 'Forest']);
  });
  it('negative: nothing chosen: nothing goes to the hand', () => {
    const s0 = setup();
    const s = cast(s0, 'Test Titan', { pick: ['', ''] });
    expect(handOf(s, 'p1').length).toBe(handOf(s0, 'p1').length - 1); // only the Titan left the hand
  });
});

// ---- "if you cast it from anywhere other than your hand, it gets +2/+0 and gains haste until end of turn" ------------------------------------------------------------------------------------

const RUNAWAY = card('Test Runaway', 'Creature — Human', 'Whenever this creature or another creature you control enters, if you cast it from anywhere other than your hand, it gets +2/+0 and gains haste until end of turn.', { pt: ['2', '2'] });
const YARD = card('Test Yard', 'Enchantment', 'You may cast creature spells from your graveyard.');
const DROP = card('Test Drop', 'Sorcery', 'You may put a creature card from your hand onto the battlefield.');

describe('CR 601.2a, 603.4, 707.10: "..., if you cast it from anywhere other than your hand, it gets +2/+0 and gains haste until end of turn."', () => {
  const defs = [RUNAWAY, YARD, DROP, BEAR, FOREST];
  const bear = (s: GameState): ObjectId => onField(s, 'Test Bear')!;
  it('is automated', () => expect(full(RUNAWAY)).toBe(true));
  it('negative: a creature you cast from your hand gets nothing', () => {
    const s = cast(mpScenario({ defs, zones: { p1: { hand: ['Test Bear'], battlefield: ['Test Runaway'] } } }), 'Test Bear');
    expect(pt(s, bear(s))).toBe('2/2');
    expect(hasHaste(s, bear(s))).toBe(false);
  });
  it('a creature you cast from your graveyard gets +2/+0 and haste', () => {
    const s0 = mpScenario({ defs, zones: { p1: { graveyard: ['Test Bear'], battlefield: ['Test Runaway', 'Test Yard'] } } });
    const s = settle(drive(act(s0, { type: 'cast', player: 'p1', card: s0.zones.graveyard.p1![0]! })));
    expect(pt(s, bear(s))).toBe('4/2');
    expect(hasHaste(s, bear(s))).toBe(true);
  });
  it('negative: a creature that enters without being cast (put onto the battlefield) gets nothing', () => {
    const s = cast(mpScenario({ defs, zones: { p1: { hand: ['Test Drop', 'Test Bear'], battlefield: ['Test Runaway'] } } }), 'Test Drop', { yes: [true], pick: ['Test Bear'] });
    expect(pt(s, bear(s))).toBe('2/2');
    expect(hasHaste(s, bear(s))).toBe(false);
  });
});
