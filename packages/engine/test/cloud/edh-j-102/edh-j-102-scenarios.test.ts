/**
 * edh-j-102 (Commander group B/D, part 2): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10), in
 * four-player games. Each test is named after the rule it checks, with its negative case. CR cites are from memory unless marked; Scryfall rulings
 * of each card made full were read where the network allowed.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { mpScenario, passUntil } from '../../m12/rules/helpers';
import { getChars } from '../../../src/rules/characteristics';
import { declareAttackers, declareBlockers, toDeclareAttackers } from '../../m4/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const pl = (id: PlayerId): TargetChoice => ({ kind: 'player', id }) as TargetChoice;
const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const inZone = (s: GameState, name: string, zone: 'hand' | 'graveyard' | 'battlefield' | 'exile', p?: PlayerId): number =>
  (zone === 'battlefield' ? s.zones.battlefield : zone === 'exile' ? s.zones.exile : s.zones[zone][p!]!).filter((id) => nameOf(s, id) === name && (zone !== 'exile' || s.objects[id]!.owner === p)).length;
const handSize = (s: GameState, p: PlayerId): number => s.zones.hand[p]!.length;

interface Script { numbers?: number[]; yes?: boolean[]; targets?: TargetChoice[][]; options?: string[][]; objects?: (string[] | ((options: string[], s: GameState) => string[]))[] }
/** Answer the decisions that come up until someone has priority. */
function drive(s0: GameState, script: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 100 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: script.options?.shift() ?? p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'chooseObjects') { const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: typeof pick === 'function' ? pick(p.options as string[], s) : pick ?? (p.options as string[]).slice(0, p.min) }); }
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: script.numbers?.shift() ?? p.min });
    else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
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
const idOn = (s: GameState, name: string, owner?: PlayerId): ObjectId => s.zones.battlefield.find((x) => nameOf(s, x) === name && (owner === undefined || s.objects[x]!.controller === owner))!;
const offeredOn = (s: GameState, id: ObjectId, player: PlayerId = 'p1'): { key: string; text: string }[] =>
  legalActions(s, player).filter((l) => l.kind === 'activate' && l.object === id).map((l) => ({ key: (l.action as { ability: string }).ability, text: l.label.replace(/^[^:]*: /, '') }));
const activateText = (s: GameState, id: ObjectId, text: RegExp, script: Script = {}, player: PlayerId = 'p1'): GameState => {
  const hit = offeredOn(s, id, player).find((x) => text.test(x.text));
  if (!hit) throw new Error(`no ability ${text} offered on ${id}: ${JSON.stringify(offeredOn(s, id, player))}`);
  return settle(drive(act(s, { type: 'activate', player, source: id, ability: hit.key } as never), script), script);
};
const castable = (s: GameState, name: string, player: PlayerId = 'p1'): boolean => legalActions(s, player).some((l) => l.kind === 'cast' && nameOf(s, (l.action as { card: string }).card) === name);
const castableFromExile = (s: GameState, name: string, player: PlayerId = 'p1'): boolean => legalActions(s, player).some((l) => l.kind === 'cast' && nameOf(s, (l.action as { card: string }).card) === name && s.zones.exile.includes((l.action as { card: string }).card));

// ---- Kotose, the Silent Spider: exile target card other than a basic land card from an opponent's graveyard, search for the same name, play one of the exiled cards for as long as you control it -----

const SPIDER = card('Test Spider', 'Creature — Spider', "When this creature enters, exile target card other than a basic land card from an opponent's graveyard. Search that player's graveyard, hand, and library for any number of cards with the same name as that card and exile them. Then that player shuffles. For as long as you control this creature, you may play one of the exiled cards, and you may spend mana as though it were mana of any color to cast it.", { pt: ['2', '2'] });
const BOLT = card('Test Bolt', 'Instant', 'Test Bolt deals 1 damage to target player.', { cost: '{R}', colors: ['R'] });
const OTHER = card('Test Other', 'Instant', 'Test Other deals 1 damage to target player.', { cost: '{R}', colors: ['R'] });
const SMITE = card('Test Smite', 'Sorcery', 'Destroy target creature.');
const BLANK = card('Test Blank', 'Creature — Spider', '', { pt: ['1', '1'] });
describe('CR 607.2a, 611.2b, 609.4b, 601.3: Kotose-style "play one of the exiled cards"', () => {
  const pickAll = (options: string[]): string[] => options;
  const setup = (gy: string[] = ['Test Bolt', 'Test Other']): GameState => mpScenario({
    cards: ['Forest', 'Mountain'], defs: [SPIDER, BOLT, OTHER, BLANK],
    zones: { p1: { hand: ['Test Spider'], battlefield: [{ name: 'Forest' }, { name: 'Forest' }] }, p2: { graveyard: gy, hand: ['Test Bolt'], library: ['Test Bolt', 'Test Other'] } },
  });
  const run = (s0: GameState, target: string): GameState => cast(s0, 'Test Spider', { targets: [[{ kind: 'object', id: find(s0, target, 'graveyard', 'p2') } as TargetChoice]], objects: [pickAll] });
  it('is automated', () => expect(full(SPIDER)).toBe(true));
  it('exiles the target and every card with its name from that player\'s graveyard, hand and library, and not a card of another name', () => {
    const s = run(setup(['Test Bolt', 'Test Bolt', 'Test Other']), 'Test Bolt');
    expect(inZone(s, 'Test Bolt', 'exile', 'p2')).toBe(4);
    expect(inZone(s, 'Test Bolt', 'graveyard', 'p2') + inZone(s, 'Test Bolt', 'hand', 'p2')).toBe(0);
    expect(inZone(s, 'Test Other', 'graveyard', 'p2')).toBe(1);
  });
  it('the exiled card can be cast with mana of any color (Forests for a {R} spell), once: after one is cast the others cannot be played (ruling: exactly one)', () => {
    const s = run(setup(['Test Bolt', 'Test Bolt']), 'Test Bolt');
    expect(castableFromExile(s, 'Test Bolt')).toBe(true);
    const s2 = cast2(s);
    expect(lifeOf(s2, 'p3')).toBe(19);
    expect(castableFromExile(s2, 'Test Bolt')).toBe(false);
  });
  function cast2(s: GameState): GameState {
    const l = legalActions(s, 'p1').find((x) => x.kind === 'cast' && s.zones.exile.includes((x.action as { card: string }).card))!;
    return settle(drive(act(s, l.action as never), { targets: [[pl('p3')]] }), { targets: [[pl('p3')]] });
  }
  it('another player cannot play the exiled cards (the negative case)', () => {
    const s = run(setup(), 'Test Bolt');
    expect(castableFromExile(s, 'Test Bolt', 'p2')).toBe(false);
  });
  it('a card of another name than the target is not exiled: it is not castable from exile (the negative case)', () => {
    const s = run(setup(), 'Test Bolt');
    expect(castableFromExile(s, 'Test Other')).toBe(false);
  });
  it('once the creature has left the battlefield the exiled cards cannot be played any more (the negative case)', () => {
    const s0 = mpScenario({
      cards: ['Forest'], defs: [SPIDER, BOLT, SMITE],
      zones: { p1: { hand: ['Test Spider', 'Test Smite'], battlefield: [{ name: 'Forest' }, { name: 'Forest' }] }, p2: { graveyard: ['Test Bolt'] } },
    });
    const s = run(s0, 'Test Bolt');
    expect(castableFromExile(s, 'Test Bolt')).toBe(true);
    const gone = cast(s, 'Test Smite', { targets: [[{ kind: 'object', id: idOn(s, 'Test Spider') } as TargetChoice]] });
    expect(inZone(gone, 'Test Spider', 'battlefield')).toBe(0);
    expect(castableFromExile(gone, 'Test Bolt')).toBe(false);
  });
});

// ---- Cemetery Desecrator: "When this creature enters or dies, exile another card from a graveyard. When you do, choose one -- ..." -----------------------------------------------------------

const DESECRATOR = card('Test Desecrator', 'Creature — Zombie', 'When this creature enters or dies, exile another card from a graveyard. When you do, choose one --\n• Remove X counters from target permanent, where X is the mana value of the exiled card.\n• Target creature an opponent controls gets -X/-X until end of turn, where X is the mana value of the exiled card.', { pt: ['2', '2'] });
const FAT = card('Test Fat', 'Creature — Beast', '', { cost: '{3}', pt: ['3', '3'] });
const COUNTERED = card('Test Counted', 'Artifact', 'This artifact enters with five charge counters on it.');
const VICTIM = card('Test Victim', 'Creature — Beast', '', { pt: ['4', '4'] });
const countersOn = (s: GameState, id: ObjectId): number => Object.values((s.objects[id] as unknown as { counters?: Record<string, number> }).counters ?? {}).reduce((a, b) => a + b, 0);
describe('CR 603.12, 700.2, 400.7, 107.3: Cemetery Desecrator-style "exile another card from a graveyard. When you do, choose one --"', () => {
  const setup = (gy2: string[] = ['Test Fat']): GameState => mpScenario({
    defs: [DESECRATOR, FAT, COUNTERED, VICTIM, SMITE],
    zones: { p1: { hand: ['Test Desecrator', 'Test Smite'] }, p2: { graveyard: gy2, battlefield: [{ name: 'Test Counted' }, { name: 'Test Victim' }] } },
    setup: (st) => { st.objects[find(st, 'Test Counted', 'battlefield', 'p2')]!.counters['charge'] = 5; },
  });
  const pickCard = (name: string) => (options: string[], s: GameState): string[] => [options.find((o) => nameOf(s, o) === name)!];
  it('is automated', () => expect(full(DESECRATOR)).toBe(true));
  it('mode two: -X/-X on an opponent\'s creature where X is the exiled card\'s mana value (3): the 4/4 becomes a 1/1', () => {
    const s0 = setup();
    const victim = idOn(s0, 'Test Victim', 'p2');
    const s = cast(s0, 'Test Desecrator', { objects: [pickCard('Test Fat')], options: [['1']], targets: [[{ kind: 'object', id: victim } as TargetChoice]] });
    expect(inZone(s, 'Test Fat', 'exile', 'p2')).toBe(1);
    expect([Number(getChars(s, victim).power), Number(getChars(s, victim).toughness)]).toEqual([1, 1]);
  });
  it('mode one: removes X counters (3 of the 5) from the target permanent', () => {
    const s0 = setup();
    const art = idOn(s0, 'Test Counted', 'p2');
    expect(countersOn(s0, art)).toBe(5);
    const s = cast(s0, 'Test Desecrator', { objects: [pickCard('Test Fat')], options: [['0']], targets: [[{ kind: 'object', id: art } as TargetChoice]], numbers: [3] });
    expect(countersOn(s, art)).toBe(2);
  });
  it('without any other card in a graveyard nothing is exiled and the reflexive trigger never happens (the negative case)', () => {
    const s = cast(setup([]), 'Test Desecrator');
    expect(s.zones.stack.length).toBe(0);
    expect(s.pending?.kind).toBe('priority');
    expect(inZone(s, 'Test Desecrator', 'battlefield')).toBe(1);
  });
  it('"another": when it dies its own card in the graveyard is not exiled; the one other card there (the Smite that destroyed it) is (the negative case)', () => {
    let s = cast(setup([]), 'Test Desecrator');
    s = cast(s, 'Test Smite', { targets: [[{ kind: 'object', id: idOn(s, 'Test Desecrator') } as TargetChoice], [{ kind: 'object', id: idOn(s, 'Test Victim') } as TargetChoice]], options: [['1']] });
    expect(inZone(s, 'Test Desecrator', 'graveyard', 'p1')).toBe(1);
    expect(inZone(s, 'Test Desecrator', 'exile', 'p1')).toBe(0);
    expect(inZone(s, 'Test Smite', 'exile', 'p1')).toBe(1);
  });
});

// ---- Turf War: "Whenever a creature deals combat damage to a player, if that player controls one or more lands with contested counters on them, that creature's controller gains control of one of those lands of their choice and untaps it." --

const TURF = card('Test Turf', 'Enchantment', "Whenever a creature deals combat damage to a player, if that player controls one or more lands with contested counters on them, that creature's controller gains control of one of those lands of their choice and untaps it.");
const BRUTE = card('Test Brute', 'Creature — Giant', '', { pt: ['3', '3'] });
describe('CR 603.4, 608.2d, 613.1b, 701.26b: Turf War-style "gains control of one of those lands of their choice and untaps it"', () => {
  const landsOf = (s: GameState, p: PlayerId): ObjectId[] => s.zones.battlefield.filter((x) => nameOf(s, x) === 'Mountain' && s.objects[x]!.controller === p);
  const setup = (contested: number, plain = 1): GameState => mpScenario({
    cards: ['Mountain'], defs: [TURF, BRUTE],
    zones: { p1: { battlefield: [{ name: 'Test Brute' }] }, p2: { battlefield: [...Array(contested + plain).fill({ name: 'Mountain' }), { name: 'Test Turf' }] } },
    setup: (st) => { landsOf(st, 'p2').slice(0, contested).forEach((id) => { st.objects[id]!.counters['contested'] = 1; st.objects[id]!.tapped = true; }); },
  });
  const attack = (s0: GameState, pick?: (s: GameState, options: string[]) => string): GameState => {
    const s1 = toDeclareAttackers(s0);
    let s = declareAttackers(s1, [[find(s1, 'Test Brute', 'battlefield', 'p1'), 'p2']]);
    for (let g = 0; g < 60 && s.turn.step !== 'main2' && !s.result; g++) {
      if (!s.pending) break;
      if (s.pending.kind === 'declareBlockers') s = declareBlockers(s, []);
      else if (s.pending.kind === 'chooseObjects') { const o = s.pending.options as string[]; s = answer(s, { kind: 'chooseObjects', ids: [pick ? pick(s, o) : o[0]!] }); }
      else if (s.pending.kind === 'priority') s = act(s, { type: 'pass', player: s.pending.player });
      else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected ${s.pending.kind}`);
    }
    return s;
  };
  it('is automated', () => expect(full(TURF)).toBe(true));
  it('the attacker\'s controller gains control of one contested land, untapped; the other contested land and the plain land stay with their controller', () => {
    const s = attack(setup(2, 1));
    expect(landsOf(s, 'p1').length).toBe(1);
    expect(landsOf(s, 'p2').length).toBe(2);
    const got = landsOf(s, 'p1')[0]!;
    expect(s.objects[got]!.counters['contested']).toBe(1);
    expect(s.objects[got]!.tapped).toBe(false);
  });
  it('the offered lands are only the contested ones (the plain land is not among them) (the negative case)', () => {
    let offered: string[] = [];
    const s0 = setup(2, 1);
    const plainLand = landsOf(s0, 'p2').find((id) => s0.objects[id]!.counters['contested'] === undefined)!;
    attack(s0, (st, o) => { offered = o; return o[0]!; });
    expect(offered.length).toBe(2);
    expect(offered).not.toContain(plainLand);
  });
  it('with no contested land the trigger does nothing (the intervening "if", the negative case)', () => {
    const s = attack(setup(0, 2));
    expect(landsOf(s, 'p1').length).toBe(0);
    expect(landsOf(s, 'p2').length).toBe(2);
  });
});

// ---- Soulfire Grand Master: "The next time you cast an instant or sorcery spell from your hand this turn, put that card into your hand instead of into your graveyard as it resolves." -------

const GRAND = card('Test Master', 'Creature — Human Wizard', '{0}: The next time you cast an instant or sorcery spell from your hand this turn, put that card into your hand instead of into your graveyard as it resolves.', { pt: ['2', '2'] });
const SPARK = card('Test Spark', 'Instant', 'Test Spark deals 1 damage to target player.');
const NOPE = card('Test Nope', 'Instant', 'Counter target spell.');
describe('CR 614.1a, 608.2n, 601.2a, 611.2: Soulfire Grand Master-style "put that card into your hand instead of into your graveyard as it resolves"', () => {
  const setup = (hand = ['Test Spark', 'Test Spark']): GameState => mpScenario({ defs: [GRAND, SPARK, NOPE], zones: { p1: { hand, battlefield: [{ name: 'Test Master' }] }, p2: { hand: ['Test Nope'] } } });
  const arm = (s: GameState): GameState => activateText(s, idOn(s, 'Test Master'), /next time you cast/);
  const spark = (s: GameState): GameState => cast(s, 'Test Spark', { targets: [[pl('p2')]] });
  it('is automated', () => expect(full(GRAND)).toBe(true));
  it('the next instant cast from hand returns to the hand when it resolves; the one after it goes to the graveyard (the effect is used up)', () => {
    let s = spark(arm(setup()));
    expect(lifeOf(s, 'p2')).toBe(19);
    expect(inZone(s, 'Test Spark', 'hand', 'p1')).toBe(2); // came back
    expect(inZone(s, 'Test Spark', 'graveyard', 'p1')).toBe(0);
    s = spark(s);
    expect(inZone(s, 'Test Spark', 'graveyard', 'p1')).toBe(1);
    expect(inZone(s, 'Test Spark', 'hand', 'p1')).toBe(1);
  });
  it('without the activation the spell goes to the graveyard (the negative case)', () => {
    const s = spark(setup());
    expect(inZone(s, 'Test Spark', 'graveyard', 'p1')).toBe(1);
    expect(inZone(s, 'Test Spark', 'hand', 'p1')).toBe(1);
  });
  it('a countered spell is not returned to the hand, and the effect is used up all the same (rulings 2014-11-24)', () => {
    const s0 = arm(setup());
    // p1 casts a spark; p2 counters it with Test Nope
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Spark', 'hand', 'p1') }), { targets: [[pl('p2')]] });
    s = act(s, { type: 'pass', player: 'p1' });
    const spark1 = s.zones.stack[0]!;
    s = drive(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Nope', 'hand', 'p2') }), { targets: [[{ kind: 'object', id: spark1 } as TargetChoice]] });
    s = settle(s);
    expect(inZone(s, 'Test Spark', 'graveyard', 'p1')).toBe(1);
    expect(inZone(s, 'Test Spark', 'hand', 'p1')).toBe(1);
    s = spark(s);
    expect(inZone(s, 'Test Spark', 'graveyard', 'p1')).toBe(2); // the second one is not returned either
  });
});
