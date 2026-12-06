/**
 * Commander group E, round edh-e-129: the engine behavior of the round, played through the engine with synthetic cards (design 6.10).
 *
 *   CR 701.30a-c, 608.2c   a clash binds the opponent it was with: "If you win, creatures that player controls don't untap ..." (Pollen Lullaby)
 *   CR 701.30c, 614.1a      "Clash with an opponent, then return target creature to its owner's hand. If you win, you may put that creature on top of its owner's library instead."
 *   CR 115.1, 601.2c, 603.3d, 608.2b   "that player chooses target player who controls more lands than they do and is their opponent" (the Oath cards): the player of the upkeep chooses
 *                           the target, the comparison is with that player, the ability needs a legal target to go on the stack and does nothing when it is not legal as it resolves
 * CR cites not checked against the Comprehensive Rules text: the record lists them as unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find, pass, put, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, cost = '{0}', colors: string[] = [], extra: Partial<OracleCard> = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, keywords: [], ...extra } as OracleCard);
}
const zoneOf = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)?.zone;
const count = (s: GameState, zone: 'hand' | 'battlefield' | 'graveyard' | 'library', p: string, pred: (name: string) => boolean = () => true): number => {
  const ids: string[] = zone === 'battlefield' ? s.zones.battlefield.filter((id) => s.objects[id]!.controller === p) : (s.zones[zone] as Record<string, string[]>)[p] ?? [];
  return ids.filter((id: string) => pred(s.defs[s.objects[id]!.defId]!.name)).length;
};

/** The first legal target (or none when none is required). */
function chooseFirst(d: { objects: string[]; players: string[]; min: number }): { kind: 'object'; id: string }[] | { kind: 'player'; id: string }[] {
  if (d.min === 0) return [];
  return d.objects.length > 0 ? [{ kind: 'object', id: d.objects[0]! }] : [{ kind: 'player', id: d.players[0]! }];
}

/** Answer every decision until the stack is empty and nothing but priority is pending (yes to every yes/no, the first option of a choice). */
function settle(s0: GameState, yes = true): GameState {
  let s = s0;
  for (let guard = 0; guard < 120 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
    const d = s.pending!;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: /^Clash:/.test((d as unknown as { prompt: string }).prompt) ? false : yes });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d as unknown as { options: string[]; max: number }).options.slice(0, (d as unknown as { max: number }).max) });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: chooseFirst(d as unknown as { objects: string[]; players: string[]; min: number }) });
    else if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else throw new Error(`unexpected decision ${d.kind} ${JSON.stringify(d).slice(0, 300)}`);
  }
  return s;
}

/** Pass priority (answering the other decisions as `settle` does) until it is `step` of `player`'s turn, with the stack empty. `stopAtUpkeepTrigger`: stop when the stack has something at that step. */
function advanceTo(s0: GameState, player: string, step: string, yes = true): GameState {
  let s = s0;
  for (let guard = 0; guard < 400; guard++) {
    if (s.turn.activePlayer === player && s.turn.step === step && s.zones.stack.length === 0 && s.pending?.kind === 'priority') return s;
    const d = s.pending!;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: /^Clash:/.test((d as unknown as { prompt: string }).prompt) ? false : yes });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d as unknown as { options: string[]; max: number }).options.slice(0, (d as unknown as { max: number }).max) });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: chooseFirst(d as unknown as { objects: string[]; players: string[]; min: number }) });
    else if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else throw new Error(`unexpected decision ${d.kind} ${JSON.stringify(d).slice(0, 300)}`);
  }
  throw new Error(`never reached ${step} of ${player}: ${s.turn.activePlayer} ${s.turn.step}`);
}

describe('CR 701.30, 608.2c: a clash binds the opponent it was with (Pollen Lullaby: eff.p2pr2.clash + the result sentence about "that player")', () => {
  const LULL = card('Test Lull Song', 'Instant', "Prevent all combat damage that would be dealt this turn. Clash with an opponent. If you win, creatures that player controls don't untap during the player's next untap step.", '{0}');
  const BIG = card('Test Big Spell', 'Sorcery', 'You gain 1 life.', '{6}');
  const SMALL = card('Test Small Spell', 'Sorcery', 'You gain 1 life.', '{0}');
  const BEAR = card('Test Sleepy Bear', 'Creature — Bear', '', '{0}', [], { power: '2', toughness: '2' });
  const defs = [LULL, BIG, SMALL, BEAR];
  const play = (mine: string, theirs: string): GameState => {
    const s0 = scenario([], { p1: { hand: ['Test Lull Song'], library: [mine, 'Test Small Spell'] }, p2: { battlefield: [{ name: 'Test Sleepy Bear', tapped: true }], library: [theirs, 'Test Small Spell'] }, defs });
    return advanceTo(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Lull Song', 'hand', 'p1') }), 'p2', 'main1');
  };
  it('is parsed and automated', () => {
    expect(LULL.automation.level).toBe('full');
  });
  it('winning the clash: the creatures of the opponent clashed with stay tapped through their next untap step', () => {
    const s = play('Test Big Spell', 'Test Small Spell');
    expect(s.objects[find(s, 'Test Sleepy Bear', 'battlefield', 'p2')]!.tapped).toBe(true);
  });
  it('losing the clash: the creatures untap as usual (the negative case)', () => {
    const s = play('Test Small Spell', 'Test Big Spell');
    expect(s.objects[find(s, 'Test Sleepy Bear', 'battlefield', 'p2')]!.tapped).toBe(false);
  });
  it('a tie is not a win (CR 701.30c)', () => {
    const s = play('Test Small Spell', 'Test Small Spell');
    expect(s.objects[find(s, 'Test Sleepy Bear', 'battlefield', 'p2')]!.tapped).toBe(false);
  });
});

describe('CR 701.30c, 614.1a: "Clash with an opponent, then return target creature to its owner\'s hand. If you win, you may put that creature on top of its owner\'s library instead." (eff.edhe129.ifClash.win.instead)', () => {
  const WHELM = card('Test Whirl Spell', 'Instant', "Clash with an opponent, then return target creature to its owner's hand. If you win, you may put that creature on top of its owner's library instead.", '{0}');
  const BIG = card('Test Big Spell', 'Sorcery', 'You gain 1 life.', '{6}');
  const SMALL = card('Test Small Spell', 'Sorcery', 'You gain 1 life.', '{0}');
  const BEAR = card('Test Sleepy Bear', 'Creature — Bear', '', '{0}', [], { power: '2', toughness: '2' });
  const defs = [WHELM, BIG, SMALL, BEAR];
  const play = (mine: string, theirs: string, yes: boolean): GameState => {
    const s0 = scenario([], { p1: { hand: ['Test Whirl Spell'], library: [mine, 'Test Small Spell'] }, p2: { battlefield: ['Test Sleepy Bear'], library: [theirs, 'Test Small Spell'] }, defs });
    return settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Whirl Spell', 'hand', 'p1') }), yes);
  };
  it('is parsed and automated', () => {
    expect(WHELM.automation.level).toBe('full');
  });
  it('winning and taking the replacement: the creature is put on top of its owner\'s library, not into the hand', () => {
    const s = play('Test Big Spell', 'Test Small Spell', true);
    expect(zoneOf(s, 'Test Sleepy Bear')).toBe('library');
    expect(s.zones.library['p2']![0]).toBe(find(s, 'Test Sleepy Bear', 'library', 'p2'));
  });
  it('winning and declining the replacement: the creature is returned to its owner\'s hand (a replacement may be declined)', () => {
    const s = play('Test Big Spell', 'Test Small Spell', false);
    expect(zoneOf(s, 'Test Sleepy Bear')).toBe('hand');
  });
  it('losing the clash (or a tie): the creature is returned to its owner\'s hand and nothing is offered (the negative case)', () => {
    expect(zoneOf(play('Test Small Spell', 'Test Big Spell', true), 'Test Sleepy Bear')).toBe('hand');
    expect(zoneOf(play('Test Small Spell', 'Test Small Spell', true), 'Test Sleepy Bear')).toBe('hand');
  });
});

/** Pass priority (answering as `advanceTo` does) until a player is asked for a target; returns that state, or null when the game reached `step` of `player` without any. */
function untilTargetAsked(s0: GameState, player: string, step: string): GameState | null {
  let s = s0;
  for (let guard = 0; guard < 400; guard++) {
    if (s.pending?.kind === 'chooseTargets') return s;
    if (s.turn.activePlayer === player && s.turn.step === step && s.zones.stack.length === 0 && s.pending?.kind === 'priority') return null;
    const d = s.pending!;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d as unknown as { options: string[]; max: number }).options.slice(0, (d as unknown as { max: number }).max) });
    else if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  throw new Error('no end');
}

describe('CR 115.1, 601.2c, 603.3d, 608.2b: "that player chooses target player who controls more lands than they do and is their opponent" (eff.edhe129.oath.choose; Oath of Lieges)', () => {
  const OATH = card('Test Land Oath', 'Enchantment', "At the beginning of each player's upkeep, that player chooses target player who controls more lands than they do and is their opponent. The first player may search their library for a basic land card, put that card onto the battlefield, then shuffle.", '{0}');
  const defs = [OATH];
  const lands = (s: GameState, p: string): number => count(s, 'battlefield', p, (n) => n === 'Plains');
  const world = (mine: number, theirs: number): GameState =>
    scenario([], { p1: { battlefield: ['Test Land Oath', ...Array<string>(mine).fill('Plains')] }, p2: { battlefield: Array<string>(theirs).fill('Plains'), library: ['Plains', 'Plains', 'Plains'] }, defs });
  it('is parsed and automated', () => {
    expect(OATH.automation.level).toBe('full');
  });
  it('the player of the upkeep (not the Oath\'s controller) is asked for the target, and gets a basic land when the other player controls more lands', () => {
    const asked = untilTargetAsked(world(3, 1), 'p2', 'draw')!;
    expect(asked.pending!.player).toBe('p2');
    expect((asked.pending as unknown as { players: string[] }).players).toEqual(['p1']);
    const s = advanceTo(world(3, 1), 'p2', 'draw');
    expect(lands(s, 'p2')).toBe(2);
  });
  it('the Oath\'s controller is a first player too, in their own upkeep, when an opponent controls more lands', () => {
    const s = advanceTo(world(1, 3), 'p1', 'draw');
    expect(lands(s, 'p1')).toBe(2);
  });
  it('a tie in lands: no legal target, the ability does not go on the stack, nobody searches (the negative case)', () => {
    expect(untilTargetAsked(world(2, 2), 'p2', 'draw')).toBeNull();
    expect(lands(advanceTo(world(2, 2), 'p2', 'draw'), 'p2')).toBe(2);
  });
  it('fewer lands than the first player: no target either', () => {
    expect(untilTargetAsked(world(1, 3), 'p2', 'draw')).toBeNull();
  });
});

describe('CR 402.1, 404.1, 109.4: the other comparisons of the Oath cards (cards in hand, creature cards in a graveyard, creatures) and what the first player does', () => {
  const GHOULS = card('Test Grave Oath', 'Enchantment', "At the beginning of each player's upkeep, that player chooses target player whose graveyard has fewer creature cards in it than their graveyard does and is their opponent. The first player may return a creature card from their graveyard to their hand.", '{0}');
  const SCHOLARS = card('Test Hand Oath', 'Enchantment', "At the beginning of each player's upkeep, that player chooses target player who has more cards in hand than they do and is their opponent. The first player may discard their hand and draw three cards.", '{0}');
  const DRUIDS = card('Test Beast Oath', 'Enchantment', "At the beginning of each player's upkeep, that player chooses target player who controls more creatures than they do and is their opponent. The first player may reveal cards from the top of their library until they reveal a creature card. If the first player does, that player puts that card onto the battlefield and all other cards revealed this way into their graveyard.", '{0}');
  const BEAR = card('Test Oath Bear', 'Creature — Bear', '', '{0}', [], { power: '2', toughness: '2' });
  const defs = [GHOULS, SCHOLARS, DRUIDS, BEAR];
  it('are parsed and automated', () => {
    for (const d of [GHOULS, SCHOLARS, DRUIDS]) expect(d.automation.level, d.name).toBe('full');
  });
  it('creature cards in graveyards: the player with more of them returns one to their hand when the other graveyard has fewer', () => {
    const w = (mine: number, theirs: number): GameState => scenario([], { p1: { battlefield: ['Test Grave Oath'], graveyard: Array<string>(theirs).fill('Test Oath Bear') }, p2: { graveyard: Array<string>(mine).fill('Test Oath Bear'), library: ['Plains', 'Plains'] }, defs });
    const s = advanceTo(w(2, 1), 'p2', 'draw');
    expect(count(s, 'hand', 'p2', (n) => n === 'Test Oath Bear')).toBe(1);
    expect(count(s, 'graveyard', 'p2')).toBe(1);
    expect(untilTargetAsked(w(1, 1), 'p2', 'draw')).toBeNull(); // a tie
    expect(untilTargetAsked(w(1, 2), 'p2', 'draw')).toBeNull(); // the other graveyard has more
  });
  it('cards in hand: the player with fewer cards in hand discards their hand and draws three when the other player holds more', () => {
    const w = (mine: number, theirs: number): GameState => scenario([], { p1: { battlefield: ['Test Hand Oath'], hand: Array<string>(theirs).fill('Plains') }, p2: { hand: Array<string>(mine).fill('Plains'), library: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains'] }, defs });
    const s = advanceTo(w(1, 4), 'p2', 'draw');
    // the one card was discarded, three drawn by the Oath, and the draw step's own draw (the Oath's ability is in the upkeep, before it)
    expect(count(s, 'hand', 'p2')).toBe(4);
    expect(count(s, 'graveyard', 'p2')).toBe(1);
    expect(untilTargetAsked(w(4, 4), 'p2', 'draw')).toBeNull();
  });
  it('creatures: the first player reveals until a creature card, which enters the battlefield, and the other revealed cards go into their graveyard', () => {
    const w = (mine: number, theirs: number): GameState => scenario([], { p1: { battlefield: ['Test Beast Oath', ...Array<string>(theirs).fill('Test Oath Bear')] }, p2: { battlefield: Array<string>(mine).fill('Test Oath Bear'), library: ['Plains', 'Plains', 'Test Oath Bear', 'Plains', 'Plains'] }, defs });
    const s = advanceTo(w(0, 2), 'p2', 'draw');
    expect(count(s, 'battlefield', 'p2', (n) => n === 'Test Oath Bear')).toBe(1);
    expect(count(s, 'graveyard', 'p2')).toBe(2);
    expect(untilTargetAsked(w(2, 2), 'p2', 'draw')).toBeNull();
  });
});

describe('CR 701.30a, 608.2c, 303.4: "Otherwise, that player gains control of enchanted creature." after a clash (G10 change, decided by the owner\'s: Captivating Glance was partial)', () => {
  const GLANCE = card('Test Glance Aura', 'Enchantment — Aura', 'Enchant creature\nAt the beginning of your end step, clash with an opponent. If you win, gain control of enchanted creature. Otherwise, that player gains control of enchanted creature.', '{0}');
  const BIG = card('Test Big Spell', 'Sorcery', 'You gain 1 life.', '{6}');
  const SMALL = card('Test Small Spell', 'Sorcery', 'You gain 1 life.', '{0}');
  const BEAR = card('Test Sleepy Bear', 'Creature — Bear', '', '{0}', [], { power: '2', toughness: '2' });
  const defs = [GLANCE, BIG, SMALL, BEAR];
  const play = (mine: string, theirs: string): GameState => {
    const s0 = scenario([], { p1: { battlefield: ['Test Sleepy Bear'], library: [mine, 'Test Small Spell'] }, p2: { library: [theirs, 'Test Small Spell'] }, defs });
    // (an Aura placed before the game moves on would be put into the graveyard as unattached, CR 704.5m)
    s0.objects[put(s0, 'p1', 'battlefield', 'Test Glance Aura')]!.attachedTo = find(s0, 'Test Sleepy Bear', 'battlefield', 'p1');
    return advanceTo(s0, 'p2', 'upkeep');
  };
  it('is parsed and automated', () => {
    expect(GLANCE.automation.level).toBe('full');
  });
  it('the clash is won: the creature stays with you; lost: the opponent clashed with gains control of it; a tie is lost for you (CR 701.30c)', () => {
    const owner = (s: GameState): string => s.objects[find(s, 'Test Sleepy Bear', 'battlefield', 'p1')]?.controller ?? s.objects[find(s, 'Test Sleepy Bear', 'battlefield', 'p2')]!.controller;
    expect(owner(play('Test Big Spell', 'Test Small Spell'))).toBe('p1');
    expect(owner(play('Test Small Spell', 'Test Big Spell'))).toBe('p2');
    expect(owner(play('Test Small Spell', 'Test Small Spell'))).toBe('p2');
  });
});

describe('CR 608.2b: an Oath ability whose chosen player no longer qualifies as it resolves does nothing (review: played fizzle)', () => {
  const OATH = card('Test Land Oath Two', 'Enchantment', "At the beginning of each player's upkeep, that player chooses target player who controls more lands than they do and is their opponent. The first player may search their library for a basic land card, put that card onto the battlefield, then shuffle.", '{0}');
  it('the chosen player loses lands while the ability is on the stack: the first player does not search', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Land Oath Two', 'Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Plains'], library: ['Plains', 'Plains', 'Plains'] }, defs: [OATH] });
    let s = untilTargetAsked(s0, 'p2', 'draw')!;
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] });
    // the target is announced, the ability waits on the stack: p1 now controls fewer lands than p2
    s = { ...s, zones: { ...s.zones, battlefield: s.zones.battlefield.filter((id) => !(s.objects[id]!.controller === 'p1' && s.defs[s.objects[id]!.defId]!.name === 'Plains')) } };
    s = advanceTo(s, 'p2', 'draw');
    expect(count(s, 'battlefield', 'p2', (n) => n === 'Plains')).toBe(1);
  });
});
