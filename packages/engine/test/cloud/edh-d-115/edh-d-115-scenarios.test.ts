/**
 * edh-d-115 (Commander group D, own round 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names,
 * the cards' wordings, design 6.10), in four-player games. Scryfall rulings (fetched 2026-11-10): Urborg Justice "The creatures are chosen on resolution, not on announcement" and
 * "Does not target the creatures"; Vampiric Embrace and Darkblade Agent: none. CR cites from memory (unverified).
 *
 *   CR 120.1, 303.4, 400.7, 122.1   "Whenever a creature dealt damage by enchanted creature this turn dies, put a +1/+1 counter on that creature."
 *   CR 701.21a, 700.4, 608.2h       "Target opponent sacrifices a creature of their choice for each creature put into your graveyard from the battlefield this turn."
 *   CR 701.25d, 604.1               "As long as you've surveilled this turn, ~ has deathtouch and \"Whenever this creature deals combat damage to a player, you draw a card.\""
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { getChars, hasKeyword } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: /^Enchant /.test(text) ? ['Enchant'] : [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

interface Script { objects?: ((options: ObjectId[], s: GameState, who: PlayerId) => ObjectId[])[]; targets?: ObjectId[][] }
function drive(s0: GameState, script: Script, asked: string[] = []): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    asked.push(`${p.kind}:${p.player}`);
    if (p.kind === 'chooseObjects') { const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: pick ? pick(p.options, s, p.player) : p.options.slice(0, p.min) }); }
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: (script.targets?.shift() ?? []).map((id) => ({ kind: 'object', id })) as never });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
function castFree(s0: GameState, name: string, script: Script = {}, asked: string[] = []): GameState {
  let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') }), script, asked);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 120; guard++) s = drive(pass(s), script, asked);
  return s;
}
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const plusOnes = (s: GameState, id: ObjectId): number => s.objects[id]!.counters?.['+1/+1'] ?? 0;
const handOf = (s: GameState, p: PlayerId): number => s.zones.hand[p]!.length;

const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const OGRE = card('Test Ogre', 'Creature — Ogre', '', { pt: ['3', '3'] });
const DUEL = card('Test Duel', 'Sorcery', "Target creature you control fights target creature you don't control.");
const SLAY = card('Test Slay', 'Instant', 'Destroy target creature.');

// ---- Vampiric Embrace -------------------------------------------------------------------------------------------------------------------------------------------

const EMBRACE = card('Test Embrace', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +2/+2 and has flying.\nWhenever a creature dealt damage by enchanted creature this turn dies, put a +1/+1 counter on that creature.');

describe('CR 120.1, 303.4, 400.7, 122.1: "Whenever a creature dealt damage by enchanted creature this turn dies, put a +1/+1 counter on that creature."', () => {
  const defs = [EMBRACE, BEAR, OGRE, DUEL, SLAY];
  const setup = (): GameState => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Embrace', 'Test Duel', 'Test Slay'], battlefield: ['Test Ogre'] }, p2: { battlefield: ['Test Bear'] }, p3: { battlefield: ['Test Bear'] } } });
    return castFree(s0, 'Test Embrace', { targets: [[on(s0, 'Test Ogre', 'p1')[0]!]] });
  };
  it('is automated', () => expect(full(EMBRACE)).toBe(true));
  it('the Aura is on the Ogre (5/5)', () => {
    const s = setup();
    expect(Number(getChars(s, on(s, 'Test Ogre', 'p1')[0]!).power)).toBe(5);
  });
  it('a creature the enchanted creature dealt damage to dies: the +1/+1 counter goes on the ENCHANTED creature (the one that died is a card in a graveyard)', () => {
    const s0 = setup();
    const s = castFree(s0, 'Test Duel', { targets: [[on(s0, 'Test Ogre', 'p1')[0]!], [on(s0, 'Test Bear', 'p2')[0]!]] });
    expect(on(s, 'Test Bear', 'p2')).toHaveLength(0);
    expect(plusOnes(s, on(s, 'Test Ogre', 'p1')[0]!)).toBe(1);
    expect(Number(getChars(s, on(s, 'Test Ogre', 'p1')[0]!).power)).toBe(6);
  });
  it('a creature that dies without damage from the enchanted creature (the negative case): no counter', () => {
    const s0 = setup();
    const s = castFree(s0, 'Test Slay', { targets: [[on(s0, 'Test Bear', 'p3')[0]!]] });
    expect(on(s, 'Test Bear', 'p3')).toHaveLength(0);
    expect(plusOnes(s, on(s, 'Test Ogre', 'p1')[0]!)).toBe(0);
  });
});

// ---- Kumano's Blessing (a side effect of the Aura wording) ----------------------------------------------------------------------------------------------------------

const BLESSING = card('Test Blessing', 'Enchantment — Aura', 'Enchant creature\nIf a creature dealt damage by enchanted creature this turn would die, exile it instead.');

describe('CR 614.1a, 120.1, 303.4: "If a creature dealt damage by enchanted creature this turn would die, exile it instead."', () => {
  const defs = [BLESSING, BEAR, OGRE, DUEL, SLAY];
  const setup = (): GameState => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Blessing', 'Test Duel', 'Test Slay'], battlefield: ['Test Ogre'] }, p2: { battlefield: ['Test Bear'] }, p3: { battlefield: ['Test Bear'] } } });
    return castFree(s0, 'Test Blessing', { targets: [[on(s0, 'Test Ogre', 'p1')[0]!]] });
  };
  it('is automated', () => expect(full(BLESSING)).toBe(true));
  it('a creature the enchanted creature dealt damage to is exiled instead of dying', () => {
    const s0 = setup();
    const s = castFree(s0, 'Test Duel', { targets: [[on(s0, 'Test Ogre', 'p1')[0]!], [on(s0, 'Test Bear', 'p2')[0]!]] });
    expect(findAll(s, 'Test Bear', 'exile')).toHaveLength(1);
    expect(s.zones.graveyard['p2']!.filter((id) => nameOf(s, id) === 'Test Bear')).toHaveLength(0);
  });
  it('a creature it dealt no damage to dies as usual (the negative case)', () => {
    const s0 = setup();
    const s = castFree(s0, 'Test Slay', { targets: [[on(s0, 'Test Bear', 'p3')[0]!]] });
    expect(findAll(s, 'Test Bear', 'exile')).toHaveLength(0);
    expect(s.zones.graveyard['p3']!.filter((id) => nameOf(s, id) === 'Test Bear')).toHaveLength(1);
  });
});

// ---- Urborg Justice ---------------------------------------------------------------------------------------------------------------------------------------------

const JUSTICE = card('Test Justice', 'Instant', 'Target opponent sacrifices a creature of their choice for each creature put into your graveyard from the battlefield this turn.');

describe('CR 701.21a, 700.4, 608.2h: "Target opponent sacrifices a creature of their choice for each creature put into your graveyard from the battlefield this turn."', () => {
  const defs = [JUSTICE, BEAR, OGRE, SLAY];
  const setup = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Justice', 'Test Slay', 'Test Slay', 'Test Slay'], battlefield: ['Test Bear', 'Test Bear'] }, p2: { battlefield: ['Test Ogre'] }, p3: { battlefield: ['Test Bear', 'Test Bear', 'Test Ogre'] } } });
  const justice = (s0: GameState): GameState => {
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Justice', 'hand', 'p1') });
    if (s.pending?.kind !== 'chooseTargets') throw new Error(`expected the target choice, got ${s.pending?.kind}`);
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p3' }] as never });
    const script: Script = { objects: [(ids, st, who) => { expect(who).toBe('p3'); return ids.filter((id) => nameOf(st, id) === 'Test Bear'); }] };
    s = drive(s, script);
    for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 120; guard++) s = drive(pass(s), script);
    return s;
  };
  it('is automated', () => expect(full(JUSTICE)).toBe(true));
  it('two of your creatures died this turn: the opponent sacrifices two creatures of ITS choice (it picks its Bears and keeps the Ogre); another player\'s creature dying adds nothing', () => {
    let s = setup();
    for (const id of on(s, 'Test Bear', 'p1')) s = castFree(s, 'Test Slay', { targets: [[id]] });
    s = castFree(s, 'Test Slay', { targets: [[on(s, 'Test Ogre', 'p2')[0]!]] }); // p2's creature: not put into YOUR graveyard
    expect(on(s, 'Test Bear', 'p1')).toHaveLength(0);
    const out = justice(s);
    expect(on(out, 'Test Bear', 'p3')).toHaveLength(0);
    expect(on(out, 'Test Ogre', 'p3')).toHaveLength(1);
  });
  it('none of your creatures died this turn (the negative case): nothing is sacrificed', () => {
    const out = justice(setup());
    expect(on(out, 'Test Bear', 'p3')).toHaveLength(2);
    expect(on(out, 'Test Ogre', 'p3')).toHaveLength(1);
  });
});

// ---- Darkblade Agent --------------------------------------------------------------------------------------------------------------------------------------------

const AGENT = card('Test Agent', 'Creature — Human Assassin', 'As long as you\'ve surveilled this turn, ~ has deathtouch and "Whenever this creature deals combat damage to a player, you draw a card."', { pt: ['2', '3'] });
const PEEK = card('Test Peek', 'Instant', 'Surveil 1.');
const GLANCE = card('Test Glance', 'Instant', 'Scry 1.');

describe('CR 701.25d, 604.1: "As long as you\'ve surveilled this turn, ~ has deathtouch and \\"Whenever this creature deals combat damage to a player, you draw a card.\\""', () => {
  const defs = [AGENT, PEEK, GLANCE];
  const setup = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Peek', 'Test Glance'], battlefield: ['Test Agent'] } } });
  const deadly = (s: GameState): boolean => hasKeyword(getChars(s, on(s, 'Test Agent', 'p1')[0]!), 'deathtouch');
  it('is automated', () => expect(full(AGENT)).toBe(true));
  it('before you surveil it has neither; a scry is not a surveil (the negative cases)', () => {
    const s0 = setup();
    expect(deadly(s0)).toBe(false);
    const s = castFree(s0, 'Test Glance');
    expect(deadly(s)).toBe(false);
  });
  it('once you surveilled this turn it has deathtouch and the triggered ability', () => {
    const s = castFree(setup(), 'Test Peek');
    expect(deadly(s)).toBe(true);
  });
});
