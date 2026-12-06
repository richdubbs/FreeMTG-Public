/**
 * edh-e-118 (Commander group E, mixed list): the round's readings played through the engine with synthetic cards (invented names, design 6.10). CR cites from memory
 * unverified until checked against https://media.wizards.com/2026/downloads/MagicCompRules%2020260925.txt.
 *
 *   CR 305.1, 601.3, 700.6, 614.1c  "Once during each of your turns, you may play a historic land or cast a historic permanent spell from your graveyard. If you do, it gains ..."
 *                                   (The Eighth Doctor): ONE use for both; only historic cards (artifact, legendary or Saga); the rider on the land and on the permanent
 *   CR 613.1f, 611.3a, 702.16a      "As long as a creature card with flying is in a graveyard, ~ has flying. The same is true for ..." (Cairn Wanderer): the keywords of the creature cards in ANY graveyard
 *   CR 614.1a, 614.6, 121.1, 701.20a, 118.12  "If a player would draw a card, instead they draw a card and reveal it. If it's a creature card, that player discards it unless they pay 3 life."
 *                                   (Breathstealer's Crypt): the replacement applies to every player's draw once (the draw it makes is not replaced again), the payment is the drawing player's
  *   CR 602.5, 107.5, 508.1c, 509.1b  "Creatures with flying can't attack or block, and their activated abilities with {T} in their costs can't be activated." (Katabatic Winds)
 *   CR 401.5, 708.5                 "You may look at the top card of your library and at face-down creatures you don't control any time." (Lens of Clarity)
 */
import { describe, expect, it } from 'vitest';
import { canSee, legalActions, type GameState, type ObjectId, type TargetChoice } from '../../../src/index';
import { advanceTo } from '../../m3/scenario';
import { act, card, cast, drive, find, full, obj, resolveAll, scenario } from '../r3-cost/support';
import { getChars } from '../../../src/rules/characteristics';

const nameOf = (s: GameState, id: string): string => getChars(s, id).name;
const exileNames = (s: GameState): string[] => s.zones.exile.map((id) => nameOf(s, id)).sort();
const zoneNames = (s: GameState, z: 'hand' | 'graveyard' | 'library', p: 'p1' | 'p2'): string[] => s.zones[z][p]!.map((id) => nameOf(s, id));

describe('"Once during each of your turns, you may play a historic land or cast a historic permanent spell from your graveyard. If you do, it gains \\"If ~ would leave the battlefield, exile it instead of putting it anywhere else.\\"" (CR 305.1, 601.3, 700.6, 614.1c)', () => {
  const DOCTOR = card('Test Time Traveler', 'Legendary Creature — Alien', 'Once during each of your turns, you may play a historic land or cast a historic permanent spell from your graveyard. If you do, it gains "If this permanent would leave the battlefield, exile it instead of putting it anywhere else."', '{0}', ['1', '1']);
  const KING = card('Test Dead King', 'Legendary Creature — Human', '', '{1}', ['2', '2']);
  const BEAR = card('Test Dead Bear', 'Creature — Bear', '', '{1}', ['2', '2']);
  const RELIC = card('Test Dead Relic', 'Artifact', '', '{2}');
  const SAGA = card('Test Dead Saga', 'Enchantment — Saga', 'I — You gain 1 life.\nII — You gain 1 life.\nIII — You gain 1 life.', '{1}');
  const SHRINE = card('Test Dead Shrine', 'Legendary Land', '');
  const CAVE = card('Test Dead Cave', 'Land', '');
  const HEX = card('Test Dead Hex', 'Legendary Sorcery', 'You gain 1 life.', '{1}');
  const SMITE = card('Test Smite', 'Instant', 'Destroy target permanent.', '{0}');
  const defs = [DOCTOR, KING, BEAR, RELIC, SAGA, SHRINE, CAVE, HEX, SMITE];
  const game = (o: { gy?: string[]; hand?: string[] } = {}): GameState =>
    scenario([], { defs, p1: { battlefield: ['Test Time Traveler', 'Plains', 'Plains', 'Plains'], graveyard: o.gy ?? [], hand: o.hand ?? [] }, p2: { battlefield: [] } });
  const castFromGy = (s: GameState, name: string) => legalActions(s, 'p1').filter((l) => l.kind === 'cast' && l.object === find(s, name, 'graveyard', 'p1'));
  const landFromGy = (s: GameState, name: string) => legalActions(s, 'p1').filter((l) => l.kind === 'playLand' && l.object === find(s, name, 'graveyard', 'p1'));
  const play = (s: GameState, l: { action: Parameters<typeof act>[1] }): GameState => resolveAll(drive(act(s, l.action)));
  const smite = (s: GameState, id: ObjectId): GameState => resolveAll(cast(s, 'Test Smite', { targets: [[obj(id)]] }));
  it('is fully automated', () => expect(full(DOCTOR)).toBe(true));
  it('casts a legendary creature, an artifact and a Saga from the graveyard; a creature that is none of these is not offered', () => {
    const s0 = game({ gy: ['Test Dead King', 'Test Dead Relic', 'Test Dead Saga', 'Test Dead Bear'] });
    expect(castFromGy(s0, 'Test Dead King').length).toBeGreaterThan(0);
    expect(castFromGy(s0, 'Test Dead Relic').length).toBeGreaterThan(0);
    expect(castFromGy(s0, 'Test Dead Saga').length).toBeGreaterThan(0);
    expect(castFromGy(s0, 'Test Dead Bear')).toEqual([]);
  });
  it('plays a legendary land but not an ordinary land', () => {
    const s0 = game({ gy: ['Test Dead Shrine', 'Test Dead Cave'] });
    expect(landFromGy(s0, 'Test Dead Shrine').length).toBeGreaterThan(0);
    expect(landFromGy(s0, 'Test Dead Cave')).toEqual([]);
  });
  it('a land Saga is historic (Urza\'s Saga shape); a transforming card whose FRONT face is a plain land is not, whatever its back face (CR 700.6, 712.8a)', () => {
    const URZA = card('Test Dead Urza', 'Enchantment Land — Urza\'s Saga', '');
    const ABBEY = card('Test Dead Abbey', 'Land', '');
    const s0 = scenario([], { defs: [...defs, URZA, ABBEY], p1: { battlefield: ['Test Time Traveler'], graveyard: ['Test Dead Urza', 'Test Dead Abbey'] }, p2: {} });
    expect(landFromGy(s0, 'Test Dead Urza').length).toBeGreaterThan(0);
    expect(landFromGy(s0, 'Test Dead Abbey')).toEqual([]);
  });
  it('a historic instant or sorcery is no permanent spell: not offered', () => {
    const s0 = game({ gy: ['Test Dead Hex'] });
    expect(castFromGy(s0, 'Test Dead Hex')).toEqual([]);
  });
  it('the permanent cast from the graveyard is exiled instead when it would leave the battlefield (CR 614.1c)', () => {
    const s0 = game({ gy: ['Test Dead King'], hand: ['Test Smite'] });
    let s = play(s0, castFromGy(s0, 'Test Dead King')[0]!);
    const king = find(s, 'Test Dead King', 'battlefield', 'p1');
    s = smite(s, king);
    expect(exileNames(s)).toEqual(['Test Dead King']);
    expect(zoneNames(s, 'graveyard', 'p1')).toEqual(['Test Smite']);
  });
  it('the land played from the graveyard is exiled instead too', () => {
    const s0 = game({ gy: ['Test Dead Shrine'], hand: ['Test Smite'] });
    let s = play(s0, landFromGy(s0, 'Test Dead Shrine')[0]!);
    s = smite(s, find(s, 'Test Dead Shrine', 'battlefield', 'p1'));
    expect(exileNames(s)).toEqual(['Test Dead Shrine']);
  });
  it('ONE use a turn for both, and it is back on the next turn of yours', () => {
    const s0 = game({ gy: ['Test Dead Shrine', 'Test Dead King', 'Test Dead Relic'] });
    const land = play(s0, landFromGy(s0, 'Test Dead Shrine')[0]!);
    expect(castFromGy(land, 'Test Dead King')).toEqual([]);
    const spell = play(s0, castFromGy(s0, 'Test Dead King')[0]!);
    expect(landFromGy(spell, 'Test Dead Shrine')).toEqual([]);
    expect(castFromGy(spell, 'Test Dead Relic')).toEqual([]);
    const next = advanceTo(spell, 3, 'main1');
    expect(next.turn.activePlayer).toBe('p1');
    expect(castFromGy(next, 'Test Dead Relic').length).toBeGreaterThan(0);
  });
  it('only during your turns (CR 611.3a)', () => {
    const s0 = game({ gy: ['Test Dead Relic'] });
    const t = advanceTo(s0, 2, 'main1');
    expect(t.turn.activePlayer).toBe('p2');
    expect(castFromGy(t, 'Test Dead Relic')).toEqual([]);
  });
});

describe('"As long as a creature card with flying is in a graveyard, ~ has flying. The same is true for reach, protection, and vigilance." (CR 613.1f, 611.3a, 702.16a)', () => {
  const WANDERER = card('Test Grave Wanderer', 'Creature — Shapeshifter', 'As long as a creature card with flying is in a graveyard, this creature has flying. The same is true for reach, protection, and vigilance.', '{0}', ['1', '1']);
  const BIRD = card('Test Dead Bird', 'Creature — Bird', 'Flying', '{0}', ['1', '1']);
  const SPIDER = card('Test Dead Spider', 'Creature — Spider', 'Reach\nVigilance', '{0}', ['1', '1']);
  const KNIGHT = card('Test Dead Knight', 'Creature — Knight', 'Protection from red', '{0}', ['2', '2']);
  const DRAKE = card('Test Dead Drake Spell', 'Instant', 'Flying', '{0}'); // an instant with the word, not a creature card
  const defs = [WANDERER, BIRD, SPIDER, KNIGHT, DRAKE];
  const kws = (s: GameState): string[] => getChars(s, find(s, 'Test Grave Wanderer', 'battlefield', 'p1')).keywords.map((k) => (k.quality === undefined ? k.keyword : `${k.keyword} ${k.quality}`)).sort();
  const game = (o: { gy1?: string[]; gy2?: string[]; bf2?: string[] } = {}): GameState =>
    scenario([], { defs, p1: { battlefield: ['Test Grave Wanderer'], graveyard: o.gy1 ?? [] }, p2: { battlefield: o.bf2 ?? [], graveyard: o.gy2 ?? [] } });
  it('is fully automated', () => expect(full(WANDERER)).toBe(true));
  it('has no listed keyword while no creature card in a graveyard has one', () => expect(kws(game())).toEqual([]));
  it('a flying creature card in YOUR graveyard gives flying, and only flying', () => expect(kws(game({ gy1: ['Test Dead Bird'] }))).toEqual(['flying']));
  it('a creature card in an OPPONENT\'s graveyard counts too (any graveyard)', () => expect(kws(game({ gy2: ['Test Dead Spider'] }))).toEqual(['reach', 'vigilance']));
  it('the keywords of several cards add up, and protection keeps its quality', () => expect(kws(game({ gy1: ['Test Dead Bird'], gy2: ['Test Dead Knight', 'Test Dead Spider'] }))).toEqual(['flying', 'protection color:R', 'reach', 'vigilance']));
  it('a creature on the battlefield is no card in a graveyard: nothing (CR 611.3a)', () => expect(kws(game({ bf2: ['Test Dead Bird'] }))).toEqual([]));
  it('an instant card with flying is no creature card: nothing', () => expect(kws(game({ gy1: ['Test Dead Drake Spell'] }))).toEqual([]));
  it('the grant ends when the card leaves the graveyard', () => {
    const s0 = game({ gy1: ['Test Dead Bird'] });
    const bird = find(s0, 'Test Dead Bird', 'graveyard', 'p1');
    s0.zones.graveyard.p1 = s0.zones.graveyard.p1!.filter((id) => id !== bird);
    s0.zones.exile.push(bird);
    s0.objects[bird]!.zone = 'exile';
    expect(kws(s0)).toEqual([]);
  });
});

describe('"If a player would draw a card, instead they draw a card and reveal it. If it\'s a creature card, that player discards it unless they pay 3 life." (CR 614.1a, 614.6, 121.1, 701.20a, 118.12)', () => {
  const CRYPT = card('Test Breath Crypt', 'Enchantment', "If a player would draw a card, instead they draw a card and reveal it. If it's a creature card, that player discards it unless they pay 3 life.");
  const WOLF = card('Test Crypt Wolf', 'Creature — Wolf', '', '{0}', ['2', '2']);
  const ROCK = card('Test Crypt Rock', 'Artifact', '', '{0}');
  const DRAWER = card('Test Dig Deep', 'Sorcery', 'Target player draws a card.', '{0}');
  const defs = [CRYPT, WOLF, ROCK, DRAWER];
  const game = (top: string): GameState =>
    scenario([], { defs, p1: { battlefield: ['Test Breath Crypt'], hand: ['Test Dig Deep'], library: [top, 'Test Crypt Rock'] }, p2: { library: [top, 'Test Crypt Rock'] } });
  const draw = (s: GameState, who: 'p1' | 'p2', script: Parameters<typeof drive>[1] = {}): GameState => resolveAll(drive(cast(s, 'Test Dig Deep', { targets: [[{ kind: 'player', id: who } as TargetChoice]] }), script), script);
  const lifeOfP = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;
  it('is fully automated', () => expect(full(CRYPT)).toBe(true));
  it('a noncreature card is simply drawn (revealed): no payment, no discard, life unchanged', () => {
    const s = draw(game('Test Crypt Rock'), 'p1');
    expect(zoneNames(s, 'hand', 'p1')).toEqual(['Test Crypt Rock']);
    expect(lifeOfP(s, 'p1')).toBe(20);
  });
  it('a creature card: paying 3 life keeps it in hand', () => {
    const s = draw(game('Test Crypt Wolf'), 'p1', { yes: [true] });
    expect(zoneNames(s, 'hand', 'p1')).toEqual(['Test Crypt Wolf']);
    expect(lifeOfP(s, 'p1')).toBe(17);
  });
  it('a creature card: not paying discards it (to its owner\'s graveyard) and costs no life', () => {
    const s = draw(game('Test Crypt Wolf'), 'p1', { yes: [false] });
    expect(zoneNames(s, 'hand', 'p1')).toEqual([]);
    expect(zoneNames(s, 'graveyard', 'p1')).toContain('Test Crypt Wolf');
    expect(lifeOfP(s, 'p1')).toBe(20);
  });
  it('it is every player\'s draw: the opponent draws a creature card and pays with THEIR life', () => {
    const s = draw(game('Test Crypt Wolf'), 'p2', { yes: [true] });
    expect(zoneNames(s, 'hand', 'p2')).toEqual(['Test Crypt Wolf']);
    expect(lifeOfP(s, 'p2')).toBe(17);
    expect(lifeOfP(s, 'p1')).toBe(20);
  });
  it('the draw the replacement makes is not replaced again (CR 614.5): exactly one card is drawn', () => {
    const s = draw(game('Test Crypt Rock'), 'p2');
    expect(zoneNames(s, 'hand', 'p2').length).toBe(1);
  });
});

describe('"Creatures with flying can\'t attack or block, and their activated abilities with {T} in their costs can\'t be activated." (CR 602.5, 107.5, 508.1c, 509.1b)', () => {
  const WINDS = card('Test Still Air', 'Enchantment', "Creatures with flying can't attack or block, and their activated abilities with {T} in their costs can't be activated.");
  const BIRD = card('Test Tap Bird', 'Creature — Bird', 'Flying\n{T}: You gain 1 life.\n{1}: You gain 2 life.', '{0}', ['1', '1']);
  const BEAR = card('Test Tap Bear', 'Creature — Bear', '{T}: You gain 1 life.', '{0}', ['2', '2']);
  const ELF = card('Test Tap Elf', 'Creature — Elf', 'Flying\n{T}: Add {G}.', '{0}', ['1', '1']);
  const defs = [WINDS, BIRD, BEAR, ELF];
  const acts = (s: GameState, name: string, owner: 'p1' | 'p2' = 'p1') => legalActions(s, owner).filter((l) => l.kind === 'activate' && l.object === find(s, name, 'battlefield', owner)).map((l) => l.label);
  it('is fully automated', () => { expect(full(WINDS)).toBe(true); });
  it('a creature with flying: the {T} ability and the mana ability with {T} are off, the ability with no {T} stays (CR 602.5)', () => {
    const s = scenario([], { defs, p1: { battlefield: ['Test Still Air', 'Test Tap Bird', 'Test Tap Elf', 'Plains'] }, p2: {} });
    expect(acts(s, 'Test Tap Bird').length).toBe(1);
    expect(acts(s, 'Test Tap Bird')[0]).toMatch(/gain 2 life|\{1\}/i);
    expect(acts(s, 'Test Tap Elf')).toEqual([]);
  });
  it('a creature without flying keeps its {T} ability', () => {
    const s = scenario([], { defs, p1: { battlefield: ['Test Still Air', 'Test Tap Bear'] }, p2: {} });
    expect(acts(s, 'Test Tap Bear').length).toBe(1);
  });
  it('it is every player\'s creature with flying (an opponent\'s too), and goes when the enchantment does', () => {
    const s2 = scenario([], { defs, p1: { battlefield: ['Test Tap Bird', 'Plains'] }, p2: { battlefield: ['Test Still Air'] } }); // the enchantment is the OPPONENT's
    expect(acts(s2, 'Test Tap Bird').length).toBe(1); // only the {1} ability
    const t = scenario([], { defs, p1: { battlefield: ['Test Tap Bird', 'Plains'] }, p2: {} });
    expect(acts(t, 'Test Tap Bird').length).toBe(2);
  });
});

describe('"You may look at the top card of your library and at face-down creatures you don\'t control any time." (CR 401.5, 708.5)', () => {
  const LENS = card('Test Clear Lens', 'Artifact', "You may look at the top card of your library and at face-down creatures you don't control any time.");
  const GIANT = card('Test Hidden Giant', 'Creature — Giant', '', '{0}', ['3', '3']);
  const defs = [LENS, GIANT];
  const game = (): GameState => scenario([], { defs, p1: { battlefield: ['Test Clear Lens', 'Test Hidden Giant'] }, p2: { battlefield: ['Test Hidden Giant'] } });
  const faceDown = (s: GameState, owner: 'p1' | 'p2'): ObjectId => {
    const id = s.zones.battlefield.find((x) => s.objects[x]!.controller === owner && nameOf(s, x) === 'Test Hidden Giant')!;
    Object.assign(s.objects[id]!, { faceDown: true, faceDownInfo: { by: 'morph', profile: 'plain' } });
    return id;
  };
  it('is fully automated', () => expect(full(LENS)).toBe(true));
  it('sees the opponent\'s face-down creature and the top card of its own library, not the top card of the opponent\'s library', () => {
    const s = game();
    const theirs = faceDown(s, 'p2');
    expect(canSee(s, s.objects[theirs]!, 'p1')).toBe(true);
    expect(canSee(s, s.objects[s.zones.library.p1![0]!]!, 'p1')).toBe(true);
    expect(canSee(s, s.objects[s.zones.library.p2![0]!]!, 'p1')).toBe(false);
  });
  it('without the artifact it sees none of them', () => {
    const s = scenario([], { defs, p1: { battlefield: ['Test Hidden Giant'] }, p2: { battlefield: ['Test Hidden Giant'] } });
    const theirs = faceDown(s, 'p2');
    expect(canSee(s, s.objects[theirs]!, 'p1')).toBe(false);
    expect(canSee(s, s.objects[s.zones.library.p1![0]!]!, 'p1')).toBe(false);
  });
  it('the opponent does not see the face-down creature of the Lens controller (it is "you don\'t control")', () => {
    const s = game();
    const mine = faceDown(s, 'p1');
    expect(canSee(s, s.objects[mine]!, 'p2')).toBe(false);
  });
});
