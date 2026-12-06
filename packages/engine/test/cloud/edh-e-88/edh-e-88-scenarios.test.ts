/**
 * edh-e-88 (Commander group E, third pass over the edh-e-62 leftover): the round's readings played through the engine with synthetic cards compiled by the game's default
 * compiler (invented names and wordings, design 6.10), in four-player games. Each test is named after the rule it checks, with its negative cases.
 *
 *   CR 707.2, 707.9b, 205.1a, 205.3d, 603.10a, 400.7   Myrkul, Lord of Bones ("exile it. If you do, create a token that's a copy of that card, except it's an enchantment and loses all other card types")
 *   CR 707.12, 122.1, 608.2g                          Zethi, Arcane Blademaster ("copy each exiled card you own with a kick counter on it. You may cast the copies.")
 *   CR 707.2, 608.2h, 400.7, 111.1                    Supplant Form ("Return target creature to its owner's hand. You create a token that's a copy of that creature.")
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { getChars } from '../../../src/rules/characteristics';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[]; loyalty?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}), ...(opts.loyalty ? { loyalty: opts.loyalty } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

// ---- shared driver ---------------------------------------------------------------------------------------------------------------------------------------------------
interface Script { labels?: string[]; attackers?: ObjectId[]; defender?: PlayerId; yes?: boolean[]; objects?: (ObjectId[] | ((options: ObjectId[], s: GameState) => ObjectId[]))[]; targets?: TargetChoice[][]; numbers?: number[]; options?: string[][]; seen?: { kind: string; player: PlayerId; options?: ObjectId[] }[] }
function drive(s0: GameState, script: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 100 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    script.seen?.push({ kind: p.kind, player: p.player, ...(p.kind === 'chooseObjects' ? { options: [...p.options] } : {}) });
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'chooseObjects') { const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: typeof pick === 'function' ? pick(p.options, s) : pick ?? p.options.slice(0, p.min) }); }
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] });
    else if (p.kind === 'chooseOption' && script.labels !== undefined && script.labels.length > 0) { const want = script.labels.shift()!; const o = p.options.find((x) => x.label === want); if (!o) throw new Error(`no option ${want}: ${p.options.map((x) => x.label).join('/')}`); s = answer(s, { kind: 'chooseOption', ids: [o.id] }); }
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: script.options?.shift() ?? p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'declareAttackers') { const at = script.attackers ?? []; script.attackers = []; s = answer(s, { kind: 'declareAttackers', attacks: at.map((attacker) => ({ attacker, defender: script.defender ?? ('p2' as const) })) }); }
    else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: script.numbers?.shift() ?? p.min });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
function settle(s0: GameState, script: Script = {}): GameState {
  let s = drive(s0, script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 60; guard++) s = drive(act(s, { type: 'pass', player: s.pending.player }), script);
  return s;
}
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id } as TargetChoice);
const cast = (s: GameState, name: string, script: Script = {}, player: PlayerId = 'p1'): GameState => settle(drive(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), script), script);
const activate = (s: GameState, source: ObjectId, script: Script = {}, player: PlayerId = 'p1'): GameState => {
  const a = legalActions(s, player).find((x) => x.action.type === 'activate' && x.action.source === source);
  if (!a) throw new Error(`no ability to activate on ${source}`);
  return settle(drive(act(s, a.action), script), script);
};
/** Every permanent on the battlefield has been under its controller's control since before the turn (no summoning sickness, CR 302.6). */
const settled = (s: GameState): void => { for (const id of s.zones.battlefield) s.objects[id]!.controlledSinceTurn = -1; };
const tokensOf = (s: GameState, p: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && s.objects[id]!.kind === 'token');
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;


const HERALD = card('Test Herald Ogre', 'Creature — Ogre Warrior', 'When this creature enters, you gain 2 life.', { cost: '{3}{R}', pt: ['4', '4'], colors: ['R'] });
const KILL = card('Test Smite', 'Instant', 'Destroy target creature.', { cost: '{0}' });

// ---- Myrkul ------------------------------------------------------------------------------------------------------------------------------------------------------------
const MYRKUL = card('Test Bone God', 'Legendary Creature — God', "Whenever another nontoken creature you control dies, you may exile it. If you do, create a token that's a copy of that card, except it's an enchantment and loses all other card types.", { cost: '{0}', pt: ['5', '5'], colors: ['B'] });
describe('CR 707.2, 707.9b, 205.1a, 205.3d: Myrkul, "you may exile it. If you do, create a token that\'s a copy of that card, except it\'s an enchantment and loses all other card types"', () => {
  it('is automated', () => expect(full(MYRKUL)).toBe(true));
  const setup = (): GameState => mpScenario({
    defs: [MYRKUL, HERALD, KILL],
    zones: { p1: { hand: ['Test Smite', 'Test Smite'], battlefield: ['Test Bone God', 'Test Herald Ogre'] }, p2: { battlefield: ['Test Herald Ogre'] }, p3: {}, p4: {} },
    setup: settled,
  });
  const inZone = (s: GameState, zone: 'exile' | 'graveyard', name: string, owner: PlayerId): ObjectId[] => (zone === 'exile' ? s.zones.exile : s.zones.graveyard[owner]!).filter((id) => s.objects[id]!.defId === name && s.objects[id]!.owner === owner);
  it('you exile your dying creature: an Enchantment token copy of it enters (its name and abilities kept, not a creature, no creature types; the enters ability triggers)', () => {
    const s0 = setup();
    const ogre = find(s0, 'Test Herald Ogre', 'battlefield', 'p1');
    const before = life(s0, 'p1');
    const s = cast(s0, 'Test Smite', { targets: [[obj(ogre)]], yes: [true] });
    expect(inZone(s, 'exile', 'Test Herald Ogre', 'p1').length).toBe(1);
    expect(inZone(s, 'graveyard', 'Test Herald Ogre', 'p1').length).toBe(0);
    const toks = tokensOf(s, 'p1');
    expect(toks.length).toBe(1);
    const ch = getChars(s, toks[0]!);
    expect(ch.name).toBe('Test Herald Ogre');
    expect([...ch.types]).toEqual(['Enchantment']);
    expect([...ch.subtypes]).toEqual([]);
    expect(life(s, 'p1')).toBe(before + 2);
  });
  it('a creature TOKEN you control dying is not a nontoken creature: no exile, no copy (the trigger names nontoken creatures)', () => {
    const s0 = setup();
    const t = structuredClone(s0);
    const ogre = find(t, 'Test Herald Ogre', 'battlefield', 'p1');
    t.objects[ogre]!.kind = 'token';
    const s = cast(t, 'Test Smite', { targets: [[obj(ogre)]], yes: [true] });
    expect(s.zones.exile.length).toBe(0);
  });
  it('the negative cases: you decline (the card stays in the graveyard, no token); an opponent\'s creature dying is not yours', () => {
    const s0 = setup();
    const ogre = find(s0, 'Test Herald Ogre', 'battlefield', 'p1');
    const s = cast(s0, 'Test Smite', { targets: [[obj(ogre)]], yes: [false] });
    expect(tokensOf(s, 'p1').length).toBe(0);
    expect(inZone(s, 'graveyard', 'Test Herald Ogre', 'p1').length).toBe(1);
    const theirs = find(s0, 'Test Herald Ogre', 'battlefield', 'p2');
    const t = cast(s0, 'Test Smite', { targets: [[obj(theirs)]], yes: [true] });
    expect(tokensOf(t, 'p1').length).toBe(0);
    expect(inZone(t, 'graveyard', 'Test Herald Ogre', 'p2').length).toBe(1);
  });
});

// ---- Zethi -------------------------------------------------------------------------------------------------------------------------------------------------------------
const VAULT = card('Test Kick Vault', 'Artifact', "{0}: Exile target instant card from your graveyard. Put a kick counter on it.\n{0}: Copy each exiled card you own with a kick counter on it. You may cast the copies.", { cost: '{0}' });
const SPARK = card('Test Spark', 'Instant', 'Test Spark deals 2 damage to target player.', { cost: '{0}', colors: ['R'] });
const GAIN = card('Test Tonic', 'Instant', 'You gain 3 life.', { cost: '{0}', colors: ['W'] });
describe('CR 707.12, 122.1, 608.2g: Zethi, "copy each exiled card you own with a kick counter on it. You may cast the copies."', () => {
  it('is automated', () => expect(full(VAULT)).toBe(true));
  const setup = (): GameState => mpScenario({
    defs: [VAULT, SPARK, GAIN],
    zones: { p1: { battlefield: ['Test Kick Vault'], graveyard: ['Test Spark', 'Test Tonic'] }, p2: { graveyard: ['Test Tonic'] }, p3: {}, p4: {} },
    setup: settled,
  });
  const vaultAbility = (s: GameState, n: number): GameState => {
    const src = find(s, 'Test Kick Vault', 'battlefield', 'p1');
    const as = legalActions(s, 'p1').filter((x) => x.action.type === 'activate' && x.action.source === src);
    return settle(drive(act(s, as[Math.min(n, as.length - 1)]!.action)), {});
  };
  it('only the exiled cards you own that carry a kick counter are copied; each copy is cast (its target chosen as it is cast) and resolves; the cards stay in exile', () => {
    const s0 = setup();
    const spark = find(s0, 'Test Spark', 'graveyard', 'p1');
    const tonic = find(s0, 'Test Tonic', 'graveyard', 'p1');
    const src = find(s0, 'Test Kick Vault', 'battlefield', 'p1');
    // exile the Spark with a kick counter; exile the Tonic through the same ability and then take the counter away (a card with no kick counter)
    let s = settle(drive(act(s0, legalActions(s0, 'p1').find((x) => x.action.type === 'activate' && x.action.source === src)!.action), { targets: [[obj(spark)]] }), {});
    const sparkX = s.zones.exile.find((id) => s.objects[id]!.defId === 'Test Spark')!;
    expect(s.objects[sparkX]!.counters['kick']).toBe(1);
    const t = structuredClone(s);
    t.zones.graveyard['p1'] = t.zones.graveyard['p1']!.filter((id) => id !== tonic);
    t.zones.exile.push(tonic);
    t.objects[tonic]!.zone = 'exile';
    s = t;
    const lifeP3 = life(s, 'p3');
    s = (() => {
      const as = legalActions(s, 'p1').filter((x) => x.action.type === 'activate' && x.action.source === src);
      return settle(drive(act(s, as[as.length - 1]!.action), { yes: [true, true], targets: [[{ kind: 'player', id: 'p3' } as TargetChoice]] }), { yes: [true, true], targets: [[{ kind: 'player', id: 'p3' } as TargetChoice]] });
    })();
    expect(life(s, 'p3')).toBe(lifeP3 - 2);
    expect(life(s, 'p1')).toBe(20); // no Tonic copy: that card has no kick counter
    expect(s.objects[sparkX]!.zone).toBe('exile');
  });
  it('declining the cast: a qualifying card is copied but no copy is cast, no life changes, the stack is empty', () => {
    const s0 = setup();
    const spark = find(s0, 'Test Spark', 'graveyard', 'p1');
    const src = find(s0, 'Test Kick Vault', 'battlefield', 'p1');
    let s = settle(drive(act(s0, legalActions(s0, 'p1').find((x) => x.action.type === 'activate' && x.action.source === src)!.action), { targets: [[obj(spark)]] }), {});
    const as = legalActions(s, 'p1').filter((x) => x.action.type === 'activate' && x.action.source === src);
    s = settle(drive(act(s, as[as.length - 1]!.action), { yes: [false], objects: [[]] }), { yes: [false], objects: [[]] });
    expect(life(s, 'p3')).toBe(20);
    expect(s.zones.stack.length).toBe(0);
  });
  it('the negative cases: a card an opponent owns with a kick counter is not copied; declining the cast casts nothing', () => {
    const s0 = setup();
    const theirs = find(s0, 'Test Tonic', 'graveyard', 'p2');
    const t = structuredClone(s0);
    t.zones.graveyard['p2'] = [];
    t.zones.exile.push(theirs);
    t.objects[theirs]!.zone = 'exile';
    t.objects[theirs]!.counters['kick'] = 1;
    const s = vaultAbility(t, 1);
    expect(life(s, 'p1')).toBe(20);
    expect(s.zones.stack.length).toBe(0);
  });
});

// ---- Supplant Form ----------------------------------------------------------------------------------------------------------------------------------------------------
const SUPPLANT = card('Test Twin Swap', 'Instant', "Return target creature to its owner's hand. You create a token that's a copy of that creature.", { cost: '{0}', colors: ['U'] });
describe('CR 707.2, 608.2h, 400.7, 111.1: Supplant Form, "Return target creature to its owner\'s hand. You create a token that\'s a copy of that creature."', () => {
  it('is automated', () => expect(full(SUPPLANT)).toBe(true));
  const setup = (): GameState => mpScenario({
    defs: [SUPPLANT, HERALD],
    zones: { p1: { hand: ['Test Twin Swap'], battlefield: [] }, p2: { battlefield: ['Test Herald Ogre'] }, p3: {}, p4: {} },
    setup: settled,
  });
  it('the creature goes to its owner\'s hand and YOU get a token copy as it last existed on the battlefield (its enters ability triggers for you)', () => {
    const s0 = setup();
    const ogre = find(s0, 'Test Herald Ogre', 'battlefield', 'p2');
    const before = life(s0, 'p1');
    const s = cast(s0, 'Test Twin Swap', { targets: [[obj(ogre)]] });
    expect(s.zones.hand['p2']!.some((id) => s.objects[id]!.defId === 'Test Herald Ogre')).toBe(true);
    const toks = tokensOf(s, 'p1');
    expect(toks.length).toBe(1);
    expect(getChars(s, toks[0]!).name).toBe('Test Herald Ogre');
    expect(life(s, 'p1')).toBe(before + 2);
    expect(tokensOf(s, 'p2').length).toBe(0);
  });
});
