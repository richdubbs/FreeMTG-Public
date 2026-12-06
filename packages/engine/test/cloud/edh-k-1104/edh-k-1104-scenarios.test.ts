/**
 * Round edh-k-1104: Merseine played through the engine with a synthetic copy of its Oracle wording (design 6.10), compiled by the game's default compiler, in two-player games
 * (p1 is the active player of turn 1, p2 of turn 2). Each group has its negative cases. CR cites are from memory (unverified).
 *
 *   CR 502.3, 303.4, 604.1, 122.1     "Enchanted creature doesn't untap during its controller's untap step if ~ has a net counter on it."
 *   CR 118.1, 202.1, 118.6, 602.2     "Pay enchanted creature's mana cost: Remove a net counter from ~. Only the controller of the enchanted creature may activate this ability."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, find, legal, reject, scenario } from '../../m3/scenario';
import { tweak } from '../../m4/helpers';
import { counters, full, resolveAll, settle } from '../cmd3/helpers';

const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
function mk(name: string, type: string, text: string, p?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(p ? { power: p[0], toughness: p[1] } : {}) } as OracleCard);
}
function go(s0: GameState, done: (s: GameState) => boolean): GameState {
  let s = s0;
  for (let guard = 0; !done(s) && guard < 400; guard++) {
    const d = s.pending;
    if (!d || s.result) break;
    if (d.kind === 'declareAttackers') s = act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } } as never);
    else if (d.kind === 'declareBlockers') s = act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareBlockers', blocks: [] } } as never);
    else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
    else break;
  }
  return s;
}
const at = (turn: number, step: GameState['turn']['step']) => (s: GameState): boolean => s.turn.number === turn && s.turn.step === step;

const NET = "Enchant creature\nThis Aura enters with three net counters on it.\nEnchanted creature doesn't untap during its controller's untap step if this Aura has a net counter on it.\nPay enchanted creature's mana cost: Remove a net counter from this Aura. Only the controller of the enchanted creature may activate this ability.";
const MERSEINE = mk('Merseine', 'Enchantment — Aura', NET);
const BEAR = mk('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{W}');
const FREE = mk('Test Sprite', 'Creature — Faerie', '', ['1', '1'], '{0}');
const OWN = mk('Test Relic', 'Artifact', '');
const DEFS = [MERSEINE, BEAR, FREE, OWN];
const PLAINS6 = ['Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains'];

/** Key of the activated ability of the Aura, found among what the player may activate. */
function netKey(s: GameState, who: string): string | undefined {
  return (legal(s, who, 'activate').find((x) => x.label.toLowerCase().includes('net counter'))?.action as { ability?: string } | undefined)?.ability;
}

/** p1 puts Merseine on the creature (p2's, or p1's own) in turn 1, with the creature tapped; returns the state with p1 holding priority again. */
function start(creature: string, owner: 'p1' | 'p2', lands: string[], tapped = true, p1Lands: string[] = []): { s: GameState; c: ObjectId; aura: ObjectId } {
  let s = scenario([], { p1: { hand: ['Merseine'], battlefield: owner === 'p1' ? [creature, ...lands] : p1Lands }, p2: { battlefield: owner === 'p2' ? [creature, ...lands] : lands.slice(0, 0) }, defs: DEFS });
  const c = find(s, creature, 'battlefield', owner);
  s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Merseine', 'hand', 'p1') } as never), { targets: [obj(c)] }));
  const aura = find(s, 'Merseine', 'battlefield', 'p1');
  expect(s.objects[aura]!.attachedTo).toBe(c);
  if (tapped) s = tweak(s, (st) => { st.objects[c]!.tapped = true; });
  return { s, c, aura };
}
const activate = (s: GameState, who: string, aura: ObjectId, key: string): GameState => resolveAll(settle(act(s, { type: 'activate', player: who, source: aura, ability: key } as never)));

describe('Merseine is fully automated', () => {
  it('has no manual part', () => {
    expect(full(MERSEINE)).toBe(true);
    expect(JSON.stringify(MERSEINE.faces)).not.toContain('"manual"');
  });
});

describe('CR 502.3, 303.4, 122.1: the creature does not untap while the Aura has a net counter', () => {
  it('enters with three net counters; the enchanted creature stays tapped in its controller\'s untap step', () => {
    const { s, c, aura } = start('Test Bear', 'p2', PLAINS6);
    expect(counters(s, aura, 'net')).toBe(3);
    const t2 = go(s, at(2, 'upkeep'));
    expect(t2.turn.activePlayer).toBe('p2');
    expect(t2.objects[c]!.tapped).toBe(true);
  });
  it('negative: without the Aura the creature untaps', () => {
    let s = scenario([], { p2: { battlefield: ['Test Bear', ...PLAINS6] }, defs: DEFS });
    const c = find(s, 'Test Bear', 'battlefield', 'p2');
    s = tweak(s, (st) => { st.objects[c]!.tapped = true; });
    expect(go(s, at(2, 'upkeep')).objects[c]!.tapped).toBe(false);
  });
  it('after the last counter is removed, the creature untaps in its controller\'s next untap step (not before)', () => {
    const { s: s0, c, aura } = start('Test Bear', 'p2', PLAINS6);
    let s = go(s0, at(2, 'main1'));
    const key = netKey(s, 'p2');
    expect(key).toBeDefined();
    expect(s.pending?.player).toBe('p2');
    for (let i = 0; i < 3; i++) s = activate(s, 'p2', aura, key!);
    expect(counters(s, aura, 'net')).toBe(0);
    expect(s.objects[c]!.tapped).toBe(true); // removing the last counter does not untap it
    const t4 = go(s, at(4, 'upkeep'));
    expect(t4.objects[c]!.tapped).toBe(false);
  });
  it('negative: with a counter left it stays tapped in the next untap step', () => {
    const { s: s0, c, aura } = start('Test Bear', 'p2', PLAINS6);
    let s = go(s0, at(2, 'main1'));
    s = activate(s, 'p2', aura, netKey(s, 'p2')!);
    s = activate(s, 'p2', aura, netKey(s, 'p2')!);
    expect(counters(s, aura, 'net')).toBe(1);
    expect(go(s, at(4, 'upkeep')).objects[c]!.tapped).toBe(true);
  });
});

describe('CR 118.1, 202.1, 602.2: "Pay enchanted creature\'s mana cost" by the enchanted creature\'s controller only', () => {
  it('costs the mana cost of the enchanted creature ({1}{W}): two mana leave the player\'s lands', () => {
    const { s: s0, aura } = start('Test Bear', 'p2', PLAINS6);
    let s = go(s0, at(2, 'main1'));
    const untappedBefore = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2' && !s.objects[id]!.tapped && s.defs[s.objects[id]!.defId]!.name === 'Plains').length;
    s = activate(s, 'p2', aura, netKey(s, 'p2')!);
    const untappedAfter = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2' && !s.objects[id]!.tapped && s.defs[s.objects[id]!.defId]!.name === 'Plains').length;
    expect(untappedBefore - untappedAfter).toBe(2);
    expect(counters(s, aura, 'net')).toBe(2);
  });
  it('negative: the Aura\'s own controller (not the creature\'s controller) can\'t activate it, with the mana', () => {
    const { s: s0, aura } = start('Test Bear', 'p2', PLAINS6, true, PLAINS6); // the Aura's controller has all the mana it needs
    expect(netKey(s0, 'p1')).toBeUndefined();
    const err = reject(s0, { type: 'activate', player: 'p1', source: aura, ability: 'p:0:3' } as never);
    expect(err.message.length).toBeGreaterThan(0);
    expect(counters(s0, aura, 'net')).toBe(3);
  });
  it('negative: the creature\'s controller without enough mana can\'t activate it', () => {
    const { s: s0, aura } = start('Test Bear', 'p2', ['Plains']);
    const s = go(s0, at(2, 'main1'));
    expect(netKey(s, 'p2')).toBeUndefined();
    reject(s, { type: 'activate', player: 'p2', source: aura, ability: 'p:0:3' } as never);
  });
  it('the Aura\'s controller who also controls the creature may activate it', () => {
    const { s: s0, aura } = start('Test Bear', 'p1', PLAINS6);
    const key = netKey(s0, 'p1');
    expect(key).toBeDefined();
    expect(counters(activate(s0, 'p1', aura, key!), aura, 'net')).toBe(2);
  });
  it('a creature whose mana cost is {0} is paid for with nothing', () => {
    const { s: s0, aura } = start('Test Sprite', 'p2', []);
    const s = go(s0, at(2, 'main1'));
    const key = netKey(s, 'p2');
    expect(key).toBeDefined();
    expect(counters(activate(s, 'p2', aura, key!), aura, 'net')).toBe(2);
  });
  it('negative: a creature with no mana cost (a token) can\'t be paid for', () => {
    const { s: s0, c, aura } = start('Test Bear', 'p2', PLAINS6);
    const s1 = tweak(go(s0, at(2, 'main1')), (st) => { st.objects[c]!.kind = 'token'; (st.objects[c] as { copyOf?: unknown }).copyOf = undefined; });
    const defNoCost = tweak(s1, (st) => { const d = st.defs[st.objects[c]!.defId]!; st.defs[st.objects[c]!.defId] = { ...d, faces: d.faces.map((f) => ({ ...f, manaCost: undefined })) } as never; });
    expect(netKey(s1, 'p2')).toBeDefined(); // the same game with a mana cost: offered
    expect(netKey(defNoCost, 'p2')).toBeUndefined();
    reject(defNoCost, { type: 'activate', player: 'p2', source: aura, ability: 'p:0:3' } as never);
  });
});

describe('edh-k-1104: the cost is read in an activated ability alone', () => {
  it('"sacrifice ~ unless you pay enchanted creature\'s mana cost" is not automated (no free payment)', () => {
    const d = mk('Test Leech', 'Enchantment — Aura', "Enchant creature\nAt the beginning of your upkeep, sacrifice ~ unless you pay enchanted creature's mana cost.");
    expect(full(d)).toBe(false);
  });
});
