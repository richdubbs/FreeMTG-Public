/**
 * Played engine scenarios for parser/templates/zz-cloud/nau-1.json (`eff.nau1.copy.spell.sizedSubtypeCreature`) and companion Nauctis mechanics, using
 * synthetic cards compiled by `compileCard` (invented names, design 6.10). Rules verified against the Comprehensive Rules (effective 2026-09-25):
 *
 *   CR 707.9b, 707.10, 707.10f, 608.3f, 205.1b, 613.4b
 *     "Whenever you cast an artifact or creature spell, copy it, except the copy is a 1/1 Fish creature in addition to its other types."
 *     - copying a noncreature artifact spell resolves as a 1/1 Fish Artifact Creature token that retains the artifact's abilities
 *     - copying a creature spell resolves as a 1/1 Creature token retaining its prior subtypes alongside Fish and its abilities
 *     - instants, enchantments and an opponent's spells do not trigger it
 *   CR 700.5, 601.2f
 *     "This spell costs {X} less to cast, where X is your devotion to blue."
 *   CR 602.5b, 605.1a, 110.4
 *     "{T}, Exile this artifact: Add three mana of any one color. Activate only if there are eight or more permanent cards in your graveyard."
 *   CR 111.10g, 603.2c, 603.7
 *     discarding a land card -> exile from graveyard -> delayed return to the battlefield tapped at the beginning of the next end step
 *   CR 702.177a
 *     Exhaust activated ability may be activated only once per permanent
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type Color, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, advanceTo, answer, find, findAll, legal, life, pass, pool, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; cost?: string; colors?: string[] } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [],
    ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}),
  } as OracleCard);
}

const full = (d: CardDef): boolean => d.automation.level === 'full';
const chars = (s: GameState, id: ObjectId) => getChars(s, id);

function drive(s0: GameState, o: { yes?: boolean; color?: Color; pick?: (options: ObjectId[], s: GameState) => ObjectId[] } = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: o.yes ?? true });
    else if (p.kind === 'chooseColor') s = answer(s, { kind: 'chooseColor', color: o.color ?? 'U' });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: o.pick ? o.pick(p.options, s) : p.options.slice(0, Math.max(p.min, 1)).slice(0, p.max) });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}

function resolveAll(s0: GameState, o: Parameters<typeof drive>[1] = {}): GameState {
  let s = drive(s0, o);
  for (let guard = 0; guard < 60 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
    s = s.pending?.kind === 'priority' ? pass(s) : drive(s, o);
  }
  return s;
}

const cast = (s0: GameState, name: string, o: Parameters<typeof drive>[1] = {}, who: PlayerId = 'p1'): GameState =>
  resolveAll(act(s0, { type: 'cast', player: who, card: find(s0, name, 'hand', who) }), o);

// ---- CR 707.9b, 707.10, 707.10f, 608.3f, 205.1b, 613.4b, 700.5 ---------------------------------------------------------------------------------------------

describe('CR 707.9b, 707.10, 707.10f, 608.3f, 205.1b, 613.4b: copying a cast artifact or creature spell as a 1/1 Fish creature in addition to its other types', () => {
  const MATRIARCH = card(
    'Test Ocean Matriarch',
    'Legendary Creature — Whale God',
    'This spell costs {X} less to cast, where X is your devotion to blue.\nTrample\nWhenever you cast an artifact or creature spell, copy it, except the copy is a 1/1 Fish creature in addition to its other types.',
    { cost: '{6}{U}{U}', colors: ['U'], pt: ['5', '7'] },
  );
  const DYNAMO = card('Test Tide Dynamo', 'Artifact', '{T}: Add {C}{C}.', { cost: '{0}' });
  const TITAN = card('Test Reef Elemental', 'Creature — Elemental', 'Trample', { cost: '{0}', colors: ['G'], pt: ['4', '4'] });
  const AURA_SONG = card('Test Sea Hymn', 'Enchantment', '', { cost: '{0}', colors: ['U'] });
  const SPLASH = card('Test Splash', 'Instant', 'Draw a card.', { cost: '{0}', colors: ['U'] });
  const BLUE_SAVANT = card('Test Tide Savant', 'Creature — Merfolk', '', { cost: '{U}{U}', colors: ['U'], pt: ['2', '2'] });
  const ISLAND = card('Island', 'Basic Land — Island', '({T}: Add {U}.)');
  const defs = [MATRIARCH, DYNAMO, TITAN, AURA_SONG, SPLASH, BLUE_SAVANT, ISLAND];

  it('compiles to full automation', () => {
    expect(full(MATRIARCH)).toBe(true);
  });

  it('copies a noncreature artifact spell into a 1/1 Fish Artifact Creature token that retains the artifact ability alongside the original artifact', () => {
    let s = scenario([], { defs, p1: { battlefield: [{ name: 'Test Ocean Matriarch', since: 0 }], hand: ['Test Tide Dynamo'] } });
    s = cast(s, 'Test Tide Dynamo');

    const dynamos = findAll(s, 'Test Tide Dynamo', 'battlefield', 'p1');
    expect(dynamos.length).toBe(2);

    const tokenId = dynamos.find((id) => s.objects[id]!.kind === 'token')!;
    const cardId = dynamos.find((id) => s.objects[id]!.kind === 'card')!;
    expect(tokenId).toBeDefined();
    expect(cardId).toBeDefined();

    // Token copy gained Creature + Fish + 1/1 while keeping Artifact and {T}: Add {C}{C} (CR 707.9b, 707.10f, 205.1b, 613.4b)
    const tc = chars(s, tokenId);
    expect(tc.types).toEqual(expect.arrayContaining(['Artifact', 'Creature']));
    expect(tc.subtypes).toContain('Fish');
    expect(tc.power).toBe('1');
    expect(tc.toughness).toBe('1');

    // Original artifact remains a noncreature Artifact
    const cc = chars(s, cardId);
    expect(cc.types).toEqual(['Artifact']);
    expect(cc.subtypes).toEqual([]);

    // Removing summoning sickness lets the Fish Artifact Creature token tap for {C}{C}
    s.objects[tokenId]!.controlledSinceTurn = 0;
    const tapToken = legal(s, 'p1', 'activate').find((a) => a.action.type === 'activate' && a.action.source === tokenId);
    expect(tapToken).toBeDefined();
    s = resolveAll(act(s, tapToken!.action));
    expect(pool(s, 'p1')).toBe('CC');
  });

  it('copies a creature spell into a 1/1 token that retains its prior creature subtypes and keywords in addition to Fish', () => {
    let s = scenario([], { defs, p1: { battlefield: [{ name: 'Test Ocean Matriarch', since: 0 }], hand: ['Test Reef Elemental'] } });
    s = cast(s, 'Test Reef Elemental');

    const elementals = findAll(s, 'Test Reef Elemental', 'battlefield', 'p1');
    expect(elementals.length).toBe(2);

    const tokenId = elementals.find((id) => s.objects[id]!.kind === 'token')!;
    const cardId = elementals.find((id) => s.objects[id]!.kind === 'card')!;

    const tc = chars(s, tokenId);
    expect(tc.types).toEqual(['Creature']);
    expect(tc.subtypes).toEqual(expect.arrayContaining(['Elemental', 'Fish']));
    expect(tc.power).toBe('1');
    expect(tc.toughness).toBe('1');
    expect(tc.keywords.some((k) => k.keyword === 'trample')).toBe(true);

    const cc = chars(s, cardId);
    expect(cc.power).toBe('4');
    expect(cc.toughness).toBe('4');
    expect(cc.subtypes).toEqual(['Elemental']);
  });

  it('negative cases: does not trigger on your enchantment or instant spells, nor on an opponent casting an artifact spell', () => {
    let s = scenario([], {
      defs,
      p1: { battlefield: [{ name: 'Test Ocean Matriarch', since: 0 }], hand: ['Test Sea Hymn', 'Test Splash'] },
      p2: { hand: ['Test Tide Dynamo'] },
    });
    s = cast(s, 'Test Sea Hymn');
    expect(findAll(s, 'Test Sea Hymn', 'battlefield', 'p1').length).toBe(1);

    const beforeHand = s.zones.hand['p1']!.length;
    s = cast(s, 'Test Splash');
    // Splash drew 1 card once (not copied): hand had 1 card (Splash), cast -> 0, draw 1 -> 1
    expect(s.zones.hand['p1']!.length).toBe(beforeHand);

    s = advanceTo(s, 2, 'main1');
    s = cast(s, 'Test Tide Dynamo', {}, 'p2');
    expect(findAll(s, 'Test Tide Dynamo', 'battlefield', 'p2').length).toBe(1);
    expect(findAll(s, 'Test Tide Dynamo', 'battlefield', 'p1').length).toBe(0);
  });

  it('CR 700.5, 601.2f: reduces generic casting cost by devotion to blue without reducing colored {U}{U} pips', () => {
    // Two Test Tide Savants ({U}{U} each) give devotion 4 to blue, reducing {6}{U}{U} to {2}{U}{U} (4 Islands suffice, 3 Islands do not)
    const threeIslands = scenario([], {
      defs,
      p1: {
        battlefield: [{ name: 'Test Tide Savant', since: 0 }, { name: 'Test Tide Savant', since: 0 }, 'Island', 'Island', 'Island'],
        hand: ['Test Ocean Matriarch'],
      },
    });
    expect(legal(threeIslands, 'p1', 'cast').some((a) => a.action.type === 'cast')).toBe(false);

    let fourIslands = scenario([], {
      defs,
      p1: {
        battlefield: [{ name: 'Test Tide Savant', since: 0 }, { name: 'Test Tide Savant', since: 0 }, 'Island', 'Island', 'Island', 'Island'],
        hand: ['Test Ocean Matriarch'],
      },
    });
    expect(legal(fourIslands, 'p1', 'cast').some((a) => a.action.type === 'cast')).toBe(true);
    fourIslands = cast(fourIslands, 'Test Ocean Matriarch');
    expect(findAll(fourIslands, 'Test Ocean Matriarch', 'battlefield', 'p1').length).toBe(1);
  });
});

// ---- Companion Nauctis mechanics (Descend 8 exile-mana, land-discard delayed return, Exhaust once-per-game) -------------------------------------------------

describe('CR 602.5b, 605.1a, 110.4: Descend 8 mana ability gated on eight permanent cards in your graveyard', () => {
  const LOTUS = card(
    'Test Trench Lotus',
    'Artifact',
    'This artifact enters tapped.\nDescend 8 — {T}, Exile this artifact: Add three mana of any one color. Activate only if there are eight or more permanent cards in your graveyard.',
    { cost: '{0}' },
  );
  const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
  const OPT = card('Test Ponder', 'Sorcery', 'Draw a card.');
  const defs = [LOTUS, BEAR, OPT];

  it('enters tapped and activates only once at least eight permanent cards (not instants or sorceries) are in your graveyard', () => {
    let s = scenario([], {
      defs,
      p1: {
        hand: ['Test Trench Lotus'],
        graveyard: ['Test Bear', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Ponder'],
      },
    });
    s = cast(s, 'Test Trench Lotus');
    const lotusId = find(s, 'Test Trench Lotus', 'battlefield', 'p1');
    expect(s.objects[lotusId]!.tapped).toBe(true);

    // Untap on turn 3; still only 7 permanent cards (+ 1 sorcery) in graveyard -> cannot activate
    s = advanceTo(s, 3, 'main1');
    expect(s.objects[lotusId]!.tapped).toBe(false);
    expect(legal(s, 'p1', 'activate').some((a) => a.action.type === 'activate' && a.action.source === lotusId)).toBe(false);

    // Put an 8th permanent card into graveyard -> can now activate to exile itself for UUU
    s.zones.graveyard['p1']!.push(s.zones.library['p1']!.pop()!); // Plains is a Land (permanent card)
    s.objects[s.zones.graveyard['p1']![s.zones.graveyard['p1']!.length - 1]!]!.zone = 'graveyard';
    const actLotus = legal(s, 'p1', 'activate').find((a) => a.action.type === 'activate' && a.action.source === lotusId);
    expect(actLotus).toBeDefined();
    s = resolveAll(act(s, actLotus!.action), { color: 'U' });
    expect(pool(s, 'p1')).toBe('UUU');
    expect(findAll(s, 'Test Trench Lotus', 'exile', 'p1').length).toBe(1);
  });
});

describe('CR 111.10g, 603.2c, 603.7: Blood token + discarding a land card exiles and returns it tapped at next end step', () => {
  const SHARK = card(
    'Test Coral Shark',
    'Legendary Creature — Shark',
    'When this creature enters, create a Blood token.\nWhenever you discard one or more land cards, you may exile one of them from your graveyard. If you do, put that card onto the battlefield tapped at the beginning of the next end step.',
    { cost: '{0}', colors: ['R', 'G'], pt: ['3', '4'] },
  );
  const RELIC = card('Test Brass Orb', 'Artifact', '{T}: Add {C}.');
  const ATOLL = card('Test Coral Atoll', 'Land', '{T}: Add {G}.');
  const defs = [SHARK, RELIC, ATOLL];

  it('creates a Blood token on entry and returns a land discarded to Blood onto the battlefield tapped at the next end step (but ignores nonland discards)', () => {
    let s = scenario([], { defs, p1: { battlefield: ['Test Brass Orb'], hand: ['Test Coral Shark', 'Test Coral Atoll'] } });
    s = cast(s, 'Test Coral Shark');
    const blood = s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token' && chars(s, id).subtypes.includes('Blood'))!;
    expect(blood).toBeDefined();

    // Activate Blood ({1}, {T}, Discard a card, Sacrifice this token: Draw a card), discarding Test Coral Atoll
    const useBlood = legal(s, 'p1', 'activate').find((a) => a.action.type === 'activate' && a.action.source === blood)!;
    const atollInHand = find(s, 'Test Coral Atoll', 'hand', 'p1');
    s = resolveAll(act(s, useBlood.action), { pick: (opts) => (opts.includes(atollInHand) ? [atollInHand] : [opts[0]!]), yes: true });

    expect(findAll(s, 'Test Coral Atoll', 'exile', 'p1').length).toBe(1);
    expect(findAll(s, 'Test Coral Atoll', 'battlefield', 'p1').length).toBe(0);

    // Advance to the end step and resolve the delayed trigger
    s = advanceTo(s, 1, 'end');
    s = resolveAll(s);
    const returned = findAll(s, 'Test Coral Atoll', 'battlefield', 'p1');
    expect(returned.length).toBe(1);
    expect(s.objects[returned[0]!]!.tapped).toBe(true);
  });
});

describe('CR 702.177a: Exhaust land ability activates at most once', () => {
  const CITADEL = card(
    'Test Sunken Citadel',
    'Land',
    'This land enters tapped.\n{T}: Add {W} or {U}.\nExhaust — {0}, {T}: You draw two cards and gain 1 life. Put a depletion counter on this land.',
  );
  const defs = [CITADEL];

  it('draws two cards, gains 1 life, puts a depletion counter on itself, and cannot activate its exhaust ability again on later turns', () => {
    let s = scenario([], { defs, p1: { battlefield: [{ name: 'Test Sunken Citadel', since: 0 }] } });
    const cid = find(s, 'Test Sunken Citadel', 'battlefield', 'p1');
    const exhaustAct = () =>
      legal(s, 'p1', 'activate').find((a) => a.action.type === 'activate' && a.action.source === cid && a.label.toLowerCase().includes('draw'));

    expect(exhaustAct()).toBeDefined();
    s = resolveAll(act(s, exhaustAct()!.action));
    expect(life(s, 'p1')).toBe(21);
    expect(s.zones.hand['p1']!.length).toBe(2);
    expect(s.objects[cid]!.counters['depletion']).toBe(1);

    // Advance to turn 3 so the land untaps; normal mana ability works, Exhaust ability is no longer legal (CR 702.177a)
    s = advanceTo(s, 3, 'main1');
    expect(s.objects[cid]!.tapped).toBe(false);
    expect(exhaustAct()).toBeUndefined();
    expect(legal(s, 'p1', 'activate').some((a) => a.action.type === 'activate' && a.action.source === cid)).toBe(true);
  });
});

describe('CR 205.1a, 205.3m, 613.1d, 613.1f, 613.4b: duration-first base P/T + gains ability + sets creature subtype', () => {
  const LEADER = card(
    'Test Pack Alpha',
    'Artifact Creature — Equipment Human Werewolf',
    '{0}: Until end of turn, this creature has base power and toughness 5/3, gains trample, and is a Werewolf.',
    { cost: '{1}{G}', pt: ['2', '2'] },
  );
  const defs = [LEADER];

  it('replaces prior creature subtypes while retaining non-creature subtypes, sets base P/T to 5/3, grants trample, and reverts after cleanup', () => {
    let s = scenario([], { defs, p1: { battlefield: ['Test Pack Alpha'] } });
    const lid = find(s, 'Test Pack Alpha', 'battlefield', 'p1');
    expect(chars(s, lid).subtypes).toEqual(['Equipment', 'Human', 'Werewolf']);
    expect([chars(s, lid).power, chars(s, lid).toughness]).toEqual(['2', '2']);

    const shift = legal(s, 'p1', 'activate').find((a) => a.action.type === 'activate' && a.action.source === lid)!;
    s = resolveAll(act(s, shift.action));

    const shifted = chars(s, lid);
    expect([shifted.power, shifted.toughness]).toEqual(['5', '3']);
    expect(shifted.keywords.some((k) => k.keyword === 'trample')).toBe(true);
    expect(shifted.subtypes).toEqual(['Equipment', 'Werewolf']);

    s = advanceTo(s, 2, 'main1');
    const reverted = chars(s, lid);
    expect([reverted.power, reverted.toughness]).toEqual(['2', '2']);
    expect(reverted.keywords.some((k) => k.keyword === 'trample')).toBe(false);
    expect(reverted.subtypes).toEqual(['Equipment', 'Human', 'Werewolf']);
  });
});
