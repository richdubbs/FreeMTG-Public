/**
 * Commander group F, round edh-h-3: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10),
 * with their negative cases. CR cites from memory (unverified).
 *
 *   CR 608.2d, 701.21a          "you may have target opponent sacrifice a creature of their choice." (Predatory Nightstalker): you decide whether, the opponent chooses which.
 *   CR 613.1f, 613.4b, 611.2a   "Until end of turn, target creature you control gains flying and has base toughness 1." (Chariot of the Sun): only the base toughness is set;
 *                               counters and other changes still apply on top of it; both end at end of turn.
 *   CR 508.1c, 509.1b, 506.5    "~ can't attack unless at least two other creatures attack." / "~ can't block unless at least two other creatures block." (Orcish Conscripts)
 *   CR 608.2c, 701.9a, 119.3    "You gain life equal to that creature card's toughness, then that player discards that card." (Talara's Bane)
 *   CR 118.12a, 608.2c, 122.1   "put a wind counter on ~, then sacrifice ~ unless you pay {G} for each wind counter on it. If you pay, ~ deals damage equal to the number of
 *                               wind counters on it to each creature and each player." (Cyclone): one payment with both outcomes.
 *   CR 614.1c, 400.7, 601.2i    "~ enters with two -1/-1 counters on it unless you've cast another red spell this turn." (Hotheaded Giant): the spell it was is not "another".
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, advanceTo, find, life, scenario, zoneNames } from '../../m3/scenario';
import { card, cast, counters, full, pt, resolveAll, settle } from '../cmd3/helpers';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';
import { getChars, hasKeyword } from '../../../src/rules/characteristics';

const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const on = (s: GameState, name: string, who?: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name && (who === undefined || s.objects[id]!.controller === who))!;
const all = (s: GameState, name: string, who?: string): ObjectId[] => s.zones.battlefield.filter((id) => nameOf(s, id) === name && (who === undefined || s.objects[id]!.controller === who));
const vanilla = (name: string, p: number, t: number, text = ''): CardDef => card(name, 'Creature — Beast', text, [String(p), String(t)]);
/** A synthetic card with colors (the compiled card's colors come from the Oracle card). */
const colored = (name: string, type: string, text: string, colors: string[], ptv?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors, ...(ptv ? { power: ptv[0], toughness: ptv[1] } : {}) } as OracleCard);

describe('CR 608.2d, 701.21a: "When ~ enters, you may have target opponent sacrifice a creature of their choice." (Predatory Nightstalker)', () => {
  const STALKER = card('Test Night Prowler', 'Creature — Nightstalker', 'When Test Night Prowler enters, you may have target opponent sacrifice a creature of their choice.', ['3', '2']);
  const A = vanilla('Test Big Beast', 5, 5);
  const B = vanilla('Test Small Beast', 1, 1);
  const start = (theirs: string[]): GameState => scenario([], { defs: [STALKER, A, B], p1: { hand: ['Test Night Prowler'], battlefield: ['Test Small Beast'] }, p2: { battlefield: theirs } });
  it('is full', () => expect(full(STALKER), JSON.stringify(STALKER.automation)).toBe(true));
  it('yes: the opponent chooses which of their creatures to sacrifice (their choice, not yours)', () => {
    let s = cast(start(['Test Big Beast', 'Test Small Beast']), 'Test Night Prowler');
    s = resolveAll(s, { targets: [{ kind: 'player', id: 'p2' }] as never, yes: true, objects: undefined });
    // the opponent is asked: settle answers with the first option; one of p2's two creatures is gone, p1's creature stays
    expect(all(s, 'Test Big Beast', 'p2').length + all(s, 'Test Small Beast', 'p2').length).toBe(1);
    expect(all(s, 'Test Small Beast', 'p1').length).toBe(1);
  });
  it('the choice is the opponent\'s decision', () => {
    let s = cast(start(['Test Big Beast', 'Test Small Beast']), 'Test Night Prowler');
    for (let guard = 0; guard < 20 && s.pending?.kind !== 'chooseObjects'; guard++) {
      const d = s.pending!;
      if (d.kind === 'chooseTargets') s = act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] as never } });
      else if (d.kind === 'yesNo') s = act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'yesNo', yes: true } });
      else if (d.kind === 'payCost') s = act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'payCost', auto: true } });
      else s = act(s, { type: 'pass', player: d.player });
    }
    expect(s.pending?.kind).toBe('chooseObjects');
    expect(s.pending?.player).toBe('p2');
    const small = on(s, 'Test Small Beast', 'p2');
    s = resolveAll(act(s, { type: 'answer', player: 'p2', decisionId: s.pending!.id, answer: { kind: 'chooseObjects', ids: [small] } }));
    expect(all(s, 'Test Big Beast', 'p2').length).toBe(1);
    expect(all(s, 'Test Small Beast', 'p2').length).toBe(0);
  });
  it('negative: "no": nothing is sacrificed', () => {
    const s = resolveAll(cast(start(['Test Big Beast', 'Test Small Beast']), 'Test Night Prowler'), { targets: [{ kind: 'player', id: 'p2' }] as never, yes: false });
    expect(all(s, 'Test Big Beast', 'p2').length + all(s, 'Test Small Beast', 'p2').length).toBe(2);
  });
  it('negative: an opponent with no creature sacrifices nothing', () => {
    const s = resolveAll(cast(start([]), 'Test Night Prowler'), { targets: [{ kind: 'player', id: 'p2' }] as never, yes: true });
    expect(all(s, 'Test Small Beast', 'p1').length).toBe(1);
    expect(on(s, 'Test Night Prowler')).toBeDefined();
  });
});

describe('CR 613.1f, 613.4b, 611.2a: "Until end of turn, target creature you control gains flying and has base toughness 1." (Chariot of the Sun)', () => {
  const CHARIOT = card('Test Sun Wagon', 'Artifact', '{T}: Until end of turn, target creature you control gains flying and has base toughness 1.');
  const BEAST = vanilla('Test Big Beast', 3, 4);
  it('is full', () => expect(full(CHARIOT), JSON.stringify(CHARIOT.automation)).toBe(true));
  const use = (s0: GameState, target: ObjectId): GameState => {
    const src = on(s0, 'Test Sun Wagon');
    return resolveAll(settle(act(s0, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s0, s0.objects[src]!)[0]!.key } as never), { targets: [{ kind: 'object', id: target }] as never }));
  };
  it('the creature has flying and toughness 1; its power is unchanged', () => {
    const s0 = scenario([], { defs: [CHARIOT, BEAST], p1: { battlefield: ['Test Sun Wagon', 'Test Big Beast'] } });
    const b = on(s0, 'Test Big Beast');
    const s = use(s0, b);
    expect(pt(s, b)).toBe('3/1');
    expect(hasKeyword(getChars(s, b)!, 'flying')).toBe(true);
  });
  it('only the BASE toughness is set: a +1/+1 counter still counts on top (CR 613.4b before 613.4c)', () => {
    const s0 = scenario([], { defs: [CHARIOT, BEAST], p1: { battlefield: ['Test Sun Wagon', { name: 'Test Big Beast', counters: { '+1/+1': 1 } }] } });
    const b = on(s0, 'Test Big Beast');
    expect(pt(use(s0, b), b)).toBe('4/2');
  });
  it('negative: it ends at end of turn', () => {
    const s0 = scenario([], { defs: [CHARIOT, BEAST], p1: { battlefield: ['Test Sun Wagon', 'Test Big Beast'] } });
    const b = on(s0, 'Test Big Beast');
    const s = advanceTo(use(s0, b), 2, 'upkeep');
    expect(pt(s, b)).toBe('3/4');
    expect(hasKeyword(getChars(s, b)!, 'flying')).toBe(false);
  });
  it('negative: an opponent\'s creature is not a legal target', () => {
    const s0 = scenario([], { defs: [CHARIOT, BEAST], p1: { battlefield: ['Test Sun Wagon'] }, p2: { battlefield: ['Test Big Beast'] } });
    expect(() => use(s0, on(s0, 'Test Big Beast', 'p2'))).toThrow();
  });
});

describe('CR 508.1c, 509.1b, 506.5: "~ can\'t attack unless at least two other creatures attack." / "~ can\'t block unless at least two other creatures block." (Orcish Conscripts)', () => {
  const ORCS = card('Test Timid Recruits', 'Creature — Orc', "Test Timid Recruits can't attack unless at least two other creatures attack.\nTest Timid Recruits can't block unless at least two other creatures block.", ['2', '2']);
  const A = vanilla('Test Big Beast', 5, 5);
  const B = vanilla('Test Small Beast', 1, 1);
  const D = [ORCS, A, B];
  it('is full', () => expect(full(ORCS), JSON.stringify(ORCS.automation)).toBe(true));
  const attackers = (others: string[]): GameState => toDeclareAttackers(scenario([], { defs: D, p1: { battlefield: ['Test Timid Recruits', ...others] } }));
  it('attacks together with two other creatures', () => {
    let s = attackers(['Test Big Beast', 'Test Small Beast']);
    s = settle(declareAttackers(s, [[on(s, 'Test Timid Recruits')], [on(s, 'Test Big Beast')], [on(s, 'Test Small Beast')]]));
    expect(s.combat?.attackers.length).toBe(3);
  });
  it('the candidates name its partners and how many of them it needs', () => {
    const s = attackers(['Test Big Beast', 'Test Small Beast']);
    const c = (s.pending as { candidates: { id: ObjectId; onlyWith?: ObjectId[]; onlyWithCount?: number }[] }).candidates;
    const me = c.find((x) => x.id === on(s, 'Test Timid Recruits'))!;
    expect([...me.onlyWith!].sort()).toEqual([on(s, 'Test Big Beast'), on(s, 'Test Small Beast')].sort());
    expect(me.onlyWithCount).toBe(2);
    expect(c.find((x) => x.id === on(s, 'Test Big Beast'))?.onlyWith).toBeUndefined();
  });
  it('negative: alone it can not attack', () => {
    const s = attackers(['Test Big Beast', 'Test Small Beast']);
    expect(() => declareAttackers(s, [[on(s, 'Test Timid Recruits')]])).toThrow();
  });
  it('negative: ONE other attacker is not enough', () => {
    const s = attackers(['Test Big Beast', 'Test Small Beast']);
    expect(() => declareAttackers(s, [[on(s, 'Test Timid Recruits')], [on(s, 'Test Big Beast')]])).toThrow(/at least 2 other creatures/);
  });
  it('negative: two of them do not count each other twice: each needs two OTHER attackers', () => {
    const s = attackers(['Test Timid Recruits', 'Test Big Beast']);
    const [x, y] = all(s, 'Test Timid Recruits');
    // each of the two has two other attackers (the other one and the Beast): legal
    const t = settle(declareAttackers(s, [[x!], [y!], [on(s, 'Test Big Beast')]]));
    expect(t.combat?.attackers.length).toBe(3);
    // the two alone: each has only one other attacker
    expect(() => declareAttackers(s, [[x!], [y!]])).toThrow();
  });
  it('negative: the other creatures attack without it', () => {
    let s = attackers(['Test Small Beast']);
    s = settle(declareAttackers(s, [[on(s, 'Test Small Beast')]]));
    expect(s.combat?.attackers.length).toBe(1);
  });
  const blockers = (mine: string[]): GameState => {
    let s = toDeclareAttackers(scenario([], { defs: D, p1: { battlefield: ['Test Small Beast', 'Test Small Beast', 'Test Small Beast'] }, p2: { battlefield: ['Test Timid Recruits', ...mine] } }));
    return toDeclareBlockers(declareAttackers(s, all(s, 'Test Small Beast', 'p1').map((id) => [id] as [ObjectId])));
  };
  it('blocks together with two other blockers', () => {
    let s = blockers(['Test Big Beast', 'Test Big Beast']);
    const atk = all(s, 'Test Small Beast', 'p1');
    const big = all(s, 'Test Big Beast', 'p2');
    s = declareBlockers(s, [[on(s, 'Test Timid Recruits', 'p2'), atk[0]!], [big[0]!, atk[1]!], [big[1]!, atk[2]!]]);
    expect(s.combat?.blockers.length).toBe(3);
  });
  it('negative: alone, or with one other blocker, it can not block', () => {
    const s = blockers(['Test Big Beast', 'Test Big Beast']);
    const atk = all(s, 'Test Small Beast', 'p1');
    const big = all(s, 'Test Big Beast', 'p2');
    expect(() => declareBlockers(s, [[on(s, 'Test Timid Recruits', 'p2'), atk[0]!]])).toThrow();
    expect(() => declareBlockers(s, [[on(s, 'Test Timid Recruits', 'p2'), atk[0]!], [big[0]!, atk[1]!]])).toThrow();
  });
  it('negative: ATTACKING creatures do not let it block (two other creatures must block)', () => {
    const s = blockers([]);
    expect(() => declareBlockers(s, [[on(s, 'Test Timid Recruits', 'p2'), all(s, 'Test Small Beast', 'p1')[0]!]])).toThrow();
  });
});

describe('CR 608.2c, 701.9a, 119.3: "You gain life equal to that creature card\'s toughness, then that player discards that card." (Talara\'s Bane)', () => {
  const BANE = card('Test Bitter Lesson', 'Sorcery', "Target opponent reveals their hand. You choose a green or white creature card from it. You gain life equal to that creature card's toughness, then that player discards that card.");
  const GREEN = colored('Test Green Wall', 'Creature — Wall', '', ['G'], ['1', '6']);
  const RED = colored('Test Red Brute', 'Creature — Ogre', '', ['R'], ['7', '7']);
  const SPELL = colored('Test Green Growth', 'Instant', 'Draw a card.', ['G']);
  const WHITE = colored('Test White Wall', 'Creature — Wall', '', ['W'], ['0', '3']);
  it('is full', () => expect(full(BANE), JSON.stringify(BANE.automation)).toBe(true));
  const start = (hand: string[]): GameState => scenario([], { defs: [BANE, GREEN, RED, SPELL, WHITE], p1: { hand: ['Test Bitter Lesson'] }, p2: { hand } });
  it('you gain life equal to the chosen card\'s toughness and the opponent discards it', () => {
    const s = resolveAll(cast(start(['Test Green Wall', 'Test Red Brute']), 'Test Bitter Lesson', { targets: [{ kind: 'player', id: 'p2' }] as never }));
    expect(life(s, 'p1')).toBe(26);
    expect(zoneNames(s, 'graveyard', 'p2')).toContain('Test Green Wall');
    expect(zoneNames(s, 'hand', 'p2')).toEqual(['Test Red Brute']);
  });
  it('only a green or white creature card can be chosen', () => {
    let s = cast(start(['Test Green Wall', 'Test White Wall', 'Test Red Brute', 'Test Green Growth']), 'Test Bitter Lesson', { targets: [{ kind: 'player', id: 'p2' }] as never });
    for (let guard = 0; guard < 10 && s.pending?.kind !== 'chooseObjects'; guard++) s = act(s, { type: 'pass', player: s.pending!.player });
    const d = s.pending as { kind: string; player: string; options: ObjectId[] };
    expect(d.kind).toBe('chooseObjects');
    expect(d.player).toBe('p1');
    expect(d.options.map((id) => nameOf(s, id)).sort()).toEqual(['Test Green Wall', 'Test White Wall']);
    // you choose the white one (toughness 3): 3 life, and that card is the one discarded
    s = resolveAll(act(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'chooseObjects', ids: [d.options.find((id) => nameOf(s, id) === 'Test White Wall')!] } }));
    expect(life(s, 'p1')).toBe(23);
    expect(zoneNames(s, 'graveyard', 'p2')).toContain('Test White Wall');
    expect(zoneNames(s, 'hand', 'p2')).toContain('Test Green Wall');
  });
  it('negative: a hand with no green or white creature card: no life, no discard', () => {
    const s = resolveAll(cast(start(['Test Red Brute', 'Test Green Growth']), 'Test Bitter Lesson', { targets: [{ kind: 'player', id: 'p2' }] as never }));
    expect(life(s, 'p1')).toBe(20);
    expect(zoneNames(s, 'hand', 'p2').sort()).toEqual(['Test Green Growth', 'Test Red Brute']);
  });
});

describe('CR 614.1c, 400.7, 601.2i: "~ enters with two -1/-1 counters on it unless you\'ve cast another red spell this turn." (Hotheaded Giant)', () => {
  const GIANT = colored('Test Short Fuse', 'Creature — Giant', "Haste\nTest Short Fuse enters with two -1/-1 counters on it unless you've cast another red spell this turn.", ['R'], ['4', '4']);
  const RED = colored('Test Red Spark', 'Sorcery', 'You gain 1 life.', ['R']);
  const BLUE = colored('Test Blue Spark', 'Sorcery', 'You gain 1 life.', ['U']);
  const PUT = card('Test Free Entry', 'Sorcery', 'You may put a creature card from your hand onto the battlefield.');
  const FLASH = colored('Test Red Flash', 'Instant', 'You gain 1 life.', ['R']);
  const D = [GIANT, RED, BLUE, PUT, FLASH];
  it('is full', () => expect(full(GIANT), JSON.stringify(GIANT.automation)).toBe(true));
  const start = (hand: string[], p2hand: string[] = []): GameState => scenario([], { defs: D, p1: { hand }, p2: { hand: p2hand } });
  it('cast as your only red spell: its own spell is not "another": it enters with two -1/-1 counters', () => {
    const s = resolveAll(cast(start(['Test Short Fuse']), 'Test Short Fuse'));
    expect(counters(s, on(s, 'Test Short Fuse'), '-1/-1')).toBe(2);
  });
  it('after another red spell this turn it enters with no counters', () => {
    let s = resolveAll(cast(start(['Test Short Fuse', 'Test Red Spark']), 'Test Red Spark'));
    s = resolveAll(cast(s, 'Test Short Fuse'));
    expect(counters(s, on(s, 'Test Short Fuse'), '-1/-1')).toBe(0);
  });
  it('a second copy cast after the first: the first one\'s spell is another red spell', () => {
    let s = resolveAll(cast(start(['Test Short Fuse', 'Test Short Fuse']), 'Test Short Fuse'));
    s = resolveAll(cast(s, 'Test Short Fuse'));
    expect(all(s, 'Test Short Fuse').map((id) => counters(s, id, '-1/-1')).sort()).toEqual([0, 2]);
  });
  it('negative: a blue spell cast before does not help', () => {
    let s = resolveAll(cast(start(['Test Short Fuse', 'Test Blue Spark']), 'Test Blue Spark'));
    s = resolveAll(cast(s, 'Test Short Fuse'));
    expect(counters(s, on(s, 'Test Short Fuse'), '-1/-1')).toBe(2);
  });
  it('negative: a red spell an OPPONENT cast this turn does not help', () => {
    // the opponent answers your blue spell with a red instant
    let s = start(['Test Short Fuse', 'Test Blue Spark'], ['Test Red Flash']);
    s = cast(s, 'Test Blue Spark');
    s = act(s, { type: 'pass', player: 'p1' });
    s = resolveAll(cast(s, 'Test Red Flash', {}, 'p2'));
    expect(zoneNames(s, 'graveyard', 'p2')).toContain('Test Red Flash');
    s = resolveAll(cast(s, 'Test Short Fuse'));
    expect(counters(s, on(s, 'Test Short Fuse'), '-1/-1')).toBe(2);
  });
  it('put onto the battlefield without being cast: with no red spell cast it gets the counters; after a red spell it does not', () => {
    const put = (s0: GameState): GameState => resolveAll(cast(s0, 'Test Free Entry'), { objects: [find(s0, 'Test Short Fuse', 'hand')] });
    let s = put(start(['Test Short Fuse', 'Test Free Entry']));
    expect(on(s, 'Test Short Fuse')).toBeDefined();
    expect(counters(s, on(s, 'Test Short Fuse'), '-1/-1')).toBe(2);
    s = put(resolveAll(cast(start(['Test Short Fuse', 'Test Free Entry', 'Test Red Spark']), 'Test Red Spark')));
    expect(on(s, 'Test Short Fuse')).toBeDefined();
    expect(counters(s, on(s, 'Test Short Fuse'), '-1/-1')).toBe(0);
  });
});

describe('CR 118.12a, 608.2c, 122.1: "put a wind counter on ~, then sacrifice ~ unless you pay {G} for each wind counter on it. If you pay, ~ deals damage equal to the number of wind counters on it to each creature and each player." (Cyclone)', () => {
  const STORM = card('Test Rising Gale', 'Enchantment', 'At the beginning of your upkeep, put a wind counter on Test Rising Gale, then sacrifice Test Rising Gale unless you pay {G} for each wind counter on it. If you pay, Test Rising Gale deals damage equal to the number of wind counters on it to each creature and each player.');
  const FOREST = card('Forest', 'Basic Land — Forest', '{T}: Add {G}.');
  const BEAST = vanilla('Test Big Beast', 5, 5);
  const SMALL = vanilla('Test Small Beast', 1, 1);
  it('is full', () => expect(full(STORM), JSON.stringify(STORM.automation)).toBe(true));
  // turn 3 is p1's second turn (its upkeep): the enchantment starts with `wind` counters and gets one more
  const upkeep = (wind: number, forests: number): GameState => advanceTo(scenario([], { defs: [STORM, FOREST, BEAST, SMALL],
    p1: { battlefield: [{ name: 'Test Rising Gale', counters: wind > 0 ? { wind } : {} }, ...Array(forests).fill('Forest'), 'Test Small Beast'] }, p2: { battlefield: ['Test Big Beast'] } }), 3, 'upkeep');
  it('paid: {G} for EACH wind counter (the new one counts), then that much damage to each creature and each player; it stays', () => {
    const s = resolveAll(upkeep(1, 2), { yes: true });
    expect(counters(s, on(s, 'Test Rising Gale'), 'wind')).toBe(2);
    expect(life(s, 'p1')).toBe(18);
    expect(life(s, 'p2')).toBe(18);
    expect(all(s, 'Test Small Beast').length).toBe(0); // 2 damage kills the 1/1
    expect(s.objects[on(s, 'Test Big Beast', 'p2')]!.damage).toBe(2);
    expect(all(s, 'Forest').filter((id) => s.objects[id]!.tapped).length).toBe(2);
  });
  it('negative: declined: it is sacrificed and deals no damage', () => {
    const s = resolveAll(upkeep(1, 2), { yes: false });
    expect(all(s, 'Test Rising Gale').length).toBe(0);
    expect(life(s, 'p1')).toBe(20);
    expect(life(s, 'p2')).toBe(20);
    expect(all(s, 'Test Small Beast').length).toBe(1);
  });
  it('negative: not enough mana for every counter: it can not be paid in part: sacrificed, no damage', () => {
    const s = resolveAll(upkeep(2, 2), { yes: true });
    expect(all(s, 'Test Rising Gale').length).toBe(0);
    expect(life(s, 'p2')).toBe(20);
    expect(all(s, 'Test Small Beast').length).toBe(1);
  });
});
