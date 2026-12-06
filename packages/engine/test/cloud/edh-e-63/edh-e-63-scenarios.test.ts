/**
 * Commander group E, round edh-e-63 (code edhe63): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10), in four-player games. Each test is named after the rule it checks, with its negative case. CR cites checked against the Comprehensive Rules text of 2026-09-25
 * (media.wizards.com) unless the record lists them as unverified; the Scryfall rulings of the real cards were read (2026-11-07).
 *
 *   CR 406.3, 102.3, 607.2a    "When this creature enters, exile a card from the top of your library face down for each opponent you have." + "put a card exiled with it into its owner's hand"
 *   CR 603.2c, 701.13a, 607.2a "Whenever you discard one or more cards, exile them from your graveyard." + "When this creature dies, put the cards exiled with it into their owner's hand."
 *   CR 601.2, 118.9, 608.2c    "You may cast the exiled card without paying its mana cost if it's an instant spell with mana value 2 or less. If you don't, put that card into your hand."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type PlayerId, type TargetChoice } from '../../../src/index';
import { applyAction } from '../../../src/index';
import { act, answer, find, legal } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const zoneNames = (s: GameState, zone: 'hand' | 'graveyard' | 'library' | 'exile' | 'battlefield', p?: PlayerId): string[] => {
  const ids = zone === 'exile' || zone === 'battlefield' ? s.zones[zone].filter((id) => p === undefined || s.objects[id]!.owner === p) : s.zones[zone][p!]!;
  return ids.map((id) => nameOf(s, id));
};
const object = (id: ObjectId): TargetChoice => ({ kind: 'object', id }) as TargetChoice;

interface Script { yes?: boolean[]; pick?: (string | string[])[]; targets?: TargetChoice[][]; numbers?: number[] }
/** Answer the decisions that come up until someone has priority. `pick` names (in order) the cards chosen among the options of each object choice. */
function drive(s0: GameState, script: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 100 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: script.numbers?.shift() ?? p.min });
    else if (p.kind === 'chooseObjects') {
      const want = script.pick?.shift();
      const wanted = want === undefined ? undefined : Array.isArray(want) ? want : [want];
      const ids = wanted === undefined ? p.options.slice(0, p.min) : wanted.map((w) => p.options.find((o) => nameOf(s, o) === w)).filter((x): x is ObjectId => x !== undefined);
      s = answer(s, { kind: 'chooseObjects', ids });
    } else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
function settle(s0: GameState, script: Script = {}): GameState {
  let s = drive(s0, script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 60; guard++) s = drive(act(s, { type: 'pass', player: s.pending.player }), script);
  return s;
}
const cast = (s: GameState, name: string, script: Script = {}, who: PlayerId = 'p1'): GameState => settle(drive(act(s, { type: 'cast', player: who, card: find(s, name, 'hand', who) }), script), script);

const FOREST = card('Forest', 'Basic Land — Forest', '');
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const GIANT = card('Test Giant', 'Creature — Giant', '', { pt: ['4', '4'] });

// ---- Wall of Mourning ------------------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 406.3, 102.3, 607.2a: "exile a card from the top of your library face down for each opponent you have" and "put a card exiled with it into its owner\'s hand"', () => {
  const WALL = card('Test Wall', 'Creature — Wall', 'Defender\nWhen this creature enters, exile a card from the top of your library face down for each opponent you have.\nAt the beginning of your end step, put a card exiled with this creature into its owner\'s hand.', { pt: ['0', '4'] });
  const lib = ['Test Bear', 'Test Giant', 'Forest', 'Test Bear'];
  it('is automated', () => expect(full(WALL)).toBe(true));
  it('in a four-player game it exiles three cards from the top of YOUR library face down (one for each of the three opponents) and nothing else', () => {
    const s0 = mpScenario({ defs: [WALL, BEAR, GIANT, FOREST], zones: { p1: { hand: ['Test Wall'], library: ['Forest', ...lib] } } });
    const before = s0.zones.library['p1']!.length;
    const s = cast(s0, 'Test Wall');
    expect(zoneNames(s, 'exile', 'p1')).toEqual(['Test Bear', 'Test Giant', 'Forest']);
    expect(s.zones.library['p1']!.length).toBe(before - 3);
    expect(zoneNames(s, 'library', 'p1')[0]).toBe('Test Bear');
    for (const id of s.zones.exile) expect(s.objects[id]!.faceDown).toBe(true);
    expect([s.zones.library['p2']!.length, s.zones.library['p3']!.length, s.zones.library['p4']!.length]).toEqual([s0.zones.library['p2']!.length, s0.zones.library['p3']!.length, s0.zones.library['p4']!.length]);
  });
  it('negative: in a three-player game it exiles two cards (one for each of the two opponents)', () => {
    const s0 = mpScenario({ players: 3, defs: [WALL, BEAR, GIANT, FOREST], zones: { p1: { hand: ['Test Wall'], library: ['Forest', ...lib] } } });
    const s = cast(s0, 'Test Wall');
    expect(zoneNames(s, 'exile', 'p1')).toEqual(['Test Bear', 'Test Giant']);
  });
  it('the end-step ability puts ONE of the cards it exiled into its owner\'s hand (the linked ability, CR 607.2a), the rest stay in exile', () => {
    let s = cast(mpScenario({ defs: [WALL, BEAR, GIANT, FOREST], zones: { p1: { hand: ['Test Wall'], library: ['Forest', ...lib] } } }), 'Test Wall');
    for (let g = 0; g < 40 && s.turn.step !== 'end'; g++) s = drive(act(s, { type: 'pass', player: s.pending!.player }));
    expect(s.turn.step).toBe('end');
    s = settle(s, { pick: ['Test Giant'] });
    expect(zoneNames(s, 'hand', 'p1')).toContain('Test Giant');
    expect(zoneNames(s, 'exile', 'p1').sort()).toEqual(['Forest', 'Test Bear']);
  });
});

// ---- Toluz -----------------------------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 603.2c, 701.13a, 607.2a, 400.3: "Whenever you discard one or more cards, exile them from your graveyard." and "When this creature dies, put the cards exiled with it into their owner\'s hand."', () => {
  const CONDUCTOR = card('Test Conductor', 'Creature — Wizard', 'Whenever you discard one or more cards, exile them from your graveyard.\nWhen this creature dies, put the cards exiled with it into their owner\'s hand.', { pt: ['1', '1'] });
  const DUMP = card('Test Dump', 'Sorcery', 'Discard two cards.');
  const PEST = card('Test Pest', 'Sorcery', 'Target opponent discards a card.');
  const BOLT = card('Test Slay', 'Sorcery', 'Destroy target creature.');
  const setup = (): GameState => mpScenario({ defs: [CONDUCTOR, DUMP, PEST, BOLT, BEAR, GIANT, FOREST], zones: {
    p1: { battlefield: ['Test Conductor'], hand: ['Test Dump', 'Test Pest', 'Test Slay', 'Test Bear', 'Test Giant', 'Forest'] }, p2: { hand: ['Test Bear'] } } });
  it('is automated', () => expect(full(CONDUCTOR)).toBe(true));
  it('discarding two cards at once exiles both of them from your graveyard (one batch, one trigger); the spell itself goes to the graveyard', () => {
    const s = cast(setup(), 'Test Dump', { pick: [['Test Bear', 'Test Giant']] });
    expect(zoneNames(s, 'exile', 'p1').sort()).toEqual(['Test Bear', 'Test Giant']);
    expect(zoneNames(s, 'graveyard', 'p1')).toEqual(['Test Dump']);
  });
  it('negative: an opponent discarding a card is not "you": nothing is exiled', () => {
    const s = cast(setup(), 'Test Pest', { targets: [[{ kind: 'player', id: 'p2' } as TargetChoice]] });
    expect(zoneNames(s, 'graveyard', 'p2')).toEqual(['Test Bear']);
    expect(zoneNames(s, 'exile')).toEqual([]);
  });
  it('when it dies, the cards it exiled go to their OWNER\'s hand; a card another effect exiled is not among them', () => {
    let s = cast(setup(), 'Test Dump', { pick: [['Test Bear', 'Test Giant']] });
    const conductor = find(s, 'Test Conductor', 'battlefield', 'p1');
    s = cast(s, 'Test Slay', { targets: [[object(conductor)]] });
    expect(zoneNames(s, 'battlefield')).not.toContain('Test Conductor');
    expect(zoneNames(s, 'hand', 'p1')).toEqual(expect.arrayContaining(['Test Bear', 'Test Giant']));
    expect(zoneNames(s, 'exile')).toEqual([]);
  });
  it('negative: it dying before anything was exiled returns nothing', () => {
    let s = setup();
    const before = zoneNames(s, 'hand', 'p1').length;
    s = cast(s, 'Test Slay', { targets: [[object(find(s, 'Test Conductor', 'battlefield', 'p1'))]] });
    expect(zoneNames(s, 'hand', 'p1').length).toBe(before - 1); // only the Slay left the hand
  });
});

// ---- Discover the Impossible -----------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 601.2, 118.9, 608.2c: "Look at the top five cards of your library. Exile one of them face down and put the rest on the bottom of your library in a random order. You may cast the exiled card without paying its mana cost if it\'s an instant spell with mana value 2 or less. If you don\'t, put that card into your hand."', () => {
  const DISCOVER = card('Test Discover', 'Sorcery', 'Look at the top five cards of your library. Exile one of them face down and put the rest on the bottom of your library in a random order. You may cast the exiled card without paying its mana cost if it\'s an instant spell with mana value 2 or less. If you don\'t, put that card into your hand.', { cost: '{0}' });
  const SPARK = card('Test Spark', 'Instant', 'Target opponent loses 2 life.', { cost: '{1}' });
  const FLARE = card('Test Flare', 'Instant', 'Target opponent loses 3 life.', { cost: '{2}{R}' });
  const RITUAL = card('Test Ritual', 'Sorcery', 'Target opponent loses 4 life.', { cost: '{1}' });
  const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
  const setup = (): GameState => mpScenario({ defs: [DISCOVER, SPARK, FLARE, RITUAL, BEAR, FOREST], zones: { p1: { hand: ['Test Discover'], library: ['Forest', 'Test Spark', 'Test Flare', 'Test Ritual', 'Test Bear', 'Forest'] } } });
  const run = (pick: string, yes: boolean): GameState => cast(setup(), 'Test Discover', { pick: [pick], yes: [yes], targets: [[{ kind: 'player', id: 'p2' } as TargetChoice]] });
  it('is automated', () => expect(full(DISCOVER)).toBe(true));
  it('an instant with mana value 2 or less: cast for free when you say yes (it resolves: the opponent loses 2 life) and it is not put into your hand', () => {
    const s = run('Test Spark', true);
    expect(lifeOf(s, 'p2')).toBe(18);
    expect(zoneNames(s, 'hand', 'p1')).not.toContain('Test Spark');
    expect(zoneNames(s, 'graveyard', 'p1')).toContain('Test Spark');
  });
  it('the same card when you say no: put into your hand instead ("If you don\'t")', () => {
    const s = run('Test Spark', false);
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(zoneNames(s, 'hand', 'p1')).toContain('Test Spark');
  });
  it('negative: an instant with mana value 3 cannot be cast this way even if you would: it goes to your hand', () => {
    const s = run('Test Flare', true);
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(zoneNames(s, 'hand', 'p1')).toContain('Test Flare');
    expect(zoneNames(s, 'graveyard', 'p1')).not.toContain('Test Flare');
  });
  it('negative: a sorcery with mana value 1 cannot be cast this way: it goes to your hand', () => {
    const s = run('Test Ritual', true);
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(zoneNames(s, 'hand', 'p1')).toContain('Test Ritual');
  });
  it('the other four cards go to the bottom of the library (the chosen card is not among them) and nothing else changes', () => {
    const s = run('Test Bear', false);
    const library = zoneNames(s, 'library', 'p1');
    expect(library.slice(-4).sort()).toEqual(['Forest', 'Test Flare', 'Test Ritual', 'Test Spark']);
    expect(zoneNames(s, 'hand', 'p1')).toContain('Test Bear');
  });
});
