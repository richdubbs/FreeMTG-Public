/**
 * Round edh-h-26 (group F): the behaviour of the cards it made full, played through the engine with synthetic cards compiled by the game's default compiler (wordings invented,
 * design 6.10), each with its negative case. CR cites are from memory: unverified.
 *
 *   CR 701.9a, 603.2, 113.6k, 400.7   "When a spell or ability an opponent controls causes you to discard this card, return it to your hand." (Quagnoth)
 *   CR 614.9, 615.7, 108.3, 602.2     "{0}: The next 1 damage that would be dealt to ~ this turn is dealt to its owner instead. Only ~'s owner may activate this ability." (Personal Incarnation)
 *   CR 603.2c, 603.2h, 608.2d, 122.1  "Whenever one or more attacking creatures you control die, you may return one of them to the battlefield tapped under its owner's control with a
 *                                     flying counter on it. Do this only once each turn." (Rinoa, Angel Wing)
 *   CR 608.2c, 608.2h, 122.1          "Destroy target artifact. If that artifact had counters on it, put that many +1/+1 counters or charge counters on an artifact you control." (Dismantle)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find, pass, reject } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const noManual = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const hand = (s: GameState, p: PlayerId): number => s.zones.hand[p]!.length;
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const inZone = (s: GameState, zone: 'graveyard' | 'hand' | 'library', p: PlayerId, name: string): number => s.zones[zone][p]!.filter((id) => nameOf(s, id) === name).length;
const exiled = (s: GameState, name: string): number => s.zones.exile.filter((id) => nameOf(s, id) === name).length;
const damageOn = (s: GameState, id: ObjectId): number => s.objects[id]!.damage ?? 0;

interface Picks { targets?: (ObjectId | PlayerId)[][]; yes?: boolean; name?: string; objects?: (options: ObjectId[]) => ObjectId[] }
const targetOf = (id: string) => (/^p\d+$/.test(id) ? { kind: 'player' as const, id } : { kind: 'object' as const, id });
/** Answer the decisions that come up until a player has priority (payments automatic; other choices the first allowed, or what `o` says). */
function drive(s0: GameState, o: Picks = {}): GameState {
  let s = s0;
  const targets = [...(o.targets ?? [])];
  for (let guard = 0; guard < 60 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending as { kind: string; options?: unknown[]; min?: number; max?: number; items?: { id: string }[] };
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: (targets.shift() ?? []).map(targetOf) } as never);
    else if (p.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: o.name ?? 'Plains' } as never);
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: (p.options as { id: string }[]).slice(0, p.min ?? 1).map((x) => x.id) });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: o.objects ? o.objects(p.options as ObjectId[]) : (p.options as ObjectId[]) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.min ?? 0 });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: o.yes ?? true });
    else if (p.kind === 'chooseReplacement') s = answer(s, { kind: 'chooseReplacement', id: (p.options as { id: string }[])[0]!.id } as never);
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items!.map((x) => x.id) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
function resolveAll(s0: GameState, o: Picks = {}): GameState {
  let s = drive(s0, o);
  for (let i = 0; i < 24 && s.zones.stack.length > 0; i++) s = drive(pass(s), o);
  return s;
}
const cast = (s: GameState, name: string, o: Picks = {}, player: PlayerId = 'p1'): GameState => resolveAll(drive(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) } as never), o), o);
const activate = (s: GameState, source: ObjectId, o: Picks = {}, ability = 'p:0:0'): GameState => resolveAll(drive(act(s, { type: 'activate', player: 'p1', source, ability } as never), o), o);
function toDecision(s0: GameState, kind: 'declareAttackers' | 'declareBlockers'): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending?.kind !== kind; i++) {
    if (s.result) throw new Error('The game ended');
    if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else s = s.pending?.kind === 'priority' ? pass(s) : drive(s);
  }
  expect(s.pending?.kind).toBe(kind);
  return s;
}
const attackAction = (s: GameState, attacks: [ObjectId, PlayerId][]) => ({ type: 'answer' as const, player: s.pending!.player, decisionId: s.pending!.id, answer: { kind: 'declareAttackers' as const, attacks: attacks.map(([attacker, defender]) => ({ attacker, defender })) } });
const blockAction = (s: GameState, blocks: [ObjectId, ObjectId][]) => ({ type: 'answer' as const, player: s.pending!.player, decisionId: s.pending!.id, answer: { kind: 'declareBlockers' as const, blocks: blocks.map(([blocker, attacker]) => ({ blocker, attacker })) } });
/** Pass until `done`, declaring no blocks and no attackers when asked. */
function runUntil(s0: GameState, done: (s: GameState) => boolean, what: string, o: Picks = {}, max = 400): GameState {
  let s = s0;
  for (let i = 0; i < max; i++) {
    if (done(s)) return s;
    if (s.result) throw new Error(`The game ended while waiting for ${what}`);
    if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else s = s.pending?.kind === 'priority' ? pass(s) : drive(s, o);
  }
  throw new Error(`Never reached ${what}`);
}

const BEAR = card('Test Plain Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const CUB = card('Test Cub', 'Creature — Bear', '', { pt: ['1', '1'] });
const WALL = card('Test Big Wall', 'Creature — Wall', '', { pt: ['5', '5'] });
const ROT = card('Test Mind Rot', 'Instant', 'Target player discards a card.');
const ZAP = card('Test Zap', 'Instant', 'Test Zap deals 3 damage to any target.');
const KILL = card('Test Kill', 'Instant', 'Destroy target creature.');
const QUAG = card('Test Quag', 'Creature — Beast', 'Shroud\nWhen a spell or ability an opponent controls causes you to discard this card, return it to your hand.', { pt: ['4', '5'] });
const AVATAR = card('Test Avatar', 'Creature — Avatar Incarnation', "{0}: The next 1 damage that would be dealt to this creature this turn is dealt to its owner instead. Only this creature's owner may activate this ability.", { pt: ['6', '6'] });
const WING = card('Tesk, Test Wing', 'Legendary Creature — Human Rebel', "Whenever one or more attacking creatures you control die, you may return one of them to the battlefield tapped under its owner's control with a flying counter on it. Do this only once each turn.", { pt: ['0', '7'] });
const SCRAP = card('Test Scrap', 'Sorcery', 'Destroy target artifact. If that artifact had counters on it, put that many +1/+1 counters or charge counters on an artifact you control.');
const GADGET = card('Test Gadget', 'Artifact', '');
const RELIC = card('Test Relic', 'Artifact', '');
const counters = (s: GameState, id: ObjectId, kind: string): number => s.objects[id]?.counters[kind] ?? 0;
const onBf = (s: GameState, name: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => nameOf(s, id) === name && (p === undefined || s.objects[id]!.controller === p));

describe('the cards of the round are automated', () => {
  it('every synthetic card plays fully', () => {
    for (const d of [QUAG, AVATAR, WING, SCRAP, BEAR]) expect(noManual(d), `${d.name}: ${JSON.stringify(d.automation)}`).toBe(true);
  });
  it('every real card of the round plays fully', async () => {
    const { compiledDefs } = await import('../../fixtures');
    for (const d of compiledDefs(['Quagnoth', 'Personal Incarnation', 'Rinoa, Angel Wing', 'Dismantle'])) {
      expect(d.automation.level, `${d.name}: ${JSON.stringify(d.automation)}`).toBe('full');
      expect(noManual(d), d.name).toBe(true);
    }
  });
});

describe('CR 701.9a, 603.2, 113.6k, 400.7: "When a spell or ability an opponent controls causes you to discard this card, return it to your hand." (Quagnoth)', () => {
  /** `caster` casts the discard spell on p1 in p1's first main phase (p1 passes priority first when another player casts). */
  const rot = (caster: PlayerId): GameState => {
    const s0 = mpScenario({ players: 3, defs: [QUAG, ROT], zones: { p1: { hand: ['Test Quag', ...(caster === 'p1' ? ['Test Mind Rot'] : [])] }, ...(caster === 'p1' ? {} : { [caster]: { hand: ['Test Mind Rot'] } }) } });
    let s = s0;
    for (let i = 0; i < 6 && s.pending?.kind === 'priority' && s.pending.player !== caster; i++) s = pass(s);
    expect(s.pending?.player).toBe(caster);
    return cast(s, 'Test Mind Rot', { targets: [['p1']], objects: (o) => o.filter((id) => nameOf(s0, id) === 'Test Quag').slice(0, 1) }, caster);
  };
  it("discarded to an opponent's spell: it goes to the graveyard and its trigger returns it to its owner's hand", () => {
    const s = rot('p2');
    expect(inZone(s, 'hand', 'p1', 'Test Quag')).toBe(1);
    expect(inZone(s, 'graveyard', 'p1', 'Test Quag')).toBe(0);
  });
  it('negative: discarded to your own spell it stays in the graveyard', () => {
    const s = rot('p1');
    expect(inZone(s, 'hand', 'p1', 'Test Quag')).toBe(0);
    expect(inZone(s, 'graveyard', 'p1', 'Test Quag')).toBe(1);
  });
});

describe('CR 614.9, 615.7, 108.3, 602.2: "{0}: The next 1 damage that would be dealt to ~ this turn is dealt to its owner instead. Only ~\'s owner may activate this ability." (Personal Incarnation)', () => {
  const game = (controller: PlayerId): { s: GameState; id: ObjectId } => {
    const s = mpScenario({ players: 3, defs: [AVATAR, ZAP], zones: { p1: { battlefield: ['Test Avatar'], hand: ['Test Zap'] } }, setup: (g: GameState) => { for (const id of g.zones.battlefield) if (g.defs[g.objects[id]!.defId]!.name === 'Test Avatar') g.objects[id]!.controller = controller; } } as never);
    return { s, id: find(s, 'Test Avatar', 'battlefield') };
  };
  it('each activation moves 1 of the next damage to its owner: activated twice, 3 damage is 1 to the creature and 2 to its owner', () => {
    const { s: s0, id } = game('p1');
    let s = activate(s0, id);
    s = activate(s, id);
    s = cast(s, 'Test Zap', { targets: [[id]] });
    expect(damageOn(s, id)).toBe(1);
    expect(life(s, 'p1')).toBe(18);
  });
  it('negative: not activated, the creature is dealt all of it', () => {
    const { s: s0, id } = game('p1');
    const hit = cast(s0, 'Test Zap', { targets: [[id]] });
    expect(damageOn(hit, id)).toBe(3);
    expect(life(hit, 'p1')).toBe(20);
  });
  it('controlled by another player: its controller may not activate it, its owner may, and the damage goes to the owner (not the controller)', () => {
    const { s: s0, id } = game('p2');
    expect(s0.objects[id]!.owner).toBe('p1');
    const s1 = pass(s0); // p2 has priority
    expect(s1.pending?.player).toBe('p2');
    reject(s1, { type: 'activate', player: 'p2', source: id, ability: 'p:0:0' } as never);
    let s = activate(s0, id); // the owner, who does not control it
    s = cast(s, 'Test Zap', { targets: [[id]] });
    expect(damageOn(s, id)).toBe(2);
    expect(life(s, 'p1')).toBe(19);
    expect(life(s, 'p2')).toBe(20);
  });
});

describe('CR 603.2c, 603.2h, 608.2d, 122.1: "Whenever one or more attacking creatures you control die, you may return one of them to the battlefield tapped under its owner\'s control with a flying counter on it. Do this only once each turn." (Rinoa, Angel Wing)', () => {
  /** Two Cubs attack p2 and are blocked by two Walls: both die at once. `answers` are the yes / no answers in the order they are asked; `kill` first destroys a third attacking Cub with an instant. */
  const combat = (answers: boolean[], kill = false): { s: GameState; asked: number } => {
    const s0 = mpScenario({ players: 3, defs: [WING, CUB, WALL, KILL], zones: { p1: { battlefield: ['Tesk, Test Wing', { name: 'Test Cub', since: -1 }, { name: 'Test Cub', since: -1 }, ...(kill ? [{ name: 'Test Cub', since: -1 }] : [])], hand: kill ? ['Test Kill'] : [] }, p2: { battlefield: ['Test Big Wall', 'Test Big Wall'] } } });
    const cubs = onBf(s0, 'Test Cub');
    const walls = onBf(s0, 'Test Big Wall');
    let asked = 0;
    const yn = (x: GameState): GameState => {
      let s = x;
      for (let g = 0; g < 20 && s.pending && s.pending.kind !== 'priority' && s.pending.kind !== 'declareBlockers' && s.pending.kind !== 'declareAttackers'; g++) {
        if (s.pending.kind === 'yesNo') { s = answer(s, { kind: 'yesNo', yes: answers[asked] ?? false }); asked++; } else s = drive(s, { objects: (o) => o.slice(0, 1), targets: [[cubs[2] ?? cubs[0]!]] });
      }
      return s;
    };
    let s = toDecision(s0, 'declareAttackers');
    s = act(s, attackAction(s, cubs.map((c) => [c, 'p2'] as [ObjectId, PlayerId])) as never);
    s = toDecision(s, 'declareBlockers');
    s = act(s, blockAction(s, [[walls[0]!, cubs[0]!], [walls[1]!, cubs[1]!]]) as never);
    if (kill) {
      s = yn(s);
      expect(s.pending?.kind).toBe('priority');
      expect(s.pending?.player).toBe('p1');
      s = yn(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Kill', 'hand', 'p1') } as never));
      for (let i = 0; i < 12 && s.zones.stack.length > 0; i++) s = yn(pass(s));
    }
    for (let i = 0; i < 200 && s.turn.step !== 'main2' && s.turn.step !== 'end'; i++) s = s.pending?.kind === 'priority' ? pass(s) : yn(s);
    return { s, asked };
  };
  const cubsOn = (s: GameState): ObjectId[] => onBf(s, 'Test Cub', 'p1');
  it('two attackers die together: one trigger, you return ONE of them tapped with a flying counter; the other stays in the graveyard', () => {
    const { s, asked } = combat([true]);
    expect(asked).toBe(1);
    expect(cubsOn(s)).toHaveLength(1);
    const back = cubsOn(s)[0]!;
    expect(s.objects[back]!.tapped).toBe(true);
    expect(counters(s, back, 'flying')).toBe(1);
    expect(inZone(s, 'graveyard', 'p1', 'Test Cub')).toBe(1);
  });
  it('negative: "you may": declining returns nothing', () => {
    const { s, asked } = combat([false]);
    expect(asked).toBe(1);
    expect(cubsOn(s)).toHaveLength(0);
    expect(inZone(s, 'graveyard', 'p1', 'Test Cub')).toBe(2);
  });
  it('"Do this only once each turn": after returning one, the later deaths of the same turn bring nothing back and ask nothing', () => {
    const { s, asked } = combat([true, true], true);
    expect(asked).toBe(1);
    expect(cubsOn(s)).toHaveLength(1); // the one destroyed first came back; the two that died in combat did not
    expect(inZone(s, 'graveyard', 'p1', 'Test Cub')).toBe(2);
  });
  it('negative: declining the first time is not "doing this": the later deaths of the same turn ask again', () => {
    const { s, asked } = combat([false, true], true);
    expect(asked).toBe(2);
    expect(cubsOn(s)).toHaveLength(1);
    expect(inZone(s, 'graveyard', 'p1', 'Test Cub')).toBe(2);
  });
});

describe('CR 608.2c, 608.2h, 122.1: "Destroy target artifact. If that artifact had counters on it, put that many +1/+1 counters or charge counters on an artifact you control." (Dismantle)', () => {
  const start = (gadget: Record<string, number> | undefined): GameState => mpScenario({ players: 3, defs: [SCRAP, GADGET, RELIC], zones: { p1: { hand: ['Test Scrap'], battlefield: ['Test Relic'] }, p2: { battlefield: [gadget === undefined ? 'Test Gadget' : { name: 'Test Gadget', counters: gadget }, 'Test Relic'] } } });
  const play = (s0: GameState, kind: string | null): { s: GameState; options: string[] } => {
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Scrap', 'hand', 'p1') } as never);
    const options: string[] = [];
    for (let g = 0; g < 60 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); g++) {
      const p = s.pending as { kind: string; options?: { id: string; label: string }[] };
      if (p.kind === 'chooseOption') { options.push(...p.options!.map((o) => o.label)); s = answer(s, { kind: 'chooseOption', ids: [p.options!.find((o) => o.label === kind || o.id === kind)!.id] }); }
      else if (p.kind === 'priority') s = pass(s);
      else s = drive(s, { targets: [[find(s0, 'Test Gadget', 'battlefield')]], objects: (o) => o.slice(0, 1) });
    }
    return { s, options };
  };
  const mine = (s: GameState): ObjectId => onBf(s, 'Test Relic', 'p1')[0]!;
  it('the destroyed artifact had 2 charge counters and 1 +1/+1 counter: three counters of the ONE kind you choose go on an artifact you control', () => {
    const plus = play(start({ charge: 2, '+1/+1': 1 }), '+1/+1 counters');
    expect(plus.options).toEqual(['+1/+1 counters', 'charge counters']);
    expect(onBf(plus.s, 'Test Gadget')).toHaveLength(0);
    expect([counters(plus.s, mine(plus.s), '+1/+1'), counters(plus.s, mine(plus.s), 'charge')]).toEqual([3, 0]);
    const charge = play(start({ charge: 2, '+1/+1': 1 }), 'charge counters');
    expect([counters(charge.s, mine(charge.s), '+1/+1'), counters(charge.s, mine(charge.s), 'charge')]).toEqual([0, 3]);
    // another player's artifact gets nothing
    expect(counters(charge.s, onBf(charge.s, 'Test Relic', 'p2')[0]!, 'charge')).toBe(0);
  });
  it('negative: an artifact with no counters is destroyed and nothing is asked or put', () => {
    const { s, options } = play(start(undefined), null);
    expect(options).toEqual([]);
    expect(onBf(s, 'Test Gadget')).toHaveLength(0);
    expect([counters(s, mine(s), '+1/+1'), counters(s, mine(s), 'charge')]).toEqual([0, 0]);
  });
});
