/**
 * edh-g-13 (Commander group B/D, part 13): "When enchanted creature dies, you may return this card from your graveyard to the battlefield attached to a creature that shares a
 * creature type with that creature." played through the engine with synthetic cards (invented names and wordings, design 6.10). CR cites from memory (unverified): CR 303.4f-g
 * (an Aura put onto the battlefield attached to an object chosen by its controller), 205.3m (creature types), 400.7, 603.10a. No Scryfall ruling exists for the card.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type TargetChoice } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const chars = (s: GameState, id: ObjectId) => getChars(s, id)!;
const target = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const onBf = (s: GameState, name: string, controller: 'p1' | 'p2'): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === controller && chars(s, id).name === name);
const inYard = (s: GameState, name: string, who: 'p1' | 'p2'): ObjectId[] => s.zones.graveyard[who]!.filter((id) => chars(s, id).name === name);
const names = (s: GameState, ids: readonly ObjectId[]): string[] => ids.map((id) => chars(s, id).name);

/** Answer decisions until a player has priority; `host` is the creature (by name) chosen when asked, `seen` collects the names offered. */
function drive(s0: GameState, o: { yes?: boolean; host?: string; targets?: TargetChoice[][]; seen?: string[][] } = {}): GameState {
  let s = s0;
  const tq = [...(o.targets ?? [])];
  for (let guard = 0; guard < 60 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending as unknown as { kind: string; options?: ObjectId[]; min?: number; max?: number };
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: o.yes ?? true });
    else if (p.kind === 'chooseObjects') {
      o.seen?.push(names(s, p.options ?? []));
      const pick = o.host === undefined ? (p.options ?? []).slice(0, 1) : (p.options ?? []).filter((id) => chars(s, id).name === o.host).slice(0, 1);
      s = answer(s, { kind: 'chooseObjects', ids: pick });
    } else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: (s.pending as unknown as { items: { id: string }[] }).items.map((i) => i.id) });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: tq.shift() ?? [] });
    else throw new Error(`unexpected decision ${JSON.stringify(s.pending)}`);
  }
  return s;
}
function resolveAll(s0: GameState, o: Parameters<typeof drive>[1] = {}): GameState {
  let s = drive(s0, o);
  for (let guard = 0; guard < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) s = s.pending?.kind === 'priority' ? pass(s) : drive(s, o);
  return s;
}
function castAndResolve(s0: GameState, name: string, o: Parameters<typeof drive>[1] = {}): GameState {
  s0.players[0]!.manaPool.push({ type: 'C' } as never, { type: 'C' } as never);
  return resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') }), o);
}

const REINS = card('Test Vine Halter', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +2/+2.\nWhen enchanted creature dies, you may return this card from your graveyard to the battlefield attached to a creature that shares a creature type with that creature.', { cost: '{1}' });
const SMITE = card('Test Smite Spell', 'Instant', 'Destroy target creature.', { cost: '{1}' });
const WARRIOR = card('Test Elf Warrior', 'Creature — Elf Warrior', '', { pt: ['2', '2'] });
const DRUID = card('Test Elf Druid', 'Creature — Elf Druid', '', { pt: ['1', '1'] });
const GOBLIN = card('Test Goblin', 'Creature — Goblin', '', { pt: ['1', '1'] });
const CHANGELING = card('Test Shapeshifter', 'Creature — Shapeshifter', 'Changeling', { pt: ['1', '1'] });
const defs = [REINS, SMITE, WARRIOR, DRUID, GOBLIN, CHANGELING];

/** p1's Warrior enchanted by the Aura, the other creatures as given, two Smites in hand. */
const setup = (p1: string[], p2: string[] = []): { s: GameState; warrior: ObjectId } => {
  const s0 = scenario([], { p1: { battlefield: ['Test Elf Warrior', ...p1], hand: ['Test Vine Halter', 'Test Smite Spell', 'Test Smite Spell'] }, p2: { battlefield: p2 }, defs });
  const warrior = find(s0, 'Test Elf Warrior', 'battlefield', 'p1');
  return { s: castAndResolve(s0, 'Test Vine Halter', { targets: [[target(warrior)]] }), warrior };
};

describe('edh-g-13: Aura returns from the graveyard attached to a creature that shares a creature type with the one that died (CR 303.4f-g, 205.3m)', () => {
  it('the card compiles fully automated', () => expect(REINS.automation.level).toBe('full'));
  it('only creatures sharing a creature type with the dead creature are offered, and the Aura comes back attached to the chosen one', () => {
    const { s: s0, warrior } = setup(['Test Elf Druid', 'Test Goblin']);
    const seen: string[][] = [];
    const r = castAndResolve(s0, 'Test Smite Spell', { targets: [[target(warrior)]], seen });
    expect(seen).toEqual([]); // one legal host: no choice is asked (the Goblin shares no type; the dead Warrior is gone)
    const aura = onBf(r, 'Test Vine Halter', 'p1');
    expect(aura).toHaveLength(1);
    expect(r.objects[aura[0]!]!.attachedTo).toBe(onBf(r, 'Test Elf Druid', 'p1')[0]);
    expect(chars(r, onBf(r, 'Test Elf Druid', 'p1')[0]!).power).toBe('3');
    expect(inYard(r, 'Test Vine Halter', 'p1')).toHaveLength(0);
  });
  it('with several legal hosts the controller chooses among exactly those that share a type (the Goblin is not offered)', () => {
    const { s: s0, warrior } = setup(['Test Elf Druid', 'Test Shapeshifter', 'Test Goblin']);
    const seen: string[][] = [];
    const r = castAndResolve(s0, 'Test Smite Spell', { targets: [[target(warrior)]], seen, host: 'Test Shapeshifter' });
    expect(seen).toHaveLength(1);
    expect([...seen[0]!].sort()).toEqual(['Test Elf Druid', 'Test Shapeshifter']);
    expect(r.objects[onBf(r, 'Test Vine Halter', 'p1')[0]!]!.attachedTo).toBe(onBf(r, 'Test Shapeshifter', 'p1')[0]);
  });
  it('an opponent\'s creature that shares a type can be the host (any creature on the battlefield)', () => {
    const { s: s0, warrior } = setup(['Test Goblin'], ['Test Elf Druid']);
    const r = castAndResolve(s0, 'Test Smite Spell', { targets: [[target(warrior)]] });
    const aura = onBf(r, 'Test Vine Halter', 'p1');
    expect(aura).toHaveLength(1);
    expect(r.objects[aura[0]!]!.attachedTo).toBe(onBf(r, 'Test Elf Druid', 'p2')[0]);
  });
  it('a changeling shares a type with every creature type (CR 702.73a)', () => {
    const { s: s0, warrior } = setup(['Test Shapeshifter', 'Test Goblin']);
    const seen: string[][] = [];
    const r = castAndResolve(s0, 'Test Smite Spell', { targets: [[target(warrior)]], seen });
    expect(seen).toEqual([]);
    expect(onBf(r, 'Test Vine Halter', 'p1')).toHaveLength(1);
  });
  it('negative: no creature shares a type, so the Aura stays in the graveyard', () => {
    const { s: s0, warrior } = setup(['Test Goblin']);
    const r = castAndResolve(s0, 'Test Smite Spell', { targets: [[target(warrior)]] });
    expect(onBf(r, 'Test Vine Halter', 'p1')).toHaveLength(0);
    expect(inYard(r, 'Test Vine Halter', 'p1')).toHaveLength(1);
  });
  it('negative: the controller may decline ("you may"), and the Aura stays in the graveyard', () => {
    const { s: s0, warrior } = setup(['Test Elf Druid']);
    const r = castAndResolve(s0, 'Test Smite Spell', { targets: [[target(warrior)]], yes: false });
    expect(onBf(r, 'Test Vine Halter', 'p1')).toHaveLength(0);
    expect(inYard(r, 'Test Vine Halter', 'p1')).toHaveLength(1);
  });
  it('negative: another creature dying (not the enchanted one) does not return the Aura', () => {
    const { s: s0 } = setup(['Test Elf Druid']);
    const druid = onBf(s0, 'Test Elf Druid', 'p1')[0]!;
    const r = castAndResolve(s0, 'Test Smite Spell', { targets: [[target(druid)]] });
    expect(onBf(r, 'Test Elf Druid', 'p1')).toHaveLength(0);
    expect(onBf(r, 'Test Vine Halter', 'p1')).toHaveLength(1); // still on the Warrior
    expect(r.objects[onBf(r, 'Test Vine Halter', 'p1')[0]!]!.attachedTo).toBe(onBf(r, 'Test Elf Warrior', 'p1')[0]);
  });
});
