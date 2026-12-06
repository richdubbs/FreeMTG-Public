/**
 * edh-b-16 (Commander group B, part 2, 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the cards' wordings, design 6.10), in four-player games. CR cites checked against the Comprehensive Rules of 2026-09-25. Scryfall rulings quoted at each group.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, advanceTo, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { getChars } from '../../../src/rules/characteristics';
import { maxHandSize } from '../../../src/statics/hooks';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

interface Script { objects?: ((options: ObjectId[], s: GameState) => ObjectId[])[]; targets?: ObjectId[][]; yes?: boolean[] }
function drive(s0: GameState, script: Script): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseObjects') { const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: pick ? pick(p.options, s) : p.options.slice(0, p.min) }); }
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: (script.targets?.shift() ?? []).map((id) => ({ kind: 'object', id })) as never });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
function castFree(s0: GameState, name: string, script: Script = {}, who: PlayerId = 'p1'): GameState {
  let s = drive(act(s0, { type: 'cast', player: who, card: find(s0, name, 'hand', who) }), script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 120; guard++) s = drive(pass(s), script);
  return s;
}
/** Pass (answering decisions by the script) until the given turn and step. */
function goTo(s0: GameState, turn: number, step: GameState['turn']['step'], script: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 600 && !(s.turn.number === turn && s.turn.step === step); guard++) s = s.pending?.kind === 'priority' ? pass(s) : drive(s, script);
  if (!(s.turn.number === turn && s.turn.step === step)) throw new Error(`could not reach turn ${turn} ${step}`);
  return s;
}
const handOf = (s: GameState, p: PlayerId): number => s.zones.hand[p]!.length;
const powerOf = (s: GameState, id: ObjectId): number => Number(getChars(s, id).power);
const mine = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
void advanceTo; void powerOf; void mine;

// ---- Inspired Idea ----------------------------------------------------------------------------------------------------------------------------------------------
// Rulings (2021-11-19): "A player's maximum hand size isn't checked at any time other than their own cleanup step."; "If multiple effects modify your hand size, apply them in
// timestamp order."; "If you currently have no maximum hand size, then reducing your maximum hand size by three will have no effect."

const IDEA = card('Test Idea', 'Sorcery', 'Draw three cards. Your maximum hand size is reduced by three for the rest of the game.');
const IDEA_TURN = card('Test Passing Idea', 'Sorcery', 'Draw three cards. Your maximum hand size is reduced by three for the rest of the turn.');
const NOMAX = card('Test Reliquary', 'Artifact', 'You have no maximum hand size.');

describe('CR 402.2, 514.1, 611.2a: "Your maximum hand size is reduced by three for the rest of the game."', () => {
  const defs = [IDEA, IDEA_TURN, NOMAX];
  it('is automated; another duration is not read (the negative case)', () => { expect(full(IDEA)).toBe(true); expect(full(IDEA_TURN)).toBe(false); });
  it('the caster\'s maximum is four from then on (their own later turns too), nobody else\'s changes, and the cleanup step discards down to four', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Idea', 'Plains', 'Plains', 'Plains', 'Plains'] } } });
    expect(maxHandSize(s0, 'p1')).toBe(7);
    let s = castFree(s0, 'Test Idea');
    expect(handOf(s, 'p1')).toBe(handOf(s0, 'p1') - 1 + 3); // eight cards
    expect(maxHandSize(s, 'p1')).toBe(4);
    expect(maxHandSize(s, 'p2')).toBe(7);
    s = goTo(s, 2, 'upkeep');
    expect(handOf(s, 'p1')).toBe(4); // CR 514.1: discarded down to the maximum in the cleanup step
    s = goTo(s, 5, 'upkeep');
    expect(maxHandSize(s, 'p1')).toBe(4); // for the rest of the game (CR 611.2a)
  });
  it('two of them add up (ruling: applied in timestamp order): 7 - 3 - 3 = 1', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Idea', 'Test Idea'] } } });
    const s = castFree(castFree(s0, 'Test Idea'), 'Test Idea');
    expect(maxHandSize(s, 'p1')).toBe(1);
  });
  it('with no maximum hand size the reduction does nothing (ruling)', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Idea'], battlefield: ['Test Reliquary'] } } });
    expect(maxHandSize(castFree(s0, 'Test Idea'), 'p1')).toBe(null);
  });
});

// ---- Vanish into Memory -----------------------------------------------------------------------------------------------------------------------------------------
// Rulings (2017-03-14): "Vanish into Memory cares about the creature's power just before it left the battlefield and its toughness just after it returns to the battlefield. For
// example, if you target a 2/2 creature with two +1/+1 counters on it, you'll draw four cards, then when it returns to the battlefield without any counters on it, you'll discard
// two cards."; "If the creature exiled with Vanish into Memory never returns to the battlefield (because it was a token creature, for example), you don't discard any cards.";
// "If the creature ... isn't a creature card (for example, a crewed Vehicle), that card will still be returned to the battlefield, but not as a creature. Since the card returned
// to the battlefield has no toughness, you discard no cards."

const VANISH = card('Test Vanish', 'Instant', "Exile target creature. You draw cards equal to that creature's power. At the beginning of your next upkeep, return that card to the battlefield under its owner's control. If you do, discard cards equal to that creature's toughness.");
const OX = card('Test Ox', 'Creature — Ox', '', { pt: ['2', '3'] });
const GROW = card('Test Growth', 'Sorcery', 'Put two +1/+1 counters on target creature.');
const MAKER = card('Test Beast Maker', 'Sorcery', 'Create a 3/3 green Beast creature token.');
const STATUE = card('Test Statue', 'Artifact', '{0}: This artifact becomes a 4/4 Golem artifact creature until end of turn.');

describe('CR 603.7c, 400.7, 608.2c: "At the beginning of your next upkeep, return that card to the battlefield under its owner\'s control. If you do, discard cards equal to that creature\'s toughness."', () => {
  const defs = [VANISH, OX, GROW, MAKER, STATUE];
  it('is automated', () => expect(full(VANISH)).toBe(true));
  it('draws the power it had as it left (counters included), returns it to its OWNER at your next upkeep, and discards its toughness as it is after it returns (ruling)', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Vanish', 'Test Growth'] }, p2: { battlefield: ['Test Ox'] } } });
    const ox = find(s0, 'Test Ox', 'battlefield');
    let s = castFree(s0, 'Test Growth', { targets: [[ox]] });
    const h0 = handOf(s, 'p1');
    s = castFree(s, 'Test Vanish', { targets: [[ox]] });
    expect(findAll(s, 'Test Ox', 'battlefield')).toHaveLength(0);
    expect(handOf(s, 'p1')).toBe(h0 - 1 + 4); // a 4/5 as it left: four cards (five in hand)
    s = goTo(s, 5, 'upkeep');
    for (let guard = 0; s.zones.stack.length > 0 && guard < 40; guard++) s = drive(pass(s), {});
    expect(mine(s, 'Test Ox', 'p2')).toHaveLength(1);
    // the draw of turn 5 has not happened yet (upkeep): 5 cards - toughness 3 (no counters any more) = 2
    expect(handOf(s, 'p1')).toBe(h0 - 1 + 4 - 3);
  });
  it('a token never returns: no discard (ruling; the negative case of "if you do")', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Vanish', 'Test Beast Maker'] } } });
    let s = castFree(s0, 'Test Beast Maker');
    const beast = s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === 'p1')!;
    const h0 = handOf(s, 'p1');
    s = castFree(s, 'Test Vanish', { targets: [[beast]] });
    expect(handOf(s, 'p1')).toBe(h0 - 1 + 3);
    s = goTo(s, 5, 'upkeep');
    for (let guard = 0; s.zones.stack.length > 0 && guard < 40; guard++) s = drive(pass(s), {});
    expect(handOf(s, 'p1')).toBe(h0 - 1 + 3);
  });
  it('a card that is no creature when it returns has no toughness: it returns, and no card is discarded (ruling)', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Vanish'], battlefield: ['Test Statue'] } } });
    const statue = find(s0, 'Test Statue', 'battlefield');
    let s = drive(act(s0, { type: 'activate', player: 'p1', source: statue, ability: 'p:0:0' } as never), {});
    for (let guard = 0; s.zones.stack.length > 0 && guard < 40; guard++) s = drive(pass(s), {});
    expect(powerOf(s, statue)).toBe(4);
    const h0 = handOf(s, 'p1');
    s = castFree(s, 'Test Vanish', { targets: [[statue]] });
    expect(handOf(s, 'p1')).toBe(h0 - 1 + 4);
    s = goTo(s, 5, 'upkeep');
    for (let guard = 0; s.zones.stack.length > 0 && guard < 40; guard++) s = drive(pass(s), {});
    expect(mine(s, 'Test Statue', 'p1')).toHaveLength(1);
    expect(handOf(s, 'p1')).toBe(h0 - 1 + 4);
  });
});

// ---- Asmoranomardicadaistinaculdacar ----------------------------------------------------------------------------------------------------------------------------
// Rulings (2021-06-18): "Asmoranomardicadaistinaculdacar has no mana cost and its mana value is 0. It cannot be cast normally. You'll need an alternative cost (like the one provided
// by Asmoranomardicadaistinaculdacar's own ability) to be able to cast it."; "... doesn't allow you to discard cards. You'll need to find another way to discard a card".

const LONGNAME = card('Test Longname', 'Creature — Human Wizard', "As long as you've discarded a card this turn, you may pay {B/R} to cast this spell.", { cost: '', pt: ['3', '3'] });
const RUMMAGE = card('Test Rummage', 'Sorcery', 'Discard a card.');
const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const canCast = (s: GameState, name: string, method?: string): boolean => { try { act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1'), ...(method ? { method } : {}) } as never); return true; } catch (e) { if (process.env['DBG']) console.error(String(e)); return false; } };
const castPaying = (s0: GameState, name: string, method?: string): GameState => {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1'), ...(method ? { method } : {}) } as never);
  for (let guard = 0; guard < 20 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [p.options[0]!.id] });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 40; guard++) s = pass(s);
  return s;
};

describe('CR 118.9, 118.6, 601.2b: "As long as you\'ve discarded a card this turn, you may pay {B/R} to cast this spell."', () => {
  const defs = [LONGNAME, RUMMAGE];
  const start = (): GameState => mpScenario({ players: 4, cards: ['Swamp'], defs, zones: { p1: { hand: ['Test Longname', 'Test Rummage'], battlefield: ['Swamp'] } } });
  it('is automated as an alternative cost under the condition', () => {
    expect(full(LONGNAME)).toBe(true);
    expect(JSON.stringify(LONGNAME.faces[0]!.abilities[0])).toContain('"s":"alternativeCost","cost":{"mana":[{"kind":"hybrid","colors":["B","R"]}]},"name":"alternative","when":{"cond":"happened","event":{"ev":"action","verb":"discard","actor":"you"},"scope":"turn"}');
  });
  it('with no mana cost it cannot be cast before a card was discarded this turn (CR 118.6; ruling; the negative case)', () => {
    expect(canCast(start(), 'Test Longname')).toBe(false);
    expect(canCast(start(), 'Test Longname', 'alternative')).toBe(false);
  });
  it('after you discarded a card this turn it is cast for {B/R}', () => {
    const keep = { objects: [(o: ObjectId[], st: GameState) => o.filter((id) => st.defs[st.objects[id]!.defId]!.name !== 'Test Longname').slice(0, 1)] };
    let s = castFree(start(), 'Test Rummage', keep);
    expect(canCast(s, 'Test Longname')).toBe(false); // never for its (missing) mana cost
    expect(canCast(s, 'Test Longname', 'alternative')).toBe(true);
    s = castPaying(s, 'Test Longname', 'alternative');
    expect(mine(s, 'Test Longname', 'p1')).toHaveLength(1);
    expect(s.objects[find(s, 'Swamp', 'battlefield', 'p1')]!.tapped).toBe(true);
  });
  it('a discard of an earlier turn does not count (CR 118.9: "this turn")', () => {
    let s = castFree(start(), 'Test Rummage', { objects: [(o, st) => o.filter((id) => st.defs[st.objects[id]!.defId]!.name !== 'Test Longname').slice(0, 1)] });
    s = goTo(s, 5, 'main1');
    expect(find(s, 'Test Longname', 'hand', 'p1')).toBeTruthy();
    expect(canCast(s, 'Test Longname', 'alternative')).toBe(false);
  });
});

// ---- Cut Short --------------------------------------------------------------------------------------------------------------------------------------------------
// Rulings (2023-04-14): "A planeswalker was "activated" during a turn if one of its abilities was activated that turn. This includes its loyalty abilities and any other activated
// abilities it may have. That ability may still be on the stack, or it could have resolved, failed to resolve, been countered ..."; "Once an ability of a planeswalker is activated,
// it doesn't matter if the planeswalker loses that ability."

const SHORT = card('Test Short Cut', 'Instant', 'Destroy target planeswalker that was activated this turn or tapped creature.');
const WALKER = compileCard({ name: 'Test Walker', layout: 'normal', mana_cost: '{0}', type_line: 'Legendary Planeswalker — Tester', oracle_text: '+1: You gain 1 life.', colors: [], keywords: [], loyalty: '3' } as unknown as OracleCard);
const canTarget = (s: GameState, id: ObjectId): boolean => {
  try { castFree(s, 'Test Short Cut', { targets: [[id]] }); return true; } catch { return false; }
};

describe('CR 602.2, 606.1, 115.1: "Destroy target planeswalker that was activated this turn or tapped creature."', () => {
  const defs = [SHORT, WALKER, OX];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Short Cut'], battlefield: [{ name: 'Test Walker', counters: { loyalty: 3 } }, 'Test Ox'] }, p2: { battlefield: [{ name: 'Test Walker', counters: { loyalty: 3 } }, { name: 'Test Ox', tapped: true }] } } });
  it('is automated', () => expect(full(SHORT)).toBe(true));
  it('a planeswalker that was not activated this turn and an untapped creature are no targets (the negative cases); a tapped creature is', () => {
    const s = start();
    expect(canTarget(s, find(s, 'Test Walker', 'battlefield', 'p1'))).toBe(false);
    expect(canTarget(s, find(s, 'Test Walker', 'battlefield', 'p2'))).toBe(false);
    expect(canTarget(s, find(s, 'Test Ox', 'battlefield', 'p1'))).toBe(false);
    const tappedOx = find(s, 'Test Ox', 'battlefield', 'p2');
    const after = castFree(s, 'Test Short Cut', { targets: [[tappedOx]] });
    expect(after.zones.battlefield.includes(tappedOx)).toBe(false);
    expect(after.zones.graveyard.p2!.length).toBe(1);
  });
  it('once its loyalty ability was activated this turn the planeswalker is a target and is destroyed; the other player\'s planeswalker still is not', () => {
    const s0 = start();
    const walker = find(s0, 'Test Walker', 'battlefield', 'p1');
    let s = drive(act(s0, { type: 'activate', player: 'p1', source: walker, ability: 'p:0:0' } as never), {});
    // the ability is still on the stack (ruling): the planeswalker already counts as activated
    expect(canTarget(s, find(s, 'Test Walker', 'battlefield', 'p2'))).toBe(false);
    s = castFree(s, 'Test Short Cut', { targets: [[walker]] });
    expect(s.zones.battlefield.includes(walker)).toBe(false);
    expect(lifeOf(s, 'p1')).toBe(lifeOf(s0, 'p1') + 1);
  });
  it('an activation of an earlier turn does not count (the record is the turn\'s)', () => {
    const s0 = start();
    const walker = find(s0, 'Test Walker', 'battlefield', 'p1');
    let s = drive(act(s0, { type: 'activate', player: 'p1', source: walker, ability: 'p:0:0' } as never), {});
    for (let guard = 0; s.zones.stack.length > 0 && guard < 40; guard++) s = drive(pass(s), {});
    s = goTo(s, 2, 'upkeep');
    s = goTo(s, 5, 'main1');
    expect(canTarget(s, walker)).toBe(false);
  });
});

// ---- Mindstorm Crown --------------------------------------------------------------------------------------------------------------------------------------------
// Rulings (2004-12-01): "Mindstorm Crown's ability doesn't have an "intervening 'if' clause." It always goes onto the stack at the start of your upkeep."; "Mindstorm Crown cares
// about the number of cards in your hand at the time the turn started, not as the ability resolves. So if you have more than one Crown on the battlefield and no cards in your hand at
// the start of the turn, you draw a card for each Crown."

const CROWN = card('Test Crown', 'Artifact', 'At the beginning of your upkeep, draw a card if you had no cards in hand at the beginning of this turn. If you had a card in hand, this artifact deals 1 damage to you.');
const CROWN_GAME = card('Test Old Crown', 'Artifact', 'At the beginning of your upkeep, draw a card if you had no cards in hand at the beginning of the game. If you had a card in hand, this artifact deals 1 damage to you.');

describe('CR 402.1, 500.1, 608.2c: "draw a card if you had no cards in hand at the beginning of this turn. If you had a card in hand, this artifact deals 1 damage to you."', () => {
  const defs = [CROWN, CROWN_GAME, RUMMAGE];
  const resolveAll = (s0: GameState): GameState => { let s = s0; for (let guard = 0; s.zones.stack.length > 0 && guard < 40; guard++) s = drive(pass(s), {}); return s; };
  it('is automated; another moment is not read (the negative case)', () => { expect(full(CROWN)).toBe(true); expect(full(CROWN_GAME)).toBe(false); });
  it('a card in hand as the turn began: 1 damage and no card', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Crown'] } } });
    let s = goTo(s0, 5, 'upkeep');
    const hand = handOf(s, 'p1');
    expect(hand).toBeGreaterThan(0);
    s = resolveAll(s);
    expect(lifeOf(s, 'p1')).toBe(lifeOf(s0, 'p1') - 1);
    expect(handOf(s, 'p1')).toBe(hand);
  });
  it('no cards in hand as the turn began: one card for EACH Crown (the second resolves with a card in hand and still draws: the hand is read as of the turn\'s beginning, ruling), no damage', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Rummage'], battlefield: ['Test Crown', 'Test Crown'] } } });
    let s = castFree(s0, 'Test Rummage'); // discards the one other card
    expect(handOf(s, 'p1')).toBe(0);
    s = goTo(s, 5, 'upkeep');
    expect(handOf(s, 'p1')).toBe(0);
    s = resolveAll(s);
    expect(handOf(s, 'p1')).toBe(2);
    expect(lifeOf(s, 'p1')).toBe(lifeOf(s0, 'p1'));
  });
});

// ---- Kasmina, Enigma Sage ---------------------------------------------------------------------------------------------------------------------------------------
// Rulings (2021-04-16): "Each other planeswalker you control gains Kasmina's loyalty abilities in addition to their own. For each planeswalker you control, you may still activate
// only one of that planeswalker's loyalty abilities per turn."; "When you activate Kasmina's last loyalty ability on another planeswalker, you search your library for a card that
// shares a color with that planeswalker, not with Kasmina."

const walkerCard = (name: string, text: string, loyalty: string): CardDef => compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: 'Legendary Planeswalker — Tester', oracle_text: text, colors: [], keywords: [], loyalty } as unknown as OracleCard);
const SAGE = walkerCard('Test Sage', 'Each other planeswalker you control has the loyalty abilities of Test Sage.\n+2: Scry 1.\n\u22121: You gain 3 life.', '4');
const offeredOn = (s: GameState, id: ObjectId, player: PlayerId = 'p1'): { key: string; text: string }[] =>
  legalActions(s, player).filter((l) => l.kind === 'activate' && l.object === id).map((l) => ({ key: (l.action as { ability: string }).ability, text: l.label }));

describe('CR 606.1, 606.3, 613.1f: "Each other planeswalker you control has the loyalty abilities of ~."', () => {
  const defs = [SAGE, WALKER];
  const start = (sage = true): GameState => mpScenario({ players: 4, defs, zones: { p1: { battlefield: [...(sage ? [{ name: 'Test Sage', counters: { loyalty: 4 } }] : []), { name: 'Test Walker', counters: { loyalty: 3 } }] }, p2: { battlefield: [{ name: 'Test Walker', counters: { loyalty: 3 } }] } } });
  it('is automated', () => expect(full(SAGE)).toBe(true));
  it('your other planeswalker is offered the two loyalty abilities beside its own; the source itself gets nothing more; an opponent\'s planeswalker and one without the source get none (the negative cases)', () => {
    const s = start();
    const mineW = find(s, 'Test Walker', 'battlefield', 'p1');
    expect(offeredOn(s, mineW)).toHaveLength(3);
    expect(offeredOn(s, find(s, 'Test Sage', 'battlefield', 'p1'))).toHaveLength(2);
    expect(offeredOn(s, find(s, 'Test Walker', 'battlefield', 'p2'), 'p2')).toHaveLength(0); // not p2's turn, and nothing granted
    const s2 = start(false);
    expect(offeredOn(s2, find(s2, 'Test Walker', 'battlefield', 'p1'))).toHaveLength(1);
  });
  it('the gained ability is paid with the loyalty of the planeswalker that has it, and it is that planeswalker\'s one loyalty activation of the turn (ruling)', () => {
    const s0 = start();
    const mineW = find(s0, 'Test Walker', 'battlefield', 'p1');
    const gain3 = offeredOn(s0, mineW).find((x) => /gain 3 life/i.test(x.text))!;
    expect(gain3).toBeDefined();
    let s = drive(act(s0, { type: 'activate', player: 'p1', source: mineW, ability: gain3.key } as never), {});
    for (let guard = 0; s.zones.stack.length > 0 && guard < 40; guard++) s = drive(pass(s), {});
    expect(lifeOf(s, 'p1')).toBe(lifeOf(s0, 'p1') + 3);
    expect(s.objects[mineW]!.counters['loyalty']).toBe(2);
    expect(s.objects[find(s, 'Test Sage', 'battlefield', 'p1')]!.counters['loyalty']).toBe(4);
    expect(offeredOn(s, mineW)).toHaveLength(0); // CR 606.3: one loyalty ability of it each turn, its own included
    expect(offeredOn(s, find(s, 'Test Sage', 'battlefield', 'p1'))).toHaveLength(2); // the source may still use its own
  });
});

// ---- Curse of Surveillance --------------------------------------------------------------------------------------------------------------------------------------
// Ruling (2021-09-24): "The controller of Curse of Surveillance chooses the targets for its triggered ability, no matter which player it is attached to. If you control Curse of
// Surveillance and it's attached to another player, you can (and probably should) choose yourself as a target."

const WATCH = card('Test Watch', 'Enchantment — Aura Curse', 'Enchant player\nAt the beginning of enchanted player\'s upkeep, any number of target players other than that player each draw cards equal to the number of Curses attached to that player.');
const JINX = card('Test Jinx', 'Enchantment — Aura Curse', 'Enchant player');

describe('CR 115.1, 601.2c, 608.2b, 303.4: "any number of target players other than that player each draw cards equal to the number of Curses attached to that player."', () => {
  const defs = [WATCH, JINX];
  const start = (jinxOn: PlayerId): GameState => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Watch', 'Test Jinx'] } },
      setup: (s) => { s.objects[find(s, 'Test Watch', 'battlefield')]!.attachedTo = 'p2'; s.objects[find(s, 'Test Jinx', 'battlefield')]!.attachedTo = jinxOn; } });
    let s = s0;
    for (let guard = 0; guard < 300 && !(s.turn.number === 2 && s.turn.step === 'upkeep' && s.pending?.kind === 'chooseTargets'); guard++) s = s.pending?.kind === 'priority' ? pass(s) : drive(s, {});
    return s;
  };
  const choose = (s: GameState, players: PlayerId[]): GameState => {
    let t = answer(s, { kind: 'chooseTargets', targets: players.map((id) => ({ kind: 'player', id })) as never });
    for (let guard = 0; t.zones.stack.length > 0 && guard < 40; guard++) t = drive(pass(t), {});
    return t;
  };
  it('is automated', () => expect(full(WATCH)).toBe(true));
  it('the Curse\'s CONTROLLER chooses the targets at the enchanted player\'s upkeep (ruling); each chosen player draws one card for each Curse attached to the enchanted player', () => {
    const s = start('p2');
    expect(s.pending!.player).toBe('p1');
    const before = { p1: handOf(s, 'p1'), p2: handOf(s, 'p2'), p3: handOf(s, 'p3'), p4: handOf(s, 'p4') };
    const t = choose(s, ['p1', 'p3']);
    expect(handOf(t, 'p1')).toBe(before.p1 + 2); // two Curses are attached to p2
    expect(handOf(t, 'p3')).toBe(before.p3 + 2);
    expect(handOf(t, 'p2')).toBe(before.p2);
    expect(handOf(t, 'p4')).toBe(before.p4);
  });
  it('a Curse attached to another player is not counted (the negative case): one card each', () => {
    const s = start('p3');
    const before = handOf(s, 'p1');
    expect(handOf(choose(s, ['p1']), 'p1')).toBe(before + 1);
  });
  it('the enchanted player is no legal target (the negative case); no target at all is allowed ("any number")', () => {
    const s = start('p2');
    expect(() => answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] as never })).toThrow();
    const before = handOf(s, 'p1');
    expect(handOf(choose(s, []), 'p1')).toBe(before);
  });
});

// ---- Nature's Wrath ---------------------------------------------------------------------------------------------------------------------------------------------
// Rulings: (2008-10-01) "Nature's Wrath cares about who puts the permanent onto the battlefield, not under whose control the permanent enters." (the engine reads the player the
// permanent enters under, the known approximation of trg.edhd37.playerPutsOntoBattlefield: it differs only when a player puts a permanent onto the battlefield under another
// player's control); (2004-10-04) "A single permanent may cause both the second and third abilities to trigger. For example, Underground Sea is both an Island and a Swamp".

const WRATH = card('Test Wrath of the Wild', 'Enchantment', 'Whenever a player puts an Island or blue permanent onto the battlefield, that player sacrifices an Island or blue permanent of their choice.\nWhenever a player puts a Swamp or black permanent onto the battlefield, that player sacrifices a Swamp or black permanent of their choice.');
const BLUE_BIRD = card('Test Blue Bird', 'Creature — Bird', '', { pt: ['1', '1'], colors: ['U'] });
const SEA = card('Test Sunken Sea', 'Land — Island Swamp', '');

describe('CR 603.2, 205.3i, 105.1, 701.21a: "Whenever a player puts an Island or blue permanent onto the battlefield, that player sacrifices an Island or blue permanent of their choice."', () => {
  const defs = [WRATH, BLUE_BIRD, OX, SEA];
  const settle = (s0: GameState, script: Script = {}): GameState => { let s = drive(s0, script); for (let guard = 0; s.zones.stack.length > 0 && guard < 60; guard++) s = drive(pass(s), script); return s; };
  it('is automated', () => expect(full(WRATH)).toBe(true));
  it('a blue creature entering makes ITS controller sacrifice an Island or blue permanent of their choice (here an Island they already had: the choice is theirs)', () => {
    const s0 = mpScenario({ players: 4, cards: ['Island'], defs, zones: { p1: { hand: ['Test Blue Bird'], battlefield: ['Island'] }, p2: { battlefield: ['Test Wrath of the Wild', 'Island'] } } });
    const island = find(s0, 'Island', 'battlefield', 'p1');
    const s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Blue Bird', 'hand', 'p1') }), { objects: [(o) => { expect(o).toContain(island); return [island]; }] });
    expect(mine(s, 'Test Blue Bird', 'p1')).toHaveLength(1);
    expect(mine(s, 'Island', 'p1')).toHaveLength(0);
    expect(mine(s, 'Island', 'p2')).toHaveLength(1); // only the player who put it there sacrifices
  });
  it('a permanent that is neither (the negative case) triggers nothing', () => {
    const s0 = mpScenario({ players: 4, cards: ['Island'], defs, zones: { p1: { hand: ['Test Ox'], battlefield: ['Island'] }, p2: { battlefield: ['Test Wrath of the Wild'] } } });
    const s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Ox', 'hand', 'p1') }));
    expect(mine(s, 'Island', 'p1')).toHaveLength(1);
    expect(mine(s, 'Test Ox', 'p1')).toHaveLength(1);
  });
  it('a land that is an Island and a Swamp triggers both abilities (ruling): two sacrifices', () => {
    const s0 = mpScenario({ players: 4, cards: ['Island', 'Swamp'], defs, zones: { p1: { hand: ['Test Sunken Sea'], battlefield: ['Island', 'Swamp'] }, p2: { battlefield: ['Test Wrath of the Wild'] } } });
    const s = settle(act(s0, { type: 'playLand', player: 'p1', card: find(s0, 'Test Sunken Sea', 'hand', 'p1') } as never),
      { objects: [(o, st) => o.filter((id) => st.defs[st.objects[id]!.defId]!.name !== 'Test Sunken Sea').slice(0, 1), (o, st) => o.filter((id) => st.defs[st.objects[id]!.defId]!.name !== 'Test Sunken Sea').slice(0, 1)] });
    expect(mine(s, 'Test Sunken Sea', 'p1')).toHaveLength(1);
    expect(mine(s, 'Island', 'p1')).toHaveLength(0);
    expect(mine(s, 'Swamp', 'p1')).toHaveLength(0);
  });
});
