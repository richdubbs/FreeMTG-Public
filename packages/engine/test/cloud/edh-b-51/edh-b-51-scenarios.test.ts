/**
 * edh-b-51 (Commander group B, part 2, 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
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
void powerOf; void mine; void settleTop; void onBf; void dmg; void advanceTo; void declareAttackers; void lifeOf; void passUntil; void toDeclareAttackers;

// ---- Arcanum Wings (aura swap) -----------------------------------------------------------------------------------------------------------------------------------
// Ruling 2007-05-01: "If on resolution, half the exchange can't be completed (such as if the only Aura in your hand can't enchant the permanent), nothing happens."
// CR 702.65a: "Aura swap [cost]" means "[Cost]: You may exchange this permanent with an Aura card in your hand."; 702.65b: if either half can't be completed, no effect.

const WINGS = card('Test Wings', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature has flying.\nAura swap {1}', { colors: ['U'] });
const SHIELD = card('Test Swap Shield', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +0/+3.', { cost: '{5}' });
const GROVE = card('Test Swap Grove', 'Enchantment — Aura', 'Enchant land\nEnchanted land has "{T}: Add {G}."', { cost: '{5}' });
const S_OGRE = card('Test Swap Ogre', 'Creature — Ogre', '', { cost: '{2}', pt: ['3', '3'] });
const S_RELIC = card('Test Swap Relic', 'Artifact', '');

describe('CR 702.65a-b: "Aura swap {1}" ({1}: You may exchange this Aura with an Aura card in your hand.)', () => {
  const defs = [WINGS, SHIELD, GROVE, S_OGRE, S_RELIC];
  /** The Wings on p1's Ogre, the given cards in hand, one untapped land. */
  const start = (hand: string[]): GameState => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Wings', ...hand], battlefield: ['Test Swap Ogre', 'Plains'] } } });
    return castFree(s0, 'Test Wings', { targets: [[find(s0, 'Test Swap Ogre', 'battlefield')]] });
  };
  const swap = (s: GameState, pick: (options: ObjectId[]) => ObjectId[]): { s: GameState; offered: ObjectId[] } => {
    const wings = find(s, 'Test Wings', 'battlefield');
    const a = legalActions(s, 'p1').map((x) => x.action as { type: string; source?: ObjectId; ability?: string }).find((x) => x.type === 'activate' && x.source === wings);
    expect(a).toBeDefined();
    let offered: ObjectId[] = [];
    const t = settle(act(s, { type: 'activate', player: 'p1', source: wings, ability: a!.ability } as never), { objects: [(o) => { offered = o; return pick(o); }] });
    return { s: t, offered };
  };
  const names = (s: GameState, ids: readonly ObjectId[]): string[] => ids.map((id) => s.defs[s.objects[id]!.defId]!.name).filter((n) => n !== 'Plains').sort();
  it('is automated', () => expect(full(WINGS)).toBe(true));
  it('the Aura card from your hand enters attached to the same creature (not cast: its cost {5} is not paid) and the Wings go to your hand', () => {
    const s0 = start(['Test Swap Shield', 'Test Swap Relic']);
    const ogre = find(s0, 'Test Swap Ogre', 'battlefield');
    expect(s0.objects[find(s0, 'Test Wings', 'battlefield')]!.attachedTo).toBe(ogre);
    const { s, offered } = swap(s0, (o) => o.slice(0, 1));
    expect(names(s0, offered)).toEqual(['Test Swap Shield']); // only Aura cards are offered
    expect(s.objects[find(s, 'Test Swap Shield', 'battlefield')]!.attachedTo).toBe(ogre);
    expect(names(s, s.zones.hand.p1!)).toEqual(['Test Swap Relic', 'Test Wings']);
    expect(Number(getChars(s, ogre).toughness)).toBe(6);
    expect(mine(s, 'Plains', 'p1').every((id) => s.objects[id]!.tapped)).toBe(true); // {1} was paid
  });
  it('"you may": choosing no card changes nothing (the negative case)', () => {
    const s0 = start(['Test Swap Shield']);
    const { s } = swap(s0, () => []);
    expect(findAll(s, 'Test Wings', 'battlefield').length).toBe(1);
    expect(names(s, s.zones.hand.p1!)).toEqual(['Test Swap Shield']);
  });
  it('ruling: the only Aura in your hand cannot enchant the creature: nothing happens, the Wings stay', () => {
    const s0 = start(['Test Swap Grove']);
    const ogre = find(s0, 'Test Swap Ogre', 'battlefield');
    const { s } = swap(s0, (o) => o.slice(0, 1));
    expect(s.objects[find(s, 'Test Wings', 'battlefield')]!.attachedTo).toBe(ogre);
    expect(names(s, s.zones.hand.p1!)).toEqual(['Test Swap Grove']);
    expect(findAll(s, 'Test Swap Grove', 'battlefield').length).toBe(0);
  });
  it('CR 702.65b (review): the Wings destroyed or returned to hand in response: nothing is exchanged, the Aura card stays in your hand', () => {
    const SMASH = card('Test Swap Smash', 'Instant', 'Destroy target enchantment.');
    const LIFT = card('Test Swap Lift', 'Instant', 'Return target enchantment to its owner\'s hand.');
    for (const answer of ['Test Swap Smash', 'Test Swap Lift']) {
      const s0 = mpScenario({ players: 4, defs: [...defs, SMASH, LIFT], zones: { p1: { hand: ['Test Wings', 'Test Swap Shield', answer], battlefield: ['Test Swap Ogre', 'Plains'] } } });
      const s1 = castFree(s0, 'Test Wings', { targets: [[find(s0, 'Test Swap Ogre', 'battlefield')]] });
      const wings = find(s1, 'Test Wings', 'battlefield');
      const a = legalActions(s1, 'p1').map((x) => x.action as { type: string; source?: ObjectId; ability?: string }).find((x) => x.type === 'activate' && x.source === wings)!;
      const s2 = drive(act(s1, { type: 'activate', player: 'p1', source: wings, ability: a.ability } as never), {});
      const s3 = settle(act(s2, { type: 'cast', player: 'p1', card: find(s2, answer, 'hand', 'p1') }), { targets: [[wings]], objects: [(o) => o.slice(0, 1)] });
      expect(findAll(s3, 'Test Swap Shield', 'battlefield').length, answer).toBe(0);
      expect(findAll(s3, 'Test Wings', 'battlefield').length, answer).toBe(0);
      expect(names(s3, s3.zones.hand.p1!).includes('Test Swap Shield'), answer).toBe(true);
    }
  });
  it('with no Aura card in hand nothing is offered and nothing happens', () => {
    const s0 = start(['Test Swap Relic']);
    const { s, offered } = swap(s0, (o) => o.slice(0, 1));
    expect(offered).toEqual([]);
    expect(findAll(s, 'Test Wings', 'battlefield').length).toBe(1);
  });
});
