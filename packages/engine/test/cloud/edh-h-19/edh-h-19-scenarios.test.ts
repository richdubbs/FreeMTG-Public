/**
 * edh-h-19 (Commander group F, round edh-h-19): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test unless a test says otherwise. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (cited
 * from memory: unverified).
 *
 *   CR 701.8a, 701.19c, 111.4, 608.2h, 603.7   "Destroy target ... creature. It can't be regenerated. Create a black Spirit creature token. Its power is equal to that creature's power
 *                                               and its toughness is equal to that creature's toughness. Sacrifice the token at the beginning of the next end step." (Broken Visage)
 *   CR 611.2a, 613.4b, 509.1b                  "~ has base power and toughness 3/3 until end of turn and can't be blocked this turn." (Riverfall Mimic)
 *   CR 101.4, 401.4, 608.2d                    "Each player puts a card from their hand on top of their library." (Sadistic Augermage)
 *   CR 208.1, 608.2c                           "Destroy target creature if it has the least power or is tied for least power among creatures on the battlefield." (Wretched Banquet)
 *   CR 509.3a, 509.3b, 603.2c                  "Whenever ~ blocks one or more black creatures, ~ gets +1/+2 until end of turn." (Rashka the Slayer)
 *   CR 608.2h, 301.5, 120.3                    "Destroy target Equipment. If that Equipment was attached to a creature, ~ deals 2 damage to that creature." (Unforge)
 *   CR 506.2, 118.12, 615.1                    "Whenever ~ attacks, defending player may pay {U}. If that player does, prevent all combat damage that would be dealt by ~ this turn."
 *                                               (Mtenda Lion)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, activatedAbilities, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { blocksDenial } from '../../../src/rules/combat-rules';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { declareAttackers, declareBlockers, passUntil, toDeclareAttackers, toDeclareBlockers, tweak } from '../../m4/helpers';
import { mpScenario } from '../../m12/rules/helpers';
import { card, full } from '../cmd3/helpers';

type Pending = NonNullable<GameState['pending']>;
const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const pt = (s: GameState, id: ObjectId): string => { const c = getChars(s, id)!; return `${c.power}/${c.toughness}`; };
const field = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => defOf(s, id)).sort();
const yard = (s: GameState, p: string): string[] => s.zones.graveyard[p]!.map((id) => defOf(s, id)).sort();
const tokensOf = (s: GameState, p: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === p);
const colored = (name: string, type: string, colors: string[], p: [string, string], text = ''): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors, keywords: [], power: p[0], toughness: p[1] } as OracleCard);
/**
 * Runs the game until the stack is empty and a player has priority. `on` answers a decision or returns undefined for the default: pass priority, pay automatically, keep the order
 * offered, say no, take the fewest objects (the first ones offered).
 */
function drive(s0: GameState, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
/** Cast a spell of p1's hand at one object target and resolve it. */
const castAt = (s: GameState, name: string, target: ObjectId, on?: (p: Pending, s: GameState) => DecisionAnswer | undefined): GameState =>
  drive(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), (p, g) => (p.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] } as DecisionAnswer : on?.(p, g)));
/** Whether the cast of a spell at this target is accepted (the target is legal). */
const canTarget = (s: GameState, name: string, target: ObjectId): boolean => {
  const t = act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  const p = t.pending;
  if (p?.kind !== 'chooseTargets') return false;
  return JSON.stringify(p).includes(`"${target}"`);
};
const activate = (s: GameState, source: ObjectId, i = 0): GameState => act(s, { type: 'activate', player: s.objects[source]!.controller, source, ability: activatedAbilities(s, s.objects[source]!)[i]!.key });

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const CUB = card('Test Cub', 'Creature — Bear', '', ['1', '1']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4']);
const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '', ['3', '3']);
const TITAN = card('Test Titan', 'Creature — Giant', 'Indestructible', ['6', '5']);
const IMP = colored('Test Black Imp', 'Creature — Imp', ['B'], ['1', '1']);
const RAT = colored('Test Black Rat', 'Creature — Rat', ['B'], ['2', '1']);

describe('Broken Visage (CR 701.8a, 701.19c, 111.4, 608.2h, 603.7): the destroyed attacker, a Spirit of its size, sacrificed at the next end step', () => {
  const VISAGE = card('Test Visage', 'Instant', "Destroy target nonartifact attacking creature. It can't be regenerated. Create a black Spirit creature token. Its power is equal to that creature's power and its toughness is equal to that creature's toughness. Sacrifice the token at the beginning of the next end step.");
  const TROLL = card('Test Troll', 'Creature — Troll', '{0}: Regenerate ~.', ['3', '2']);
  const board = (mine: (string | { name: string; counters: Record<string, number> })[]): GameState => scenario([], { defs: [VISAGE, BEAR, OGRE, GOLEM, TITAN, TROLL], p1: { hand: ['Test Visage'], battlefield: mine } });
  const attacking = (s0: GameState, names: string[]): GameState => passUntil(declareAttackers(toDeclareAttackers(s0), names.map((n) => [find(s0, n, 'battlefield', 'p1')] as [ObjectId])), (x) => x.pending?.kind === 'priority' && x.pending.player === 'p1', 'priority');
  it('is full', () => expect(full(VISAGE)).toBe(true));
  it('CR 608.2h: the token has the power and toughness the destroyed creature last had (its +1/+1 counter counted), is a black Spirit, and is sacrificed at the beginning of the next end step', () => {
    let s = attacking(board([{ name: 'Test Ogre', counters: { '+1/+1': 1 } }]), ['Test Ogre']);
    s = castAt(s, 'Test Visage', find(s, 'Test Ogre', 'battlefield', 'p1'));
    expect(yard(s, 'p1')).toContain('Test Ogre');
    const [tok] = tokensOf(s, 'p1');
    expect(tok).toBeDefined();
    expect(pt(s, tok!)).toBe('5/5');
    const c = getChars(s, tok!)!;
    expect(c.colors).toEqual(['B']);
    expect(c.subtypes).toEqual(['Spirit']);
    expect(c.types).toEqual(['Creature']);
    s = drive(passUntil(s, (x) => x.turn.step === 'end', 'the end step'));
    expect(tokensOf(s, 'p1')).toEqual([]);
  });
  it('CR 701.19c: a regeneration shield does not save it', () => {
    let s = attacking(board(['Test Troll']), ['Test Troll']);
    const troll = find(s, 'Test Troll', 'battlefield', 'p1');
    s = drive(activate(s, troll));
    s = castAt(s, 'Test Visage', troll);
    expect(yard(s, 'p1')).toContain('Test Troll');
    expect(pt(s, tokensOf(s, 'p1')[0]!)).toBe('3/2');
  });
  it('negative (CR 702.12b): an indestructible creature is not destroyed; the token is still made, with that creature\'s current size', () => {
    let s = attacking(board(['Test Titan']), ['Test Titan']);
    const titan = find(s, 'Test Titan', 'battlefield', 'p1');
    s = castAt(s, 'Test Visage', titan);
    expect(s.objects[titan]?.zone).toBe('battlefield');
    expect(pt(s, tokensOf(s, 'p1')[0]!)).toBe('6/5');
  });
  it('negative (CR 115.1): an artifact creature that attacks and a creature that does not attack are no targets', () => {
    const s = attacking(board(['Test Golem', 'Test Bear', 'Test Ogre']), ['Test Golem', 'Test Ogre']);
    expect(canTarget(s, 'Test Visage', find(s, 'Test Ogre', 'battlefield', 'p1'))).toBe(true);
    expect(canTarget(s, 'Test Visage', find(s, 'Test Golem', 'battlefield', 'p1'))).toBe(false);
    expect(canTarget(s, 'Test Visage', find(s, 'Test Bear', 'battlefield', 'p1'))).toBe(false);
  });
});

describe('Riverfall Mimic (CR 611.2a, 613.4b, 509.1b): base power and toughness 3/3 until end of turn, and no creature can block it this turn', () => {
  const MIMIC = card('Test Mimic', 'Creature — Shapeshifter', "{0}: ~ has base power and toughness 3/3 until end of turn and can't be blocked this turn.", ['2', '1']);
  const board = (): GameState => scenario([], { defs: [MIMIC, BEAR], p1: { battlefield: [{ name: 'Test Mimic', counters: { '+1/+1': 1 } }, 'Test Bear'] }, p2: { battlefield: [{ name: 'Test Bear' }] } });
  it('is full', () => expect(full(MIMIC)).toBe(true));
  it('CR 613.4b, 613.4c: the base size is 3/3 and its counter still counts; CR 509.1b: it can\'t be blocked; the other attacker can', () => {
    let s = board();
    const mimic = find(s, 'Test Mimic', 'battlefield', 'p1');
    const mine = find(s, 'Test Bear', 'battlefield', 'p1');
    const theirs = find(s, 'Test Bear', 'battlefield', 'p2');
    expect(pt(s, mimic)).toBe('3/2');
    s = drive(activate(s, mimic));
    expect(pt(s, mimic)).toBe('4/4');
    s = toDeclareBlockers(declareAttackers(toDeclareAttackers(s), [[mimic], [mine]]));
    expect(blocksDenial(s, 'p2', [{ blocker: theirs, attacker: mimic }])).not.toBeNull();
    expect(blocksDenial(s, 'p2', [{ blocker: theirs, attacker: mine }])).toBeNull();
  });
  it('negative (CR 514.2): both parts end with the turn', () => {
    let s = board();
    const mimic = find(s, 'Test Mimic', 'battlefield', 'p1');
    s = drive(activate(s, mimic));
    for (let i = 0; i < 100 && s.turn.activePlayer === 'p1'; i++) s = s.pending!.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] } as DecisionAnswer) : pass(s);
    expect(s.turn.activePlayer).toBe('p2');
    expect(pt(s, mimic)).toBe('3/2');
  });
  it('negative: not activated, it can be blocked', () => {
    let s = board();
    const mimic = find(s, 'Test Mimic', 'battlefield', 'p1');
    const theirs = find(s, 'Test Bear', 'battlefield', 'p2');
    s = toDeclareBlockers(declareAttackers(toDeclareAttackers(s), [[mimic]]));
    expect(blocksDenial(s, 'p2', [{ blocker: theirs, attacker: mimic }])).toBeNull();
  });
});

describe('Sadistic Augermage (CR 101.4, 401.4, 608.2d): each player puts a card from their own hand on top of their own library', () => {
  const AUGER = card('Test Auger', 'Artifact', '{T}: Each player puts a card from their hand on top of their library.');
  const A = card('Card A', 'Sorcery', 'Draw a card.');
  const B = card('Card B', 'Sorcery', 'Draw a card.');
  const C = card('Card C', 'Sorcery', 'Draw a card.');
  const D = card('Card D', 'Sorcery', 'Draw a card.');
  it('is full', () => expect(full(AUGER)).toBe(true));
  it('four players: each one chooses among the cards of their own hand only; a player with no cards puts none; every chosen card is the top card of its owner\'s library', () => {
    const s0 = mpScenario({ defs: [AUGER, A, B, C, D], zones: { p1: { battlefield: ['Test Auger'], hand: ['Card A', 'Card B'] }, p2: { hand: ['Card C'] }, p3: { hand: [] }, p4: { hand: ['Card D', 'Card A'] } } });
    const choosers: string[] = [];
    const s = drive(activate(s0, find(s0, 'Test Auger', 'battlefield', 'p1')), (p, g) => {
      if (p.kind !== 'chooseObjects') return undefined;
      choosers.push(p.player);
      for (const id of p.options) expect(g.objects[id]!.owner).toBe(p.player);
      for (const id of p.options) expect(g.objects[id]!.zone).toBe('hand');
      expect(p.min).toBe(1);
      expect(p.max).toBe(1);
      const want = p.player === 'p1' ? 'Card B' : p.player === 'p4' ? 'Card A' : 'Card C';
      return { kind: 'chooseObjects', ids: [p.options.find((id) => defOf(g, id) === want)!] };
    });
    expect(choosers).toEqual(['p1', 'p4']); // p2's only card is put without a question
    const top = (p: string): string => defOf(s, s.zones.library[p]![0]!);
    expect(top('p1')).toBe('Card B');
    expect(top('p2')).toBe('Card C');
    expect(top('p3')).toBe('Plains');
    expect(top('p4')).toBe('Card A');
    const hand = (p: string): string[] => s.zones.hand[p]!.map((id) => defOf(s, id)).filter((n) => n !== 'Plains');
    expect(hand('p1')).toEqual(['Card A']);
    expect(hand('p2')).toEqual([]);
    expect(hand('p4')).toEqual(['Card D']);
  });
});

describe('Wretched Banquet (CR 208.1, 608.2c): the target is destroyed only if no creature has less power', () => {
  const BANQUET = card('Test Banquet', 'Sorcery', 'Destroy target creature if it has the least power or is tied for least power among creatures on the battlefield.');
  const board = (theirs: string[]): GameState => scenario([], { defs: [BANQUET, BEAR, CUB, OGRE], p1: { hand: ['Test Banquet'], battlefield: ['Test Bear'] }, p2: { battlefield: theirs } });
  it('is full', () => expect(full(BANQUET)).toBe(true));
  it('the creature with the least power is destroyed (creatures of every player are compared)', () => {
    const s0 = board(['Test Cub', 'Test Ogre']);
    const s = castAt(s0, 'Test Banquet', find(s0, 'Test Cub', 'battlefield', 'p2'));
    expect(yard(s, 'p2')).toEqual(['Test Cub']);
  });
  it('a creature tied for the least power is destroyed', () => {
    const s0 = board(['Test Bear', 'Test Ogre']);
    const s = castAt(s0, 'Test Banquet', find(s0, 'Test Bear', 'battlefield', 'p2'));
    expect(yard(s, 'p2')).toEqual(['Test Bear']);
    expect(field(s, 'p1')).toEqual(['Test Bear']);
  });
  it('negative: a creature with more power than another creature is a legal target and is not destroyed', () => {
    const s0 = board(['Test Cub', 'Test Ogre']);
    const s = castAt(s0, 'Test Banquet', find(s0, 'Test Ogre', 'battlefield', 'p2'));
    expect(field(s, 'p2')).toEqual(['Test Cub', 'Test Ogre']);
    expect(yard(s, 'p1')).toEqual(['Test Banquet']);
  });
  it('negative (CR 608.2c): the comparison is made as the spell resolves (your own smaller creature saves the target)', () => {
    const s0 = board(['Test Ogre']);
    const s = castAt(s0, 'Test Banquet', find(s0, 'Test Ogre', 'battlefield', 'p2'));
    expect(field(s, 'p2')).toEqual(['Test Ogre']); // Test Bear (2) has less power
  });
});

describe('Rashka the Slayer (CR 509.3a, 509.3b, 603.2c): one trigger when it blocks one or more black creatures', () => {
  const SLAYER = card('Test Slayer', 'Legendary Creature — Human Archer', 'Reach\n~ can block an additional creature each combat.\nWhenever ~ blocks one or more black creatures, ~ gets +1/+2 until end of turn.', ['3', '3']);
  const board = (): GameState => scenario([], { defs: [SLAYER, BEAR, IMP, RAT], p1: { battlefield: ['Test Bear', 'Test Black Imp', 'Test Black Rat'] }, p2: { battlefield: ['Test Slayer'] } });
  const run = (attackers: string[], blocked: string[]): { s: GameState; slayer: ObjectId } => {
    let s = board();
    const slayer = find(s, 'Test Slayer', 'battlefield', 'p2');
    const id = (n: string): ObjectId => find(s, n, 'battlefield', 'p1');
    const ids = attackers.map(id);
    const bl = blocked.map(id);
    s = toDeclareBlockers(declareAttackers(toDeclareAttackers(s), ids.map((x) => [x] as [ObjectId])));
    s = declareBlockers(s, bl.map((x) => [slayer, x] as [ObjectId, ObjectId]));
    return { s, slayer };
  };
  it('is full', () => expect(full(SLAYER)).toBe(true));
  it('blocking one black creature: one trigger, +1/+2 until end of turn', () => {
    const { s, slayer } = run(['Test Black Imp'], ['Test Black Imp']);
    expect(s.zones.stack.length).toBe(1);
    const t = passUntil(s, (x) => x.zones.stack.length === 0, 'the trigger to resolve');
    expect(pt(t, slayer)).toBe('4/5');
  });
  it('blocking two black creatures: still one trigger (CR 509.3a), not one per attacker', () => {
    const { s, slayer } = run(['Test Black Imp', 'Test Black Rat'], ['Test Black Imp', 'Test Black Rat']);
    expect(s.zones.stack.length).toBe(1);
    expect(pt(passUntil(s, (x) => x.zones.stack.length === 0, 'the trigger to resolve'), slayer)).toBe('4/5');
  });
  it('blocking a nonblack creature first and a black creature second: one trigger (any of the blocked attackers counts)', () => {
    const { s, slayer } = run(['Test Bear', 'Test Black Rat'], ['Test Bear', 'Test Black Rat']);
    expect(s.zones.stack.length).toBe(1);
    expect(pt(passUntil(s, (x) => x.zones.stack.length === 0, 'the trigger to resolve'), slayer)).toBe('4/5');
  });
  it('negative: blocking only a nonblack creature does not trigger it, even while a black creature attacks unblocked', () => {
    const { s, slayer } = run(['Test Bear', 'Test Black Imp'], ['Test Bear']);
    expect(s.zones.stack.length).toBe(0);
    expect(pt(s, slayer)).toBe('3/3');
  });
});

describe('Unforge (CR 608.2h, 301.5, 120.3): the creature the Equipment was attached to takes the damage after the Equipment is gone', () => {
  const UNFORGE = card('Test Unforge', 'Instant', 'Destroy target Equipment. If that Equipment was attached to a creature, ~ deals 2 damage to that creature.');
  const SHIELD = card('Test Shield', 'Artifact — Equipment', 'Equipped creature gets +0/+2.\nEquip {1}');
  const AEGIS = card('Test Aegis', 'Artifact — Equipment', 'Indestructible\nEquipped creature gets +0/+2.\nEquip {1}');
  const board = (eq: string, attach: boolean): { s: GameState; eq: ObjectId; bear: ObjectId } => {
    const s0 = scenario([], { defs: [UNFORGE, SHIELD, AEGIS, BEAR, OGRE], p1: { hand: ['Test Unforge'] }, p2: { battlefield: [eq, 'Test Bear', 'Test Ogre'] } });
    const e = find(s0, eq, 'battlefield', 'p2');
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
    return { s: attach ? tweak(s0, (x) => { x.objects[e]!.attachedTo = bear; }) : s0, eq: e, bear };
  };
  it('is full', () => expect(full(UNFORGE)).toBe(true));
  it('the Equipment is destroyed first, so the 2/2 it made a 2/4 takes 2 damage as a 2/2 and dies; no other creature is damaged', () => {
    const { s: s0, eq, bear } = board('Test Shield', true);
    expect(pt(s0, bear)).toBe('2/4');
    const s = castAt(s0, 'Test Unforge', eq);
    expect(yard(s, 'p2')).toEqual(['Test Bear', 'Test Shield']);
    expect(s.objects[find(s, 'Test Ogre', 'battlefield', 'p2')]!.damage).toBe(0);
  });
  it('negative: an Equipment attached to nothing is destroyed and nothing is damaged', () => {
    const { s: s0, eq, bear } = board('Test Shield', false);
    const s = castAt(s0, 'Test Unforge', eq);
    expect(yard(s, 'p2')).toEqual(['Test Shield']);
    expect(s.objects[bear]!.damage).toBe(0);
  });
  it('CR 608.2h: an indestructible Equipment stays attached and the creature it is attached to still takes 2 damage', () => {
    const { s: s0, eq, bear } = board('Test Aegis', true);
    const s = castAt(s0, 'Test Unforge', eq);
    expect(s.objects[eq]?.zone).toBe('battlefield');
    expect(s.objects[bear]!.damage).toBe(2);
    expect(s.objects[bear]!.zone).toBe('battlefield'); // still a 2/4
  });
});

describe('Mtenda Lion (CR 506.2, 118.12, 615.1): the defending player may pay; if they do, the combat damage of the attacker is prevented this turn', () => {
  const LION = card('Test Lion', 'Creature — Cat', 'Whenever ~ attacks, defending player may pay {U}. If that player does, prevent all combat damage that would be dealt by ~ this turn.', ['2', '1']);
  const board = (islands: number): GameState => scenario(['Island'], { defs: [LION, BEAR, CUB], p1: { battlefield: ['Test Lion', 'Test Bear'] }, p2: { battlefield: [...Array.from({ length: islands }, () => 'Island'), 'Test Cub'] } });
  const run = (islands: number, pay: boolean, block: boolean): { s: GameState; asked: string[] } => {
    let s = board(islands);
    const lion = find(s, 'Test Lion', 'battlefield', 'p1');
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    const cub = find(s, 'Test Cub', 'battlefield', 'p2');
    const asked: string[] = [];
    const on = (p: Pending): DecisionAnswer | undefined => {
      if (p.kind === 'yesNo') { asked.push(p.player); return { kind: 'yesNo', yes: pay }; }
      if (p.kind === 'declareBlockers') return { kind: 'declareBlockers', blocks: block ? [{ blocker: cub, attacker: lion }] : [] } as DecisionAnswer;
      return undefined;
    };
    s = declareAttackers(toDeclareAttackers(s), [[lion], [bear]]);
    for (let i = 0; i < 100 && s.turn.step !== 'endCombat'; i++) {
      const p = s.pending!;
      if (p.kind === 'priority') { s = pass(s); continue; }
      const a = on(p);
      if (a !== undefined) s = answer(s, a);
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
      else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
    }
    return { s, asked };
  };
  it('is full', () => expect(full(LION)).toBe(true));
  it('the defending player (not the attacker) is asked; paying {U} prevents the lion\'s combat damage to them; the other attacker still deals its damage', () => {
    const { s, asked } = run(1, true, false);
    expect(asked).toEqual(['p2']);
    expect(life(s, 'p2')).toBe(18); // 2 from Test Bear, 0 from Test Lion
    expect(s.objects[find(s, 'Island', 'battlefield', 'p2')]!.tapped).toBe(true);
  });
  it('paying also prevents the damage the lion would deal to a creature that blocks it', () => {
    const { s } = run(1, true, true);
    expect(field(s, 'p2')).toContain('Test Cub');
    expect(yard(s, 'p1')).toEqual(['Test Lion']); // the 1/1 blocker still deals its damage to the 2/1
  });
  it('negative: not paying, the lion deals its damage', () => {
    const { s, asked } = run(1, false, false);
    expect(asked).toEqual(['p2']);
    expect(life(s, 'p2')).toBe(16);
  });
  it('negative (CR 118.3): a defending player who cannot pay {U} takes the damage', () => {
    const { s } = run(0, true, false);
    expect(life(s, 'p2')).toBe(16);
  });
});
