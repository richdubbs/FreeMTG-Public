/**
 * edh-j-605: "When you next cast ... that targets only a single opponent or a single permanent an opponent controls this turn, for each other opponent, choose that player or a permanent they
 * control, copy that spell, and the copy targets the chosen player or permanent." played through the engine with synthetic cards (invented names, design 6.10), four players, each with its
 * negative cases. The rulings of the card (Scryfall, 2022-06-10) are cited per test; CR cites are from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find, pass } from '../../m3/scenario';
import { lifeOf, mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');

const WHEN = 'When you next cast an instant spell that targets only a single opponent or a single permanent an opponent controls this turn, for each other opponent, choose that player or a permanent they control, copy that spell, and the copy targets the chosen player or permanent.';
const ZEV = card('Test Zev', 'Legendary Creature — Tiefling', `{T}: ${WHEN}`, { pt: ['1', '1'] });
const BOLT = card('Test Bolt', 'Instant', 'Test Bolt deals 3 damage to any target.');
const SLAY = card('Test Slay', 'Instant', 'Destroy target creature.');
const SPLIT = card('Test Split', 'Instant', 'Test Split deals 1 damage to target player and 1 damage to target creature.');
const RAISE = card('Test Raise', 'Instant', "Return target creature card from a graveyard to its owner's hand.");
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['4', '4'] });
const defs = [ZEV, BOLT, SLAY, SPLIT, RAISE, BEAR];

const obj = (id: ObjectId): { kind: 'object'; id: ObjectId } => ({ kind: 'object', id });
const pl = (id: PlayerId): { kind: 'player'; id: PlayerId } => ({ kind: 'player', id });
const setup = (): GameState => mpScenario({ defs, zones: { p1: { hand: ['Test Bolt', 'Test Bolt', 'Test Slay', 'Test Split', 'Test Raise'], battlefield: ['Test Zev', 'Test Bear'] }, p2: { battlefield: ['Test Bear'], graveyard: ['Test Bear'] }, p3: { battlefield: ['Test Bear'] }, p4: { battlefield: ['Test Bear'] } } });
const bearOf = (s: GameState, p: PlayerId): ObjectId => s.zones.battlefield.find((id) => s.objects[id]!.controller === p && getChars(s, id).name === 'Test Bear')!;
const dmg = (s: GameState, id: ObjectId): number => Number((s.objects[id] as unknown as { damage?: number }).damage ?? 0);

/** Answer decisions with `picks` (targets in order); orders as offered; stops at priority. */
function drive(s0: GameState, picks: DecisionAnswer[] = []): GameState {
  let s = s0;
  const q = [...picks];
  for (let guard = 0; guard < 60 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending as unknown as { kind: string; items?: { id: string }[] };
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items!.map((i) => i.id) });
    else if (q.length > 0) s = answer(s, q.shift()!);
    else throw new Error(`unexpected decision ${JSON.stringify(s.pending)}`);
  }
  return s;
}
function resolveAll(s0: GameState, picks: DecisionAnswer[] = []): GameState {
  let s = drive(s0, picks);
  const rest = [...picks];
  for (let guard = 0; guard < 60 && s.zones.stack.length > 0; guard++) s = s.pending?.kind === 'priority' ? drive(pass(s), rest) : drive(s, rest);
  return s;
}
const ready = (s0: GameState): GameState => {
  const la = legalActions(s0, 'p1').find((a) => a.kind === 'activate' && !a.isMana && /next cast/i.test(a.label));
  if (!la) throw new Error('no Zev activation');
  return resolveAll(drive(act(s0, la.action)));
};
const cast = (s: GameState, name: string, targets: ReturnType<typeof obj | typeof pl>[]): GameState => drive(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), [{ kind: 'chooseTargets', targets }]);
const choose = (...t: ReturnType<typeof obj | typeof pl>[]): DecisionAnswer => ({ kind: 'chooseTargets', targets: t });

describe('CR 603.7, 707.10c, 608.2d (unverified): Zevlor, Elturel Exile', () => {
  it('is automated', () => expect(full(ZEV)).toBe(true));
  it('a bolt at an opponent: each other opponent chooses a player or permanent of theirs; one copy each, the spell still resolves once', () => {
    let s = ready(setup());
    s = cast(s, 'Test Bolt', [pl('p2')]);
    expect(s.zones.stack.length).toBe(2); // the spell and the delayed trigger
    // p3: choose their bear; p4: choose the player p4
    s = resolveAll(s, [choose(obj(bearOf(s, 'p3'))), choose(pl('p4'))]);
    expect(lifeOf(s, 'p2')).toBe(17); // 20 - 3
    expect(dmg(s, bearOf(s, 'p3'))).toBe(3);
    expect(lifeOf(s, 'p4')).toBe(17);
    expect(lifeOf(s, 'p3')).toBe(20);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('a bolt at an opponent permanent: the other two opponents get a copy, the permanent controller does not', () => {
    let s = ready(setup());
    s = cast(s, 'Test Bolt', [obj(bearOf(s, 'p2'))]);
    s = resolveAll(s, [choose(pl('p3')), choose(obj(bearOf(s, 'p4')))]);
    expect(dmg(s, bearOf(s, 'p2'))).toBe(3);
    expect(lifeOf(s, 'p3')).toBe(17);
    expect(dmg(s, bearOf(s, 'p4'))).toBe(3);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('ruling: a choice that is not a legal target gets no copy (a creature spell, a player chosen)', () => {
    let s = ready(setup());
    s = cast(s, 'Test Slay', [obj(bearOf(s, 'p2'))]);
    s = resolveAll(s, [choose(pl('p3')), choose(obj(bearOf(s, 'p4')))]);
    expect(s.zones.battlefield.includes(bearOf(s, 'p2') ?? '')).toBe(false);
    expect(Object.values(s.objects).filter((o) => o.zone === 'battlefield' && o.controller === 'p3' && getChars(s, o.id).name === 'Test Bear').length).toBe(1); // p3's bear untouched (a player is not a legal target)
    expect(Object.values(s.objects).filter((o) => o.zone === 'battlefield' && o.controller === 'p4' && getChars(s, o.id).name === 'Test Bear').length).toBe(0); // p4's bear destroyed by the copy
  });
  it('NEGATIVE: a spell that targets only your own creature does not trigger it', () => {
    let s = ready(setup());
    s = cast(s, 'Test Bolt', [obj(bearOf(s, 'p1'))]);
    expect(s.zones.stack.length).toBe(1);
    s = resolveAll(s);
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(dmg(s, bearOf(s, 'p1'))).toBe(3);
  });
  it('NEGATIVE: a spell that targets an opponent\'s card in a graveyard (not a permanent) does not trigger it', () => {
    let s = ready(setup());
    const dead = Object.values(s.objects).find((o) => o.zone === 'graveyard' && o.owner === 'p2')!;
    s = cast(s, 'Test Raise', [obj(dead.id)]);
    expect(s.zones.stack.length).toBe(1);
  });
  it('a spell that does not qualify first leaves the delayed trigger waiting for the next one', () => {
    let s = ready(setup());
    s = resolveAll(cast(s, 'Test Bolt', [obj(bearOf(s, 'p1'))]));
    s = cast(s, 'Test Bolt', [pl('p2')]);
    expect(s.zones.stack.length).toBe(2);
  });
  it('NEGATIVE: a spell that targets you does not trigger it', () => {
    let s = ready(setup());
    s = cast(s, 'Test Bolt', [pl('p1')]);
    expect(s.zones.stack.length).toBe(1);
  });
  it('ruling 2022-06-10: a spell with several targets does not trigger it', () => {
    let s = ready(setup());
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Split', 'hand', 'p1') }), [{ kind: 'chooseTargets', targets: [pl('p2')] }, { kind: 'chooseTargets', targets: [obj(bearOf(s, 'p3'))] }]);
    expect(s.zones.stack.length).toBe(1);
  });
  it('NEGATIVE: it is used up by the first spell; a second one is not copied', () => {
    let s = ready(setup());
    s = cast(s, 'Test Bolt', [pl('p2')]);
    s = resolveAll(s, [choose(pl('p3')), choose(pl('p4'))]);
    s = cast(s, 'Test Bolt', [pl('p2')]);
    expect(s.zones.stack.length).toBe(1);
  });
  it('NEGATIVE: without activating Zevlor nothing is copied', () => {
    let s = setup();
    s = cast(s, 'Test Bolt', [pl('p2')]);
    expect(s.zones.stack.length).toBe(1);
  });
});
