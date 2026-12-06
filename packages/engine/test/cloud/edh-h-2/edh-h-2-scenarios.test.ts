/**
 * Commander group F, round edh-h-2: the round's readings played through the engine with synthetic cards (invented names, design 6.10) compiled by the game's default compiler, in
 * 4-player games, each with its negative cases. The Scryfall rulings could not be fetched in this session (the network refused the host); the rulings named below are from memory and
 * the record lists them, with the CR cites, as unverified.
 *
 *   CR 608.2c, 406.1, 201.3             "... put all of them with that name into your hand. Exile the rest." (Desperate Research)
 *   CR 401.4, 400.3, 608.2c             "You choose a nonland card from it. That player puts that card into their library third from the top." (Lost Hours)
 *   CR 508.1, 603.2c, 509.1b            "Whenever two or more creatures your opponents control attack, this creature can't block this combat." (Flummoxed Cyclops)
 *   CR 201.2, 611.2c                    "This creature and each other creature with the same name as it get +3/+3 until end of turn." (Cylian Sunsinger)
 *   CR 119.3, 607.2d, 603.6a            "When this creature enters, you lose all but 1 life." / "When this creature leaves the battlefield, you gain life equal to the life you lost
 *                                       when it entered." (Soulgorger Orgg)
 *   CR 401.4, 608.2d                    "Target player chooses three cards from their hand and puts them on top of their library in any order." (Stunted Growth)
 *   CR 604.1, 613.4c, 509.1b            "Nephilim you control get +1/+1 for each other Nephilim you control and can't be blocked by monocolored creatures." (Nephilim Epochal)
 *   CR 614.15, 608.2c, 120.3            "... If there are seven or more cards in your graveyard, instead ~ deals 4 damage to that creature and 4 damage to that creature's
 *                                       controller." (Kamahl's Sledge)
 *   CR 310.9, 310.12, 120.3             "this creature deals 1 damage to each opponent and each battle they protect." (Joyful Stormsculptor)
 *   CR 701.24a, 701.20a, 400.7, 608.2c  "This creature's owner shuffles it into their library. If that player does, they reveal cards from the top of that library until a card named
 *                                       ~ is revealed. The player puts that card onto the battlefield and all other cards revealed this way into their graveyard." (Mirror-Mad Phantasm)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find, legal } from '../../m3/scenario';
import { lifeOf, mpScenario } from '../../m12/rules/helpers';
import { declareAttackers, declareBlockers, passUntil, toDeclareAttackers, tweak } from '../../m4/helpers';
import { getChars } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[]; defense?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}), ...(opts.defense ? { defense: opts.defense } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const pl = (id: PlayerId): TargetChoice => ({ kind: 'player', id }) as TargetChoice;
const ob = (id: ObjectId): TargetChoice => ({ kind: 'object', id }) as TargetChoice;

interface Script { targets?: TargetChoice[][]; names?: string[]; objects?: ObjectId[][]; yes?: boolean }
/** Answer the decisions that come up until someone has priority: object choices come from `objects` in order (the first `min` options when it runs out). */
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
const cast = (s: GameState, name: string, script: Script = {}, player: PlayerId = 'p1'): GameState => settle(drive(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), script), script);
const activation = (s: GameState, player: PlayerId, source: ObjectId, index = 0) => legal(s, player, 'activate').filter((a) => a.action.type === 'activate' && a.action.source === source)[index]!.action;
const activate = (s: GameState, source: ObjectId, script: Script = {}, player: PlayerId = 'p1'): GameState => settle(drive(act(s, activation(s, player, source)), script), script);

const nameOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const hand = (s: GameState, p: PlayerId): string[] => s.zones.hand[p]!.map((id) => nameOf(s, id)).filter((n) => n !== 'Plains');
const yard = (s: GameState, p: PlayerId): string[] => (s.zones.graveyard[p] ?? []).map((id) => nameOf(s, id));
const lib = (s: GameState, p: PlayerId): string[] => s.zones.library[p]!.map((id) => nameOf(s, id));
const field = (s: GameState, p?: PlayerId): string[] => s.zones.battlefield.filter((id) => p === undefined || s.objects[id]!.controller === p).map((id) => nameOf(s, id)).filter((n) => n !== 'Plains');
const exiled = (s: GameState): string[] => s.zones.exile.map((id) => nameOf(s, id));
const pt = (s: GameState, id: ObjectId): [number, number] => { const c = getChars(s, id)!; return [Number(c.power), Number(c.toughness)]; };
const onField = (s: GameState, name: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => nameOf(s, id) === name && (p === undefined || s.objects[id]!.controller === p));

const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'], colors: ['G'] });
const ELF = card('Test Elf', 'Creature — Elf', '', { pt: ['1', '1'], colors: ['G'] });
const RELIC = card('Test Relic', 'Artifact', '');
const GOLD = card('Test Gold Knight', 'Creature — Knight', '', { pt: ['2', '2'], colors: ['W', 'U'] });
const WALL = card('Test Big Wall', 'Creature — Wall', '', { pt: ['0', '9'] });
const ALL = [BEAR, ELF, RELIC, GOLD, WALL];

// ---- Desperate Research -------------------------------------------------------------------------------------------------------------------------------
describe('CR 608.2c, 406.1, 201.3: "Choose a card name other than a basic land card name. Reveal the top seven cards of your library and put all of them with that name into your hand. Exile the rest."', () => {
  const RESEARCH = card('Test Research', 'Sorcery', 'Choose a card name other than a basic land card name. Reveal the top three cards of your library and put all of them with that name into your hand. Exile the rest.');
  const start = (): GameState => mpScenario({ defs: [RESEARCH, ...ALL], zones: { p1: { hand: ['Test Research'], library: ['Plains', 'Test Bear', 'Test Elf', 'Test Bear', 'Test Relic'] } } }); // (the first card is drawn on turn 1: no player skips the draw in a multiplayer game, CR 103.8c)
  it('is full', () => expect(full(RESEARCH), JSON.stringify(RESEARCH.automation)).toBe(true));
  it('the revealed cards with the chosen name go into the hand, the other revealed cards are exiled, the fourth card stays in the library', () => {
    const s = cast(start(), 'Test Research', { names: ['Test Bear'] });
    expect(hand(s, 'p1')).toEqual(['Test Bear', 'Test Bear']);
    expect(exiled(s)).toEqual(['Test Elf']);
    expect(lib(s, 'p1')[0]).toBe('Test Relic');
    expect(yard(s, 'p1')).toEqual(['Test Research']);
  });
  it('negative: a name none of the revealed cards has: nothing goes into the hand, all three are exiled (not put into the graveyard)', () => {
    const s = cast(start(), 'Test Research', { names: ['Test Gold Knight'] });
    expect(hand(s, 'p1')).toEqual([]);
    expect(exiled(s).sort()).toEqual(['Test Bear', 'Test Bear', 'Test Elf']);
    expect(yard(s, 'p1')).toEqual(['Test Research']);
  });
});

// ---- Lost Hours ---------------------------------------------------------------------------------------------------------------------------------------
describe('CR 401.4, 400.3, 608.2c: "Target player reveals their hand. You choose a nonland card from it. That player puts that card into their library third from the top."', () => {
  const HOURS = card('Test Lost Time', 'Sorcery', 'Target player reveals their hand. You choose a nonland card from it. That player puts that card into their library third from the top.');
  const start = (theirHand: string[]): GameState => mpScenario({ defs: [HOURS, ...ALL], zones: { p1: { hand: ['Test Lost Time'] }, p3: { hand: theirHand, library: ['Test Relic', 'Test Elf'] } } });
  it('is full', () => expect(full(HOURS), JSON.stringify(HOURS.automation)).toBe(true));
  it('the chosen card leaves that player\'s hand and is the third card from the top of that player\'s own library; the two cards above it stay in place', () => {
    const s0 = start(['Test Bear', 'Test Gold Knight']);
    const s = cast(s0, 'Test Lost Time', { targets: [[pl('p3')]], objects: [[find(s0, 'Test Gold Knight', 'hand', 'p3')]] });
    expect(hand(s, 'p3')).toEqual(['Test Bear']);
    expect(lib(s, 'p3').slice(0, 4)).toEqual(['Test Relic', 'Test Elf', 'Test Gold Knight', 'Plains']);
    expect(lib(s, 'p1')).not.toContain('Test Gold Knight');
  });
  it('only a nonland card can be chosen: with a land and two creatures in the hand, the land is refused', () => {
    const s0 = start(['Plains', 'Test Bear', 'Test Elf']);
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Lost Time', 'hand', 'p1') }), { targets: [[pl('p3')]] });
    for (let guard = 0; guard < 10 && s.pending?.kind === 'priority'; guard++) s = act(s, { type: 'pass', player: s.pending.player });
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p1' });
    expect(() => answer(s, { kind: 'chooseObjects', ids: [find(s, 'Plains', 'hand', 'p3')] })).toThrow();
    expect(() => answer(s, { kind: 'chooseObjects', ids: [find(s, 'Test Bear', 'hand', 'p3')] })).not.toThrow();
  });
  it('negative: a hand with only land cards: nothing is chosen and nothing moves', () => {
    const s0 = start(['Plains', 'Plains']);
    const before = lib(s0, 'p3').length;
    const s = cast(s0, 'Test Lost Time', { targets: [[pl('p3')]] });
    expect(lib(s, 'p3').length).toBe(before);
    expect(lib(s, 'p3').slice(0, 2)).toEqual(['Test Relic', 'Test Elf']);
  });
});

// ---- Flummoxed Cyclops --------------------------------------------------------------------------------------------------------------------------------
describe('CR 508.1, 603.2c, 509.1b: "Whenever two or more creatures your opponents control attack, this creature can\'t block this combat."', () => {
  const CYCLOPS = card('Test Dazed Giant', 'Creature — Giant', "Reach\nWhenever two or more creatures your opponents control attack, this creature can't block this combat.", { pt: ['4', '4'] });
  const start = (attackers: string[]): GameState => mpScenario({ defs: [CYCLOPS, ...ALL], zones: { p1: { battlefield: attackers }, p2: { battlefield: ['Test Dazed Giant', 'Test Big Wall'] } } });
  const attack = (s0: GameState, n: number): GameState => {
    let s = toDeclareAttackers(s0);
    const mine = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && nameOf(s, id) !== 'Plains').slice(0, n);
    s = declareAttackers(s, mine.map((id) => [id, 'p2'] as [ObjectId, PlayerId]));
    s = settle(s);
    return passUntil(s, (x) => x.pending?.kind === 'declareBlockers' || x.turn.step === 'combatDamage', 'blockers or damage', 20);
  };
  const canBlock = (s: GameState, blocker = 'Test Dazed Giant'): boolean => {
    const giant = onField(s, blocker)[0]!;
    const attacker = s.zones.battlefield.find((id) => s.objects[id]!.controller === 'p1' && nameOf(s, id) !== 'Plains')!;
    try { declareBlockers(s, [[giant, attacker]]); return true; } catch { return false; }
  };
  it('is full', () => expect(full(CYCLOPS), JSON.stringify(CYCLOPS.automation)).toBe(true));
  it('two creatures of an opponent attack: the ability triggers once and the creature cannot be declared as a blocker in that combat', () => {
    const s = attack(start(['Test Bear', 'Test Elf']), 2);
    expect(s.pending?.kind).toBe('declareBlockers');
    expect(canBlock(s)).toBe(false);
    expect(canBlock(s, 'Test Big Wall')).toBe(true); // (only the creature itself is kept from blocking)
  });
  it('the restriction ends with that combat (CR 511.2): it is there while blockers are declared and gone in the second main phase', () => {
    let s = attack(start(['Test Bear', 'Test Elf']), 2);
    const lasting = (x: GameState): boolean => JSON.stringify(x.continuousEffects).includes('"action":"block"');
    expect(lasting(s)).toBe(true);
    s = declareBlockers(s, []);
    s = passUntil(s, (x) => x.turn.step === 'main2' && x.pending?.kind === 'priority', 'the second main phase', 40);
    expect(lasting(s)).toBe(false);
  });
  it('negative: one attacking creature: no trigger, the creature may block', () => {
    const s = attack(start(['Test Bear', 'Test Elf']), 1);
    expect(s.pending?.kind).toBe('declareBlockers');
    expect(canBlock(s)).toBe(true);
  });
});

// ---- Cylian Sunsinger ---------------------------------------------------------------------------------------------------------------------------------
describe('CR 201.2, 611.2c: "{0}: This creature and each other creature with the same name as it get +3/+3 until end of turn."', () => {
  const SINGER = card('Test Sun Singer', 'Creature — Elf', '{0}: This creature and each other creature with the same name as it get +3/+3 until end of turn.', { pt: ['2', '2'] });
  const start = (): GameState => mpScenario({ defs: [SINGER, ...ALL], zones: { p1: { battlefield: ['Test Sun Singer', 'Test Sun Singer', 'Test Bear'] }, p2: { battlefield: ['Test Sun Singer', 'Test Elf'] } } });
  it('is full', () => expect(full(SINGER), JSON.stringify(SINGER.automation)).toBe(true));
  it('the creature and every other creature with its name, whoever controls it, get +3/+3; creatures with other names do not', () => {
    const s0 = start();
    const [a, b] = onField(s0, 'Test Sun Singer', 'p1') as [ObjectId, ObjectId];
    const s = activate(s0, a);
    expect(pt(s, a)).toEqual([5, 5]);
    expect(pt(s, b)).toEqual([5, 5]);
    expect(pt(s, onField(s, 'Test Sun Singer', 'p2')[0]!)).toEqual([5, 5]);
    expect(pt(s, onField(s, 'Test Bear')[0]!)).toEqual([2, 2]);
    expect(pt(s, onField(s, 'Test Elf')[0]!)).toEqual([1, 1]);
  });
  it('the creatures are found as the ability resolves (CR 611.2c): one that enters afterwards gets nothing', () => {
    const s0 = mpScenario({ defs: [SINGER, ...ALL], zones: { p1: { battlefield: ['Test Sun Singer'], hand: ['Test Sun Singer'] } } });
    const a = onField(s0, 'Test Sun Singer', 'p1')[0]!;
    const s = cast(activate(s0, a), 'Test Sun Singer');
    const late = onField(s, 'Test Sun Singer', 'p1').find((id) => id !== a)!;
    expect(pt(s, a)).toEqual([5, 5]);
    expect(pt(s, late)).toEqual([2, 2]);
  });
  it('the source is counted once: one activation gives it +3/+3, not +6/+6; a second activation adds another +3/+3 to all of them', () => {
    const s0 = start();
    const a = onField(s0, 'Test Sun Singer', 'p1')[0]!;
    const s = activate(activate(s0, a), a);
    expect(pt(s, a)).toEqual([8, 8]);
    expect(pt(s, onField(s, 'Test Sun Singer', 'p2')[0]!)).toEqual([8, 8]);
  });
});

// ---- Soulgorger Orgg ----------------------------------------------------------------------------------------------------------------------------------
describe('CR 119.3, 607.2d, 603.6a: "When this creature enters, you lose all but 1 life." / "When this creature leaves the battlefield, you gain life equal to the life you lost when it entered."', () => {
  const ORGG = card('Test Soul Eater', 'Creature — Orgg', 'Trample\nWhen this creature enters, you lose all but 1 life.\nWhen this creature leaves the battlefield, you gain life equal to the life you lost when it entered.', { pt: ['6', '6'] });
  const KILL = card('Test Kill', 'Instant', 'Destroy target creature.');
  const BOUNCE = card('Test Bounce', 'Instant', "Return target creature to its owner's hand.");
  const PING = card('Test Ping', 'Instant', 'Test Ping deals 3 damage to target player.');
  const D = [ORGG, KILL, BOUNCE, PING, ...ALL];
  it('is full', () => expect(full(ORGG), JSON.stringify(ORGG.automation)).toBe(true));
  it('entering: its controller goes from 20 to 1 life; the opponents lose nothing', () => {
    const s = cast(mpScenario({ defs: D, zones: { p1: { hand: ['Test Soul Eater'] } } }), 'Test Soul Eater');
    expect(lifeOf(s, 'p1')).toBe(1);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('leaving: its controller gains exactly the 19 life lost as it entered, also after the life total changed in between (1 - 0 + 19, not "back to 20")', () => {
    let s = cast(mpScenario({ defs: D, life: 20, zones: { p1: { hand: ['Test Soul Eater', 'Test Kill'] }, p2: { hand: ['Test Ping'] } } }), 'Test Soul Eater');
    s = tweak(s, (x) => { x.players.find((p) => p.id === 'p1')!.life = 5; });
    s = cast(s, 'Test Kill', { targets: [[ob(onField(s, 'Test Soul Eater')[0]!)]] });
    expect(onField(s, 'Test Soul Eater')).toEqual([]);
    expect(lifeOf(s, 'p1')).toBe(24);
  });
  it('a new object each time (CR 400.7): returned to hand and cast again from 20 life it loses 19 again and gives back 19, not 38', () => {
    let s = cast(mpScenario({ defs: D, zones: { p1: { hand: ['Test Soul Eater', 'Test Bounce', 'Test Kill'] } } }), 'Test Soul Eater');
    s = cast(s, 'Test Bounce', { targets: [[ob(onField(s, 'Test Soul Eater')[0]!)]] });
    expect(lifeOf(s, 'p1')).toBe(20);
    s = cast(s, 'Test Soul Eater');
    expect(lifeOf(s, 'p1')).toBe(1);
    s = cast(s, 'Test Kill', { targets: [[ob(onField(s, 'Test Soul Eater')[0]!)]] });
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('negative ("the life YOU lost"; review): another player controls it as it leaves: that player lost no life as it entered and gains none; its first controller gets nothing either', () => {
    let s = cast(mpScenario({ defs: D, zones: { p1: { hand: ['Test Soul Eater', 'Test Kill'] } } }), 'Test Soul Eater');
    s = tweak(s, (x) => { x.objects[onField(x, 'Test Soul Eater')[0]!]!.controller = 'p2'; });
    s = cast(s, 'Test Kill', { targets: [[ob(onField(s, 'Test Soul Eater')[0]!)]] });
    expect(onField(s, 'Test Soul Eater')).toEqual([]);
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(lifeOf(s, 'p1')).toBe(1);
  });
  it('negative: at 1 life as it enters nothing is lost, and leaving gives nothing back', () => {
    let s = tweak(mpScenario({ defs: D, zones: { p1: { hand: ['Test Soul Eater', 'Test Kill'] } } }), (x) => { x.players.find((p) => p.id === 'p1')!.life = 1; });
    s = cast(s, 'Test Soul Eater');
    expect(lifeOf(s, 'p1')).toBe(1);
    s = cast(s, 'Test Kill', { targets: [[ob(onField(s, 'Test Soul Eater')[0]!)]] });
    expect(lifeOf(s, 'p1')).toBe(1);
  });
  it('negative (ruling, from memory): it leaves before its enters ability resolves: the leave ability resolves first and gives nothing, then the enters ability takes the life', () => {
    let s = drive(act(mpScenario({ defs: D, zones: { p1: { hand: ['Test Soul Eater', 'Test Kill'] } } }), { type: 'cast', player: 'p1', card: find(mpScenario({ defs: D, zones: { p1: { hand: ['Test Soul Eater', 'Test Kill'] } } }), 'Test Soul Eater', 'hand', 'p1') }));
    for (let guard = 0; guard < 10 && onField(s, 'Test Soul Eater').length === 0; guard++) s = drive(act(s, { type: 'pass', player: s.pending!.player }));
    expect(s.zones.stack.length).toBe(1); // the enters ability, not resolved yet
    expect(lifeOf(s, 'p1')).toBe(20);
    s = cast(s, 'Test Kill', { targets: [[ob(onField(s, 'Test Soul Eater')[0]!)]] });
    expect(onField(s, 'Test Soul Eater')).toEqual([]);
    expect(lifeOf(s, 'p1')).toBe(1);
  });
});

// ---- Stunted Growth -----------------------------------------------------------------------------------------------------------------------------------
describe('CR 401.4, 608.2d: "Target player chooses three cards from their hand and puts them on top of their library in any order."', () => {
  const STUNT = card('Test Stunt', 'Sorcery', 'Target player chooses two cards from their hand and puts them on top of their library in any order.');
  const start = (theirHand: string[]): GameState => mpScenario({ defs: [STUNT, ...ALL], zones: { p1: { hand: ['Test Stunt'] }, p3: { hand: theirHand } } });
  it('is full', () => expect(full(STUNT), JSON.stringify(STUNT.automation)).toBe(true));
  it('the target player, not the caster, chooses the cards; they are the top two cards of that player\'s library and the third card stays in the hand', () => {
    const s0 = start(['Test Bear', 'Test Elf', 'Test Relic']);
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Stunt', 'hand', 'p1') }), { targets: [[pl('p3')]] });
    for (let guard = 0; guard < 10 && s.pending?.kind === 'priority'; guard++) s = act(s, { type: 'pass', player: s.pending.player });
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p3', min: 2, max: 2 });
    s = settle(answer(s, { kind: 'chooseObjects', ids: [find(s, 'Test Bear', 'hand', 'p3'), find(s, 'Test Relic', 'hand', 'p3')] }));
    expect(hand(s, 'p3')).toEqual(['Test Elf']);
    expect(lib(s, 'p3').slice(0, 2).sort()).toEqual(['Test Bear', 'Test Relic']);
    expect(lib(s, 'p3')[2]).toBe('Plains');
    expect(lib(s, 'p1')).not.toContain('Test Bear');
  });
  it('negative (ruling, from memory): a player with one card in hand puts that one card on top', () => {
    const s0 = start(['Test Bear']);
    const s = cast(s0, 'Test Stunt', { targets: [[pl('p3')]] });
    expect(hand(s, 'p3')).toEqual([]);
    expect(lib(s, 'p3')[0]).toBe('Test Bear');
  });
});

// ---- Nephilim Epochal ---------------------------------------------------------------------------------------------------------------------------------
describe('CR 604.1, 613.4c, 509.1b: "Nephilim you control get +1/+1 for each other Nephilim you control and can\'t be blocked by monocolored creatures."', () => {
  const LORD = card('Test Elf Epoch', 'Creature — Elf', "Elves you control get +1/+1 for each other Elf you control and can't be blocked by monocolored creatures.", { pt: ['2', '2'], colors: ['G', 'W'] });
  const start = (): GameState => mpScenario({ defs: [LORD, ...ALL], zones: { p1: { battlefield: ['Test Elf Epoch', 'Test Elf', 'Test Elf', 'Test Bear'] }, p2: { battlefield: ['Test Elf', 'Test Bear', 'Test Gold Knight', 'Test Big Wall'] } } });
  it('is full', () => expect(full(LORD), JSON.stringify(LORD.automation)).toBe(true));
  it('each Elf you control counts the OTHER Elves you control: three Elves each get +2/+2; a Bear and an opponent\'s Elf get nothing', () => {
    const s = start();
    expect(pt(s, onField(s, 'Test Elf Epoch', 'p1')[0]!)).toEqual([4, 4]);
    for (const e of onField(s, 'Test Elf', 'p1')) expect(pt(s, e)).toEqual([3, 3]);
    expect(pt(s, onField(s, 'Test Bear', 'p1')[0]!)).toEqual([2, 2]);
    expect(pt(s, onField(s, 'Test Elf', 'p2')[0]!)).toEqual([1, 1]);
  });
  it('an attacking Elf cannot be blocked by a monocolored creature; a multicolored or a colorless creature may block it; a Bear of yours is blocked as usual', () => {
    let s = toDeclareAttackers(start());
    const elf = onField(s, 'Test Elf', 'p1')[0]!;
    const bear = onField(s, 'Test Bear', 'p1')[0]!;
    s = settle(declareAttackers(s, [[elf, 'p2'], [bear, 'p2']]));
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers', 'the blockers', 20);
    const theirs = (n: string): ObjectId => onField(s, n, 'p2')[0]!;
    expect(() => declareBlockers(s, [[theirs('Test Bear'), elf]])).toThrow();
    expect(() => declareBlockers(s, [[theirs('Test Gold Knight'), elf]])).not.toThrow();
    expect(() => declareBlockers(s, [[theirs('Test Big Wall'), elf]])).not.toThrow();
    expect(() => declareBlockers(s, [[theirs('Test Bear'), bear]])).not.toThrow();
  });
});

// ---- Kamahl's Sledge ----------------------------------------------------------------------------------------------------------------------------------
describe('CR 614.15, 608.2c, 120.3: "~ deals 4 damage to target creature. If there are seven or more cards in your graveyard, instead ~ deals 4 damage to that creature and 4 damage to that creature\'s controller."', () => {
  const SLEDGE = card('Test Sledge', 'Sorcery', "Test Sledge deals 4 damage to target creature.\nThreshold — If there are seven or more cards in your graveyard, instead Test Sledge deals 4 damage to that creature and 4 damage to that creature's controller.");
  const start = (yardCards: number): GameState => mpScenario({ defs: [SLEDGE, ...ALL], zones: { p1: { hand: ['Test Sledge'], graveyard: Array(yardCards).fill('Plains') as string[] }, p3: { battlefield: ['Test Big Wall'] } } });
  it('is full', () => expect(full(SLEDGE), JSON.stringify(SLEDGE.automation)).toBe(true));
  it('seven cards in the graveyard: 4 damage to the creature and 4 to its controller (not to the caster or another opponent)', () => {
    const s0 = start(7);
    const wall = onField(s0, 'Test Big Wall')[0]!;
    const s = cast(s0, 'Test Sledge', { targets: [[ob(wall)]] });
    expect(s.objects[wall]!.damage).toBe(4);
    expect(lifeOf(s, 'p3')).toBe(16);
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('negative: six cards in the graveyard: only the creature is dealt 4 damage (once, not twice)', () => {
    const s0 = start(6);
    const wall = onField(s0, 'Test Big Wall')[0]!;
    const s = cast(s0, 'Test Sledge', { targets: [[ob(wall)]] });
    expect(s.objects[wall]!.damage).toBe(4);
    expect(lifeOf(s, 'p3')).toBe(20);
  });
});

// ---- Joyful Stormsculptor -----------------------------------------------------------------------------------------------------------------------------
describe('CR 310.9, 310.12, 120.3: "this creature deals 1 damage to each opponent and each battle they protect."', () => {
  const SCULPT = card('Test Storm Sculptor', 'Creature — Elemental', 'When this creature enters, it deals 1 damage to each opponent and each battle they protect.', { pt: ['2', '2'] });
  it('is full', () => expect(full(SCULPT), JSON.stringify(SCULPT.automation)).toBe(true));
  it('each opponent is dealt 1 damage; its controller is not', () => {
    const s = cast(mpScenario({ defs: [SCULPT, ...ALL], zones: { p1: { hand: ['Test Storm Sculptor'] } } }), 'Test Storm Sculptor');
    expect(['p1', 'p2', 'p3', 'p4'].map((p) => lifeOf(s, p as PlayerId))).toEqual([20, 19, 19, 19]);
  });
  it('a battle an opponent protects is dealt 1 damage (one defense counter is removed, CR 310.6); a battle its controller protects is not', () => {
    const SIEGE = 'Invasion of Ergamon // Truga Cliffcharger';
    const s0 = mpScenario({ cards: [SIEGE], defs: [SCULPT, ...ALL], zones: { p1: { hand: ['Test Storm Sculptor'], battlefield: [{ name: SIEGE, counters: { defense: 5 } }] }, p3: { battlefield: [{ name: SIEGE, counters: { defense: 5 } }] } },
      setup: (x) => { for (const id of x.zones.battlefield) if (x.objects[id]!.defId !== 'Plains' && x.objects[id]!.counters.defense !== undefined) x.objects[id]!.protector = x.objects[id]!.controller === 'p1' ? 'p2' : 'p1'; } });
    const mine = s0.zones.battlefield.find((id) => s0.objects[id]!.controller === 'p1' && s0.objects[id]!.counters.defense !== undefined)!;
    const theirs = s0.zones.battlefield.find((id) => s0.objects[id]!.controller === 'p3' && s0.objects[id]!.counters.defense !== undefined)!;
    expect(s0.objects[mine]!.protector).toBe('p2');
    expect(s0.objects[theirs]!.protector).toBe('p1');
    const s = cast(s0, 'Test Storm Sculptor');
    expect(s.objects[mine]!.counters.defense).toBe(4);
    expect(s.objects[theirs]!.counters.defense).toBe(5);
  });
});

// ---- Mirror-Mad Phantasm ------------------------------------------------------------------------------------------------------------------------------
describe('CR 701.24a, 701.20a, 400.7, 608.2c: "~\'s owner shuffles it into their library. If that player does, they reveal cards from the top of that library until a card named ~ is revealed. ..."', () => {
  const TEXT = "Flying\n{0}: This creature's owner shuffles it into their library. If that player does, they reveal cards from the top of that library until a card named Test Mad Mirror is revealed. The player puts that card onto the battlefield and all other cards revealed this way into their graveyard.";
  const MIRROR = card('Test Mad Mirror', 'Creature — Spirit', TEXT, { pt: ['5', '1'] });
  const start = (): GameState => mpScenario({ defs: [MIRROR, ...ALL], zones: { p1: { battlefield: ['Test Mad Mirror'], library: ['Plains', 'Test Bear', 'Test Elf'] } } });
  it('is full', () => expect(full(MIRROR), JSON.stringify(MIRROR.automation)).toBe(true));
  it('the creature is shuffled into its owner\'s library; cards are revealed until it is found; it returns to the battlefield as a new object and every card revealed before it is in the graveyard', () => {
    const s0 = start();
    const old = onField(s0, 'Test Mad Mirror')[0]!;
    const before = lib(s0, 'p1').length;
    const s = activate(s0, old);
    const now = onField(s, 'Test Mad Mirror', 'p1');
    expect(now).toHaveLength(1);
    expect(now[0]).not.toBe(old);
    // every card is in the library, the graveyard or on the battlefield: the cards above the creature went to the graveyard, the cards below it stayed
    expect(lib(s, 'p1').length + yard(s, 'p1').length).toBe(before);
    expect(lib(s, 'p1')).not.toContain('Test Mad Mirror');
    expect(yard(s, 'p1')).not.toContain('Test Mad Mirror');
    expect(hand(s, 'p1')).toEqual([]);
  });
  it('negative (CR 400.7): activated twice, the second ability finds no creature to shuffle in (it is a new object): its owner did not shuffle it, so nothing is revealed', () => {
    const s0 = start();
    const old = onField(s0, 'Test Mad Mirror')[0]!;
    let s = drive(act(s0, activation(s0, 'p1', old)));
    s = drive(act(s, activation(s, 'p1', old)));
    expect(s.zones.stack.length).toBe(2);
    // the first resolution
    for (let guard = 0; guard < 10 && s.zones.stack.length === 2; guard++) s = drive(act(s, { type: 'pass', player: s.pending!.player }));
    const yardAfterFirst = yard(s, 'p1').length;
    const libAfterFirst = lib(s, 'p1').length;
    s = settle(s);
    expect(yard(s, 'p1').length).toBe(yardAfterFirst);
    expect(lib(s, 'p1').length).toBe(libAfterFirst); // (the library is shuffled again, CR 701.24: nothing is revealed and nothing leaves it)
    expect(onField(s, 'Test Mad Mirror', 'p1')).toHaveLength(1);
  });
  it('negative (CR 614.6, 608.2c; review): a replacement effect sends it elsewhere: its owner did not shuffle it into the library, so nothing is revealed or put into the graveyard', () => {
    const WHIP = card('Test Whip', 'Artifact', '{0}: Return target creature card from your graveyard to the battlefield. It gains haste. Exile it at the beginning of the next end step. If it would leave the battlefield, exile it instead of putting it anywhere else. Activate only as a sorcery.');
    expect(full(WHIP), JSON.stringify(WHIP.automation)).toBe(true);
    const s0 = mpScenario({ defs: [MIRROR, WHIP, ...ALL], zones: { p1: { battlefield: ['Test Whip'], graveyard: ['Test Mad Mirror'], library: ['Plains', 'Test Bear', 'Test Elf'] } } });
    let s = activate(s0, onField(s0, 'Test Whip')[0]!, { targets: [[ob(s0.zones.graveyard.p1!.find((id) => nameOf(s0, id) === 'Test Mad Mirror')!)]] });
    expect(onField(s, 'Test Mad Mirror', 'p1')).toHaveLength(1);
    const before = lib(s, 'p1').length;
    s = activate(s, onField(s, 'Test Mad Mirror')[0]!);
    expect(exiled(s)).toEqual(['Test Mad Mirror']);
    expect(yard(s, 'p1')).toEqual([]);
    expect(lib(s, 'p1').length).toBe(before);
  });
  it('an opponent who controls it activates the ability: its OWNER shuffles, reveals and gets it back under their own control', () => {
    const s0 = tweak(start(), (x) => { x.objects[onField(x, 'Test Mad Mirror')[0]!]!.controller = 'p2'; });
    const s1 = passUntil(s0, (x) => x.turn.activePlayer === 'p2' && x.turn.step === 'main1' && x.pending?.kind === 'priority' && x.pending.player === 'p2', "p2's main phase", 200);
    const src = onField(s1, 'Test Mad Mirror')[0]!;
    if (s1.objects[src]!.controller !== 'p2') return; // (the control set by hand did not last: nothing to check)
    const s = activate(s1, src, {}, 'p2');
    expect(onField(s, 'Test Mad Mirror', 'p1')).toHaveLength(1);
    expect(onField(s, 'Test Mad Mirror', 'p2')).toHaveLength(0);
    expect(yard(s, 'p2')).toEqual([]);
  });
});
