/**
 * edh-j-179 (Commander group B/D, part 179): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, the
 * cards' wordings, design 6.10), in four-player games. CR cites are from memory unless marked: listed as unverified in the record.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

interface Script { targets?: ObjectId[][]; yes?: boolean[]; players?: PlayerId[][]; pick?: (s: GameState, options: ObjectId[]) => ObjectId[] }
function drive(s0: GameState, script: Script): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseTargets') { const pl = script.players?.shift(); s = answer(s, { kind: 'chooseTargets', targets: (pl ? pl.map((id) => ({ kind: 'player', id })) : (script.targets?.shift() ?? []).map((id) => ({ kind: 'object', id }))) } as never); }
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: script.pick ? script.pick(s, p.options as ObjectId[]) : p.options.slice(0, p.min) });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
const settle = (s0: GameState, script: Script = {}): GameState => { let s = drive(s0, script); for (let guard = 0; s.zones.stack.length > 0 && guard < 80; guard++) s = drive(pass(s), script); return s; };
const castFree = (s0: GameState, name: string, script: Script = {}, who: PlayerId = 'p1'): GameState => settle(act(s0, { type: 'cast', player: who, card: find(s0, name, 'hand', who) }), script);
const onBf = (s: GameState, id: ObjectId): boolean => s.zones.battlefield.includes(id);

// ---- Dance of Many ---------------------------------------------------------------------------------------------------------------------------------------------------
// Scryfall rulings (2018-08-10, from the Oracle text; unverified here): "If Dance of Many leaves the battlefield before its first ability resolves, the token will be created and will remain
// on the battlefield" is not implied by the wording tested here. CR 607.2a (linked abilities), 400.7, 603.6c, 603.10a, 111.1.
const DANCE = card('Test Dance', 'Enchantment', 'When this enchantment enters, create a token that\'s a copy of target nontoken creature.\nWhen this enchantment leaves the battlefield, exile the token.\nWhen the token leaves the battlefield, sacrifice this enchantment.');
const SMITE = card('Test Smite', 'Instant', 'Destroy target creature.');
const PURGE = card('Test Purge', 'Instant', 'Destroy target enchantment.');
const OX = card('Test Ox', 'Creature — Ox', '', { pt: ['2', '2'] });

describe('CR 607.2a, 603.10a: "create a token that\'s a copy of target nontoken creature. When ~ leaves the battlefield, exile the token. When the token leaves the battlefield, sacrifice ~."', () => {
  const defs = [DANCE, SMITE, PURGE, OX];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Dance', 'Test Smite', 'Test Purge'] }, p2: { battlefield: ['Test Ox'] } } });
  const danced = (): { s: GameState; ox: ObjectId; token: ObjectId; dance: ObjectId } => {
    const s0 = start();
    const ox = find(s0, 'Test Ox', 'battlefield');
    const s = castFree(s0, 'Test Dance', { targets: [[ox]] });
    const copies = findAll(s, 'Test Ox', 'battlefield');
    expect(copies.length).toBe(2);
    return { s, ox, token: copies.find((id) => id !== ox)!, dance: find(s, 'Test Dance', 'battlefield') };
  };
  it('is automated', () => expect(full(DANCE)).toBe(true));
  it('destroying the token sacrifices Dance of Many', () => {
    const { s: s1, token, dance } = danced();
    const s = settle(act(s1, { type: 'cast', player: 'p1', card: find(s1, 'Test Smite', 'hand', 'p1') }), { targets: [[token]] });
    expect(onBf(s, token)).toBe(false);
    expect(onBf(s, dance)).toBe(false);
    expect(findAll(s, 'Test Dance', 'graveyard', 'p1').length).toBe(1);
  });
  it('Dance of Many leaving the battlefield exiles the token and leaves the original alone', () => {
    const { s: s1, ox, token, dance } = danced();
    const s = settle(act(s1, { type: 'cast', player: 'p1', card: find(s1, 'Test Purge', 'hand', 'p1') }), { targets: [[dance]] });
    expect(onBf(s, dance)).toBe(false);
    expect(onBf(s, token)).toBe(false);
    expect(s.objects[token]?.zone === 'exile' || s.objects[token] === undefined).toBe(true);
    expect(onBf(s, ox)).toBe(true);
  });
  it('negative: destroying the copied creature (not the token) changes nothing else', () => {
    const { s: s1, ox, token, dance } = danced();
    const s = settle(act(s1, { type: 'cast', player: 'p1', card: find(s1, 'Test Smite', 'hand', 'p1') }), { targets: [[ox]] });
    expect(onBf(s, ox)).toBe(false);
    expect(onBf(s, token)).toBe(true);
    expect(onBf(s, dance)).toBe(true);
  });
  it('negative: a second Dance of Many tracks only its own token', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Dance', 'Test Dance', 'Test Smite'] }, p2: { battlefield: ['Test Ox'] } } });
    const ox = find(s0, 'Test Ox', 'battlefield');
    let s = castFree(s0, 'Test Dance', { targets: [[ox]] });
    const firstToken = findAll(s, 'Test Ox', 'battlefield').find((id) => id !== ox)!;
    const firstDance = find(s, 'Test Dance', 'battlefield');
    s = castFree(s, 'Test Dance', { targets: [[ox]] });
    const secondDance = findAll(s, 'Test Dance', 'battlefield').find((id) => id !== firstDance)!;
    s = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Smite', 'hand', 'p1') }), { targets: [[firstToken]] });
    expect(onBf(s, firstDance)).toBe(false);
    expect(onBf(s, secondDance)).toBe(true);
  });
});

// ---- Ashnod the Uncaring ---------------------------------------------------------------------------------------------------------------------------------------------
// Scryfall rulings (from the Oracle reminder text): "Sacrificing an artifact for mana to activate an ability doesn't count" (the sacrifice must be a cost of the activated ability itself).
// CR 602.2b, 118.3, 603.4, 707.10c, 701.21a (unverified).
const WATCHER = card('Test Watcher', 'Legendary Creature — Human', 'Whenever you activate an ability of an artifact or creature that isn\'t a mana ability, if one or more permanents were sacrificed to activate it, you may copy that ability. You may choose new targets for the copy.', { pt: ['2', '2'] });
const SLINGER = card('Test Slinger', 'Creature — Goblin', '{T}, Sacrifice a Goblin: Test Slinger deals 1 damage to target creature.\n{T}: Test Slinger deals 1 damage to target creature.', { pt: ['1', '1'] });
const FODDER = card('Test Fodder', 'Creature — Goblin', '', { pt: ['1', '1'] });
const WALL = card('Test Wall', 'Creature — Wall', '', { pt: ['0', '9'] });
const TREASURE = card('Test Gem', 'Artifact', '{T}, Sacrifice this artifact: Add {C}.');
const THINKER = card('Test Thinker', 'Artifact', '{1}, {T}: Draw a card.');
const offered = (s: GameState, id: ObjectId, player: PlayerId = 'p1'): { key: string; text: string }[] =>
  legalActions(s, player).filter((l) => l.kind === 'activate' && l.object === id).map((l) => ({ key: (l.action as { ability: string }).ability, text: l.label.replace(/^[^:]*: /, '') }));
const activateText = (s: GameState, id: ObjectId, text: RegExp, script: Script = {}, player: PlayerId = 'p1'): GameState => {
  const hit = offered(s, id, player).find((x) => text.test(x.text));
  if (!hit) throw new Error(`no ability ${text} offered on ${id}: ${JSON.stringify(offered(s, id, player))}`);
  return settle(drive(act(s, { type: 'activate', player, source: id, ability: hit.key } as never), script), script);
};
const handSize = (s: GameState, p: PlayerId): number => s.zones.hand[p]!.length;

describe('CR 602.2b, 118.3, 603.4: "Whenever you activate an ability of an artifact or creature that isn\'t a mana ability, if one or more permanents were sacrificed to activate it, you may copy that ability. You may choose new targets for the copy."', () => {
  const defs = [WATCHER, SLINGER, FODDER, WALL, TREASURE, THINKER];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Watcher', 'Test Slinger', 'Test Fodder', 'Test Gem', 'Test Thinker'] }, p2: { battlefield: ['Test Wall'] }, p3: { battlefield: ['Test Wall'] } } });
  it('is automated', () => { expect(full(WATCHER)).toBe(true); });
  it('an ability whose cost sacrificed a permanent is copied, and the copy may take a new target', () => {
    const s0 = start();
    const [slinger, w2, w3] = [find(s0, 'Test Slinger', 'battlefield'), find(s0, 'Test Wall', 'battlefield', 'p2'), find(s0, 'Test Wall', 'battlefield', 'p3')];
    const s = activateText(s0, slinger, /Sacrifice/, { targets: [[w2], [w3]], yes: [true, true] });
    expect(s.objects[w2]!.damage).toBe(1);
    expect(s.objects[w3]!.damage).toBe(1);
  });
  it('the copy is optional: declined, only the original resolves', () => {
    const s0 = start();
    const [slinger, w2, w3] = [find(s0, 'Test Slinger', 'battlefield'), find(s0, 'Test Wall', 'battlefield', 'p2'), find(s0, 'Test Wall', 'battlefield', 'p3')];
    const s = activateText(s0, slinger, /Sacrifice/, { targets: [[w2]], yes: [false] });
    expect(s.objects[w2]!.damage).toBe(1);
    expect(s.objects[w3]!.damage).toBe(0);
  });
  it('negative: an ability that sacrificed nothing is not copied', () => {
    const s0 = start();
    const [slinger, w2, w3] = [find(s0, 'Test Slinger', 'battlefield'), find(s0, 'Test Wall', 'battlefield', 'p2'), find(s0, 'Test Wall', 'battlefield', 'p3')];
    const s = activateText(s0, slinger, /^\{T\}: |^Test Slinger deals/, { targets: [[w2], [w3]], yes: [true, true] });
    expect(s.objects[w2]!.damage).toBe(1);
    expect(s.objects[w3]!.damage).toBe(0);
  });
  it('negative: sacrificing an artifact for mana to pay a non-sacrifice cost does not count', () => {
    const s0 = start();
    const thinker = find(s0, 'Test Thinker', 'battlefield');
    const before = handSize(s0, 'p1');
    const s = activateText(s0, thinker, /Draw/, { yes: [true, true] });
    expect(handSize(s, 'p1')).toBe(before + 1);
  });
  it('negative: an opponent\'s activation does not trigger it ("you activate")', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Slinger', 'Test Fodder'] }, p2: { battlefield: ['Test Watcher', 'Test Wall'] }, p3: { battlefield: ['Test Wall'] } } });
    const [slinger, w2, w3] = [find(s0, 'Test Slinger', 'battlefield'), find(s0, 'Test Wall', 'battlefield', 'p2'), find(s0, 'Test Wall', 'battlefield', 'p3')];
    const s = activateText(s0, slinger, /Sacrifice/, { targets: [[w2], [w3]], yes: [true, true] });
    expect(s.objects[w2]!.damage).toBe(1);
    expect(s.objects[w3]!.damage).toBe(0);
  });
});
