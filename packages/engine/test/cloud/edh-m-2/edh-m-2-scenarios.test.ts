/**
 * Round edh-m-2: the condition `spellWouldDestroy` ("Counter target spell if it would destroy a land you control", Equinox) played through the engine with synthetic cards (invented
 * names, design 6.10), compiled by the game's default compiler, in 4-player games (Alice, p1, is the active player). Each group has its negative cases. CR cites are from memory
 * (unverified).
 *
 *   CR 608.2, 701.8a, 701.6a   the ability asks, as it resolves, whether the targeted spell would destroy a land of its controller if it resolved right then; if so the spell is countered
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, answer, find, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });

interface Opts { targets?: TargetChoice[][]; answers?: DecisionAnswer[] }
/** Answer what comes up (targets, payments); stop at priority. */
function settle(s0: GameState, o: Opts): GameState {
  let s = s0;
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 60; guard++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets' && o.targets && o.targets.length > 0) s = answer(s, { kind: 'chooseTargets', targets: o.targets.shift()! });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [p.options[0]!.id] });
    else if (o.answers && o.answers.length > 0) s = answer(s, o.answers.shift()!);
    else break;
  }
  return s;
}
function drain(s0: GameState, o: Opts): GameState {
  let s = s0;
  for (let guard = 0; (s.pending?.kind === 'priority' && s.zones.stack.length > 0) && guard < 60; guard++) s = settle(pass(s), o);
  return s;
}
const byName = (s: GameState, name: string, zone: 'battlefield' | 'hand' | 'graveyard' | 'stack' = 'battlefield', owner?: string): ObjectId =>
  Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && o.zone === zone && (owner === undefined || o.owner === owner))!.id;
/** Where the cards of this name are, by owner (a card that changes zone is a new object, CR 400.7). */
const zonesOf = (s: GameState, name: string, owner: string): string[] => [
  ...s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]?.name === name && s.objects[id]!.owner === owner).map(() => 'battlefield'),
  ...(s.zones.graveyard[owner] ?? []).filter((id) => s.defs[s.objects[id]!.defId]?.name === name).map(() => 'graveyard'),
].sort();

const WARDEN = card('Test Warden', 'Artifact', '{T}: Counter target spell if it would destroy a land you control.');
const RAIN = card('Test Rain', 'Sorcery', 'Destroy target land.');
const BLIGHT = card('Test Blight', 'Sorcery', 'Destroy target artifact or land.');
const FLOOD = card('Test Flood', 'Sorcery', 'Destroy all lands.');
const CULL = card('Test Cull', 'Sorcery', 'Destroy all lands you control.');
const SMITE = card('Test Smite', 'Sorcery', 'Destroy target creature.');
const BOLT = card('Test Bolt', 'Sorcery', 'Test Bolt deals 3 damage to target creature.');
const OPTIONAL = card('Test Option', 'Sorcery', 'You may destroy target land.');
const FEN = card('Test Fen', 'Land', '');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const ALL = [FEN, WARDEN, RAIN, BLIGHT, FLOOD, CULL, SMITE, BOLT, OPTIONAL, BEAR];

/** p1 casts `spell` with `targets` (one list); p2, who controls the Warden, then activates it on that spell and everything resolves. */
function response(s0: GameState, spell: string, targets: TargetChoice[], answers: DecisionAnswer[] = [], split = false): GameState {
  const q: Opts = { targets: split ? targets.map((t) => [t]) : [targets] };
  let s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, spell, 'hand', 'p1' as never) } as never), q);
  const onStack = byName(s, spell, 'stack');
  s = pass(s); // p2 gets priority
  s = settle(act(s, { type: 'activate', player: 'p2', source: byName(s0, 'Test Warden'), ability: 'p:0:0' } as never), { targets: [[obj(onStack)]] });
  return drain(s, { answers });
}

describe('CR 608.2, 701.8a: "Counter target spell if it would destroy a land you control" (Equinox)', () => {
  it('is automated, and the condition is read from the targeted spell', () => {
    expect(full(WARDEN)).toBe(true);
    expect(JSON.stringify(WARDEN.faces)).toContain('"guard":{"cond":"spellWouldDestroy","spell":{"ref":"target","id":"t0"},"filter":{"types":["Land"],"controller":"you"}}');
  });
  it('a spell that destroys target land you control is countered: the land stays and the spell goes to its owner\'s graveyard', () => {
    const s0 = mpScenario({ defs: ALL, zones: { p1: { hand: ['Test Rain'] }, p2: { battlefield: ['Test Warden', 'Test Fen'] } } });
    const land = byName(s0, 'Test Fen', 'battlefield', 'p2');
    const s = response(s0, 'Test Rain', [obj(land)]);
    expect(zonesOf(s, 'Test Fen', 'p2')).toEqual(['battlefield']);
    expect(zonesOf(s, 'Test Rain', 'p1')).toEqual(['graveyard']);
  });
  it('negative: a spell that destroys another player\'s land is not countered (the land is not yours)', () => {
    const s0 = mpScenario({ defs: ALL, zones: { p1: { hand: ['Test Rain'] }, p2: { battlefield: ['Test Warden'] }, p3: { battlefield: ['Test Fen'] } } });
    const land = byName(s0, 'Test Fen', 'battlefield', 'p3');
    const s = response(s0, 'Test Rain', [obj(land)]);
    expect(zonesOf(s, 'Test Fen', 'p3')).toEqual(['graveyard']);
  });
  it('negative: a spell that could destroy a land but targets an artifact is not countered', () => {
    const s0 = mpScenario({ defs: ALL, zones: { p1: { hand: ['Test Blight'], battlefield: ['Test Warden'] }, p2: { battlefield: ['Test Fen'] } } });
    const s1 = mpScenario({ defs: ALL, zones: { p1: { hand: ['Test Blight'] }, p2: { battlefield: ['Test Warden', 'Test Fen'] }, p3: { battlefield: ['Test Warden'] } } });
    const art = byName(s1, 'Test Warden', 'battlefield', 'p3');
    const s = response(s1, 'Test Blight', [obj(art)]);
    expect(zonesOf(s, 'Test Warden', 'p3')).toEqual(['graveyard']);
    expect(zonesOf(s, 'Test Fen', 'p2')).toEqual(['battlefield']);
    void s0;
  });
  it('"Destroy all lands" would destroy a land you control: countered, every land stays', () => {
    const s0 = mpScenario({ defs: ALL, zones: { p1: { hand: ['Test Flood'], battlefield: ['Test Fen'] }, p2: { battlefield: ['Test Warden', 'Test Fen'] } } });
    const s = response(s0, 'Test Flood', []);
    expect(zonesOf(s, 'Test Fen', 'p1')).toEqual(['battlefield']);
    expect(zonesOf(s, 'Test Fen', 'p2')).toEqual(['battlefield']);
    expect(zonesOf(s, 'Test Flood', 'p1')).toEqual(['graveyard']);
  });
  it('negative: "Destroy all lands you control" is read for the spell\'s controller: the Warden\'s controller keeps nothing to protect, so it is not countered', () => {
    const s0 = mpScenario({ defs: ALL, zones: { p1: { hand: ['Test Cull'], battlefield: ['Test Fen'] }, p2: { battlefield: ['Test Warden', 'Test Fen'] } } });
    const s = response(s0, 'Test Cull', []);
    expect(zonesOf(s, 'Test Fen', 'p1')).toEqual(['graveyard']);
    expect(zonesOf(s, 'Test Fen', 'p2')).toEqual(['battlefield']);
  });
  it('negative: a spell that destroys a creature, or only deals damage, is not countered; it may be targeted (the ability can target any spell)', () => {
    const s0 = mpScenario({ defs: ALL, zones: { p1: { hand: ['Test Smite'] }, p2: { battlefield: ['Test Warden', 'Test Bear', 'Test Fen'] } } });
    const bear = byName(s0, 'Test Bear');
    const s = response(s0, 'Test Smite', [obj(bear)]);
    expect(zonesOf(s, 'Test Bear', 'p2')).toEqual(['graveyard']);
    const t0 = mpScenario({ defs: ALL, zones: { p1: { hand: ['Test Bolt'] }, p2: { battlefield: ['Test Warden', 'Test Bear', 'Test Fen'] } } });
    const t = response(t0, 'Test Bolt', [obj(byName(t0, 'Test Bear'))]);
    expect(zonesOf(t, 'Test Bear', 'p2').length).toBe(1); // 3 damage kills a 2/2: the spell resolved
    expect(zonesOf(t, 'Test Bear', 'p2')).toEqual(['graveyard']);
  });
  it('negative: a spell that destroys only if its controller chooses to (a "may") is not countered, as the rulings say', () => {
    const s0 = mpScenario({ defs: ALL, zones: { p1: { hand: ['Test Option'] }, p2: { battlefield: ['Test Warden', 'Test Fen'] } } });
    const land = byName(s0, 'Test Fen', 'battlefield', 'p2');
    const s = response(s0, 'Test Option', [obj(land)], [{ kind: 'yesNo', yes: true } as DecisionAnswer]);
    expect(zonesOf(s, 'Test Fen', 'p2')).toEqual(['graveyard']); // the spell resolved and its controller chose to destroy
  });
});

describe('review: a destroy of several objects, and a filter that names another object', () => {
  const BOTH = card('Test Both', 'Sorcery', 'Destroy target creature and target land.');
  const OWNED = card('Test Owned', 'Sorcery', 'Destroy all lands target player controls.');
  it('"Destroy target creature and target land" aimed at your land is countered (a union of destroy objects)', () => {
    const s0 = mpScenario({ defs: [...ALL, BOTH], zones: { p1: { hand: ['Test Both'] }, p2: { battlefield: ['Test Warden', 'Test Fen', 'Test Bear'] } } });
    const s = response(s0, 'Test Both', [obj(byName(s0, 'Test Bear')), obj(byName(s0, 'Test Fen'))], [], true);
    expect(zonesOf(s, 'Test Fen', 'p2')).toEqual(['battlefield']);
    expect(zonesOf(s, 'Test Bear', 'p2')).toEqual(['battlefield']);
  });
  it('negative: the same spell aimed at another player\'s land is not countered', () => {
    const s0 = mpScenario({ defs: [...ALL, BOTH], zones: { p1: { hand: ['Test Both'] }, p2: { battlefield: ['Test Warden', 'Test Bear'] }, p3: { battlefield: ['Test Fen'] } } });
    const s = response(s0, 'Test Both', [obj(byName(s0, 'Test Bear')), obj(byName(s0, 'Test Fen'))], [], true);
    expect(zonesOf(s, 'Test Fen', 'p3')).toEqual(['graveyard']);
    expect(zonesOf(s, 'Test Bear', 'p2')).toEqual(['graveyard']);
  });
  it('known limit: a filter that names another object (a targeted player) is not read, so that spell is not countered', () => {
    const s0 = mpScenario({ defs: [...ALL, OWNED], zones: { p1: { hand: ['Test Owned'] }, p2: { battlefield: ['Test Warden', 'Test Fen'] } } });
    const s = response(s0, 'Test Owned', [{ kind: 'player', id: 'p2' } as TargetChoice]);
    expect(zonesOf(s, 'Test Fen', 'p2')).toEqual(['graveyard']);
  });
  it('the reading refuses a sentence about abilities', () => {
    const d = card('Test Ward', 'Artifact', '{T}: Counter target activated ability if it would destroy a land you control.');
    expect(JSON.stringify(d.faces)).not.toContain('spellWouldDestroy');
  });
});
