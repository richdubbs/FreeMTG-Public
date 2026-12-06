/**
 * Commander round edh-m-9 (group E): the shapes of parser/templates/zz-cloud/edh-m-9.json, played through applyAction with synthetic cards compiled by the game's default compiler
 * (invented wordings, design 6.10). Nothing is mocked.
 *  - "Change the target of target spell or ability that targets only ~. The new target must be a creature." (op changeTarget with a described newTarget; CR 115.7a, 115.9c; Silver Wyvern)
 *  - "When ~ enters, attach all Auras enchanting target permanent to another permanent with the same controller." (chooseObjects with attachableFromAll + attach; CR 701.3a-b, 303.4a,
 *    608.2d; Glamer Spinners)
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, answer, castAuto, find, pass, put, scenario } from '../../m3/scenario';
import { tweak } from '../../m4/helpers';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}', colors: string[] = []): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const automated = (d: CardDef): boolean => !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual')) && d.automation.level === 'full';
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const plr = (id: string): TargetChoice => ({ kind: 'player', id });
type Opts = { targets?: TargetChoice[][]; answers?: DecisionAnswer[] };
function settle(s0: GameState, opts: Opts = {}): GameState {
  let s = s0;
  const groups = opts.targets ?? [];
  const queue = opts.answers ?? [];
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 60; guard++) {
    if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (s.pending.kind === 'order') s = answer(s, { kind: 'order', ids: (s.pending as unknown as { items: { id: string }[] }).items.map((x) => x.id) });
    else if (s.pending.kind === 'chooseTargets' && groups.length > 0) s = answer(s, { kind: 'chooseTargets', targets: groups.shift()! });
    else if (s.pending.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (s.pending as unknown as { options: ObjectId[]; min: number }).options.slice(0, (s.pending as unknown as { min: number }).min) });
    else if (queue.length > 0) s = answer(s, queue.shift()!);
    else break;
  }
  return s;
}
function drain(s0: GameState, opts: Opts = {}): GameState {
  let s = s0;
  for (let guard = 0; s.pending?.kind === 'priority' && s.zones.stack.length > 0 && guard < 20; guard++) s = settle(pass(pass(s)), opts);
  return s;
}
const rejected = (s: GameState, f: (s: GameState) => GameState): boolean => { try { f(s); return false; } catch (e) { return /rejected|illegal|must choose/i.test(String(e)); } };
function toMain(s0: GameState, turn: number, who: string): GameState {
  let s = s0;
  for (let guard = 0; guard < 400 && !(s.turn.number === turn && s.turn.step === 'main1' && s.pending?.player === who); guard++) {
    if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] } as never);
    else if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (s.pending?.kind === 'priority') s = pass(s);
    else s = settle(s);
  }
  return s;
}
const damageOn = (s: GameState, id: ObjectId): number => s.objects[id]!.damage ?? 0;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

const BEAR = card('Test Bear', 'Creature — Bear', '', ['5', '5'], '{1}{G}');
const OX = card('Test Ox', 'Creature — Ox', '', ['2', '6'], '{3}{G}');
const ZAP = card('Test Zap', 'Instant', 'Test Zap deals 2 damage to target creature.');
const ZAPANY = card('Test Zap Any', 'Instant', 'Test Zap Any deals 2 damage to any target.');

describe('CR 115.7a, 115.9c: "{0}: Change the target of target spell or ability that targets only ~. The new target must be a creature." (eff.fxb.changeTarget + rid.edhm9.changeTarget.newTargetIsFilter)', () => {
  const WYVERN = card('Test Wyvern', 'Creature — Drake', 'Flying\n{0}: Change the target of target spell or ability that targets only this creature. The new target must be a creature.', ['2', '4']);
  const defs = [WYVERN, ZAP, ZAPANY, BEAR, OX];
  /** p2 casts `spell` at `at`; p1's Wyvern is on the battlefield with p1's Bear; p2 has an Ox. */
  function setup(spell: string, aim: (s: GameState) => TargetChoice[][]): { s: GameState; wyvern: ObjectId; bear: ObjectId; ox: ObjectId } {
    let s = scenario([], { p1: { battlefield: ['Test Wyvern', 'Test Bear'] }, p2: { hand: [spell], battlefield: ['Test Ox'] }, defs });
    const wyvern = find(s, 'Test Wyvern', 'battlefield', 'p1');
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    const ox = find(s, 'Test Ox', 'battlefield', 'p2');
    s = toMain(s, 2, 'p2');
    s = pass(settle(act(s, { type: 'cast', player: 'p2', card: find(s, spell, 'hand', 'p2') }), { targets: aim(s) }));
    return { s, wyvern, bear, ox };
  }
  it('is automated; a spell aimed at the Wyvern is redirected to the creature chosen, and the Wyvern is not hurt', () => {
    expect(automated(WYVERN)).toBe(true);
    const { s: s0, wyvern, bear, ox } = setup('Test Zap', (s) => [[obj(find(s, 'Test Wyvern', 'battlefield', 'p1'))]]);
    let s = settle(act(s0, { type: 'activate', player: 'p1', source: wyvern, ability: 'p:0:1' } as never), { targets: [[obj(s0.zones.stack[0]!)]] });
    s = drain(s, { targets: [[obj(bear)]] });
    expect(damageOn(s, wyvern)).toBe(0);
    expect(damageOn(s, bear)).toBe(2);
    expect(damageOn(s, ox)).toBe(0);
  });
  it('CR 115.7a: the new target is a creature other than the Wyvern: no player, and not the old target, is offered', () => {
    const { s: s0, wyvern, bear, ox } = setup('Test Zap Any', (s) => [[obj(find(s, 'Test Wyvern', 'battlefield', 'p1'))]]);
    let s = settle(act(s0, { type: 'activate', player: 'p1', source: wyvern, ability: 'p:0:1' } as never), { targets: [[obj(s0.zones.stack[0]!)]] });
    for (let guard = 0; s.pending?.kind === 'priority' && guard < 6; guard++) s = pass(s);
    expect(s.pending?.kind).toBe('chooseTargets');
    const asked = s.pending as unknown as { objects: ObjectId[]; players: string[] };
    expect(asked.players).toEqual([]);
    expect([...asked.objects].sort()).toEqual([bear, ox].sort());
    expect(asked.objects).not.toContain(wyvern);
    const before = [lifeOf(s, 'p1'), lifeOf(s, 'p2')];
    s = drain(settle(s, { targets: [[obj(ox)]] }));
    expect(damageOn(s, ox)).toBe(2);
    expect([lifeOf(s, 'p1'), lifeOf(s, 'p2')]).toEqual(before);
  });
  it("negative: a spell that targets another creature, or a player, is no legal target of the ability", () => {
    const aimed = setup('Test Zap', (s) => [[obj(find(s, 'Test Bear', 'battlefield', 'p1'))]]);
    expect(rejected(aimed.s, (x) => act(x, { type: 'activate', player: 'p1', source: aimed.wyvern, ability: 'p:0:1' } as never) && settle(act(x, { type: 'activate', player: 'p1', source: aimed.wyvern, ability: 'p:0:1' } as never), { targets: [[obj(x.zones.stack[0]!)]] }))).toBe(true);
    const atPlayer = setup('Test Zap Any', () => [[plr('p1')]]);
    expect(rejected(atPlayer.s, (x) => settle(act(x, { type: 'activate', player: 'p1', source: atPlayer.wyvern, ability: 'p:0:1' } as never), { targets: [[obj(x.zones.stack[0]!)]] }))).toBe(true);
  });
  it('CR 115.7a: with no other creature to aim at the target stays', () => {
    let s = scenario([], { p1: { battlefield: ['Test Wyvern'] }, p2: { hand: ['Test Zap'] }, defs });
    const wyvern = find(s, 'Test Wyvern', 'battlefield', 'p1');
    s = toMain(s, 2, 'p2');
    s = pass(settle(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Zap', 'hand', 'p2') }), { targets: [[obj(wyvern)]] }));
    s = drain(settle(act(s, { type: 'activate', player: 'p1', source: wyvern, ability: 'p:0:1' } as never), { targets: [[obj(s.zones.stack[0]!)]] }));
    expect(damageOn(s, wyvern)).toBe(2);
  });
});

describe('CR 115.1, 120.3, 614.1a, 615.1a: "Choose target creature. If a spell or ability that targets that creature would cause a source to deal damage to that creature this turn, prevent that damage." (eff.edhm9.choose.preventDamageFromSpellsTargetingIt)', () => {
  const SIL = card('Test Silhouette', 'Instant', 'Choose target creature. If a spell or ability that targets that creature would cause a source to deal damage to that creature this turn, prevent that damage.', undefined, '{0}', ['U']);
  const SWEEP = card('Test Sweep', 'Sorcery', 'Test Sweep deals 2 damage to each creature.');
  const PINGER = card('Test Pinger', 'Creature — Human', '{0}: Test Pinger deals 1 damage to target creature.', ['1', '1']);
  const defs = [SIL, ZAP, SWEEP, PINGER, BEAR, OX];
  /** p1 holds Silhouette and controls Test Bear; p2 holds `spell` and controls Test Ox and Test Pinger. p2 casts it aimed at `aim`, p1 responds with Silhouette on the Bear when `respond`. */
  function play(spell: string, aim: (s: GameState) => TargetChoice[][], respond: boolean): { s: GameState; bear: ObjectId; ox: ObjectId } {
    let s = scenario([], { p1: { hand: ['Test Silhouette'], battlefield: ['Test Bear'] }, p2: { hand: [spell], battlefield: ['Test Ox', 'Test Pinger'] }, defs });
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    const ox = find(s, 'Test Ox', 'battlefield', 'p2');
    s = toMain(s, 2, 'p2');
    s = pass(settle(act(s, { type: 'cast', player: 'p2', card: find(s, spell, 'hand', 'p2') }), { targets: aim(s) }));
    if (respond) s = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Silhouette', 'hand', 'p1') }), { targets: [[obj(bear)]] });
    return { s: drain(s), bear, ox };
  }
  it('is automated', () => expect(automated(SIL)).toBe(true));
  it('a spell that targets the chosen creature deals no damage to it; the same spell without the response does', () => {
    const aimBear = (s: GameState): TargetChoice[][] => [[obj(find(s, 'Test Bear', 'battlefield', 'p1'))]];
    const withShield = play('Test Zap', aimBear, true);
    expect(damageOn(withShield.s, withShield.bear)).toBe(0);
    const without = play('Test Zap', aimBear, false);
    expect(damageOn(without.s, without.bear)).toBe(2);
  });
  it('an ability that targets the chosen creature is prevented too', () => {
    let s = scenario([], { p1: { hand: ['Test Silhouette'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Pinger'] }, defs });
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    const pinger = find(s, 'Test Pinger', 'battlefield', 'p2');
    s = toMain(s, 2, 'p2');
    s = pass(settle(act(s, { type: 'activate', player: 'p2', source: pinger, ability: 'p:0:0' } as never), { targets: [[obj(bear)]] }));
    s = drain(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Silhouette', 'hand', 'p1') }), { targets: [[obj(bear)]] }));
    expect(damageOn(s, bear)).toBe(0);
    expect(s.zones.stack.length).toBe(0);
  });
  it('negative: a spell that deals damage to every creature without targeting the chosen one still hurts it; damage to another creature the spell targets is not stopped', () => {
    const sweep = play('Test Sweep', () => [], true);
    expect(damageOn(sweep.s, sweep.bear)).toBe(2);
    expect(damageOn(sweep.s, sweep.ox)).toBe(2);
    const other = play('Test Zap', (s) => [[obj(find(s, 'Test Ox', 'battlefield', 'p2'))]], true);
    expect(damageOn(other.s, other.ox)).toBe(2);
    expect(damageOn(other.s, other.bear)).toBe(0);
  });
  it('the effect ends with the turn: on the next turn a spell that targets the creature hurts it', () => {
    let s = scenario([], { p1: { hand: ['Test Silhouette'], battlefield: ['Test Bear'] }, p2: { hand: ['Test Zap'], battlefield: ['Test Ox'] }, defs });
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    s = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Silhouette', 'hand', 'p1') }), { targets: [[obj(bear)]] });
    s = drain(s);
    // the turn ends with the effect: on the next turn the Bear can be hurt by a spell that targets it
    s = toMain(s, 2, 'p2');
    s = drain(pass(settle(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Zap', 'hand', 'p2') }), { targets: [[obj(bear)]] })));
    expect(damageOn(s, bear)).toBe(2);
  });
});

describe('CR 701.3a-b, 303.4a, 608.2d: "When ~ enters, attach all Auras enchanting target permanent to another permanent with the same controller." (eff.edhm9.attach.allAuras.toAnotherSameController)', () => {
  const SPINNER = card('Test Spinner', 'Creature — Faerie Wizard', 'When this creature enters, attach all Auras enchanting target permanent to another permanent with the same controller.', ['1', '1']);
  const HALO = card('Test Halo', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.');
  const FLIGHT = card('Test Flight Mark', 'Enchantment — Aura', 'Enchant creature with flying\nEnchanted creature gets +1/+0.');
  const BIRD = card('Test Bird', 'Creature — Bird', 'Flying', ['1', '1']);
  const defs = [SPINNER, HALO, FLIGHT, BEAR, OX, BIRD];
  type Board = { s: GameState; bear: ObjectId; ox: ObjectId; mine: ObjectId; birds: ObjectId[]; halo: ObjectId; mark: ObjectId };
  /**
   * p2 controls Test Bear (carrying Test Halo), Test Ox and `birds` Test Birds; p1 controls Test Bear. With `onBird` both Auras sit on the first Bird (so Test Flight Mark is attached
   * legally) and that Bird is the target to take them from.
   */
  const setup = (opts: { birds?: number; onBird?: boolean } = {}): Board => {
    const n = opts.birds ?? 0;
    const s0 = scenario([], { p1: { hand: ['Test Spinner'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Bear', 'Test Ox', ...Array<string>(n).fill('Test Bird')] }, defs });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
    const ox = find(s0, 'Test Ox', 'battlefield', 'p2');
    const mine = find(s0, 'Test Bear', 'battlefield', 'p1');
    const birds = n > 0 ? s0.zones.battlefield.filter((id) => s0.objects[id]!.defId === 'Test Bird') : [];
    let halo = '';
    let mark = '';
    const host = opts.onBird === true ? birds[0]! : bear;
    const s = tweak(s0, (g) => {
      halo = put(g, 'p2', 'battlefield', 'Test Halo');
      g.objects[halo]!.attachedTo = host;
      if (opts.onBird === true) { mark = put(g, 'p2', 'battlefield', 'Test Flight Mark'); g.objects[mark]!.attachedTo = host; }
    });
    return { s, bear, ox, mine, birds, halo, mark };
  };
  /** p1 casts the Spinner aiming at `at`; every `chooseObjects` asked is answered with `pick` when it is among the options (else the first). */
  const run = (s: GameState, at: ObjectId, pick?: ObjectId): { t: GameState; offered: ObjectId[] } => {
    const offered: ObjectId[] = [];
    let t = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Spinner', 'hand', 'p1') }));
    let targeted = false;
    for (let i = 0; i < 40 && (t.zones.stack.length > 0 || t.pending?.kind !== 'priority'); i++) {
      const p = t.pending as unknown as { kind: string; options?: ObjectId[]; min?: number };
      if (p.kind === 'priority') t = pass(t);
      else if (p.kind === 'chooseTargets') { t = answer(t, { kind: 'chooseTargets', targets: [obj(at)] }); targeted = true; }
      else if (p.kind === 'chooseObjects') { offered.push(...(p.options ?? [])); t = answer(t, { kind: 'chooseObjects', ids: pick !== undefined && (p.options ?? []).includes(pick) ? [pick] : (p.options ?? []).slice(0, p.min ?? 1) } as never); }
      else t = settle(t);
    }
    expect(targeted).toBe(true);
    return { t, offered };
  };
  it('is automated', () => expect(automated(SPINNER)).toBe(true));
  it('every Aura on the target moves to the permanent its controller has (not the target; not the other player\'s Bear, which would be asked about if it were in the pool)', () => {
    const { s, bear, ox, halo } = setup();
    const { t, offered } = run(s, bear);
    expect(offered).toEqual([]); // the pool is only Test Ox: p1's Test Bear has another controller and the target is excluded, so nothing is asked
    expect(t.objects[halo]!.attachedTo).toBe(ox);
  });
  it('the permanent chosen must be one every one of the Auras could enchant: an Aura that needs flying leaves only the flyers, and the player picks among them', () => {
    const { s, ox, birds, halo, mark } = setup({ birds: 3, onBird: true });
    const { t, offered } = run(s, birds[0]!, birds[2]);
    expect([...offered].sort()).toEqual([birds[1]!, birds[2]!].sort());
    expect(offered).not.toContain(ox);
    expect(t.objects[halo]!.attachedTo).toBe(birds[2]);
    expect(t.objects[mark]!.attachedTo).toBe(birds[2]);
  });
  it('negative: with no permanent every Aura could enchant, they all stay where they are', () => {
    const { s, ox, birds, halo, mark } = setup({ birds: 1, onBird: true });
    const { t, offered } = run(s, birds[0]!);
    expect(offered).toEqual([]);
    expect(t.objects[halo]!.attachedTo).toBe(birds[0]);
    expect(t.objects[mark]!.attachedTo).toBe(birds[0]);
    expect(ox).toBeDefined();
  });
  it('negative: a target with no Auras is a legal target and nothing moves; an Aura on another permanent is not taken', () => {
    const { s, bear, ox, halo } = setup();
    const { t } = run(s, ox);
    expect(t.objects[halo]!.attachedTo).toBe(bear);
  });
  it('the Auras keep their controllers and the attachment is a move: the receiver is enchanted once per Aura', () => {
    const { s, bear, ox, halo } = setup();
    const { t } = run(s, bear);
    expect(Object.values(t.objects).filter((o) => o.attachedTo === ox).map((o) => o.id)).toEqual([halo]);
    expect(t.objects[halo]!.controller).toBe('p2');
  });
});
