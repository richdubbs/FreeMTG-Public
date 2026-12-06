/**
 * edh-b-56 (Commander group B, part 2, 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the cards' wordings, design 6.10), in four-player games. CR cites checked against the Comprehensive Rules of 2026-09-25. Scryfall rulings quoted at each group.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, advanceTo, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { declareAttackers, lifeOf, passUntil, toDeclareAttackers } from '../../m4/helpers';
import { getChars } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

interface Script { objects?: ((options: ObjectId[], s: GameState) => ObjectId[])[]; targets?: ObjectId[][]; yes?: boolean[]; divisions?: number[][]; players?: PlayerId[][]; numbers?: number[] }
function drive(s0: GameState, script: Script): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseObjects') { const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: pick ? pick(p.options, s) : p.options.slice(0, p.min) }); }
    else if (p.kind === 'chooseTargets') { const pl = script.players?.shift(); s = answer(s, { kind: 'chooseTargets', targets: (pl ? pl.map((id) => ({ kind: 'player', id })) : (script.targets?.shift() ?? []).map((id) => ({ kind: 'object', id }))) as never }); }
    else if (p.kind === 'chooseDivision') s = answer(s, { kind: 'chooseDivision', amounts: script.divisions?.shift() ?? p.targets.map((_t, i) => (i === 0 ? p.total - (p.targets.length - 1) : 1)) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: script.numbers?.shift() ?? p.min });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
const settle = (s0: GameState, script: Script = {}): GameState => { let s = drive(s0, script); for (let guard = 0; s.zones.stack.length > 0 && guard < 80; guard++) s = drive(pass(s), script); return s; };
/** Everyone passes until the top object of the stack has resolved (one object fewer on the stack). */
const settleTop = (s0: GameState, script: Script = {}): GameState => { const n = s0.zones.stack.length; let s = s0; for (let guard = 0; s.zones.stack.length >= n && guard < 40; guard++) s = drive(pass(s), script); return s; };
function castFree(s0: GameState, name: string, script: Script = {}, who: PlayerId = 'p1'): GameState {
  return settle(act(s0, { type: 'cast', player: who, card: find(s0, name, 'hand', who) }), script);
}
const mine = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const onBf = (s: GameState, id: ObjectId): boolean => s.zones.battlefield.includes(id);
const dmg = (s: GameState, id: ObjectId): number => s.objects[id]!.damage;
const powerOf = (s: GameState, id: ObjectId): number => Number(getChars(s, id).power);
void powerOf; void mine; void legalActions; void castFree; void settleTop; void onBf; void dmg;
void advanceTo; void passUntil; void getChars;

// ---- Human Torch -------------------------------------------------------------------------------------------------------------------------------------------------
// CR 603.7 (a delayed triggered ability created as the effect resolves), 510.2 (combat damage), 608.2h ("that much": the damage that event dealt), 102.2-102.3 (each other opponent).

const TORCH = card('Test Torch', 'Legendary Creature — Human Hero', 'Whenever ~ attacks, you may pay {1}. If you do, until end of turn, whenever ~ deals combat damage to an opponent, ~ deals that much damage to each other opponent.', { pt: ['3', '3'] });

describe('CR 603.7, 608.2h: "Whenever ~ attacks, you may pay C. If you do, until end of turn, whenever ~ deals combat damage to an opponent, ~ deals that much damage to each other opponent."', () => {
  const defs = [TORCH];
  /** p1 attacks p2 with the Torch (3 power), answers the payment, and combat damage is dealt. */
  const attack = (lands: number, pay: boolean): GameState => {
    const s0 = mpScenario({ players: 4, life: 40, defs, zones: { p1: { battlefield: ['Test Torch', ...Array.from({ length: lands }, () => 'Plains')] } } });
    const s1 = settle(declareAttackers(toDeclareAttackers(s0), [[find(s0, 'Test Torch', 'battlefield'), 'p2']]), { yes: [pay] });
    return settle(passUntil(s1, (x) => x.turn.step === 'main2' || x.turn.number > 1, 'after combat', 80), {});
  };
  it('is automated', () => expect(full(TORCH)).toBe(true));
  it('paid: the 3 combat damage to one opponent is also dealt to each other opponent, not to you', () => {
    const s = attack(1, true);
    expect([lifeOf(s, 'p1'), lifeOf(s, 'p2'), lifeOf(s, 'p3'), lifeOf(s, 'p4')]).toEqual([40, 37, 37, 37]);
  });
  it('declined, or unable to pay: only the attacked opponent is damaged (the negative cases)', () => {
    const a = attack(1, false);
    expect([lifeOf(a, 'p2'), lifeOf(a, 'p3'), lifeOf(a, 'p4')]).toEqual([37, 40, 40]);
    const b = attack(0, true);
    expect([lifeOf(b, 'p2'), lifeOf(b, 'p3'), lifeOf(b, 'p4')]).toEqual([37, 40, 40]);
  });
  it('fails closed: "that much" under "If you don\'t" is not read this way', () => {
    expect(full(card('Test Torch Neg', 'Creature — Human', 'Whenever ~ attacks, you may pay {1}. If you don\'t, until end of turn, whenever ~ deals combat damage to an opponent, ~ deals that much damage to each other opponent.', { pt: ['3', '3'] }))).toBe(false);
  });
});

// ---- Arcee, Acrobatic Coupe ---------------------------------------------------------------------------------------------------------------------------------------
// CR 115.9b ("a spell that targets ..."), 601.2c, 603.2 (the trigger sees the spell as it is cast), 608.2h ("that many": counted as the ability resolves).

const COUPE = card('Test Coupe', 'Artifact Creature — Robot', 'Whenever you cast a spell that targets one or more creatures or Vehicles you control, put that many +1/+1 counters on ~.', { pt: ['2', '2'] });
const C_BEAR = card('Test Coupe Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const C_CAR = card('Test Coupe Car', 'Artifact — Vehicle', 'Crew 1', { pt: ['3', '3'] });
const C_TWIN = card('Test Coupe Twin', 'Instant', 'Two target permanents each gain hexproof until end of turn.');
const C_ONE = card('Test Coupe One', 'Instant', 'Target permanent gains hexproof until end of turn.');

describe('CR 115.9b, 608.2h: "Whenever you cast a spell that targets one or more creatures or Vehicles you control, put that many +1/+1 counters on ~."', () => {
  const defs = [COUPE, C_BEAR, C_CAR, C_TWIN, C_ONE];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Coupe', 'Test Coupe Bear', 'Test Coupe Car', 'Plains'], hand: ['Test Coupe Twin', 'Test Coupe One'] }, p2: { battlefield: ['Test Coupe Bear'] } } });
  const counters = (s: GameState): number => s.objects[find(s, 'Test Coupe', 'battlefield')]!.counters['+1/+1'] ?? 0;
  const bear = (s: GameState, who: PlayerId): ObjectId => mine(s, 'Test Coupe Bear', who)[0]!;
  it('is automated', () => expect(full(COUPE)).toBe(true));
  it('a spell with two targets, your creature and your (noncreature) Vehicle: two counters', () => {
    const s0 = start();
    expect(counters(castFree(s0, 'Test Coupe Twin', { targets: [[bear(s0, 'p1'), find(s0, 'Test Coupe Car', 'battlefield')]] }))).toBe(2);
  });
  it('one of the two targets is an opponent\'s creature: one counter; a land of yours is no creature or Vehicle: with it and an opponent\'s creature, no trigger', () => {
    const s0 = start();
    expect(counters(castFree(s0, 'Test Coupe Twin', { targets: [[bear(s0, 'p1'), bear(s0, 'p2')]] }))).toBe(1);
    expect(counters(castFree(s0, 'Test Coupe Twin', { targets: [[find(s0, 'Plains', 'battlefield'), bear(s0, 'p2')]] }))).toBe(0);
  });
  it('a spell that targets only an opponent\'s creature does not trigger it (the negative case); one that targets ~ itself gives one', () => {
    const s0 = start();
    expect(counters(castFree(s0, 'Test Coupe One', { targets: [[bear(s0, 'p2')]] }))).toBe(0);
    expect(counters(castFree(s0, 'Test Coupe One', { targets: [[find(s0, 'Test Coupe', 'battlefield')]] }))).toBe(1);
  });
  it('fails closed: "that many" after a cast trigger that names no targeted group is not read', () => {
    expect(full(card('Test Coupe Neg', 'Creature — Robot', 'Whenever you cast an instant spell, put that many +1/+1 counters on ~.', { pt: ['2', '2'] }))).toBe(false);
  });
});
