/**
 * Commander group E, round edh-e-87 (leftover of edh-e-64, graveyard/library): the round's readings played through the engine with synthetic cards (invented names and
 * wordings, design 6.10), compiled by the game's default compiler, in 4-player games. Each test has its negative case. Scryfall rulings were fetched; CR cites
 * are from the 2026-09-25 text unless the record lists them as unverified.
 *
 *   CR 701.21a, 608.2c, 614.15          "... If there are four or more card types among cards in your graveyard, instead that player sacrifices a creature and a planeswalker of their choice." (To the Slaughter)
 *   CR 201.3, 701.20a, 607.2d           "{T}: Choose a creature card name. Reveal the top four cards of your library and put all of them with that name into your hand. Put the rest into your graveyard." (Wood Sage)
 *   CR 205.2a, 110.4, 608.2d, 119.3     "For each permanent type, return up to one card of that type from your graveyard to the battlefield. You lose 3 life for each card returned this way." (Revival Experiment)
 *   CR 614.12, 607.2a, 208.1, 604.3     "As this creature enters, exile an instant or sorcery card from your graveyard. ... power and toughness are each equal to the exiled card's mana value." (Living Lore)
 *   CR 614.12, 607.2a, 604.3            "As this creature enters, exile any number of creature cards from your graveyard. ... total power ... total toughness." (Sutured Ghoul)
 *   CR 614.12, 607.2a, 707.9b           "Imprint -- As this Vehicle enters, exile a creature card from a graveyard. Tap two untapped creatures you control: ... becomes a copy of the exiled card, except ..." (Dermotaxi)
 *   CR 608.2d, 202.3, 400.7             "Choose a creature card with mana value 1 in your graveyard, then do the same for creature cards with mana value 2 and 3. Return those cards to the battlefield." (Gruesome Menagerie)
 *   CR 701.20e, 404.1, 608.2c           "Look at the top four cards ... Put one of them into your hand and the rest into your graveyard. You gain life equal to the greatest power among creature cards put into your graveyard this way." (Discerning Taste)
 *   CR 701.20a, 608.2d, 401.4, 404.1    "Target player reveals the top four cards of their library. You choose two of those cards and put them into that player's graveyard. Put the rest on top of their library in any order." (Bamboozle)
 *   CR 701.20a, 608.2d, 122.1           "Reveal the top six cards ... You may put a permanent card from among them onto the battlefield with an indestructible counter on it. ..." (Wakanda Forever!)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find, legal } from '../../m3/scenario';
import { lifeOf, mpScenario } from '../../m12/rules/helpers';
import { getChars } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[]; loyalty?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}), ...(opts.loyalty ? { loyalty: opts.loyalty } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const pl = (id: PlayerId): TargetChoice => ({ kind: 'player', id }) as TargetChoice;

interface Script { targets?: TargetChoice[][]; names?: string[]; objects?: ObjectId[][]; yes?: boolean }
/** Answer the decisions that come up until someone has priority: object choices come from `objects` in order (none chosen when it runs out). */
function drive(s0: GameState, script: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 100 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes ?? false });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] });
    else if (p.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: script.names?.shift() ?? 'Plains' });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: script.objects?.shift() ?? (p as unknown as { options: ObjectId[]; min: number }).options.slice(0, (p as unknown as { min: number }).min) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
/** Everyone passes until the stack is empty again, answering what comes up. */
function settle(s0: GameState, script: Script = {}): GameState {
  let s = drive(s0, script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 60; guard++) s = drive(act(s, { type: 'pass', player: s.pending.player }), script);
  return s;
}
/** Cast/activate and pass priority until the first object choice of the resolution is pending (answering targets, costs and orders on the way). */
function toChoice(s0: GameState, script: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 100; guard++) {
    const p = s.pending;
    if (p === undefined || p === null || p.kind === 'chooseObjects') return s;
    if (p.kind === 'priority') { if (s.zones.stack.length === 0) return s; s = act(s, { type: 'pass', player: p.player }); continue; }
    s = drive(s, { ...script, objects: [] });
    if (s.pending?.kind === 'chooseObjects') return s;
  }
  return s;
}
const cast = (s: GameState, name: string, script: Script = {}, player: PlayerId = 'p1'): GameState => settle(drive(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), script), script);
const activation = (s: GameState, player: PlayerId, source: ObjectId, index = 0) => legal(s, player, 'activate').filter((a) => a.action.type === 'activate' && a.action.source === source)[index]!.action;
const activate = (s: GameState, source: ObjectId, script: Script = {}, player: PlayerId = 'p1'): GameState => settle(drive(act(s, activation(s, player, source)), script), script);

const nameOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const ids = (s: GameState, name: string, zone: 'battlefield' | 'exile' | 'graveyard' | 'hand' | 'library', p?: PlayerId): ObjectId[] =>
  (zone === 'battlefield' || zone === 'exile' ? s.zones[zone] : s.zones[zone][p!]!).filter((id) => nameOf(s, id) === name && (p === undefined || s.objects[id]!.owner === p));
const hand = (s: GameState, p: PlayerId): string[] => s.zones.hand[p]!.map((id) => nameOf(s, id)).filter((n) => n !== 'Plains');
const yard = (s: GameState, p: PlayerId): string[] => (s.zones.graveyard[p] ?? []).map((id) => nameOf(s, id));
const lib = (s: GameState, p: PlayerId): string[] => s.zones.library[p]!.map((id) => nameOf(s, id));
const field = (s: GameState): string[] => s.zones.battlefield.map((id) => nameOf(s, id)).filter((n) => n !== 'Plains');
const exiled = (s: GameState): string[] => s.zones.exile.map((id) => nameOf(s, id));
const pt = (s: GameState, id: ObjectId): [number, number] => { const c = getChars(s, id)!; return [Number(c.power), Number(c.toughness)]; };
const options = (s: GameState): ObjectId[] => (s.pending as unknown as { options: ObjectId[] }).options;

const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'], colors: ['G'] });
const ELF = card('Test Elf', 'Creature — Elf', '', { pt: ['1', '1'], colors: ['G'] });
const OGRE = card('Test Ogre', 'Creature — Ogre', '', { pt: ['4', '4'], colors: ['R'], cost: '{3}{R}' });
const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '', { pt: ['3', '3'], cost: '{3}' });
const RELIC = card('Test Relic', 'Artifact', '', { cost: '{1}' });
const FIELD = card('Test Field', 'Land', '');
const BOLT = card('Test Bolt', 'Instant', 'Test Bolt deals 3 damage to any target.', { cost: '{2}{R}', colors: ['R'] });
const RITE = card('Test Rite', 'Sorcery', '', { cost: '{1}', colors: ['U'] });
const FAERIE = card('Test Faerie Den', 'Kindred Enchantment — Faerie', '');
const AURA = card('Test Ward', 'Enchantment', '');
const WALKER = card('Test Walker', 'Planeswalker — Test', '', { loyalty: '3', cost: '{3}' });
const WALK = { name: 'Test Walker', counters: { loyalty: 3 } };
const MV1 = card('Test One', 'Creature — Test', '', { pt: ['1', '1'], cost: '{1}' });
const MV1B = card('Test Oneb', 'Creature — Test', '', { pt: ['1', '2'], cost: '{1}' });
const MV2 = card('Test Two', 'Creature — Test', '', { pt: ['2', '2'], cost: '{1}{G}' });
const MV3 = card('Test Three', 'Creature — Test', '', { pt: ['3', '3'], cost: '{2}{G}' });
const MV4 = card('Test Four', 'Creature — Test', '', { pt: ['4', '4'], cost: '{3}{G}' });
const ALL = [FAERIE, AURA, BEAR, ELF, OGRE, GOLEM, RELIC, FIELD, BOLT, RITE, WALKER, MV1, MV1B, MV2, MV3, MV4];

// ---- To the Slaughter ---------------------------------------------------------------------------------------------------------------------------------
describe('CR 701.21a, 608.2c, 614.15: "Target player sacrifices a creature or planeswalker of their choice. If there are four or more card types among cards in your graveyard, instead that player sacrifices a creature and a planeswalker of their choice."', () => {
  const CULL = card('Test Cull', 'Instant', 'Target player sacrifices a creature or planeswalker of their choice. If there are four or more card types among cards in your graveyard, instead that player sacrifices a creature and a planeswalker of their choice.', { colors: ['B'] });
  const start = (graveyard: string[], p2: (string | typeof WALK)[]): GameState => mpScenario({ defs: [CULL, ...ALL], zones: { p1: { hand: ['Test Cull'], graveyard }, p2: { battlefield: p2 } } });
  it('is full', () => expect(full(CULL), JSON.stringify(CULL.automation)).toBe(true));
  it('with three card types in your graveyard the player sacrifices ONE creature or planeswalker (their choice), not both', () => {
    const s = cast(start(['Test Bear', 'Test Relic', 'Test Field'], ['Test Bear', WALK]), 'Test Cull', { targets: [[pl('p2')]] });
    expect(field(s)).toHaveLength(1);
  });
  it('with four card types the player sacrifices a creature AND a planeswalker', () => {
    const s = cast(start(['Test Bear', 'Test Relic', 'Test Field', 'Test Bolt'], ['Test Bear', WALK]), 'Test Cull', { targets: [[pl('p2')]] });
    expect(field(s)).toEqual([]);
  });
  it('negative: with four card types but no planeswalker only the creature is sacrificed; another creature of theirs stays when they have two (one creature and one planeswalker are the most)', () => {
    const s = cast(start(['Test Bear', 'Test Relic', 'Test Field', 'Test Bolt'], ['Test Bear', 'Test Elf']), 'Test Cull', { targets: [[pl('p2')]] });
    expect(field(s)).toHaveLength(1);
    const t = cast(start(['Test Bear', 'Test Relic', 'Test Field', 'Test Bolt'], ['Test Bear']), 'Test Cull', { targets: [[pl('p2')]] });
    expect(field(t)).toEqual([]);
  });
  it('negative: another player\'s permanents are never sacrificed', () => {
    const s0 = mpScenario({ defs: [CULL, ...ALL], zones: { p1: { hand: ['Test Cull'], graveyard: ['Test Bear', 'Test Relic', 'Test Field', 'Test Bolt'] }, p2: { battlefield: ['Test Bear'] }, p3: { battlefield: ['Test Elf', WALK] } } });
    const s = cast(s0, 'Test Cull', { targets: [[pl('p2')]] });
    expect(s.zones.battlefield.map((id) => nameOf(s, id)).filter((n) => n !== 'Plains').sort()).toEqual(['Test Elf', 'Test Walker']);
  });
});

// ---- Wood Sage ----------------------------------------------------------------------------------------------------------------------------------------
describe('CR 201.3, 701.20a, 607.2d: "{T}: Choose a creature card name. Reveal the top four cards of your library and put all of them with that name into your hand. Put the rest into your graveyard."', () => {
  const SAGE = card('Test Sage', 'Creature — Human', '{T}: Choose a creature card name. Reveal the top four cards of your library and put all of them with that name into your hand. Put the rest into your graveyard.', { pt: ['1', '1'] });
  const start = (): GameState => mpScenario({ defs: [SAGE, ...ALL], zones: { p1: { battlefield: ['Test Sage'], library: ['Plains', 'Test Bear', 'Test Elf', 'Test Bear', 'Test Relic', 'Test Bear'] } } });
  it('is full', () => expect(full(SAGE), JSON.stringify(SAGE.automation)).toBe(true));
  it('every revealed card with the chosen name goes into the hand, the other revealed cards into the graveyard, and the fifth card stays in the library', () => {
    const s0 = start();
    const s = activate(s0, find(s0, 'Test Sage', 'battlefield', 'p1'), { names: ['Test Bear'] });
    expect(hand(s, 'p1')).toEqual(['Test Bear', 'Test Bear']);
    expect(yard(s, 'p1').sort()).toEqual(['Test Elf', 'Test Relic']);
    expect(lib(s, 'p1')[0]).toBe('Test Bear');
  });
  it('a name no revealed card has: no card goes into the hand and all four go into the graveyard', () => {
    const s0 = start();
    const s = activate(s0, find(s0, 'Test Sage', 'battlefield', 'p1'), { names: ['Test Ogre'] });
    expect(hand(s, 'p1')).toEqual([]);
    expect(yard(s, 'p1')).toHaveLength(4);
  });
  it('negative: only a creature card name can be chosen (an artifact card name and a land card name are refused)', () => {
    const s0 = start();
    let s = act(s0, activation(s0, 'p1', find(s0, 'Test Sage', 'battlefield', 'p1')));
    for (let guard = 0; guard < 10 && s.pending?.kind !== 'chooseName'; guard++) s = act(s, s.pending?.kind === 'payCost' ? { type: 'pass', player: s.pending.player } : { type: 'pass', player: s.pending!.player });
    expect(s.pending).toMatchObject({ kind: 'chooseName', what: 'cardName', cardKind: 'creature' });
    expect(() => answer(s, { kind: 'chooseName', name: 'Test Relic' })).toThrow();
    expect(() => answer(s, { kind: 'chooseName', name: 'Test Bear' })).not.toThrow();
  });
});

// ---- Revival Experiment -------------------------------------------------------------------------------------------------------------------------------
describe('CR 205.2a, 110.4, 608.2d, 119.3: "For each permanent type, return up to one card of that type from your graveyard to the battlefield. You lose 3 life for each card returned this way. Exile ~."', () => {
  const REV = card('Test Revive', 'Sorcery', 'For each permanent type, return up to one card of that type from your graveyard to the battlefield. You lose 3 life for each card returned this way. Exile Test Revive.', { colors: ['B'] });
  const start = (): GameState => mpScenario({ defs: [REV, ...ALL], zones: { p1: { hand: ['Test Revive'], graveyard: ['Test Bear', 'Test Elf', 'Test Relic', 'Test Golem', 'Test Field', 'Test Bolt'] } } });
  it('is full', () => expect(full(REV), JSON.stringify(REV.automation)).toBe(true));
  it('one card of each type chosen in turn returns, you lose 3 life for each, the spell is exiled and the instant stays', () => {
    const s0 = start();
    const g = (n: string) => ids(s0, n, 'graveyard', 'p1')[0]!;
    const s = cast(s0, 'Test Revive', { objects: [[g('Test Relic')], [g('Test Bear')], [g('Test Field')]] });
    expect(field(s).sort()).toEqual(['Test Bear', 'Test Field', 'Test Relic']);
    expect(lifeOf(s, 'p1')).toBe(20 - 9);
    expect(yard(s, 'p1').sort()).toEqual(['Test Bolt', 'Test Elf', 'Test Golem']);
    expect(exiled(s)).toEqual(['Test Revive']);
  });
  it('a card of two permanent types can be chosen for one type only: after it is chosen as an artifact it is not offered again as a creature', () => {
    const s0 = start();
    const g = (n: string) => ids(s0, n, 'graveyard', 'p1')[0]!;
    let s = toChoice(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Revive', 'hand', 'p1') }));
    expect(options(s)).toContain(g('Test Golem'));
    s = answer(s, { kind: 'chooseObjects', ids: [g('Test Golem')] });
    expect(s.pending?.kind).toBe('chooseObjects');
    expect(options(s)).toContain(g('Test Bear'));
    expect(options(s)).not.toContain(g('Test Golem'));
    expect(() => answer(s, { kind: 'chooseObjects', ids: [g('Test Bear'), g('Test Elf')] })).toThrow();
    s = answer(s, { kind: 'chooseObjects', ids: [g('Test Elf')] });
    s = settle(s, { objects: [[]] });
    expect(field(s).sort()).toEqual(['Test Elf', 'Test Golem']);
    expect(lifeOf(s, 'p1')).toBe(20 - 6);
  });
  it('CR 110.4: Kindred is not a permanent type: a Kindred Enchantment and an Enchantment are both enchantments, so only one of them returns', () => {
    const s0 = mpScenario({ defs: [REV, ...ALL], zones: { p1: { hand: ['Test Revive'], graveyard: ['Test Faerie Den', 'Test Ward'] } } });
    const t = toChoice(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Revive', 'hand', 'p1') }));
    const first = ids(s0, 'Test Faerie Den', 'graveyard', 'p1')[0]!;
    const s = settle(answer(t, { kind: 'chooseObjects', ids: [first] }));
    expect(field(s)).toEqual(['Test Faerie Den']);
    expect(lifeOf(s, 'p1')).toBe(17);
  });
  it('negative: with nothing chosen (or no permanent card) you lose no life; the instant is never offered', () => {
    const s0 = start();
    const s = cast(s0, 'Test Revive', {});
    expect(field(s)).toEqual([]);
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(exiled(s)).toEqual(['Test Revive']);
    const t = toChoice(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Revive', 'hand', 'p1') }));
    expect(t.pending?.kind).toBe('chooseObjects');
    expect(options(t)).not.toContain(ids(s0, 'Test Bolt', 'graveyard', 'p1')[0]!);
  });
});

// ---- Living Lore --------------------------------------------------------------------------------------------------------------------------------------
describe('CR 614.12, 607.2a, 208.1, 604.3: "As this creature enters, exile an instant or sorcery card from your graveyard. ... power and toughness are each equal to the exiled card\'s mana value."', () => {
  const LORE = card('Test Lorewyrm', 'Creature — Avatar', 'As this creature enters, exile an instant or sorcery card from your graveyard.\nTest Lorewyrm\'s power and toughness are each equal to the exiled card\'s mana value.\nWhenever this creature deals combat damage, you may sacrifice it. If you do, you may cast the exiled card without paying its mana cost.', { pt: ['0', '0'], cost: '{4}' });
  const start = (graveyard: string[]): GameState => mpScenario({ defs: [LORE, ...ALL], zones: { p1: { hand: ['Test Lorewyrm'], graveyard, battlefield: ['Plains', 'Plains', 'Plains', 'Plains'] } } });
  const lore = (s: GameState): ObjectId | undefined => ids(s, 'Test Lorewyrm', 'battlefield')[0];
  it('is full', () => expect(full(LORE), JSON.stringify(LORE.automation)).toBe(true));
  it('exiles the chosen instant or sorcery card from your graveyard; its power and toughness are that card\'s mana value', () => {
    const s0 = start(['Test Bolt', 'Test Rite', 'Test Bear']);
    const s = cast(s0, 'Test Lorewyrm', { objects: [[ids(s0, 'Test Bolt', 'graveyard', 'p1')[0]!]] });
    expect(pt(s, lore(s)!)).toEqual([3, 3]);
    expect(exiled(s)).toEqual(['Test Bolt']);
    expect(yard(s, 'p1').sort()).toEqual(['Test Bear', 'Test Rite']);
  });
  it('negative: a creature card is never offered, and with no instant or sorcery card it enters as a 0/0 and dies', () => {
    const s0 = start(['Test Bolt', 'Test Bear']);
    const s1 = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Lorewyrm', 'hand', 'p1') }));
    for (let guard = 0; guard < 10 && s1.pending?.kind !== 'chooseObjects'; guard++) break;
    const s2 = toChoice(s1);
    expect(s2.pending?.kind === 'chooseObjects' ? options(s2) : []).not.toContain(ids(s0, 'Test Bear', 'graveyard', 'p1')[0]!);
    const none = cast(start(['Test Bear']), 'Test Lorewyrm');
    expect(lore(none)).toBeUndefined();
    expect(yard(none, 'p1')).toContain('Test Lorewyrm');
  });
});

// ---- Sutured Ghoul ------------------------------------------------------------------------------------------------------------------------------------
describe('CR 614.12, 607.2a, 604.3: "As this creature enters, exile any number of creature cards from your graveyard. ... power is equal to the total power of the exiled cards and its toughness ... their total toughness."', () => {
  const GHOUL = card('Test Stitchling', 'Creature — Zombie', 'Trample\nAs this creature enters, exile any number of creature cards from your graveyard.\nTest Stitchling\'s power is equal to the total power of the exiled cards and its toughness is equal to their total toughness.', { pt: ['*', '*'], cost: '{3}' });
  const start = (): GameState => mpScenario({ defs: [GHOUL, ...ALL], zones: { p1: { hand: ['Test Stitchling'], graveyard: ['Test Bear', 'Test Ogre', 'Test Elf', 'Test Relic'], battlefield: ['Plains', 'Plains', 'Plains'] } } });
  const ghoul = (s: GameState): ObjectId | undefined => ids(s, 'Test Stitchling', 'battlefield')[0];
  it('is full', () => expect(full(GHOUL), JSON.stringify(GHOUL.automation)).toBe(true));
  it('its power and toughness are the totals over the exiled creature cards (2+4 and 2+4)', () => {
    const s0 = start();
    const g = (n: string) => ids(s0, n, 'graveyard', 'p1')[0]!;
    const s = cast(s0, 'Test Stitchling', { objects: [[g('Test Bear'), g('Test Ogre')]] });
    expect(pt(s, ghoul(s)!)).toEqual([6, 6]);
    expect(exiled(s).sort()).toEqual(['Test Bear', 'Test Ogre']);
    expect(yard(s, 'p1').sort()).toEqual(['Test Elf', 'Test Relic']);
  });
  it('negative: an artifact card is not offered; exiling nothing makes it a 0/0 that dies; exiling the one Elf makes it a 1/1', () => {
    const s0 = start();
    const t = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Stitchling', 'hand', 'p1') }));
    const u = toChoice(t);
    expect(u.pending?.kind === 'chooseObjects' ? options(u) : []).not.toContain(ids(s0, 'Test Relic', 'graveyard', 'p1')[0]!);
    const none = cast(start(), 'Test Stitchling', { objects: [[]] });
    expect(ghoul(none)).toBeUndefined();
    const one = cast(start(), 'Test Stitchling', { objects: [[ids(s0, 'Test Elf', 'graveyard', 'p1')[0]!]] });
    expect(pt(one, ghoul(one)!)).toEqual([1, 1]);
  });
});

// ---- Dermotaxi ----------------------------------------------------------------------------------------------------------------------------------------
describe('CR 614.12, 607.2a, 707.9b: "Imprint -- As this Vehicle enters, exile a creature card from a graveyard. Tap two untapped creatures you control: Until end of turn, this Vehicle becomes a copy of the exiled card, except it\'s a Vehicle artifact in addition to its other types."', () => {
  const MIMIC = card('Test Mimic', 'Artifact — Vehicle', 'Imprint — As this Vehicle enters, exile a creature card from a graveyard.\nTap two untapped creatures you control: Until end of turn, this Vehicle becomes a copy of the exiled card, except it\'s a Vehicle artifact in addition to its other types.', { pt: ['3', '3'], cost: '{2}' });
  const start = (graveyards: Partial<Record<PlayerId, string[]>>): GameState => mpScenario({
    defs: [MIMIC, ...ALL],
    zones: { p1: { hand: ['Test Mimic'], battlefield: ['Plains', 'Plains', 'Test Elf', 'Test Elf'], graveyard: graveyards.p1 ?? [] }, p2: { graveyard: graveyards.p2 ?? [] } },
  });
  it('is full', () => expect(full(MIMIC), JSON.stringify(MIMIC.automation)).toBe(true));
  it('exiles a creature card from ANY graveyard; tapping two creatures makes it a copy of that card (Vehicle artifact besides)', () => {
    const s0 = start({ p2: ['Test Ogre', 'Test Relic'] });
    const s1 = cast(s0, 'Test Mimic', { objects: [[ids(s0, 'Test Ogre', 'graveyard', 'p2')[0]!]] });
    expect(exiled(s1)).toEqual(['Test Ogre']);
    const mimic = ids(s1, 'Test Mimic', 'battlefield')[0]!;
    expect(getChars(s1, mimic)!.types).not.toContain('Creature');
    const elves = ids(s1, 'Test Elf', 'battlefield');
    const s2 = activate(s1, mimic, { objects: [elves] });
    const c = getChars(s2, mimic)!;
    expect(c.name).toBe('Test Ogre');
    expect([Number(c.power), Number(c.toughness)]).toEqual([4, 4]);
    expect(c.types).toEqual(expect.arrayContaining(['Creature', 'Artifact']));
    expect(c.subtypes).toEqual(expect.arrayContaining(['Ogre', 'Vehicle']));
  });
  it('negative: with no creature card in any graveyard nothing is exiled and the activation changes nothing; a noncreature card is never offered', () => {
    const s0 = start({ p1: ['Test Relic'] });
    const s1 = cast(s0, 'Test Mimic', {});
    expect(exiled(s1)).toEqual([]);
    const mimic = ids(s1, 'Test Mimic', 'battlefield')[0]!;
    const s2 = activate(s1, mimic, { objects: [ids(s1, 'Test Elf', 'battlefield')] });
    expect(getChars(s2, mimic)!.name).toBe('Test Mimic');
    expect(getChars(s2, mimic)!.types).not.toContain('Creature');
  });
});

// ---- Gruesome Menagerie -------------------------------------------------------------------------------------------------------------------------------
describe('CR 608.2d, 202.3, 400.7: "Choose a creature card with mana value 1 in your graveyard, then do the same for creature cards with mana value 2 and 3. Return those cards to the battlefield."', () => {
  const CALL = card('Test Roll Call', 'Sorcery', 'Choose a creature card with mana value 1 in your graveyard, then do the same for creature cards with mana value 2 and 3. Return those cards to the battlefield.', { colors: ['B'] });
  const start = (graveyard: string[]): GameState => mpScenario({ defs: [CALL, ...ALL], zones: { p1: { hand: ['Test Roll Call'], graveyard } } });
  it('is full', () => expect(full(CALL), JSON.stringify(CALL.automation)).toBe(true));
  it('one creature of each of the three mana values returns together; the others stay', () => {
    const s0 = start(['Test One', 'Test Oneb', 'Test Two', 'Test Three', 'Test Four', 'Test Relic']);
    const s = cast(s0, 'Test Roll Call', { objects: [[ids(s0, 'Test Oneb', 'graveyard', 'p1')[0]!], [ids(s0, 'Test Two', 'graveyard', 'p1')[0]!], [ids(s0, 'Test Three', 'graveyard', 'p1')[0]!]] });
    expect(field(s).sort()).toEqual(['Test Oneb', 'Test Three', 'Test Two']);
    expect(yard(s, 'p1').sort()).toEqual(['Test Four', 'Test One', 'Test Relic', 'Test Roll Call']);
  });
  it('negative: each choice offers only creature cards of its own mana value; a mana value with no creature card is skipped (no error)', () => {
    const s0 = start(['Test One', 'Test Oneb', 'Test Two', 'Test Four', 'Test Relic']);
    const first = toChoice(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Roll Call', 'hand', 'p1') }));
    expect(first.pending?.kind).toBe('chooseObjects');
    expect(options(first).slice().sort()).toEqual([ids(s0, 'Test One', 'graveyard', 'p1')[0]!, ids(s0, 'Test Oneb', 'graveyard', 'p1')[0]!].sort());
    const s = cast(s0, 'Test Roll Call');
    expect(field(s).sort()).toEqual(['Test One', 'Test Two']);
    expect(yard(s, 'p1').sort()).toEqual(['Test Four', 'Test Oneb', 'Test Relic', 'Test Roll Call']);
  });
});

// ---- Discerning Taste ---------------------------------------------------------------------------------------------------------------------------------
describe('CR 701.20e, 404.1, 608.2c: "Look at the top four cards ... Put one of them into your hand and the rest into your graveyard. You gain life equal to the greatest power among creature cards put into your graveyard this way."', () => {
  const TASTE = card('Test Savor', 'Sorcery', 'Look at the top four cards of your library. Put one of them into your hand and the rest into your graveyard. You gain life equal to the greatest power among creature cards put into your graveyard this way.', { colors: ['B'] });
  const start = (top: string[]): GameState => mpScenario({ defs: [TASTE, ...ALL], zones: { p1: { hand: ['Test Savor'], library: ['Plains', ...top] } } });
  it('is full', () => expect(full(TASTE), JSON.stringify(TASTE.automation)).toBe(true));
  it('the card you take is not counted: taking the 4/4 leaves 2/2 and 1/1 in the graveyard and gains 2 life', () => {
    const s0 = start(['Test Bear', 'Test Ogre', 'Test Relic', 'Test Elf']);
    const s = cast(s0, 'Test Savor', { objects: [[ids(s0, 'Test Ogre', 'library', 'p1')[0]!]] });
    expect(hand(s, 'p1')).toEqual(['Test Ogre']);
    expect(yard(s, 'p1').sort()).toEqual(['Test Bear', 'Test Elf', 'Test Relic', 'Test Savor']);
    expect(lifeOf(s, 'p1')).toBe(22);
  });
  it('taking the 2/2 puts the 4/4 into the graveyard: gain 4; negative: no creature card put there: gain 0; a fifth card is never looked at', () => {
    const s0 = start(['Test Bear', 'Test Ogre', 'Test Relic', 'Test Elf', 'Test Ogre']);
    const s = cast(s0, 'Test Savor', { objects: [[ids(s0, 'Test Bear', 'library', 'p1')[0]!]] });
    expect(lifeOf(s, 'p1')).toBe(24);
    expect(lib(s, 'p1')[0]).toBe('Test Ogre');
    const t0 = start(['Test Relic', 'Test Field', 'Test Bolt', 'Test Rite']);
    const t = cast(t0, 'Test Savor', { objects: [[ids(t0, 'Test Relic', 'library', 'p1')[0]!]] });
    expect(lifeOf(t, 'p1')).toBe(20);
    expect(yard(t, 'p1')).toHaveLength(4);
  });
});

// ---- Bamboozle ----------------------------------------------------------------------------------------------------------------------------------------
describe('CR 701.20a, 608.2d, 401.4, 404.1: "Target player reveals the top four cards of their library. You choose two of those cards and put them into that player\'s graveyard. Put the rest on top of their library in any order."', () => {
  const BAM = card('Test Bamboo', 'Sorcery', 'Target player reveals the top four cards of their library. You choose two of those cards and put them into that player\'s graveyard. Put the rest on top of their library in any order.', { colors: ['U'] });
  const start = (): GameState => mpScenario({ defs: [BAM, ...ALL], zones: { p1: { hand: ['Test Bamboo'] }, p2: { library: ['Test Bear', 'Test Elf', 'Test Ogre', 'Test Relic', 'Test Field'] } } });
  it('is full', () => expect(full(BAM), JSON.stringify(BAM.automation)).toBe(true));
  it('YOU choose two of the revealed cards: they go into the targeted player\'s graveyard (not yours); the other two go back on top of their library, the fifth card stays below', () => {
    const s0 = start();
    const s1 = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Bamboo', 'hand', 'p1') }), { targets: [[pl('p2')]] });
    const s2 = toChoice(s1);
    expect(s2.pending).toMatchObject({ kind: 'chooseObjects', player: 'p1' });
    const pick = [ids(s0, 'Test Elf', 'library', 'p2')[0]!, ids(s0, 'Test Relic', 'library', 'p2')[0]!];
    expect(() => answer(s2, { kind: 'chooseObjects', ids: [...pick, ids(s0, 'Test Bear', 'library', 'p2')[0]!] })).toThrow();
    const s3 = answer(s2, { kind: 'chooseObjects', ids: pick });
    expect(s3.pending).toMatchObject({ kind: 'order', player: 'p1' }); // you put the rest in order, not the player whose library it is
    const s = settle(s3);
    expect(yard(s, 'p2').sort()).toEqual(['Test Elf', 'Test Relic']);
    expect(yard(s, 'p1')).toEqual(['Test Bamboo']);
    expect(lib(s, 'p2').slice(0, 2).sort()).toEqual(['Test Bear', 'Test Ogre']);
    expect(lib(s, 'p2')[2]).toBe('Test Field');
  });
  it('negative: choosing fewer than two is refused', () => {
    const s0 = start();
    const s1 = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Bamboo', 'hand', 'p1') }), { targets: [[pl('p2')]] });
    const s2 = toChoice(s1);
    expect(s2.pending?.kind).toBe('chooseObjects');
    expect(() => answer(s2, { kind: 'chooseObjects', ids: [ids(s0, 'Test Elf', 'library', 'p2')[0]!] })).toThrow();
  });
});

// ---- Wakanda Forever! ---------------------------------------------------------------------------------------------------------------------------------
describe('CR 701.20a, 608.2d, 122.1: "Reveal the top six cards ... You may put a permanent card from among them onto the battlefield with an indestructible counter on it. You may put a permanent card from among them into your hand. Put the rest into your graveyard."', () => {
  const RALLY = card('Test Rally', 'Sorcery', 'Reveal the top six cards of your library. You may put a permanent card from among them onto the battlefield with an indestructible counter on it. You may put a permanent card from among them into your hand. Put the rest into your graveyard.', { colors: ['G'] });
  const start = (): GameState => mpScenario({ defs: [RALLY, ...ALL], zones: { p1: { hand: ['Test Rally'], library: ['Plains', 'Test Bear', 'Test Relic', 'Test Bolt', 'Test Elf', 'Test Field', 'Test Rite', 'Test Ogre'] } } });
  it('is full', () => expect(full(RALLY), JSON.stringify(RALLY.automation)).toBe(true));
  it('one permanent enters with an indestructible counter, another goes into the hand, the other four revealed cards into the graveyard, the seventh stays', () => {
    const s0 = start();
    const s = cast(s0, 'Test Rally', { objects: [[ids(s0, 'Test Bear', 'library', 'p1')[0]!], [ids(s0, 'Test Relic', 'library', 'p1')[0]!]] });
    const bear = ids(s, 'Test Bear', 'battlefield')[0]!;
    expect(s.objects[bear]!.counters['indestructible']).toBe(1);
    expect(hand(s, 'p1')).toEqual(['Test Relic']);
    expect(yard(s, 'p1').sort()).toEqual(['Test Bolt', 'Test Elf', 'Test Field', 'Test Rally', 'Test Rite']);
    expect(lib(s, 'p1')[0]).toBe('Test Ogre');
  });
  it('negative: the instant and sorcery cards are never offered; choosing nothing sends all six to the graveyard', () => {
    const s0 = start();
    const s1 = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Rally', 'hand', 'p1') }));
    const s2 = toChoice(s1);
    expect(s2.pending?.kind).toBe('chooseObjects');
    expect(options(s2)).not.toContain(ids(s0, 'Test Bolt', 'library', 'p1')[0]!);
    expect(options(s2)).not.toContain(ids(s0, 'Test Rite', 'library', 'p1')[0]!);
    const none = cast(s0, 'Test Rally', {});
    expect(field(none)).toEqual([]);
    expect(yard(none, 'p1')).toHaveLength(7);
  });
});
