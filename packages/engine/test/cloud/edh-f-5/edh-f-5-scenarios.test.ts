/**
 * Group F, round edh-f-5: the round's readings and engine changes played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's
 * default compiler, in 4-player games (Alice, p1, is the active player of turn 1). Each group has its negative cases. CR cites are from memory (unverified).
 *
 *   CR 701.21a, 603.4, 603.10a   "Whenever an artifact you control is put into a graveyard from the battlefield, if it wasn't sacrificed, ..." (Urza's Miter)
 *   CR 700.4, 603.4, 603.10a     "... if a land you controlled was put into a graveyard from the battlefield this turn, ..." (The Lady of Otaria)
 *   CR 404.1, 404.2, 401.4       "If the top card of target player's graveyard is a creature card, put that card on top of that player's library." (Guiding Spirit)
 *   CR 701.19a, 603.4, 608.2h    "... if this creature regenerated this turn, create a ... token for each time it regenerated this turn." (Spiny Starfish)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, advanceTo, answer, find, life, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const plr = (id: string): TargetChoice => ({ kind: 'player', id } as TargetChoice);

interface Opts { targets?: TargetChoice[][]; picks?: ObjectId[][]; answers?: DecisionAnswer[]; yes?: boolean }
/** Answer what comes up (targets, object choices, yes/no); pay costs automatically; stop at priority. */
function settle(s0: GameState, o: Opts): GameState {
  let s = s0;
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 60; guard++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets' && o.targets && o.targets.length > 0) s = answer(s, { kind: 'chooseTargets', targets: o.targets.shift()! });
    else if (p.kind === 'chooseObjects' && o.picks && o.picks.length > 0) s = answer(s, { kind: 'chooseObjects', ids: o.picks.shift()! });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [p.options[0]!.id] });
    else if (o.answers && o.answers.length > 0) s = answer(s, o.answers.shift()!);
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: o.yes ?? true } as never);
    else break;
  }
  return s;
}
const queued = (o: Opts): Opts => ({ ...o, targets: [...(o.targets ?? [])], picks: [...(o.picks ?? [])], answers: [...(o.answers ?? [])] });
function drain(s0: GameState, o: Opts): GameState {
  let s = s0;
  for (let guard = 0; (s.pending?.kind === 'priority' && s.zones.stack.length > 0) && guard < 60; guard++) s = settle(pass(s), o);
  return s;
}
const cast = (s0: GameState, name: string, opts: Opts = {}, player = 'p1'): GameState => {
  const q = queued(opts);
  return drain(settle(act(s0, { type: 'cast', player, card: find(s0, name, 'hand', player as never) } as never), q), q);
};
const activate = (s0: GameState, source: ObjectId, opts: Opts = {}, ability = 'p:0:0', player = 'p1'): GameState => {
  const q = queued(opts);
  return drain(settle(act(s0, { type: 'activate', player, source, ability } as never), q), q);
};
const byName = (s: GameState, name: string, zone: 'battlefield' | 'hand' | 'graveyard' | 'library' | 'exile' = 'battlefield', owner?: string): ObjectId =>
  Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && o.zone === zone && (owner === undefined || o.owner === owner))!.id;
const zonesOf = (s: GameState, name: string): string[] => Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === name).map((o) => o.zone);
const count = (s: GameState, name: string, zone = 'battlefield'): number => Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === name && o.zone === zone).length;
const tokens = (s: GameState, subtype: string): number => s.zones.battlefield.filter((id) => s.objects[id]!.defId.startsWith(`token:${subtype} Token`)).length;
/** The end step of turn 1 with everything its beginning triggered resolved. */
const toEnd = (s: GameState, o: Opts = {}): GameState => drain(settle(advanceTo(s, 1, 'end'), queued(o)), queued(o));
const topOfLibrary = (s: GameState, p: string): string => s.defs[s.objects[s.zones.library[p]![0]!]!.defId]!.name;

const OX = card('Test Ox', 'Creature — Ox', '', ['4', '4']);
const TRINKET = card('Test Trinket', 'Artifact', '');
const MEADOW = card('Test Meadow', 'Land', '');
const SMITE = card('Test Smite', 'Instant', 'Destroy target creature.');
const SHATTER = card('Test Shatter', 'Instant', 'Destroy target artifact.');
const RAZE = card('Test Raze', 'Instant', 'Destroy target land.');
const SHIELD = card('Test Shield', 'Instant', 'Regenerate target creature.');

// ---- Urza's Miter ------------------------------------------------------------------------------------------------------------------------------------------------
const MITER = card('Test Miter', 'Artifact', "Whenever an artifact you control is put into a graveyard from the battlefield, if it wasn't sacrificed, you gain 2 life.");
const REAL_MITER = card('Test Mitre', 'Artifact', "Whenever an artifact you control is put into a graveyard from the battlefield, if it wasn't sacrificed, you may pay {3}. If you do, draw a card.");
const OFFERING = card('Test Offering', 'Sorcery', 'Sacrifice an artifact.');
const BAUBLE = card('Test Bauble', 'Artifact', 'Sacrifice this artifact: You gain 1 life.');
describe('CR 701.21a, 603.4, 603.10a: "Whenever an artifact you control is put into a graveyard from the battlefield, if it wasn\'t sacrificed, ..." (Urza\'s Miter)', () => {
  it('is automated, with the intervening "if" on the event (not a question to the player)', () => {
    expect(full(MITER)).toBe(true);
    expect(full(REAL_MITER)).toBe(true);
    expect(JSON.stringify(REAL_MITER.faces)).toContain('"interveningIf":{"cond":"not","of":{"cond":"eventSacrificed"}}');
  });
  it('a destroyed artifact triggers it', () => {
    const s0 = mpScenario({ defs: [MITER, TRINKET, SHATTER], zones: { p1: { hand: ['Test Shatter'], battlefield: ['Test Miter', 'Test Trinket'] } } });
    const s = cast(s0, 'Test Shatter', { targets: [[obj(byName(s0, 'Test Trinket'))]] });
    expect(zonesOf(s, 'Test Trinket')).toEqual(['graveyard']);
    expect(life(s, 'p1')).toBe(life(s0, 'p1') + 2);
  });
  it('negative: an artifact sacrificed to an effect does not trigger it (CR 701.21a)', () => {
    const s0 = mpScenario({ defs: [MITER, TRINKET, OFFERING], zones: { p1: { hand: ['Test Offering'], battlefield: ['Test Miter', 'Test Trinket'] } } });
    const s = cast(s0, 'Test Offering', { picks: [[byName(s0, 'Test Trinket')]] });
    expect(zonesOf(s, 'Test Trinket')).toEqual(['graveyard']);
    expect(life(s, 'p1')).toBe(life(s0, 'p1'));
  });
  it('negative: an artifact sacrificed to pay a cost does not trigger it', () => {
    const s0 = mpScenario({ defs: [MITER, BAUBLE], zones: { p1: { battlefield: ['Test Miter', 'Test Bauble'] } } });
    const s = activate(s0, byName(s0, 'Test Bauble'));
    expect(zonesOf(s, 'Test Bauble')).toEqual(['graveyard']);
    expect(life(s, 'p1'), 'only the 1 life of the Bauble').toBe(life(s0, 'p1') + 1);
  });
  it("negative: an opponent's destroyed artifact does not trigger it; the Miter's own destruction does (it looks back, CR 603.10a)", () => {
    const s0 = mpScenario({ defs: [MITER, TRINKET, SHATTER], zones: { p1: { hand: ['Test Shatter', 'Test Shatter'], battlefield: ['Test Miter'] }, p2: { battlefield: ['Test Trinket'] } } });
    let s = cast(s0, 'Test Shatter', { targets: [[obj(byName(s0, 'Test Trinket'))]] });
    expect(life(s, 'p1')).toBe(life(s0, 'p1'));
    s = cast(s, 'Test Shatter', { targets: [[obj(byName(s0, 'Test Miter'))]] });
    expect(zonesOf(s, 'Test Miter')).toEqual(['graveyard']);
    expect(life(s, 'p1')).toBe(life(s0, 'p1') + 2);
  });
});

// ---- The Lady of Otaria -------------------------------------------------------------------------------------------------------------------------------------------
const LADY = card('Test Lady', 'Creature — Avatar', 'At the beginning of each end step, if a land you controlled was put into a graveyard from the battlefield this turn, you gain 2 life.', ['5', '5']);
describe('CR 700.4, 603.4, 603.10a: "if a land you controlled was put into a graveyard from the battlefield this turn" (The Lady of Otaria)', () => {
  it('is automated as a history condition on the land\'s controller as it left', () => {
    expect(full(LADY)).toBe(true);
    expect(JSON.stringify(LADY.faces)).toContain('"interveningIf":{"cond":"happened","event":{"ev":"zoneChange","subject":{"types":["Land"],"controller":"you"},"from":"battlefield","to":"graveyard"},"scope":"turn"}');
  });
  it('a land you controlled that was destroyed this turn: the ability triggers at the end step', () => {
    const s0 = mpScenario({ defs: [LADY, MEADOW, RAZE], zones: { p1: { hand: ['Test Raze'], battlefield: ['Test Lady', 'Test Meadow'] } } });
    const s = toEnd(cast(s0, 'Test Raze', { targets: [[obj(byName(s0, 'Test Meadow'))]] }));
    expect(life(s, 'p1')).toBe(life(s0, 'p1') + 2);
  });
  it("negative: no land left, or only an opponent's land was destroyed: it does not trigger", () => {
    const s0 = mpScenario({ defs: [LADY, MEADOW, RAZE], zones: { p1: { hand: ['Test Raze'], battlefield: ['Test Lady', 'Test Meadow'] }, p2: { battlefield: ['Test Meadow'] } } });
    expect(life(toEnd(s0), 'p1')).toBe(life(s0, 'p1'));
    const s = toEnd(cast(s0, 'Test Raze', { targets: [[obj(byName(s0, 'Test Meadow', 'battlefield', 'p2'))]] }));
    expect(count(s, 'Test Meadow', 'graveyard')).toBe(1);
    expect(life(s, 'p1')).toBe(life(s0, 'p1'));
  });
});

// ---- Guiding Spirit -----------------------------------------------------------------------------------------------------------------------------------------------
const GUIDE = card('Test Guide', 'Creature — Spirit', "{T}: If the top card of target player's graveyard is a creature card, put that card on top of that player's library.", ['1', '2']);
describe('CR 404.1, 404.2, 401.4: "If the top card of target player\'s graveyard is a creature card, put that card on top of that player\'s library." (Guiding Spirit)', () => {
  it('is automated: the condition and the move name the same top card', () => {
    expect(full(GUIDE)).toBe(true);
    const top = '{"ref":"topCards","player":{"ref":"target","id":"t0"},"count":1,"zone":"graveyard"}';
    expect(JSON.stringify(GUIDE.faces).split(top).length - 1).toBe(2);
  });
  it("the top card of the targeted opponent's graveyard is a creature card: it goes on top of that player's library", () => {
    const s0 = mpScenario({ defs: [GUIDE, OX, TRINKET], zones: { p1: { battlefield: ['Test Guide'] }, p2: { graveyard: ['Test Trinket', 'Test Ox'] } } });
    const s = activate(s0, byName(s0, 'Test Guide'), { targets: [[plr('p2')]] });
    expect(zonesOf(s, 'Test Ox')).toEqual(['library']);
    expect(topOfLibrary(s, 'p2')).toBe('Test Ox');
    expect(zonesOf(s, 'Test Trinket')).toEqual(['graveyard']);
  });
  it('negative: the top card is no creature card (a creature card lies under it), or the graveyard is empty: nothing moves', () => {
    const s0 = mpScenario({ defs: [GUIDE, OX, TRINKET], zones: { p1: { battlefield: ['Test Guide'] }, p2: { graveyard: ['Test Ox', 'Test Trinket'] } } });
    const s = activate(s0, byName(s0, 'Test Guide'), { targets: [[plr('p2')]] });
    expect(zonesOf(s, 'Test Ox')).toEqual(['graveyard']);
    expect(zonesOf(s, 'Test Trinket')).toEqual(['graveyard']);
    const empty = activate(s0, byName(s0, 'Test Guide'), { targets: [[plr('p3')]] });
    expect(empty.zones.graveyard['p3']!.length).toBe(0);
    expect(zonesOf(empty, 'Test Ox')).toEqual(['graveyard']);
  });
  it('your own graveyard can be the target too', () => {
    const s0 = mpScenario({ defs: [GUIDE, OX], zones: { p1: { battlefield: ['Test Guide'], graveyard: ['Test Ox'] } } });
    const s = activate(s0, byName(s0, 'Test Guide'), { targets: [[plr('p1')]] });
    expect(topOfLibrary(s, 'p1')).toBe('Test Ox');
  });
});

// ---- Spiny Starfish -----------------------------------------------------------------------------------------------------------------------------------------------
const STARFISH = card('Test Starfish', 'Creature — Starfish', '{0}: Regenerate this creature.\nAt the beginning of each end step, if this creature regenerated this turn, create a 0/1 blue Starfish creature token for each time it regenerated this turn.', ['0', '1']);
describe('CR 701.19a, 603.4, 608.2h: "if this creature regenerated this turn, create a ... token for each time it regenerated this turn" (Spiny Starfish)', () => {
  it('is automated, both the condition and the count reading the regenerations of the turn', () => {
    expect(full(STARFISH)).toBe(true);
    expect(JSON.stringify(STARFISH.faces).split('{"ev":"action","verb":"regenerate","object":{"self":true}}').length - 1).toBe(2);
  });
  it('regenerated twice this turn: two tokens at the end step', () => {
    const s0 = mpScenario({ defs: [STARFISH, SMITE], zones: { p1: { hand: ['Test Smite', 'Test Smite'], battlefield: ['Test Starfish'] } } });
    const fish = byName(s0, 'Test Starfish');
    const smite = (t: GameState): GameState => {
      const hand = Object.values(t.objects).filter((o) => t.defs[o.defId]?.name === 'Test Smite' && o.zone === 'hand');
      return drain(settle(act(t, { type: 'cast', player: 'p1', card: hand[0]!.id } as never), queued({ targets: [[obj(fish)]] })), queued({}));
    };
    let s = activate(s0, fish);
    s = smite(s);
    expect(zonesOf(s, 'Test Starfish')).toEqual(['battlefield']);
    s = activate(s, fish);
    s = smite(s);
    expect(zonesOf(s, 'Test Starfish')).toEqual(['battlefield']);
    expect(tokens(s, 'Starfish')).toBe(0);
    s = toEnd(s);
    expect(tokens(s, 'Starfish')).toBe(2);
    expect(s.history.filter((h) => h.ev === 'action' && h.facts['verb'] === 'regenerate').map((h) => [h.actor, h.subject])).toEqual([['p1', fish], ['p1', fish]]);
  });
  it('negative: a shield that was never used is no regeneration (no trigger, no token); another creature regenerating does not count', () => {
    const s0 = mpScenario({ defs: [STARFISH, SMITE, SHIELD, OX], zones: { p1: { hand: ['Test Smite', 'Test Shield'], battlefield: ['Test Starfish', 'Test Ox'] } } });
    const fish = byName(s0, 'Test Starfish');
    expect(tokens(toEnd(activate(s0, fish)), 'Starfish')).toBe(0);
    const ox = byName(s0, 'Test Ox');
    let s = cast(s0, 'Test Shield', { targets: [[obj(ox)]] });
    s = cast(s, 'Test Smite', { targets: [[obj(ox)]] });
    expect(zonesOf(s, 'Test Ox')).toEqual(['battlefield']);
    expect(tokens(toEnd(s), 'Starfish')).toBe(0);
  });
});
