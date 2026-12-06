/**
 * A total cost that reads the chosen targets (Urgent Necropsy: "collect evidence X, where X is the total mana value of the permanents this spell targets"):
 * every legal target is still offered (CR 601.2c), and the answer that makes the total cost impossible to pay is refused at once, naming the cost
 * (CR 601.2f, 601.2h, 701.59a), so the player can change that answer instead of being stuck on a later one.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, type GameState } from '../../src/index';
import { act, answer, find, legal, pass, pool, scenario } from '../m3/scenario';
import { declareAttackers, toDeclareAttackers } from '../m4/helpers';

const cards = ['Urgent Necropsy', 'Island', 'Swamp', 'Forest', 'Darksteel Colossus', 'Grizzly Bears'];
const start = (): GameState => scenario(cards, {
  p1: { hand: ['Urgent Necropsy'], battlefield: ['Swamp', 'Forest', 'Island', 'Island'], graveyard: ['Grizzly Bears'] },
  p2: { battlefield: ['Darksteel Colossus', 'Grizzly Bears'] },
});
const targetsPrompt = (s: GameState): { id: string; prompt: string; objects: string[] } => s.pending as unknown as { id: string; prompt: string; objects: string[] };

describe('Urgent Necropsy: targets whose total mana value cannot be collected', () => {
  it('offers Darksteel Colossus, refuses it at the artifact answer with the reason, and casts with Grizzly Bears', () => {
    const s0 = start();
    const colossus = find(s0, 'Darksteel Colossus', 'battlefield');
    const bears = find(s0, 'Grizzly Bears', 'battlefield', 'p2');
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Urgent Necropsy', 'hand') });
    // the order of the groups: walk to the first prompt that offers Colossus (the artifact group)
    expect(s.pending?.kind).toBe('chooseTargets');
    const first = targetsPrompt(s);
    expect(first.objects).toContain(colossus); // still a legal target (CR 601.2c)
    const r = applyAction(s, { type: 'answer', player: 'p1', decisionId: first.id, answer: { kind: 'chooseTargets', targets: [{ kind: 'object', id: colossus }] } });
    expect(r.error?.message).toMatch(/Collect evidence 11/);
    expect(r.error?.message).toMatch(/Darksteel Colossus/);
    expect(r.error?.message).toBe("With Darksteel Colossus targeted, the total cost of Urgent Necropsy can't be paid. You don't have enough permanents or cards to pay: Collect evidence 11. Choose fewer or other targets.");
    // still on the same prompt
    expect(r.state.pending?.id).toBe(first.id);
    // the artifact group with no target, then Grizzly Bears: evidence 2 from the Bears in the graveyard
    s = answer(s, { kind: 'chooseTargets', targets: [] });
    expect(s.pending?.kind).toBe('chooseTargets');
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] });
    while (s.pending && s.pending.kind !== 'priority' && s.pending.kind !== 'payCost') {
      const p = s.pending as unknown as { kind: string; options?: { id: string }[]; min?: number; objects?: string[] };
      if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.objects!.slice(0, Math.max(1, p.min ?? 1)) });
      else break;
    }
    if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    expect(s.zones.stack.length).toBe(1);
  }, 30000);
});

// Nyxbloom Ancient or Mana Reflection with Damping Sphere (CR 616.1; Damping Sphere ruling 2022-12-08: "choose one to apply. After that, determine if any
// others are applicable"): only an effect that applies to the event as it is can be chosen. A Forest tapped for one {G} is not "tapped for two or more mana",
// so only the multiplier can be applied first, and the Sphere then applies to the mana it makes: {C}. A land tapped for two mana meets both; the Sphere first
// gives the most mana ({C}{C}{C} with Nyxbloom, {C}{C} with Mana Reflection), and that order is taken.
const tapLand = (land: string, cards: string[]): GameState => {
  const all = [...cards, land];
  const s = scenario(all, { p1: { battlefield: all } });
  const a = legal(s, 'p1', 'activate').find((x: { label: string }) => x.label.startsWith(land))!;
  return act(s, a.action);
};
describe('Damping Sphere with a mana multiplier: only an applicable replacement can be chosen first', () => {
  it('Forest with Nyxbloom Ancient: {C}; with Mana Reflection: {C}', () => {
    expect(pool(tapLand('Forest', ['Nyxbloom Ancient', 'Damping Sphere']), 'p1')).toBe('C');
    expect(pool(tapLand('Forest', ['Mana Reflection', 'Damping Sphere']), 'p1')).toBe('C');
  }, 30000);
  it('City of Traitors (two mana) with Nyxbloom Ancient: {C}{C}{C}; with Mana Reflection: {C}{C}', () => {
    expect(pool(tapLand('City of Traitors', ['Nyxbloom Ancient', 'Damping Sphere']), 'p1')).toBe('CCC');
    expect(pool(tapLand('City of Traitors', ['Mana Reflection', 'Damping Sphere']), 'p1')).toBe('CC');
  }, 30000);
});

// Two Healing Salve shields ("Prevent the next 3 damage that would be dealt to any target this turn") on a player and Fog, then two 2-power attackers: the
// affected player first chooses which effect applies (CR 616.1); the CR 615.7 question of how much a Salve prevents of damage dealt at the same time comes only
// when that Salve is the one applied. Fog first: nothing about the Salves is asked, and both stay for later damage.
type Asked = { kind: string; prompt: string; options?: { id: string; label: string }[] };
function salvesAndFog(pick: (labels: string[], nth: number) => RegExp, numbers: number[] = []): { s: GameState; asked: Asked[] } {
  const s0 = scenario(['Grizzly Bears', 'Healing Salve', 'Fog', 'Plains', 'Forest'], {
    p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] },
    p2: { hand: ['Healing Salve', 'Healing Salve', 'Fog'], battlefield: ['Plains', 'Plains', 'Forest'] },
  });
  const asked: Asked[] = [];
  let s = pass(s0); // p2 gets priority in p1's first main phase
  let orders = 0;
  const answerAll = (t: GameState): GameState => {
    for (let k = 0; k < 40 && t.pending && t.pending.kind !== 'priority' && t.pending.kind !== 'declareAttackers'; k++) {
      const d = t.pending as unknown as { kind: string; prompt: string; options?: { id: string; label: string }[]; min?: number; max?: number; players?: string[] };
      if (d.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseMode' || (d.kind === 'chooseOption' && d.options!.some((o) => /Prevent/.test(o.label)))) {
        const o = d.options!.find((x) => /Prevent/.test(x.label))!;
        t = answer(t, d.kind === 'chooseMode' ? ({ kind: 'chooseMode', ids: [o.id] } as never) : { kind: 'chooseOption', ids: [o.id] });
      } else if (d.kind === 'chooseTargets') t = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      else if (d.kind === 'chooseReplacement') {
        asked.push({ kind: d.kind, prompt: d.prompt, options: d.options });
        const re = pick(d.options!.map((o) => o.label), orders++);
        t = answer(t, { kind: 'chooseReplacement', id: d.options!.find((o) => re.test(o.label))!.id } as never);
      } else if (d.kind === 'chooseNumber') {
        asked.push({ kind: d.kind, prompt: d.prompt });
        t = answer(t, { kind: 'chooseNumber', n: numbers.shift() ?? d.max! });
      } else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    return t;
  };
  for (const card of ['Healing Salve', 'Healing Salve', 'Fog']) {
    s = answerAll(act(s, { type: 'cast', player: 'p2', card: find(s, card, 'hand', 'p2') }));
    s = answerAll(pass(s)); // p1 passes
    s = answerAll(pass(s)); // p2 passes: it resolves; p1 has priority
    if (s.pending?.player !== 'p2') s = pass(s);
  }
  if (s.pending?.player === 'p2') s = pass(s);
  s = toDeclareAttackers(s);
  const bears = s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Grizzly Bears');
  s = declareAttackers(s, bears.map((id) => [id, 'p2']));
  for (let k = 0; k < 40 && s.turn.step !== 'endCombat' && s.turn.step !== 'main2'; k++) {
    s = answerAll(s);
    if (s.pending?.kind === 'priority') s = pass(s);
  }
  return { s, asked };
}
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const shieldsLeft = (s: GameState): number => s.continuousEffects.filter((r) => r.sourceName === 'Healing Salve' || (r as { usesLeft?: number }).usesLeft !== undefined).length;
describe('Healing Salve shields with Fog on simultaneous combat damage (CR 616.1 before CR 615.7)', () => {
  it('Fog chosen first: the order question comes first, no amount is asked, no damage, both Salves stay', () => {
    const { s, asked } = salvesAndFog(() => /Fog/);
    expect(asked[0]?.kind).toBe('chooseReplacement');
    expect(asked.filter((a) => a.kind === 'chooseNumber')).toEqual([]);
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(shieldsLeft(s)).toBeGreaterThanOrEqual(2);
  }, 60000);
  it('a Salve chosen first for the first Bears: the amount question follows the order question, and nothing is wasted', () => {
    const { s, asked } = salvesAndFog((_l, n) => (n === 0 ? /Healing Salve/ : /Fog/), [1]);
    expect(asked[0]?.kind).toBe('chooseReplacement');
    const num = asked.find((a) => a.kind === 'chooseNumber');
    expect(num?.prompt).toBe('Healing Salve can prevent 3 of the 4 damage being dealt to Bob at the same time. How much of the 2 damage from Grizzly Bears does it prevent?');
    expect(asked.indexOf(num!)).toBeGreaterThan(0);
    expect(lifeOf(s, 'p2')).toBe(20);
  }, 60000);
});

// Master Warcraft (CR 508.1b, 724.1): another player chooses only which creatures attack; the defenders of that answer are placeholders. A group that some
// assignment makes legal is accepted even when the placeholders break a limit ("No more than two creatures can attack you each combat."), and the active
// player then chooses what each attacks; a group no assignment makes legal is still refused.
import { compileCard, type CardDef, type DeclareAttackersDecision, type OracleCard } from '../../src/index';
import { findAll, mpScenario, passUntil } from '../m12/rules/helpers';
const crawl: CardDef = compileCard({ layout: 'normal', name: 'Crawl Test Space', mana_cost: '{3}', type_line: 'Artifact', colors: [], oracle_text: 'No more than two creatures can attack you each combat.' } as OracleCard);
const warcraft = (bears: number): GameState => {
  let s = mpScenario({ players: 3, cards: ['Grizzly Bears'], defs: [crawl], zones: { p1: { battlefield: Array(bears).fill('Grizzly Bears') }, p2: { battlefield: ['Crawl Test Space'] }, p3: { battlefield: ['Crawl Test Space'] } } });
  s = { ...s, turn: { ...s.turn, attacksBy: 'p2' } };
  return passUntil(s, (x) => x.pending?.kind === 'declareAttackers', 'the attack');
};
describe('Master Warcraft: the chooser of the group gives placeholder defenders', () => {
  it('three Bears all sent at Player 2 (two may attack each player): accepted; Alice then picks two at one player and one at the other', () => {
    const s = warcraft(3);
    const d = s.pending as DeclareAttackersDecision;
    expect(d.groupOnly).toBe(true);
    const bears = findAll(s, 'Grizzly Bears', 'battlefield', 'p1');
    const t = answer(s, { kind: 'declareAttackers', attacks: bears.map((id) => ({ attacker: id, defender: 'p2' })) });
    const next = t.pending as DeclareAttackersDecision;
    expect(next.kind).toBe('declareAttackers');
    expect(next.allAttack).toBe(true);
    expect(next.groupOnly).toBeUndefined();
    const r = applyAction(t, { type: 'answer', player: 'p1', decisionId: next.id, answer: { kind: 'declareAttackers', attacks: bears.map((id) => ({ attacker: id, defender: 'p2' })) } });
    expect(r.error).toBeDefined(); // three at one Crawl Test Space player: refused
    const u = answer(t, { kind: 'declareAttackers', attacks: bears.map((id, i) => ({ attacker: id, defender: i < 2 ? 'p2' : 'p3' })) });
    expect(u.combat?.attackers.length).toBe(3);
  }, 30000);
  it('five Bears (at most four can attack): refused', () => {
    const s = warcraft(5);
    const bears = findAll(s, 'Grizzly Bears', 'battlefield', 'p1');
    const r = applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'declareAttackers', attacks: bears.map((id) => ({ attacker: id, defender: 'p2' })) } });
    expect(r.error?.message).toMatch(/two/);
  }, 30000);
});

// A shield that prevents X of the damage ONE source deals (Cover of Winter style, divided among that source's simultaneous events, CR 615.7): each source
// keeps its own amount when the division is asked as the shield applies.
import { toDeclareBlockers } from '../m4/helpers';
import { card } from '../cloud/cmd3/helpers';
describe('a per-source shield and two trampling sources', () => {
  it('each 4/4 trampler blocked by a 0/2 wall: 2 of each source is prevented, both walls live', () => {
    const DEFS = [
      card('Test Cover', 'Enchantment', 'If a creature would deal combat damage to you and/or one or more creatures you control, prevent X of that damage, where X is the number of age counters on this enchantment.'),
      card('Test Trampler', 'Creature — Beast', 'Trample', ['4', '4']), card('Test Stomper', 'Creature — Beast', 'Trample', ['4', '4']),
      card('Test Wall', 'Creature — Wall', '', ['0', '2']), card('Test Wall Two', 'Creature — Wall', '', ['0', '2']),
    ];
    const s0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Trampler', 'Test Stomper'] }, p2: { battlefield: [{ name: 'Test Cover', counters: { age: 2 } }, 'Test Wall', 'Test Wall Two'] } });
    const id = (n: string, p: 'p1' | 'p2'): string => find(s0, n, 'battlefield', p);
    let s = toDeclareBlockers(declareAttackers(toDeclareAttackers(s0), [[id('Test Trampler', 'p1')], [id('Test Stomper', 'p1')]]));
    s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: id('Test Wall', 'p2'), attacker: id('Test Trampler', 'p1') }, { blocker: id('Test Wall Two', 'p2'), attacker: id('Test Stomper', 'p1') }] });
    for (let i = 0; i < 200 && s.pending && !(s.turn.step === 'endCombat' && s.pending.kind === 'priority'); i++) {
      const p = s.pending as unknown as { kind: string; max: number; amount: number; recipients: { id: string }[]; items: { id: string }[] };
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.max });
      else if (p.kind === 'assignDamage') s = answer(s, { kind: 'assignDamage', amounts: p.recipients.map((x, k) => ({ id: x.id, amount: k === 0 ? 2 : p.amount - 2 })) });
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
      else throw new Error(`unexpected ${p.kind}`);
    }
    expect(s.zones.battlefield).toEqual(expect.arrayContaining([id('Test Wall', 'p2'), id('Test Wall Two', 'p2')]));
    expect(lifeOf(s, 'p2')).toBe(16);
  }, 30000);
});
