/**
 * edh-b-49 (Commander group B, EDHREC ranks 10,001-30,000): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names, the cards' wordings, design 6.10), in four-player games. Scryfall rulings fetched 2026-11-10.
 *
 *   CR 608.2d, 101.4, 119.3, 121.1   "Each player may bid life. You start the bidding with a bid of any number. In turn order, each player may top the high bid. The bidding ends if the
 *                                    high bid stands. The high bidder loses life equal to the high bid and draws four cards." (Pain's Reward; rulings 2005-06-01: bidding continues
 *                                    until all players except the one with the current high bid have declined to top it; a player may bid more life than they have)
 *   CR 608.2d, 101.4, 613.1b         "Each player may bid life for control of target creature. You start the bidding with a bid of 0. ... The high bidder loses life equal to the high
 *                                    bid and gains control of the creature." (Illicit Auction; ruling 2004-10-04: a loss of life, not a payment: more life than you have may be bid)
 *   CR 608.2d, 101.4, 701.6a         "You and target spell's controller bid life. You start the bidding with a bid of 1. ... The high bidder loses life equal to the high bid. If you
 *                                    win the bidding, counter that spell." (Mages' Contest)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, advanceTo, answer, find, findAll, legal, pass } from '../../m3/scenario';
import { lifeOf, mpScenario } from '../../m12/rules/helpers';
import { charsOfObject } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

type Target = { kind: 'object'; id: ObjectId } | { kind: 'player'; id: PlayerId };
interface Script { targets?: Target[][]; objects?: ((options: ObjectId[], s: GameState) => ObjectId[])[]; names?: string[]; colors?: string[]; options?: string[]; numbers?: number[]; yes?: boolean[]; seen?: { names: string[][]; objects: { player: PlayerId; options: ObjectId[] }[] } }
/** Answer every decision that is not a priority decision: targets, object choices and option choices from the script (in order), costs paid automatically. */
function drive(s0: GameState, script: Script): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] } as unknown as DecisionAnswer);
    else if (p.kind === 'chooseObjects') { script.seen?.objects.push({ player: p.player, options: [...p.options] }); const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: pick ? pick(p.options, s) : p.options.slice(0, p.min) }); }
    else if (p.kind === 'chooseName') { script.seen?.names.push([...(p.options ?? [])]); s = answer(s, { kind: 'chooseName', name: script.names?.shift() ?? p.options![0]! } as unknown as DecisionAnswer); }
    else if (p.kind === 'chooseOption') { const opts = p.options as { id: string; label: string }[]; const want = script.options?.shift(); const pick = want === undefined ? opts[0] : opts.find((o) => o.label === want); if (pick === undefined) throw new Error(`no option ${want} among ${JSON.stringify(opts)}`); s = answer(s, { kind: 'chooseOption', ids: [pick.id] } as unknown as DecisionAnswer); }
    else if (p.kind === 'chooseColor') s = answer(s, { kind: 'chooseColor', color: (script.colors?.shift() ?? 'W') as never });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: script.numbers?.shift() ?? p.min });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
/** Everyone passes until the stack is empty. */
function settle(s0: GameState, script: Script = {}): GameState {
  let s = drive(s0, script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 120; guard++) s = drive(pass(s), script);
  return s;
}
/** `player` casts `name` as soon as they have priority (the players before them pass, CR 117.3d), and everything resolves. */
function cast(s0: GameState, name: string, script: Script = {}, player: PlayerId = 'p1'): GameState {
  let s = s0;
  for (let g = 0; g < 4 && s.pending?.kind === 'priority' && s.pending.player !== player; g++) s = pass(s);
  return settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), script);
}
const mine = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const toPlayer = (id: PlayerId): Target[] => [{ kind: 'player', id }];

// ---- Faith's Shield ---------------------------------------------------------------------------------------------------------------------------------------------

const RULES = 'In turn order, each player may top the high bid. The bidding ends if the high bid stands.';
const REWARD = card('Test Reward', 'Sorcery', `Each player may bid life. You start the bidding with a bid of any number. ${RULES} The high bidder loses life equal to the high bid and draws four cards.`);
const AUCTION = card('Test Auction', 'Sorcery', `Each player may bid life for control of target creature. You start the bidding with a bid of 0. ${RULES} The high bidder loses life equal to the high bid and gains control of the creature.`);
const CONTEST = card('Test Contest', 'Instant', `You and target spell's controller bid life. You start the bidding with a bid of 1. ${RULES} The high bidder loses life equal to the high bid. If you win the bidding, counter that spell.`);
const WOLF = card('Test Wolf', 'Creature — Wolf', '', { pt: ['2', '2'] });
const BOLT = card('Test Bolt', 'Instant', '~ deals 3 damage to target player.');
/** The cards a player drew since the scenario began (the library holds only Plains; the first player already drew one for the turn). */
const plains = (s: GameState, p: PlayerId): number => s.zones.hand[p]!.filter((id) => s.objects[id]!.defId === 'Plains').length;
const hand = (s: GameState, p: PlayerId): number => plains(s, p) - plains(mpScenario({ players: 4, defs: [] }), p);
/** The yes/no and number decisions of a bidding, as they were asked. */
interface Asked { who: PlayerId; kind: string; min?: number }
function bidding(s0: GameState, yes: boolean[], numbers: number[]): { s: GameState; asked: Asked[] } {
  let s = s0;
  const asked: Asked[] = [];
  for (let guard = 0; guard < 400; guard++) {
    const p = s.pending;
    if (!p) break;
    if (p.kind === 'yesNo') { asked.push({ who: p.player, kind: 'yesNo' }); s = answer(s, { kind: 'yesNo', yes: yes.shift() ?? false }); }
    else if (p.kind === 'chooseNumber') { asked.push({ who: p.player, kind: 'number', min: p.min }); s = answer(s, { kind: 'chooseNumber', n: numbers.shift() ?? p.min }); }
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
    else break;
  }
  return { s, asked };
}

describe('CR 608.2d, 101.4 (Pain\'s Reward): every player may bid; the high bidder loses the high bid and draws four cards', () => {
  const start = (): GameState => mpScenario({ players: 4, defs: [REWARD], zones: { p1: { hand: ['Test Reward'] } } });
  const play = (yes: boolean[], numbers: number[]) => bidding(act(start(), { type: 'cast', player: 'p1', card: find(start(), 'Test Reward', 'hand', 'p1') }), yes, numbers);
  it('is automated', () => expect(full(REWARD)).toBe(true));
  it('nobody tops your opening bid of 3: each other player is asked once, in turn order; you lose 3 and draw four', () => {
    const { s, asked } = play([], [3]);
    expect(asked).toEqual([{ who: 'p1', kind: 'number', min: 0 }, { who: 'p2', kind: 'yesNo' }, { who: 'p3', kind: 'yesNo' }, { who: 'p4', kind: 'yesNo' }]);
    expect([lifeOf(s, 'p1'), lifeOf(s, 'p2')]).toEqual([17, 20]);
    expect(hand(s, 'p1')).toBe(4);
  });
  it('ruling 2005-06-01: the bidding goes on until every player but the high bidder has declined in a row; a bid must be higher than the high bid', () => {
    // p1 opens with 2, p2 tops with 3, p3 and p4 decline, p1 tops with 6 (the least allowed was 4), p2, p3 and p4 decline
    const { s, asked } = play([true, false, false, true, false, false, false], [2, 3, 6]);
    expect(asked.map((a) => `${a.who}:${a.kind}${a.min !== undefined ? a.min : ''}`)).toEqual(['p1:number0', 'p2:yesNo', 'p2:number3', 'p3:yesNo', 'p4:yesNo', 'p1:yesNo', 'p1:number4', 'p2:yesNo', 'p3:yesNo', 'p4:yesNo']);
    expect([lifeOf(s, 'p1'), lifeOf(s, 'p2'), lifeOf(s, 'p3'), lifeOf(s, 'p4')]).toEqual([14, 20, 20, 20]);
    expect([hand(s, 'p1'), hand(s, 'p2')]).toEqual([4, 0]);
  });
  it('another player is the high bidder: that player loses the life and draws, you do not', () => {
    const { s } = play([false, true, false, false, false], [0, 5]); // p2 declines, p3 bids 5, p4, p1 and p2 decline
    expect([lifeOf(s, 'p1'), lifeOf(s, 'p3')]).toEqual([20, 15]);
    expect([hand(s, 'p1'), hand(s, 'p3')]).toEqual([0, 4]);
  });
  it('ruling 2005-06-01: a player may bid more life than they have (a loss of life, not a payment) and loses the game for it', () => {
    const { s } = play([true], [1, 50]);
    expect(lifeOf(s, 'p2')).toBe(-30);
    expect(s.players.find((p) => p.id === 'p2')!.hasLost).toBe(true);
  });
});

describe('CR 608.2d, 613.1b (Illicit Auction): the high bidder loses the high bid and gains control of the target creature for good', () => {
  const start = (): { s: GameState; wolf: ObjectId } => {
    const s = mpScenario({ players: 4, defs: [AUCTION, WOLF], zones: { p1: { hand: ['Test Auction'] }, p3: { battlefield: ['Test Wolf'] } } });
    return { s, wolf: find(s, 'Test Wolf', 'battlefield', 'p3') };
  };
  const play = (yes: boolean[], numbers: number[]) => {
    const { s, wolf } = start();
    const cast0 = answer(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Auction', 'hand', 'p1') }), { kind: 'chooseTargets', targets: [{ kind: 'object', id: wolf }] } as unknown as DecisionAnswer);
    return { ...bidding(cast0, yes, numbers), wolf };
  };
  it('is automated', () => expect(full(AUCTION)).toBe(true));
  it('nobody tops your opening bid of 0: you lose no life and control the creature (the first number asked is a bid above 0, never the opening bid)', () => {
    const { s, asked, wolf } = play([], []);
    expect(asked).toEqual([{ who: 'p2', kind: 'yesNo' }, { who: 'p3', kind: 'yesNo' }, { who: 'p4', kind: 'yesNo' }]);
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(s.objects[wolf]!.controller).toBe('p1');
  });
  it('the creature\'s own controller may bid for it; the last bidder standing gets it, and keeps it on later turns', () => {
    // p2 declines, p3 bids 2, p4 bids 3, p1 and p2 decline, p3 declines
    const { s, wolf } = play([false, true, true, false, false, false], [2, 3]);
    expect([lifeOf(s, 'p3'), lifeOf(s, 'p4')]).toEqual([20, 17]);
    expect(s.objects[wolf]!.controller).toBe('p4');
    expect(advanceTo(s, 3, 'upkeep').objects[wolf]!.controller).toBe('p4');
  });
});

describe('CR 608.2d, 701.6a (Mages\' Contest): you and the spell\'s controller bid; you counter the spell only if you are the high bidder', () => {
  /** p2 casts a Bolt at p1 on p1's turn; p1 answers with the Contest. */
  const play = (yes: boolean[], numbers: number[]) => {
    let s = mpScenario({ players: 4, defs: [CONTEST, BOLT], zones: { p1: { hand: ['Test Contest'] }, p2: { hand: ['Test Bolt'] } } });
    s = pass(s); // p1 passes: p2 has priority
    s = answer(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Bolt', 'hand', 'p2') }), { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] } as unknown as DecisionAnswer);
    for (let g = 0; g < 6 && !(s.pending?.kind === 'priority' && s.pending.player === 'p1'); g++) s = s.pending?.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : pass(s);
    const bolt = s.zones.stack[s.zones.stack.length - 1]!;
    s = answer(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Contest', 'hand', 'p1') }), { kind: 'chooseTargets', targets: [{ kind: 'object', id: typeof bolt === 'string' ? bolt : (bolt as { id: ObjectId }).id }] } as unknown as DecisionAnswer);
    return bidding(s, yes, numbers);
  };
  it('is automated', () => expect(full(CONTEST)).toBe(true));
  it('the spell\'s controller declines: only that player was asked; you lose 1 and the spell is countered', () => {
    const { s, asked } = play([false], []);
    expect(asked).toEqual([{ who: 'p2', kind: 'yesNo' }]);
    expect([lifeOf(s, 'p1'), lifeOf(s, 'p2')]).toEqual([19, 20]); // 1 for the bid; the Bolt never resolved
    expect(Object.values(s.objects).find((o) => o.defId === 'Test Bolt')!.zone).toBe('graveyard');
  });
  it('the spell\'s controller tops the bid and you decline: they lose their bid and the spell resolves', () => {
    const { s, asked } = play([true, false], [4]);
    expect(asked).toEqual([{ who: 'p2', kind: 'yesNo' }, { who: 'p2', kind: 'number', min: 2 }, { who: 'p1', kind: 'yesNo' }]);
    expect([lifeOf(s, 'p1'), lifeOf(s, 'p2')]).toEqual([17, 16]); // 3 from the Bolt; 4 for the bid
  });
  it('your own spell: you bid against nobody, win with 1 and counter it', () => {
    let s = mpScenario({ players: 4, defs: [CONTEST, BOLT], zones: { p1: { hand: ['Test Contest', 'Test Bolt'] } } });
    s = answer(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Bolt', 'hand', 'p1') }), { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as unknown as DecisionAnswer);
    if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    const bolt = s.zones.stack[s.zones.stack.length - 1]!;
    s = answer(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Contest', 'hand', 'p1') }), { kind: 'chooseTargets', targets: [{ kind: 'object', id: typeof bolt === 'string' ? bolt : (bolt as { id: ObjectId }).id }] } as unknown as DecisionAnswer);
    const r = bidding(s, [], []);
    expect(r.asked).toEqual([]);
    expect([lifeOf(r.s, 'p1'), lifeOf(r.s, 'p2')]).toEqual([19, 20]);
  });
});

// ---- Reverse the Sands ------------------------------------------------------------------------------------------------------------------------------------------

const SANDS = card('Test Sands', 'Sorcery', "Redistribute any number of players' life totals.");

describe('CR 119.5, 608.2d (Reverse the Sands): "Redistribute any number of players\' life totals." (rulings 2004-12-01: you choose who gets which total as it resolves; a total is never split)', () => {
  /** Life totals 5, 30, 20, 12; p1 casts and answers the option choices with `picks` (ids), in order. */
  const play = (picks: string[][]): { s: GameState; seen: { labels: string[]; min: number; max: number }[] } => {
    let s = mpScenario({ players: 4, defs: [SANDS], zones: { p1: { hand: ['Test Sands'] } }, setup: (g) => { [5, 30, 20, 12].forEach((n, i) => { g.players[i]!.life = n; }); } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Sands', 'hand', 'p1') });
    const seen: { labels: string[]; min: number; max: number }[] = [];
    for (let guard = 0; guard < 60 && s.pending; guard++) {
      const p = s.pending;
      if (p.kind === 'chooseOption') { expect(p.player).toBe('p1'); seen.push({ labels: (p.options as { label: string }[]).map((o) => o.label), min: p.min, max: p.max }); s = answer(s, { kind: 'chooseOption', ids: picks.shift() ?? [] }); }
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
      else break;
    }
    return { s, seen };
  };
  const lives = (s: GameState): number[] => (['p1', 'p2', 'p3', 'p4'] as PlayerId[]).map((p) => lifeOf(s, p));
  it('is automated', () => expect(full(SANDS)).toBe(true));
  it('two players chosen: you take the higher total; only the two totals of the chosen players are offered, whole', () => {
    const { s, seen } = play([['p1', 'p2'], ['30']]);
    expect(seen[0]!.min).toBe(0);
    expect(seen[0]!.max).toBe(4);
    expect(seen[1]!.labels).toEqual(['5', '30']);
    expect(seen.length).toBe(2); // the last player gets the total that is left
    expect(lives(s)).toEqual([30, 5, 20, 12]);
  });
  it('all four players: any assignment of the four totals, one each', () => {
    const { s } = play([['p1', 'p2', 'p3', 'p4'], ['30'], ['12'], ['5']]);
    expect(lives(s)).toEqual([30, 12, 5, 20]);
  });
  it('negative cases: no player, or one player, chosen changes nothing; every player may keep their own total', () => {
    expect(lives(play([[]]).s)).toEqual([5, 30, 20, 12]);
    expect(lives(play([['p2']]).s)).toEqual([5, 30, 20, 12]);
    expect(lives(play([['p1', 'p3'], ['5']]).s)).toEqual([5, 30, 20, 12]);
  });
  it('CR 119.5: the change is a gain or a loss of the difference (the game logs a loss of 25 and a gain of 25)', () => {
    const { s } = play([['p1', 'p2'], ['30']]);
    const text = s.log.map((l) => l.text).join('\n');
    expect(text).toMatch(/gains 25 life/);
    expect(text).toMatch(/loses 25 life/);
  });
});

// ---- Fortunate Few ----------------------------------------------------------------------------------------------------------------------------------------------

const FEW = card('Test Few', 'Sorcery', "Choose a nonland permanent you don't control, then each other player chooses a nonland permanent they don't control that hasn't been chosen this way. Destroy all other nonland permanents.");
const thing = (name: string): CardDef => card(name, 'Artifact', '');
const [RELIC, IDOL, ORB, BELL] = [thing('Test Relic'), thing('Test Idol'), thing('Test Orb'), thing('Test Bell')];
const FIELD = card('Test Field', 'Land', '');

describe('CR 608.2c, 608.2d, 101.4 (Fortunate Few): you, then each other player in turn order, choose a nonland permanent the chooser does not control and nobody chose; the rest is destroyed', () => {
  // rulings 2017-08-25: the other players choose in turn order from the player whose turn it is, each knowing the earlier choices; lands can't be chosen and aren't destroyed
  const play = (picks: string[]): { s: GameState; seen: { player: PlayerId; options: string[] }[] } => {
    let s = mpScenario({ players: 4, defs: [FEW, RELIC, IDOL, ORB, BELL, WOLF, FIELD], zones: {
      p1: { hand: ['Test Few'], battlefield: ['Test Relic', 'Test Idol', 'Test Field'] }, p2: { battlefield: ['Test Wolf', 'Test Orb'] }, p3: { battlefield: ['Test Bell'] }, p4: { battlefield: ['Test Field'] } } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Few', 'hand', 'p1') });
    const seen: { player: PlayerId; options: string[] }[] = [];
    for (let guard = 0; guard < 60 && s.pending; guard++) {
      const p = s.pending;
      if (p.kind === 'chooseObjects') {
        const names = p.options.map((id) => s.objects[id]!.defId);
        seen.push({ player: p.player, options: [...names].sort() });
        const want = picks.shift()!;
        s = answer(s, { kind: 'chooseObjects', ids: [p.options[names.indexOf(want)]!] });
      } else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
      else break;
    }
    return { s, seen };
  };
  it('is automated', () => expect(full(FEW)).toBe(true));
  it('each chooser is offered only nonland permanents they do not control that nobody chose; what nobody chose is destroyed, lands stay', () => {
    const { s, seen } = play(['Test Wolf', 'Test Relic', 'Test Orb', 'Test Bell']);
    expect(seen).toEqual([
      { player: 'p1', options: ['Test Bell', 'Test Orb', 'Test Wolf'] },
      { player: 'p2', options: ['Test Bell', 'Test Idol', 'Test Relic'] }, // not their own Orb, not the Wolf already chosen
      { player: 'p3', options: ['Test Idol', 'Test Orb'] },
      { player: 'p4', options: ['Test Bell', 'Test Idol'] },
    ]);
    const left = s.zones.battlefield.map((id) => s.objects[id]!.defId).sort();
    expect(left).toEqual(['Test Bell', 'Test Field', 'Test Field', 'Test Orb', 'Test Relic', 'Test Wolf']);
    expect(Object.values(s.objects).find((o) => o.defId === 'Test Idol')!.zone).toBe('graveyard');
  });
});

// ---- Celestial Judgment -----------------------------------------------------------------------------------------------------------------------------------------

const JUDGMENT = card('Test Judgment', 'Sorcery', 'For each different power among creatures on the battlefield, choose a creature with that power. Destroy each creature not chosen this way.');
const beast = (name: string, n: number, text = ''): CardDef => card(name, 'Creature — Beast', text, { pt: [String(n), String(n)] });
const [B1, B2A, B2B, B2G, B5] = [beast('Test Runt', 1), beast('Test Twin', 2), beast('Test Double', 2), beast('Test Rock', 2, 'Indestructible'), beast('Test Giant', 5)];

describe('CR 608.2d, 208.1 (Celestial Judgment): one creature of each different power is chosen by you; every other creature is destroyed', () => {
  // rulings 2021-09-24: nothing is targeted; any creature of a power may be chosen, also when another of that power would not be destroyed
  const play = (pick: string): { s: GameState; seen: { player: PlayerId; options: string[] }[] } => {
    let s = mpScenario({ players: 4, defs: [JUDGMENT, B1, B2A, B2B, B2G, B5, RELIC], zones: {
      p1: { hand: ['Test Judgment'], battlefield: ['Test Runt', 'Test Twin', 'Test Relic'] }, p2: { battlefield: ['Test Double', 'Test Rock'] }, p3: { battlefield: ['Test Giant'] } } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Judgment', 'hand', 'p1') });
    const seen: { player: PlayerId; options: string[] }[] = [];
    for (let guard = 0; guard < 60 && s.pending; guard++) {
      const p = s.pending;
      if (p.kind === 'chooseObjects') {
        const names = p.options.map((id) => s.objects[id]!.defId);
        seen.push({ player: p.player, options: [...names].sort() });
        s = answer(s, { kind: 'chooseObjects', ids: [p.options[names.indexOf(pick)]!] });
      } else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
      else break;
    }
    return { s, seen };
  };
  const left = (s: GameState): string[] => s.zones.battlefield.map((id) => s.objects[id]!.defId).sort();
  it('is automated', () => expect(full(JUDGMENT)).toBe(true));
  it('only the power with several creatures is a choice (yours, among every player\'s creatures); the lone 1/1 and 5/5 are kept, the other 2/2s are destroyed', () => {
    const { s, seen } = play('Test Twin');
    expect(seen).toEqual([{ player: 'p1', options: ['Test Double', 'Test Rock', 'Test Twin'] }]);
    expect(left(s)).toEqual(['Test Giant', 'Test Relic', 'Test Rock', 'Test Runt', 'Test Twin']); // the indestructible 2/2 was not chosen and is not destroyed either
  });
  it('ruling 2021-09-24: you may choose an opponent\'s creature of that power; your own unchosen creature is destroyed', () => {
    const { s } = play('Test Double');
    expect(left(s)).toEqual(['Test Double', 'Test Giant', 'Test Relic', 'Test Rock', 'Test Runt']);
  });
});
