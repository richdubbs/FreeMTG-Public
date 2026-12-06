/**
 * Group E, round edh-e-145: the round's readings and engine changes played through the engine with synthetic cards (invented names and wordings, design 6.10), compiled by the
 * game's default compiler, in 4-player games (Alice, p1, is the active player of turn 1). Each group has its negative cases. CR cites checked against the Comprehensive Rules text of
 * 2026-11-08 where marked; the rest are cited from memory and listed as unverified in the record.
 *
 *   CR 107.14, 118.12, 608.2c        "You get {E}{E}, then you may pay any amount of {E}. ... gets -1/-1 until end of turn for each {E} paid this way." (Die Young)
 *   CR 122.5, 109.4, 115.1, 608.2b   "Move any number of +1/+1 counters from target creature onto another target creature with the same controller." (Bioshift, Simic Guildmage)
 *   CR 701.3a-b, 303.4a, 109.4       "Attach target Aura attached to a permanent to another permanent with the same controller." / "... to another permanent of that type." (Simic Guildmage, Enchantment Alteration)
 *   CR 701.3a-b, 303.4a, 608.2d      "Gain control of target Aura ... Attach it to another permanent it can enchant." (Aura Graft)
 *   CR 701.19a, 603.7, 603.3         "Regenerate ... When it regenerates this way, ..." / "... if it regenerates this way." (Matopi Golem, Debt of Loyalty, Soldevi Sentry)
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, getChars, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, answer, find, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const plr = (id: string): TargetChoice => ({ kind: 'player', id } as TargetChoice);

interface Opts { targets?: TargetChoice[][]; picks?: ObjectId[][]; answers?: DecisionAnswer[]; number?: number; yes?: boolean }
/** Answer what comes up (targets, object choices, a number, yes/no); pay costs automatically; stop at priority. */
function settle(s0: GameState, o: Opts): GameState {
  let s = s0;
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 60; guard++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets' && o.targets && o.targets.length > 0) s = answer(s, { kind: 'chooseTargets', targets: o.targets.shift()! });
    else if (p.kind === 'chooseObjects' && o.picks && o.picks.length > 0) s = answer(s, { kind: 'chooseObjects', ids: o.picks.shift()! });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: o.number ?? 0 });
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
const allByName = (s: GameState, name: string, zone = 'battlefield'): ObjectId[] => Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === name && o.zone === zone).map((o) => o.id);
const stat = (s: GameState, id: ObjectId): string => { const c = getChars(s, id)!; return `${c.power}/${c.toughness}`; };
const countersOf = (s: GameState, id: ObjectId): Record<string, number> => ({ ...s.objects[id]!.counters });
const energyOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.counters.energy ?? 0;
const controllerOfObj = (s: GameState, id: ObjectId): string => s.objects[id]!.controller;
const zonesOf = (s: GameState, name: string): string[] => Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === name).map((o) => o.zone);

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const OX = card('Test Ox', 'Creature — Ox', '', ['4', '4']);
const GOAT = card('Test Goat', 'Creature — Goat', '', ['1', '1']);
const HALO = card('Test Halo', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.');
const BLESSING = card('Test Blessing', 'Enchantment — Aura', 'Enchant permanent');
const FOREST = card('Test Meadow', 'Land', '');
const SWAMP = card('Test Fen', 'Land', '');

// ---- Die Young ------------------------------------------------------------------------------------------------------------------------------------------------
const WITHER = card('Test Wither', 'Sorcery', 'Choose target creature. You get {E}{E}, then you may pay any amount of {E}. The creature gets -1/-1 until end of turn for each {E} paid this way.');
describe('CR 107.14, 118.12, 608.2c: "You get {E}{E}, then you may pay any amount of {E}. The creature gets -1/-1 until end of turn for each {E} paid this way." (Die Young)', () => {
  it('is automated', () => { expect(full(WITHER)).toBe(true); });
  const game = (energy = 0): GameState => mpScenario({ defs: [WITHER, OX], zones: { p1: { hand: ['Test Wither'] }, p2: { battlefield: ['Test Ox'] } }, setup: (st) => { st.players.find((p) => p.id === 'p1')!.counters.energy = energy; } });
  it('paying 2 of the 2 energy gets -2/-2 (a 4/4 is 2/2) and the energy is gone; the creature is the target, not a player', () => {
    const s0 = game();
    const s = cast(s0, 'Test Wither', { targets: [[obj(byName(s0, 'Test Ox'))]], number: 2 });
    expect(stat(s, byName(s, 'Test Ox'))).toBe('2/2');
    expect(energyOf(s, 'p1')).toBe(0);
  });
  it('negative: paying 1 gets -1/-1 and keeps 1 energy; paying none changes nothing and keeps both', () => {
    const s0 = game();
    const one = cast(s0, 'Test Wither', { targets: [[obj(byName(s0, 'Test Ox'))]], number: 1 });
    expect(stat(one, byName(one, 'Test Ox'))).toBe('3/3');
    expect(energyOf(one, 'p1')).toBe(1);
    const none = cast(game(), 'Test Wither', { targets: [[obj(byName(s0, 'Test Ox'))]], number: 0 });
    expect(stat(none, byName(none, 'Test Ox'))).toBe('4/4');
    expect(energyOf(none, 'p1')).toBe(2);
  });
  it('with 3 energy already, up to 5 can be paid (the two new ones count): 4 paid gives -4/-4 and kills a 4/4', () => {
    const s0 = game(3);
    const s = cast(s0, 'Test Wither', { targets: [[obj(byName(s0, 'Test Ox'))]], number: 4 });
    expect(zonesOf(s, 'Test Ox')).toEqual(['graveyard']);
    expect(energyOf(s, 'p1')).toBe(1);
  });
});

// ---- Bioshift / Simic Guildmage: counters between two creatures with the same controller -------------------------------------------------------------------------------
const SHIFT = card('Test Shift', 'Instant', 'Move any number of +1/+1 counters from target creature onto another target creature with the same controller.');
const GUILD = card('Test Guild', 'Creature — Merfolk', '{0}: Move a +1/+1 counter from target creature onto another target creature with the same controller.\n{0}: Attach target Aura attached to a permanent to another permanent with the same controller.', ['1', '1']);
describe('CR 122.5, 109.4, 115.1, 608.2b: "Move ... counters from target creature onto another target creature with the same controller." (Bioshift, Simic Guildmage)', () => {
  it('are automated', () => { expect(full(SHIFT)).toBe(true); expect(full(GUILD)).toBe(true); });
  const game = (): GameState => mpScenario({ defs: [SHIFT, BEAR, OX, GOAT], zones: { p1: { hand: ['Test Shift'], battlefield: ['Test Goat'] }, p2: { battlefield: ['Test Bear', 'Test Ox'] } },
    setup: (st) => { const bear = Object.values(st.objects).find((o) => st.defs[o.defId]?.name === 'Test Bear')!; bear.counters['+1/+1'] = 3; } });
  it('moves the chosen number (2 of 3) from the first creature onto the second, both controlled by the same player', () => {
    const s0 = game();
    const s = cast(s0, 'Test Shift', { targets: [[obj(byName(s0, 'Test Bear'))], [obj(byName(s0, 'Test Ox'))]], number: 2 });
    expect(countersOf(s, byName(s, 'Test Bear'))['+1/+1']).toBe(1);
    expect(countersOf(s, byName(s, 'Test Ox'))['+1/+1']).toBe(2);
  });
  it('negative: two creatures of different players are not a legal pair of targets (the second target is refused), and nothing moves', () => {
    const s0 = game();
    const q = queued({ targets: [[obj(byName(s0, 'Test Bear'))], [obj(byName(s0, 'Test Goat'))]], number: 2 });
    expect(() => settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Shift', 'hand', 'p1') } as never), q)).toThrow(/not a legal target/);
    expect(countersOf(s0, byName(s0, 'Test Bear'))['+1/+1']).toBe(3);
  });
  it('negative: when the two creatures are not controlled by the same player any more as it resolves, no counter moves (Bioshift ruling 2013-01-24)', () => {
    const s0 = game();
    const q = queued({ targets: [[obj(byName(s0, 'Test Bear'))], [obj(byName(s0, 'Test Ox'))]], number: 2 });
    let s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Shift', 'hand', 'p1') } as never), q);
    expect(s.zones.stack.length).toBe(1);
    s.objects[byName(s, 'Test Ox')]!.controller = 'p3'; // someone took the Ox before the spell resolved
    s = drain(s, q);
    expect(countersOf(s, byName(s, 'Test Bear'))['+1/+1']).toBe(3);
    expect(countersOf(s, byName(s, 'Test Ox'))['+1/+1'] ?? 0).toBe(0);
  });
});

// ---- Aura attach readings ---------------------------------------------------------------------------------------------------------------------------------------
const ALTER = card('Test Alter', 'Instant', 'Attach target Aura attached to a creature or land to another permanent of that type.');
const GRAFT = card('Test Graft', 'Sorcery', "Gain control of target Aura that's attached to a permanent. Attach it to another permanent it can enchant.");
const HALO_CREATURE = HALO;
const idIn = (st: GameState, name: string, owner?: string): ObjectId => Object.values(st.objects).find((o) => st.defs[o.defId]?.name === name && (owner === undefined || o.owner === owner))!.id;
describe('CR 701.3a-b, 303.4a, 109.4, 608.2d: "Attach target Aura attached to a permanent to another permanent with the same controller." / "... of that type." / "... it can enchant." (Simic Guildmage, Enchantment Alteration, Aura Graft)', () => {
  it('are automated', () => { expect(full(GUILD)).toBe(true); expect(full(ALTER)).toBe(true); expect(full(GRAFT)).toBe(true); });
  /** p2 has a Bear, an Ox, a Meadow and a Fen; p1 has a Goat and the Guild. Test Blessing (enchant permanent) is attached to `host` (by name, p2's). */
  const game = (host: string, hand: string[] = []): GameState => mpScenario({
    defs: [GUILD, ALTER, GRAFT, BEAR, OX, GOAT, BLESSING, HALO_CREATURE, FOREST, SWAMP],
    zones: { p1: { hand, battlefield: ['Test Guild', 'Test Goat'] }, p2: { battlefield: ['Test Bear', 'Test Ox', 'Test Meadow', 'Test Fen', 'Test Blessing'] } },
    setup: (st) => { st.objects[idIn(st, 'Test Blessing')]!.attachedTo = idIn(st, host); },
  });
  const hostOf = (s: GameState, aura = 'Test Blessing'): string => s.defs[s.objects[s.objects[byName(s, aura)]!.attachedTo as string]!.defId]!.name;
  it("Simic Guildmage: the Aura moves onto a permanent controlled by the controller of the permanent it is attached to (a land of p2's too), not onto p1's Goat and not where it is", () => {
    const s0 = game('Test Bear');
    const s = activate(s0, byName(s0, 'Test Guild'), { targets: [[obj(byName(s0, 'Test Blessing'))]], picks: [[byName(s0, 'Test Fen')]] }, 'p:0:1');
    expect(hostOf(s)).toBe('Test Fen');
  });
  it("negative: Simic Guildmage can not move it to a permanent of another player: choosing p1's Goat is refused and the Aura stays on the Bear", () => {
    const s0 = game('Test Bear');
    expect(() => activate(s0, byName(s0, 'Test Guild'), { targets: [[obj(byName(s0, 'Test Blessing'))]], picks: [[byName(s0, 'Test Goat')]] }, 'p:0:1')).toThrow();
    expect(hostOf(s0)).toBe('Test Bear');
  });
  it('Enchantment Alteration: an Aura on a creature moves to another creature, never to a land', () => {
    const s0 = game('Test Bear', ['Test Alter']);
    const q = { targets: [[obj(byName(s0, 'Test Blessing'))]], picks: [[byName(s0, 'Test Ox')]] };
    const s = cast(s0, 'Test Alter', q);
    expect(hostOf(s)).toBe('Test Ox');
  });
  it('Enchantment Alteration: an Aura on a land moves to another land, and the only other land can be chosen', () => {
    const s0 = game('Test Meadow', ['Test Alter']);
    const s = cast(s0, 'Test Alter', { targets: [[obj(byName(s0, 'Test Blessing'))]], picks: [[byName(s0, 'Test Fen')]] });
    expect(hostOf(s)).toBe('Test Fen');
  });
  it('negative: an Aura on a land is never moved to a creature: with the Fen the only other land, the Fen is the only choice (no prompt), and the Ox, the Bear and the Goat are not options', () => {
    const s0 = game('Test Meadow', ['Test Alter']);
    const s = cast(s0, 'Test Alter', { targets: [[obj(byName(s0, 'Test Blessing'))]], picks: [[byName(s0, 'Test Ox')]] });
    expect(hostOf(s)).toBe('Test Fen');
  });
  it('Aura Graft: you gain control of the Aura (it has no duration) and attach it to another permanent it can enchant', () => {
    const s0 = game('Test Bear', ['Test Graft']);
    const s = cast(s0, 'Test Graft', { targets: [[obj(byName(s0, 'Test Blessing'))]], picks: [[byName(s0, 'Test Goat')]] });
    expect(controllerOfObj(s, byName(s, 'Test Blessing'))).toBe('p1');
    expect(hostOf(s)).toBe('Test Goat');
  });
});

// ---- regeneration riders -----------------------------------------------------------------------------------------------------------------------------------------
const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '{0}: Regenerate this creature. When it regenerates this way, put a -1/-1 counter on it.', ['3', '3']);
const SENTRY = card('Test Sentry', 'Artifact Creature — Golem', '{0}: Choose target opponent. Regenerate this creature. When it regenerates this way, that player may draw a card.', ['2', '2']);
const DEBT = card('Test Debt', 'Instant', 'Regenerate target creature. You gain control of that creature if it regenerates this way.');
const SHIELD = card('Test Shield', 'Instant', 'Regenerate target creature.');
const SMITE = card('Test Smite', 'Instant', 'Destroy target creature.');
describe('CR 701.19a, 603.7, 603.3: "Regenerate ... When it regenerates this way, ..." / "... if it regenerates this way." (Matopi Golem, Debt of Loyalty, Soldevi Sentry)', () => {
  it('are automated', () => { expect(full(GOLEM)).toBe(true); expect(full(DEBT)).toBe(true); expect(full(SENTRY)).toBe(true); });
  it('Matopi Golem: the shield saves it from destruction and its use puts a -1/-1 counter on it (3/3 with the counter is 2/2, tapped, still on the battlefield)', () => {
    const s0 = mpScenario({ defs: [GOLEM, SMITE], zones: { p1: { hand: ['Test Smite'], battlefield: ['Test Golem'] } } });
    const golem = byName(s0, 'Test Golem');
    let s = activate(s0, golem, {});
    expect(countersOf(s, golem)['-1/-1'] ?? 0, 'the shield alone puts nothing on it').toBe(0);
    s = cast(s, 'Test Smite', { targets: [[obj(golem)]] });
    expect(zonesOf(s, 'Test Golem')).toEqual(['battlefield']);
    expect(s.objects[golem]!.tapped).toBe(true);
    expect(countersOf(s, golem)['-1/-1']).toBe(1);
    expect(stat(s, golem)).toBe('2/2');
  });
  it('negative: without a destruction the shield is not used and no counter is put; after the shield is used a second destruction destroys it and puts no second counter', () => {
    const s0 = mpScenario({ defs: [GOLEM, SMITE], zones: { p1: { hand: ['Test Smite', 'Test Smite'], battlefield: ['Test Golem'] } } });
    const golem = byName(s0, 'Test Golem');
    const shielded = activate(s0, golem, {});
    expect(countersOf(shielded, golem)['-1/-1'] ?? 0).toBe(0);
    const unshielded = cast(s0, 'Test Smite', { targets: [[obj(golem)]] });
    expect(zonesOf(unshielded, 'Test Golem')).toEqual(['graveyard']);
    const once = cast(shielded, 'Test Smite', { targets: [[obj(golem)]] });
    expect(countersOf(once, golem)['-1/-1']).toBe(1);
    const twice = cast(once, 'Test Smite', { targets: [[obj(golem)]] });
    expect(zonesOf(twice, 'Test Golem')).toEqual(['graveyard']);
  });
  it('Debt of Loyalty: when the shield is used you gain control of the creature (permanently, tapped); until then it stays with its controller', () => {
    const s0 = mpScenario({ defs: [DEBT, SMITE, OX], zones: { p1: { hand: ['Test Debt', 'Test Smite'] }, p2: { battlefield: ['Test Ox'] } } });
    const ox = byName(s0, 'Test Ox');
    let s = cast(s0, 'Test Debt', { targets: [[obj(ox)]] });
    expect(controllerOfObj(s, ox), 'nothing has been destroyed yet').toBe('p2');
    s = cast(s, 'Test Smite', { targets: [[obj(ox)]] });
    expect(zonesOf(s, 'Test Ox')).toEqual(['battlefield']);
    expect(controllerOfObj(s, ox)).toBe('p1');
    expect(s.objects[ox]!.tapped).toBe(true);
  });
  it("Debt of Loyalty ruling 2008-04-01: with another regeneration shield made first, the oldest shield is used first (no control change) and the Debt shield stays for the next destruction", () => {
    const s0 = mpScenario({ defs: [DEBT, SHIELD, SMITE, OX], zones: { p1: { hand: ['Test Shield', 'Test Debt', 'Test Smite', 'Test Smite'] }, p2: { battlefield: ['Test Ox'] } } });
    const ox = byName(s0, 'Test Ox');
    let s = cast(s0, 'Test Shield', { targets: [[obj(ox)]] });
    s = cast(s, 'Test Debt', { targets: [[obj(ox)]] });
    const smite = (t: GameState): GameState => {
      const hand = Object.values(t.objects).filter((o) => t.defs[o.defId]?.name === 'Test Smite' && o.zone === 'hand');
      return drain(settle(act(t, { type: 'cast', player: 'p1', card: hand[0]!.id } as never), queued({ targets: [[obj(ox)]] })), queued({}));
    };
    s = smite(s);
    expect(controllerOfObj(s, ox), 'the older plain shield was used').toBe('p2');
    s.objects[ox]!.tapped = false;
    s = smite(s);
    expect(zonesOf(s, 'Test Ox')).toEqual(['battlefield']);
    expect(controllerOfObj(s, ox), 'the Debt shield was used the second time').toBe('p1');
  });
  it('the plain shield is used before a shield with a rider whatever their order (Debt cast first, the plain shield second): no control change, the Debt shield stays', () => {
    const s0 = mpScenario({ defs: [DEBT, SHIELD, SMITE, OX], zones: { p1: { hand: ['Test Debt', 'Test Shield', 'Test Smite'] }, p2: { battlefield: ['Test Ox'] } } });
    const ox = byName(s0, 'Test Ox');
    let s = cast(s0, 'Test Debt', { targets: [[obj(ox)]] });
    s = cast(s, 'Test Shield', { targets: [[obj(ox)]] });
    s = cast(s, 'Test Smite', { targets: [[obj(ox)]] });
    expect(zonesOf(s, 'Test Ox')).toEqual(['battlefield']);
    expect(controllerOfObj(s, ox)).toBe('p2');
  });
  it('Soldevi Sentry: the chosen opponent (not the controller) may draw a card when the shield is used; declining draws nothing; no destruction means no draw', () => {
    const s0 = mpScenario({ defs: [SENTRY, SMITE], zones: { p1: { hand: ['Test Smite'], battlefield: ['Test Sentry'] } } });
    const sentry = byName(s0, 'Test Sentry');
    const handSize = (s: GameState, p: string): number => s.zones.hand[p as 'p1']!.length;
    const armed = activate(s0, sentry, { targets: [[plr('p2')]] });
    expect(handSize(armed, 'p2'), 'no destruction, no draw').toBe(handSize(s0, 'p2'));
    const hit = cast(armed, 'Test Smite', { targets: [[obj(sentry)]], yes: true });
    expect(zonesOf(hit, 'Test Sentry')).toEqual(['battlefield']);
    const declined = cast(armed, 'Test Smite', { targets: [[obj(sentry)]], yes: false });
    expect(handSize(declined, 'p2'), 'p2 declined').toBe(handSize(armed, 'p2'));
    expect(handSize(hit, 'p2'), 'p2 drew').toBe(handSize(armed, 'p2') + 1);
    expect(handSize(hit, 'p1'), 'p1 (the controller) did not').toBe(handSize(armed, 'p1') - 1);
  });
});
