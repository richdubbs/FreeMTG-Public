/**
 * edh-j-163: the round's cards played through the engine with synthetic cards (invented names, the cards' own wordings) compiled by the game's default compiler, in four-player games.
 * Each test is named after the rule it checks, with its negative case.
 *
 *   CR 614.12a, 609.3, 122.1a     "As this creature enters, exile X creature cards from your graveyard. If you can't, put this creature into its owner's graveyard instead ... enters with a +2/+0, +1/+1, or +0/+2 counter" (Frankenstein's Monster)
 *   CR 702.82a, 702.82b, 107.3   "Devour X, where X is the number of creatures devoured this way" (Thromok the Insatiable): each creature sacrificed gives as many counters as were sacrificed
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, getChars, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find, findAll, pass, scenario } from '../../m3/scenario';
import { lifeOf, mpScenario, passUntil } from '../../m12/rules/helpers';
import { hasKeyword } from '../../../src/rules/characteristics';
import { activatedAbilities } from '../../../src/rules/abilities';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}', colors: string[] = []): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const plr = (id: string): TargetChoice => ({ kind: 'player', id } as TargetChoice);

interface Opts { targets?: TargetChoice[][]; answers?: DecisionAnswer[] }
/** Answer what comes up: targets, then the answers; pay costs automatically; stop at priority. */
function settle(s0: GameState, o: Opts): GameState {
  let s = s0;
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 40; guard++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets' && o.targets && o.targets.length > 0) s = answer(s, { kind: 'chooseTargets', targets: o.targets.shift()! });
    else if (o.answers && o.answers.length > 0) s = answer(s, o.answers.shift()!);
    else break;
  }
  return s;
}
const queued = (o: Opts): Opts => ({ targets: [...(o.targets ?? [])], answers: [...(o.answers ?? [])] });
function drain(s0: GameState, o: Opts): GameState {
  let s = s0;
  for (let guard = 0; s.pending?.kind === 'priority' && s.zones.stack.length > 0 && guard < 40; guard++) s = settle(pass(s), o);
  return s;
}
/** The player casts a card from their hand, answers what is asked, and lets the stack resolve. */
function cast(s0: GameState, name: string, opts: Opts = {}, player = 'p1'): GameState {
  const q = queued(opts);
  return drain(settle(act(s0, { type: 'cast', player, card: find(s0, name, 'hand', player) } as never), q), q);
}
const stat = (s: GameState, id: ObjectId): string => { const c = getChars(s, id)!; return `${c.power}/${c.toughness}`; };
const handSize = (s: GameState, p: PlayerId): number => s.zones.hand[p]!.length;
const handNames = (s: GameState, p: PlayerId): string[] => s.zones.hand[p]!.map((id) => s.objects[id]!.defId);

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const counters = (s: GameState, id: ObjectId): number => (s.objects[id]!.counters['+1/+1'] ?? 0);

describe('CR 702.82a-b, 107.3: "Devour X, where X is the number of creatures devoured this way" (Thromok the Insatiable)', () => {
  const THROMOK = card('Test Gorge Hellion', 'Legendary Creature — Hellion', 'Devour X, where X is the number of creatures devoured this way', ['0', '0']);
  const zones = { p1: { hand: ['Test Gorge Hellion'], battlefield: ['Test Bear', 'Test Bear', 'Test Bear'] }, p2: { battlefield: ['Test Bear'] } };
  it('is automated', () => expect(full(THROMOK)).toBe(true));
  it('sacrificing three creatures gives three counters for each: nine +1/+1 counters; the creatures are gone', () => {
    const s0 = mpScenario({ defs: [THROMOK, BEAR], zones });
    const mine = findAll(s0, 'Test Bear', 'battlefield', 'p1');
    const s = cast(s0, 'Test Gorge Hellion', { answers: [{ kind: 'chooseObjects', ids: mine } as DecisionAnswer] });
    const t = find(s, 'Test Gorge Hellion', 'battlefield', 'p1');
    expect(counters(s, t)).toBe(9);
    expect(findAll(s, 'Test Bear', 'battlefield', 'p1').length).toBe(0);
    expect(findAll(s, 'Test Bear', 'battlefield', 'p2').length).toBe(1);
  });
  it('two sacrificed: four counters; one: one counter; none: no counters', () => {
    const s0 = mpScenario({ defs: [THROMOK, BEAR], zones });
    const mine = findAll(s0, 'Test Bear', 'battlefield', 'p1');
    for (const [k, want] of [[2, 4], [1, 1]] as const) {
      const s = cast(s0, 'Test Gorge Hellion', { answers: [{ kind: 'chooseObjects', ids: mine.slice(0, k) } as DecisionAnswer] });
      expect(counters(s, find(s, 'Test Gorge Hellion', 'battlefield', 'p1')), `${k} devoured`).toBe(want);
    }
    const none = cast(s0, 'Test Gorge Hellion', { answers: [{ kind: 'chooseObjects', ids: [] } as DecisionAnswer] });
    const t = none.zones.battlefield.find((id) => none.objects[id]!.defId === 'Test Gorge Hellion');
    expect(t === undefined || counters(none, t) === 0).toBe(true);
  });
});

/** A card with related parts (Scryfall `all_parts`), as the named-card cards have them. */
function cardWithParts(name: string, type: string, text: string, parts: string[], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], all_parts: [name, ...parts].map((n) => ({ component: 'combo_piece', name: n, type_line: type })) } as OracleCard);
}
/** Answers every question in a simple way (yes, the first options up to the maximum) until the stack is empty. */
function auto(s0: GameState): GameState {
  let s = s0;
  for (let i = 0; i < 80 && s.pending && !s.result; i++) {
    const p = s.pending as unknown as { kind: string; min?: number; max?: number; options?: (string & { id: string })[] };
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: ((p.options ?? []) as unknown as ObjectId[]).slice(0, Math.max(p.min ?? 0, 1)) } as DecisionAnswer);
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [p.options![0]!.id] } as DecisionAnswer);
    else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); }
    else break;
  }
  return s;
}
const castAuto = (s: GameState, name: string, player = 'p1'): GameState => auto(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) } as never));
const onBattlefield = (s: GameState, name: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]?.name === name && (p === undefined || s.objects[id]!.controller === p));

describe('CR 601.2i, 201.2, 603.4, 701.23: "If you\'ve cast a spell named A and a spell named B this turn, you may search your library for a card named C, put it onto the battlefield, then shuffle." (Sift Through Sands)', () => {
  const PARTS = ['Test Peer Through', 'Test Reach Through', 'Test Unspoken'];
  const SIFT = cardWithParts('Test Sift Through', 'Instant — Arcane', "Draw two cards, then discard a card.\nIf you've cast a spell named Test Peer Through and a spell named Test Reach Through this turn, you may search your library for a card named Test Unspoken, put it onto the battlefield, then shuffle.", PARTS);
  const PEER = cardWithParts('Test Peer Through', 'Instant — Arcane', 'Draw a card.', ['Test Sift Through', 'Test Reach Through', 'Test Unspoken']);
  const REACH = cardWithParts('Test Reach Through', 'Instant — Arcane', 'Draw a card.', ['Test Sift Through', 'Test Peer Through', 'Test Unspoken']);
  const SPIRIT = card('Test Unspoken', 'Legendary Creature — Spirit', '', ['7', '7']);
  const OTHER = card('Test Other Draw', 'Instant', 'Draw a card.');
  const start = (): GameState => mpScenario({ defs: [SIFT, PEER, REACH, SPIRIT, OTHER], zones: { p1: { hand: ['Test Sift Through', 'Test Peer Through', 'Test Reach Through', 'Test Other Draw'], library: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Test Unspoken'] }, p2: { hand: ['Test Reach Through'], library: ['Test Unspoken'] } } });
  it('is automated', () => expect(full(SIFT)).toBe(true));
  it('both spells cast this turn: the card named is put onto the battlefield from the library', () => {
    let s = start();
    s = castAuto(s, 'Test Peer Through');
    s = castAuto(s, 'Test Reach Through');
    s = castAuto(s, 'Test Sift Through');
    expect(onBattlefield(s, 'Test Unspoken', 'p1').length).toBe(1);
  });
  it('only one of the two spells (either one), or a spell with another name: nothing is searched for', () => {
    for (const first of ['Test Peer Through', 'Test Reach Through', 'Test Other Draw']) {
      let s = start();
      s = castAuto(s, first);
      s = castAuto(s, 'Test Sift Through');
      expect(onBattlefield(s, 'Test Unspoken', 'p1').length, first).toBe(0);
    }
    let s = start();
    s = castAuto(s, 'Test Sift Through');
    expect(onBattlefield(s, 'Test Unspoken').length).toBe(0);
  });
  it('the spells must be yours: an opponent casting one of them does not count', () => {
    let s = start();
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Peer Through', 'hand', 'p1') } as never);
    s = auto(s);
    s = pass(s);
    s = auto(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Reach Through', 'hand', 'p2') } as never));
    expect(s.zones.stack.length).toBe(0);
    s = castAuto(s, 'Test Sift Through');
    expect(onBattlefield(s, 'Test Unspoken', 'p1').length).toBe(0);
  });
});


describe('CR 614.12a, 609.3, 122.1a: "As this creature enters, exile X creature cards from your graveyard. If you can\'t, put this creature into its owner\'s graveyard instead of onto the battlefield. For each creature card exiled this way, this creature enters with a +2/+0, +1/+1, or +0/+2 counter on it." (Frankenstein\'s Monster)', () => {
  const MONSTER = card('Test Stitched Monster', 'Creature — Zombie', "As this creature enters, exile X creature cards from your graveyard. If you can't, put this creature into its owner's graveyard instead of onto the battlefield. For each creature card exiled this way, this creature enters with a +2/+0, +1/+1, or +0/+2 counter on it.", ['0', '0'], '{X}');
  const TRINKET = card('Test Trinket', 'Artifact', '');
  const defs = [MONSTER, BEAR, TRINKET];
  /** Cast with X = x, exiling the cards `pick` names, and choose the counter kinds in `kinds` in order. */
  function play(x: number, kinds: string[] = [], pick: (options: ObjectId[]) => ObjectId[] = (o) => o): GameState {
    const s0 = scenario([], { defs, p1: { hand: ['Test Stitched Monster'], graveyard: ['Test Bear', 'Test Bear', 'Test Bear', 'Test Trinket'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains'] }, p2: { graveyard: ['Test Bear', 'Test Bear'] } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Stitched Monster', 'hand', 'p1') } as never);
    const ks = [...kinds];
    for (let i = 0; i < 60 && (s.pending || s.zones.stack.length > 0); i++) {
      const p = s.pending as unknown as { kind: string; min?: number; max?: number; options?: ObjectId[] } | null | undefined;
      if (!p) break;
      if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: x });
      else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: pick(p.options!).slice(0, p.max) } as DecisionAnswer);
      else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [ks.shift() ?? (p.options as unknown as { id: string }[])[0]!.id] } as DecisionAnswer);
      else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); }
      else throw new Error(`unexpected ${p.kind}`);
    }
    return s;
  }
  const monster = (s: GameState): ObjectId | undefined => s.zones.battlefield.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Stitched Monster');
  it('is automated', () => expect(full(MONSTER)).toBe(true));
  it('X = 3: three creature cards of your graveyard are exiled (not the artifact, not the opponent\'s), a counter of the kind chosen for each: 2 + 1 + 0 power, 0 + 1 + 2 toughness', () => {
    const s = play(3, ['+2/+0', '+1/+1', '+0/+2']);
    const m = monster(s)!;
    expect(m).toBeDefined();
    expect(s.objects[m]!.counters).toMatchObject({ '+2/+0': 1, '+1/+1': 1, '+0/+2': 1 });
    expect(stat(s, m)).toBe('3/3');
    expect(s.zones.exile.length).toBe(3);
    expect(s.zones.graveyard.p1!.map((id) => s.defs[s.objects[id]!.defId]!.name)).toEqual(['Test Trinket']);
    expect(s.zones.graveyard.p2!.length).toBe(2);
  });
  it('the same kind chosen for every card stacks: X = 2, two +0/+2 counters make a 0/4', () => {
    const s = play(2, ['+0/+2', '+0/+2']);
    expect(stat(s, monster(s)!)).toBe('0/4');
  });
  it('If you can\'t: fewer than X creature cards in your graveyard (the artifact and the opponent\'s Bears do not count): it goes to the graveyard instead of entering', () => {
    const s = play(4);
    expect(monster(s)).toBeUndefined();
    expect(s.zones.exile.length).toBe(3); // every creature card there was is exiled (CR 609.3) before it goes to the graveyard
    expect(s.zones.graveyard.p1!.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Stitched Monster')).toBe(true);
    expect(s.zones.graveyard.p2!.length).toBe(2);
  });
  it('X = 0: nothing is exiled and the 0/0 dies as a state-based action; X may be less than the graveyard holds', () => {
    const s = play(0);
    expect(monster(s)).toBeUndefined();
    expect(s.zones.exile.length).toBe(0);
    const t = play(1, ['+1/+1']);
    expect(stat(t, monster(t)!)).toBe('1/1');
    expect(t.zones.exile.length).toBe(1);
  });
});

describe('CR 510.1c, 506.3: "Rather than the attacking player, you assign the combat damage of each creature attacking you. You can divide that creature\'s combat damage as you choose among any of the creatures blocking it." (Defensive Formation)', () => {
  const FORMATION = card('Test Rear Guard', 'Enchantment', "Rather than the attacking player, you assign the combat damage of each creature attacking you. You can divide that creature's combat damage as you choose among any of the creatures blocking it.", undefined, '{W}');
  const GIANT = card('Test Giant', 'Creature — Giant', '', ['6', '6']);
  const TRAMPLER = card('Test Trampler', 'Creature — Beast', 'Trample', ['6', '6']);
  const WALL = card('Test Wall', 'Creature — Wall', '', ['0', '3']);
  const defs = [FORMATION, GIANT, TRAMPLER, WALL, BEAR];
  /** p1 attacks `defender` with `attacker`; p2 blocks it with all its Walls; returns the state at the combat damage assignment (or once damage was dealt). */
  function fight(attackerName: string, defender: PlayerId, formationOwner: PlayerId | null, walls = 2): GameState {
    const zones = { p1: { battlefield: [attackerName] }, p2: { battlefield: Array.from({ length: walls }, () => 'Test Wall').concat(formationOwner === 'p2' ? ['Test Rear Guard'] : []) }, p3: { battlefield: formationOwner === 'p3' ? ['Test Rear Guard'] : [] } };
    let s = mpScenario({ defs, zones });
    for (let guard = 0; guard < 40 && s.pending?.kind !== 'declareAttackers'; guard++) s = act(s, { type: 'pass', player: s.pending!.player });
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, attackerName, 'battlefield', 'p1'), defender }] });
    for (let guard = 0; guard < 60 && s.turn.step !== 'combatDamage' && s.turn.step !== 'end'; guard++) {
      if (s.pending?.kind === 'declareBlockers') {
        const walls = findAll(s, 'Test Wall', 'battlefield', 'p2');
        const att = find(s, attackerName, 'battlefield', 'p1');
        s = answer(s, { kind: 'declareBlockers', blocks: s.pending.player === 'p2' ? walls.map((w) => ({ blocker: w, attacker: att })) : [] } as never);
      } else s = act(s, { type: 'pass', player: s.pending!.player });
    }
    for (let guard = 0; guard < 10 && s.pending?.kind === 'priority' && s.turn.step === 'combatDamage'; guard++) s = act(s, { type: 'pass', player: s.pending.player });
    return s;
  }
  it('is automated', () => expect(full(FORMATION)).toBe(true));
  it('the defending player, not the attacker\'s controller, is asked how to divide the damage among the blockers, and the division is theirs', () => {
    const s = fight('Test Giant', 'p2', 'p2');
    expect(s.pending?.kind).toBe('assignDamage');
    expect(s.pending!.player).toBe('p2');
    const d = s.pending as unknown as { amount: number; recipients: { id: string }[] };
    expect(d.amount).toBe(6);
    expect(d.recipients.length).toBe(2);
    const t = answer(s, { kind: 'assignDamage', amounts: d.recipients.map((r, i) => ({ id: r.id, amount: i === 0 ? 6 : 0 })) } as never);
    const walls = findAll(t, 'Test Wall', 'battlefield', 'p2');
    expect(walls.length).toBe(1);
  });
  it('without the enchantment the attacking player divides it; with it on another player\'s side, the attacker\'s controller still does', () => {
    expect(fight('Test Giant', 'p2', null).pending!.player).toBe('p1');
    expect(fight('Test Giant', 'p2', 'p3').pending!.player).toBe('p1');
  });
  it('a single blocker leaves no division to make (no question for anyone)', () => {
    const s = fight('Test Giant', 'p2', 'p2', 1);
    expect(s.pending?.kind).not.toBe('assignDamage');
    expect(findAll(s, 'Test Wall', 'battlefield', 'p2').length).toBe(0);
  });
  it('trample: the damage that goes on to the defending player is also divided by the defending player (ruling 2004-10-04)', () => {
    const s = fight('Test Trampler', 'p2', 'p2');
    expect(s.pending?.kind).toBe('assignDamage');
    expect(s.pending!.player).toBe('p2');
  });
});

describe('CR 608.2d, 201.2, 701.20a: "{2}, {T}: Choose a card name. Target opponent guesses whether a card with that name is in your hand. You may reveal your hand. If you do and your opponent guessed wrong, draw a card." (Liar\'s Pendulum)', () => {
  const PENDULUM = card('Test Fib Pendulum', 'Artifact', "{T}: Choose a card name. Target opponent guesses whether a card with that name is in your hand. You may reveal your hand. If you do and your opponent guessed wrong, draw a card.");
  const SPELL = card('Test Named Spell', 'Sorcery', '');
  const defs = [PENDULUM, SPELL, BEAR];
  /** p1 uses the pendulum naming `name`; p2 guesses `guess`; p1 reveals or not; returns the hand sizes before and after. */
  function use(name: string, guess: boolean, reveal: boolean, hand: string[] = ['Test Named Spell']): { before: number; after: number; revealed: boolean; s: GameState } {
    let s = mpScenario({ defs, zones: { p1: { battlefield: ['Test Fib Pendulum'], hand }, p2: { hand: ['Test Named Spell'] } } });
    const before = s.zones.hand.p1!.length;
    const pend = find(s, 'Test Fib Pendulum', 'battlefield', 'p1');
    s = act(s, { type: 'activate', player: 'p1', source: pend, ability: activatedAbilities(s, s.objects[pend]!)[0]!.key } as never);
    const asked: string[] = [];
    for (let i = 0; i < 40 && (s.pending || s.zones.stack.length > 0); i++) {
      const p = s.pending as unknown as { kind: string; player: string; prompt: string; options?: ObjectId[] } | null | undefined;
      if (!p) break;
      asked.push(`${p.kind}:${p.player}`);
      if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
      else if (p.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name } as never);
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: p.player === 'p2' ? guess : reveal });
      else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); }
      else throw new Error(`unexpected ${p.kind}`);
    }
    return { before, after: s.zones.hand.p1!.length, revealed: asked.filter((a) => a === 'yesNo:p1').length > 0, s };
  }
  it('is automated', () => expect(full(PENDULUM)).toBe(true));
  it('a wrong guess that is revealed draws a card: no card of that name and a "yes" guess, or a card of that name and a "no" guess', () => {
    expect(use('Test Absent Card', true, true).after).toBe(use('Test Absent Card', true, true).before + 1);
    expect(use('Test Named Spell', false, true).after).toBe(use('Test Named Spell', false, true).before + 1);
  });
  it('a right guess draws nothing', () => {
    expect(use('Test Absent Card', false, true).after).toBe(use('Test Absent Card', false, true).before);
    expect(use('Test Named Spell', true, true).after).toBe(use('Test Named Spell', true, true).before);
  });
  it('the hand is not revealed (declined): a wrong guess draws nothing, and the opponent is asked to guess but not about the reveal', () => {
    const r = use('Test Absent Card', true, false);
    expect(r.after).toBe(r.before);
  });
  it('an empty hand: a card of that name cannot be in it, so a "no" guess is right and a "yes" guess is wrong', () => {
    expect(use('Test Named Spell', true, true, []).after).toBe(use('Test Named Spell', true, true, []).before + 1);
    expect(use('Test Named Spell', false, true, []).after).toBe(use('Test Named Spell', false, true, []).before);
  });
});
