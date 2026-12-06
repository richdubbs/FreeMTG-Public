/**
 * Round edh-n-12: the behaviour it added, played through the engine with synthetic cards (invented names, the printed wordings of the real cards), compiled by the game's default
 * compiler. CR cites from memory, unverified unless the file says so.
 *
 *   CR 704.5g, 120.3e, 120.6, 704.5h   Ogre Enforcer: "This creature can't be destroyed by lethal damage unless lethal damage dealt by a single source is marked on it." (ruling: damage from several
 *                                      sources is not added up; one source's damage must be lethal; a source with deathtouch still destroys it; an effect that destroys it still does)
 *   CR 701.20a, 402.3, 608.2d, 406.1,  Reap Intellect: "Target opponent reveals their hand. You choose up to X nonland cards from it and exile them. For each card exiled this way, search that
 *   701.23a, 201.2, 701.24a            player's graveyard, hand, and library for any number of cards with the same name as that card and exile them. Then that player shuffles."
 *   CR 603.7, 603.4, 608.2c, 511.1     Infinite Authority: "Whenever enchanted creature blocks or becomes blocked by a creature with toughness 3 or less, destroy the other creature at end of
 *                                      combat. At the beginning of the next end step, if that creature was destroyed this way, put a +1/+1 counter on the first creature."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { activatedAbilities } from '../../../src/rules/abilities';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}),
  } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full';
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const names = (s: GameState, zone: 'hand' | 'library' | 'graveyard', who: 'p1' | 'p2'): string[] => s.zones[zone][who]!.map((id) => nameOf(s, id));
const onBf = (s: GameState, who: 'p1' | 'p2', name: string): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === who && nameOf(s, id) === name).length;
const inExile = (s: GameState, name: string): number => s.zones.exile.filter((id) => nameOf(s, id) === name).length;

interface Script { x?: number; targets?: (ObjectId | string)[][]; pick?: (s: GameState, options: readonly ObjectId[], min: number, max: number) => ObjectId[]; asked?: { chooseObjects: number } }
/** Answer the decisions that come up until priority (payments automatic). */
function drive(s0: GameState, sc: Script = {}): GameState {
  let s = s0;
  const q = [...(sc.targets ?? [])];
  for (let guard = 0; guard < 200 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: (q.shift() ?? []).map((id) => (/^p\d+$/.test(id) ? { kind: 'player' as const, id } : { kind: 'object' as const, id })) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: sc.x ?? p.min });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'chooseObjects') {
      if (sc.asked) sc.asked.chooseObjects++;
      const ids = sc.pick ? sc.pick(s, p.options, p.min, p.max) : p.options.slice(0, p.max);
      s = answer(s, { kind: 'chooseObjects', ids } as DecisionAnswer);
    } else throw new Error(`unexpected decision ${p.kind}: ${p.prompt}`);
  }
  return s;
}
const resolveAll = (s0: GameState, sc: Script = {}): GameState => {
  let s = drive(s0, sc);
  for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = drive(pass(s), sc);
  return s;
};
const cast = (s: GameState, name: string, sc: Script = {}, who: 'p1' | 'p2' = 'p1'): GameState =>
  drive(act(s, { type: 'cast', player: who, card: find(s, name, 'hand', who), ...(sc.x !== undefined ? { x: sc.x } : {}) } as never), sc);
const give = (s: GameState, who: 'p1' | 'p2', n: number): void => { for (let i = 0; i < n; i++) s.players.find((p) => p.id === who)!.manaPool.push({ type: 'C' } as never); };

describe('CR 704.5g, 120.3e: Ogre Enforcer ("can\'t be destroyed by lethal damage unless lethal damage dealt by a single source is marked on it")', () => {
  const OGRE = card('Test Scarred Ogre', 'Creature — Ogre', "This creature can't be destroyed by lethal damage unless lethal damage dealt by a single source is marked on it.", { pt: ['3', '4'] });
  const PLAIN = card('Test Plain Ogre', 'Creature — Ogre', '', { pt: ['3', '4'] });
  const JAB = card('Test Two Jab', 'Instant', 'Test Two Jab deals 2 damage to target creature.');
  const JAB2 = card('Test Other Jab', 'Instant', 'Test Other Jab deals 2 damage to target creature.');
  const BLAST = card('Test Four Blast', 'Instant', 'Test Four Blast deals 4 damage to target creature.');
  const SMITE = card('Test Smite', 'Instant', 'Destroy target creature.');
  const PINGER = card('Test Pinger', 'Artifact', '{0}: Test Pinger deals 2 damage to target creature.');
  const VENOM = card('Test Venom Pinger', 'Artifact Creature — Snake', 'Deathtouch\n{0}: Test Venom Pinger deals 1 damage to target creature.', { pt: ['1', '1'] });
  const defs = [OGRE, PLAIN, JAB, JAB2, BLAST, SMITE, PINGER, VENOM];
  const start = (): GameState => scenario([], { defs, p1: { hand: ['Test Two Jab', 'Test Other Jab', 'Test Four Blast', 'Test Smite'], battlefield: ['Test Pinger', 'Test Venom Pinger'] }, p2: { battlefield: ['Test Scarred Ogre', 'Test Plain Ogre'] } });
  const id = (s: GameState, n: string): ObjectId => s.zones.battlefield.find((x) => nameOf(s, x) === n)!;
  const zap = (s: GameState, spell: string, target: ObjectId): GameState => resolveAll(cast(s, spell, { targets: [[target]] }));
  const ping = (s: GameState, src: string, target: ObjectId): GameState => resolveAll(drive(act(s, { type: 'activate', player: 'p1', source: id(s, src), ability: activatedAbilities(s, s.objects[id(s, src)]!)[0]!.key } as never), { targets: [[target]] }));

  it('compiles full', () => { expect(full(OGRE)).toBe(true); expect(JSON.stringify(OGRE.faces[0]!.abilities)).toContain('lethalNeedsOneSource'); });

  it('2 + 2 damage from two different sources does not destroy it (4 toughness)', () => {
    let s = start();
    const ogre = id(s, 'Test Scarred Ogre');
    const plain = id(s, 'Test Plain Ogre');
    s = zap(s, 'Test Two Jab', ogre);
    s = zap(s, 'Test Other Jab', ogre);
    expect(s.objects[ogre]!.damage).toBe(4);
    expect(onBf(s, 'p2', 'Test Scarred Ogre')).toBe(1);
    expect(plain).toBeDefined();
  });

  it('negative control: the same two damages on a plain 3/4 destroy it', () => {
    let s = start();
    const plain = id(s, 'Test Plain Ogre');
    s = zap(s, 'Test Two Jab', plain);
    s = zap(s, 'Test Other Jab', plain);
    expect(onBf(s, 'p2', 'Test Plain Ogre')).toBe(0);
  });

  it('one source dealing 4 destroys it (lethal damage from a single source)', () => {
    let s = start();
    s = zap(s, 'Test Four Blast', id(s, 'Test Scarred Ogre'));
    expect(onBf(s, 'p2', 'Test Scarred Ogre')).toBe(0);
  });

  it('the damage of ONE source adds up across its own dealings: the same permanent dealing 2 twice is a single source with 4 marked', () => {
    let s = start();
    const ogre = id(s, 'Test Scarred Ogre');
    s = ping(s, 'Test Pinger', ogre);
    expect(onBf(s, 'p2', 'Test Scarred Ogre')).toBe(1);
    s = ping(s, 'Test Pinger', ogre);
    expect(onBf(s, 'p2', 'Test Scarred Ogre')).toBe(0);
  });

  it('a source with deathtouch still destroys it with 1 damage (CR 704.5h)', () => {
    let s = start();
    s = ping(s, 'Test Venom Pinger', id(s, 'Test Scarred Ogre'));
    expect(onBf(s, 'p2', 'Test Scarred Ogre')).toBe(0);
  });

  it('an effect that destroys it is not stopped', () => {
    let s = start();
    s = zap(s, 'Test Smite', id(s, 'Test Scarred Ogre'));
    expect(onBf(s, 'p2', 'Test Scarred Ogre')).toBe(0);
  });

  it('damage (and the record of which source marked it) is removed in the cleanup step', () => {
    let s = start();
    const ogre = id(s, 'Test Scarred Ogre');
    s = zap(s, 'Test Two Jab', ogre);
    expect(s.objects[ogre]!.damageFrom).toBeDefined();
    for (let i = 0; i < 600 && s.turn.number < 2; i++) s = s.pending?.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : pass(s);
    expect(s.objects[ogre]!.damage).toBe(0);
    expect(s.objects[ogre]!.damageFrom).toBeUndefined();
  });
});

describe('CR 701.20a, 701.23a, 201.2: Reap Intellect', () => {
  const REAP = card('Test Reap Mind', 'Sorcery', "Target opponent reveals their hand. You choose up to X nonland cards from it and exile them. For each card exiled this way, search that player's graveyard, hand, and library for any number of cards with the same name as that card and exile them. Then that player shuffles.", { cost: '{X}' });
  const A = card('Test Alpha Relic', 'Artifact', '');
  const B = card('Test Beta Relic', 'Artifact', '');
  const C = card('Test Gamma Relic', 'Artifact', '');
  const LAND = card('Test Glade', 'Basic Land — Forest', '');
  const defs = [REAP, A, B, C, LAND];
  const start = (): GameState => scenario([], {
    defs,
    p1: { hand: ['Test Reap Mind'] },
    p2: { hand: ['Test Alpha Relic', 'Test Alpha Relic', 'Test Beta Relic', 'Test Glade'], graveyard: ['Test Alpha Relic', 'Test Gamma Relic'], library: ['Test Alpha Relic', 'Test Beta Relic', 'Test Gamma Relic'] },
  });
  const byName = (...wanted: string[]) => (s: GameState, options: readonly ObjectId[]): ObjectId[] => { const left = [...options]; return wanted.map((w) => { const i = left.findIndex((x) => nameOf(s, x) === w); return i < 0 ? undefined : left.splice(i, 1)[0]!; }).filter((x): x is ObjectId => x !== undefined); };
  /** First decision: these cards of the hand; every later one (the searches): all that is offered. */
  const thenAll = (...wanted: string[]) => { let n = 0; return (s: GameState, options: readonly ObjectId[], min: number, max: number): ObjectId[] => (n++ === 0 ? byName(...wanted)(s, options) : options.slice(0, max)); };
  const play = (x: number, pick: (s: GameState, o: readonly ObjectId[], min: number, max: number) => ObjectId[]): GameState => {
    const s = start();
    give(s, 'p1', x);
    return resolveAll(cast(s, 'Test Reap Mind', { x, targets: [['p2']], pick }), { x, pick });
  };

  it('compiles full', () => { expect(full(REAP)).toBe(true); });

  it('X = 1: exiles the chosen card and every copy of it in the graveyard, hand and library; other cards stay', () => {
    const s = play(1, thenAll('Test Alpha Relic'));
    expect(inExile(s, 'Test Alpha Relic')).toBe(4); // two in hand, one in the graveyard, one in the library
    expect(names(s, 'hand', 'p2').sort()).toEqual(['Test Beta Relic', 'Test Glade']);
    expect(names(s, 'graveyard', 'p2')).toEqual(['Test Gamma Relic']);
    expect(names(s, 'library', 'p2').filter((n) => n.startsWith('Test') && n !== 'Test Glade').sort()).toEqual(['Test Beta Relic', 'Test Gamma Relic']);
  });

  it('X = 2: two chosen cards, each with all its same-name cards; a land can never be chosen', () => {
    const asked = { chooseObjects: 0 };
    let offered: string[] = [];
    let n = 0;
    const s0 = start();
    give(s0, 'p1', 2);
    const s = resolveAll(cast(s0, 'Test Reap Mind', { x: 2, targets: [['p2']], asked, pick: (st, options, _min, max) => { if (n++ === 0) { offered = options.map((o) => nameOf(st, o)); return byName('Test Alpha Relic', 'Test Beta Relic')(st, options); } return options.slice(0, max); } }), { x: 2, pick: (st, options, _min, max) => (n++ === 0 ? byName('Test Alpha Relic', 'Test Beta Relic')(st, options) : options.slice(0, max)) });
    expect(offered).not.toContain('Test Glade');
    expect(inExile(s, 'Test Alpha Relic')).toBe(4);
    expect(inExile(s, 'Test Beta Relic')).toBe(2); // one in hand, one in the library
    expect(names(s, 'hand', 'p2')).toEqual(['Test Glade']);
  });

  it('X = 0 or choosing none exiles nothing (up to X)', () => {
    const s = play(1, () => []);
    expect(inExile(s, 'Test Alpha Relic')).toBe(0);
    expect(names(s, 'hand', 'p2')).toHaveLength(4);
  });
});

describe('CR 603.7, 603.4, 511.1: Infinite Authority', () => {
  const AUTH = card('Test Endless Mandate', 'Enchantment — Aura', 'Enchant creature\nWhenever enchanted creature blocks or becomes blocked by a creature with toughness 3 or less, destroy the other creature at end of combat. At the beginning of the next end step, if that creature was destroyed this way, put a +1/+1 counter on the first creature.');
  const HOST = card('Test Stout Host', 'Creature — Soldier', '', { pt: ['1', '5'] });
  const SMALL = card('Test Small Blocker', 'Creature — Goblin', '', { pt: ['1', '3'] });
  const TOUGH = card('Test Tough Blocker', 'Creature — Wall', '', { pt: ['1', '4'] });
  const SHIELDED = card('Test Shielded Blocker', 'Creature — Knight', 'Indestructible', { pt: ['1', '2'] });
  const defs = [AUTH, HOST, SMALL, TOUGH, SHIELDED];
  const counters = (s: GameState, id: ObjectId): number => s.objects[id]!.counters['+1/+1'] ?? 0;
  const bf = (s: GameState, name: string, who: 'p1' | 'p2'): ObjectId | undefined => s.zones.battlefield.find((x) => nameOf(s, x) === name && s.objects[x]!.controller === who);
  /** p1 attacks with the enchanted host, p2 blocks with `blocker` (or not): returns the state when the next turn begins. */
  const attackThrough = (blocker: string | null): { s: GameState; host: ObjectId; blocked: ObjectId | undefined; mid: GameState | undefined } => {
    let s = scenario([], { defs, p1: { hand: ['Test Endless Mandate'], battlefield: ['Test Stout Host'] }, p2: { battlefield: blocker === null ? [] : [blocker] } });
    const host = bf(s, 'Test Stout Host', 'p1')!;
    const blocked = blocker === null ? undefined : bf(s, blocker, 'p2');
    s = resolveAll(cast(s, 'Test Endless Mandate', { targets: [[host]] }));
    return { s, host, blocked, mid: undefined };
  };
  const runTurn = (s0: GameState, host: ObjectId, blocked: ObjectId | undefined, until: (x: GameState) => boolean): GameState => {
    let s = s0;
    for (let i = 0; i < 800 && !until(s); i++) {
      const p = s.pending;
      if (p === null || p === undefined) break;
      if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: host, defender: 'p2' }] } as never);
      else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: p.player === 'p2' && blocked !== undefined ? [{ blocker: blocked, attacker: host }] : [] } as never);
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [] });
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
      else if (p.kind === 'assignDamage') { const a = p as unknown as { amount: number; recipients: { id: string }[] }; s = answer(s, { kind: 'assignDamage', amounts: a.recipients.map((r, k) => ({ id: r.id, amount: k === 0 ? a.amount : 0 })) } as never); }
      else if (p.kind === 'priority') s = pass(s);
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    return s;
  };
  const atEndStep = (x: GameState): boolean => x.turn.step === 'end';
  const nextTurn = (x: GameState): boolean => x.turn.number >= 2;

  it('compiles full', () => { expect(full(AUTH)).toBe(true); });

  it('becomes blocked by a creature with toughness 3 or less: it survives combat (1 damage), is destroyed at end of combat, and the enchanted creature gets a +1/+1 counter at the end step', () => {
    const { s: s0, host, blocked } = attackThrough('Test Small Blocker');
    const mid = runTurn(s0, host, blocked, (x) => x.turn.step === 'combatDamage' && x.turn.number === 1 && x.zones.stack.length === 0 && x.objects[blocked!]?.damage === 1);
    expect(bf(mid, 'Test Small Blocker', 'p2')).toBeDefined(); // not destroyed before the end of combat
    const end = runTurn(mid, host, blocked, atEndStep);
    expect(bf(end, 'Test Small Blocker', 'p2')).toBeUndefined();
    expect(counters(end, host)).toBe(0); // the counter comes at the beginning of the end step, as its trigger resolves
    const after = runTurn(end, host, blocked, (x) => x.turn.step === 'end' && x.zones.stack.length === 0 && counters(x, host) > 0);
    expect(counters(after, host)).toBe(1);
  });

  it('negative: a blocker with toughness 4 starts nothing: it lives and there is no counter', () => {
    const { s: s0, host, blocked } = attackThrough('Test Tough Blocker');
    const s = runTurn(s0, host, blocked, nextTurn);
    expect(bf(s, 'Test Tough Blocker', 'p2')).toBeDefined();
    expect(counters(s, host)).toBe(0);
  });

  it('negative: an indestructible blocker is not destroyed, so no counter ("if that creature was destroyed this way")', () => {
    const { s: s0, host, blocked } = attackThrough('Test Shielded Blocker');
    const s = runTurn(s0, host, blocked, nextTurn);
    expect(bf(s, 'Test Shielded Blocker', 'p2')).toBeDefined();
    expect(counters(s, host)).toBe(0);
  });

  it('negative: unblocked, nothing happens', () => {
    const { s: s0, host } = attackThrough(null);
    const s = runTurn(s0, host, undefined, nextTurn);
    expect(counters(s, host)).toBe(0);
  });
  it('the enchanted creature blocks: the attacker with toughness 3 or less is destroyed at end of combat and the blocker (the first creature) gets the counter', () => {
    let s = scenario([], { defs, p1: { hand: ['Test Endless Mandate'], battlefield: ['Test Stout Host'] }, p2: { battlefield: ['Test Small Blocker'] } });
    const host = bf(s, 'Test Stout Host', 'p1')!;
    const raider = bf(s, 'Test Small Blocker', 'p2')!;
    s = resolveAll(cast(s, 'Test Endless Mandate', { targets: [[host]] }));
    for (let i = 0; i < 1500 && !(s.turn.number === 2 && s.turn.step === 'end' && s.zones.stack.length === 0 && counters(s, host) > 0); i++) {
      const p = s.pending;
      if (p === null || p === undefined) break;
      if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: p.player === 'p2' ? [{ attacker: raider, defender: 'p1' }] : [] } as never);
      else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: p.player === 'p1' ? [{ blocker: host, attacker: raider }] : [] } as never);
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [] });
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
      else if (p.kind === 'assignDamage') { const a = p as unknown as { amount: number; recipients: { id: string }[] }; s = answer(s, { kind: 'assignDamage', amounts: a.recipients.map((r, k) => ({ id: r.id, amount: k === 0 ? a.amount : 0 })) } as never); }
      else if (p.kind === 'priority') s = pass(s);
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    expect(bf(s, 'Test Small Blocker', 'p2')).toBeUndefined();
    expect(counters(s, host)).toBe(1);
  });
  it('ruling 2004-10-04: the enchanted creature gets a +1/+1 counter for each creature that triggers the ability (two small blockers: both destroyed, two counters)', () => {
    let s = scenario([], { defs, p1: { hand: ['Test Endless Mandate'], battlefield: ['Test Stout Host'] }, p2: { battlefield: ['Test Small Blocker', 'Test Small Blocker'] } });
    const host = bf(s, 'Test Stout Host', 'p1')!;
    const both = s.zones.battlefield.filter((x) => nameOf(s, x) === 'Test Small Blocker');
    s = resolveAll(cast(s, 'Test Endless Mandate', { targets: [[host]] }));
    for (let i = 0; i < 1500 && !(s.turn.number === 1 && s.turn.step === 'end' && s.zones.stack.length === 0 && counters(s, host) > 0); i++) {
      const p = s.pending;
      if (p === null || p === undefined) break;
      if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: host, defender: 'p2' }] } as never);
      else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: p.player === 'p2' ? both.map((b) => ({ blocker: b, attacker: host })) : [] } as never);
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [] });
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
      else if (p.kind === 'assignDamage') { const a = p as unknown as { amount: number; recipients: { id: string }[] }; s = answer(s, { kind: 'assignDamage', amounts: a.recipients.map((r, k) => ({ id: r.id, amount: k === 0 ? a.amount : 0 })) } as never); }
      else if (p.kind === 'priority') s = pass(s);
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    // let the second end-step trigger resolve too
    for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = pass(s);
    expect(s.zones.battlefield.filter((x) => nameOf(s, x) === 'Test Small Blocker')).toHaveLength(0);
    expect(counters(s, host)).toBe(2);
  });
});
