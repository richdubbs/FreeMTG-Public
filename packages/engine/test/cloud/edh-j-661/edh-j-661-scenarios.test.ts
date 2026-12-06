/**
 * edh-j-661: the round's readings played through the engine with synthetic cards (invented names, the printed wordings of the real cards), compiled by the game's default compiler, in
 * four-player games. Each test is named after the rule it checks, with its negative case.
 *
 *   CR 123.1, 123.6, 613.4c   "Enchanted creature gets +0/+2 for each name sticker on this Aura with eight or more letters." (Fight the _____ Fight)
 *   CR 123.6, 303.4, 303.4f   "When this enchantment enters, you may put a name sticker on it, then it becomes an Aura with enchant creature. Return a creature card from your graveyard to the
 *                             battlefield and attach this Aura to it. / Enchanted creature gets +2/+0 for each name sticker on this Aura with seven or fewer letters. / When this Aura leaves
 *                             the battlefield, sacrifice enchanted creature." (Last Voyage of the _____; rulings 2022-10-07: it becomes an Aura whether or not a sticker was put; an Aura
 *                             that cannot become attached goes to the graveyard and the creature stays)
 * CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, type CardDef, type OracleCard, type DecisionAnswer, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act as mact, answer as manswer, find as mfind, mpScenario, pass as mpass } from '../../m12/rules/helpers';
import { card, full } from '../cmd3/helpers';

const bf = (s: GameState, defId: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && (p === undefined || s.objects[id]!.controller === p));
/** A black card that costs nothing (so that "protection from black" applies to it). */
const black = (name: string, type: string, text: string): CardDef => compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: ['B'] } as OracleCard);
const gy = (s: GameState, defId: string, p: PlayerId): ObjectId[] => (s.zones.graveyard[p] ?? []).filter((id) => s.objects[id]!.defId === defId);
const power = (s: GameState, id: ObjectId): number => Number(getChars(s, id).power);
const toughness = (s: GameState, id: ObjectId): number => Number(getChars(s, id).toughness);

interface Script { targets?: ObjectId[]; yes?: boolean; pick?: ObjectId }
/** Answers whatever is asked and passes priority until the stack is empty. */
function run(s0: GameState, sc: Script = {}): GameState {
  let s = s0;
  const targets = [...(sc.targets ?? [])];
  for (let i = 0; i < 400; i++) {
    const p = s.pending;
    if (p === null || p === undefined || s.result) break;
    let a: DecisionAnswer | undefined;
    const d = p as unknown as { min?: number; max?: number; prompt: string };
    if (p.kind === 'chooseTargets') {
      const t = p as unknown as { objects?: ObjectId[]; min?: number };
      a = { kind: 'chooseTargets', targets: targets.length > 0 ? [{ kind: 'object', id: targets.shift()! }] : (t.objects ?? []).slice(0, t.min ?? 0).map((id) => ({ kind: 'object' as const, id })) } as DecisionAnswer;
    } else if (p.kind === 'payCost') a = { kind: 'payCost', auto: true };
    else if (p.kind === 'yesNo') a = { kind: 'yesNo', yes: sc.yes ?? true };
    else if (p.kind === 'chooseObjects') {
      const o = (p as unknown as { options: ObjectId[] }).options;
      a = { kind: 'chooseObjects', ids: sc.pick !== undefined && o.includes(sc.pick) ? [sc.pick] : o.slice(0, d.min ?? 0) };
    } else if (p.kind === 'chooseOption') a = { kind: 'chooseOption', ids: [(p as unknown as { options: { id: string }[] }).options[0]!.id] };
    else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = mpass(s); continue; }
    else throw new Error(`unexpected ${p.kind}: ${p.prompt}`);
    s = manswer(s, a);
  }
  return s;
}

describe('CR 123.1, 123.6, 613.4c: "Enchanted creature gets +0/+2 for each name sticker on this Aura with eight or more letters." (Fight the _____ Fight)', () => {
  const FIGHT = card('Test Letter Fray', 'Enchantment — Aura', 'Enchant creature you control\nEnchanted creature gets +0/+2 for each name sticker on this Aura with eight or more letters.');
  const BEAR = card('Test Fray Bear', 'Creature — Bear', '', ['2', '2']);
  const game = (): GameState => mpScenario({ defs: [FIGHT, BEAR], zones: { p1: { battlefield: ['Test Fray Bear', 'Test Fray Bear'], hand: ['Test Letter Fray'] } } });
  const enchanted = (s0: GameState, stickers: string[]): { s: GameState; bear: ObjectId; other: ObjectId; aura: ObjectId } => {
    const [bear, other] = bf(s0, 'Test Fray Bear', 'p1') as [ObjectId, ObjectId];
    const s = run(mact(s0, { type: 'cast', player: 'p1', card: mfind(s0, 'Test Letter Fray', 'hand', 'p1') }), { targets: [bear] });
    const aura = bf(s, 'Test Letter Fray', 'p1')[0]!;
    s.objects[aura]!.nameStickers = stickers.map((text, k) => ({ id: `f${k}`, text, at: 0 }));
    return { s, bear, other, aura };
  };

  it('compiles full with the stickers of the Aura itself, counted by their letters', () => {
    expect(full(FIGHT), JSON.stringify(FIGHT.automation)).toBe(true);
    expect(JSON.stringify(FIGHT.faces[0]!.abilities)).toContain('"q":"stickerCount","of":{"ref":"self"},"kind":"name","minLetters":8');
  });

  it('eight letters or more count: "Ancestral" (9) gives +0/+2, "Hot Dog" (6 letters, spaces not counted) and "Cat" give nothing', () => {
    const a = enchanted(game(), ['Ancestral', 'Hot Dog', 'Cat']);
    expect(toughness(a.s, a.bear)).toBe(4);
    expect(power(a.s, a.bear)).toBe(2);
  });

  it('exactly eight letters count, seven do not; the spaces and punctuation of a longer name are not letters ("Hot Dogs!!" has 7)', () => {
    expect(toughness(enchanted(game(), ['Abcdefgh']).s, enchanted(game(), ['Abcdefgh']).bear)).toBe(4);
    const seven = enchanted(game(), ['Abcdefg', 'Hot Dogs!!']);
    expect(toughness(seven.s, seven.bear)).toBe(2);
  });

  it('two long stickers give +0/+4; the Aura without a sticker gives nothing', () => {
    const two = enchanted(game(), ['Ancestral', 'Queueing']);
    expect(toughness(two.s, two.bear)).toBe(6);
    const none = enchanted(game(), []);
    expect(toughness(none.s, none.bear)).toBe(2);
  });

  it('negative: stickers on the enchanted creature do not count, and the other creature is untouched', () => {
    const e = enchanted(game(), ['Ancestral']);
    e.s.objects[e.bear]!.nameStickers = [{ id: 'z1', text: 'Magnificently', at: 0 }];
    expect(toughness(e.s, e.bear)).toBe(4);
    expect(toughness(e.s, e.other)).toBe(2);
  });
});

describe('CR 123.6, 303.4, 303.4f: Last Voyage of the _____', () => {
  const VOYAGE = black('Test Last Passage', 'Enchantment', [
    'When this enchantment enters, you may put a name sticker on it, then it becomes an Aura with enchant creature. Return a creature card from your graveyard to the battlefield and attach this Aura to it.',
    'Enchanted creature gets +2/+0 for each name sticker on this Aura with seven or fewer letters.',
    'When this Aura leaves the battlefield, sacrifice enchanted creature.',
  ].join('\n'));
  const DEAD = card('Test Passage Ogre', 'Creature — Ogre', '', ['3', '3']);
  const WARDED = card('Test Passage Knight', 'Creature — Knight', 'Protection from black', ['2', '2']);
  const SPELL = card('Test Passage Doom', 'Instant', 'Destroy target enchantment.');
  const NONCREATURE = card('Test Passage Relic', 'Artifact', '');
  const defs = [VOYAGE, DEAD, WARDED, SPELL, NONCREATURE];
  const game = (grave: string[] = ['Test Passage Ogre'], stickers = [{ id: 's1', text: 'Odyssey' }]): GameState => mpScenario({
    defs, zones: { p1: { hand: ['Test Last Passage', 'Test Passage Doom'], graveyard: grave }, p2: { graveyard: ['Test Passage Ogre'] } },
    setup: (x) => { x.players[0]!.stickers = stickers.map((y) => ({ ...y })); },
  });
  const castVoyage = (s: GameState, sc: Script = {}): GameState => run(mact(s, { type: 'cast', player: 'p1', card: mfind(s, 'Test Last Passage', 'hand', 'p1') }), sc);

  it('the card is automated', () => {
    expect(full(VOYAGE), JSON.stringify(VOYAGE.automation)).toBe(true);
  });

  it('with a sticker: it becomes an Aura, the creature card returns from your graveyard, the Aura is attached to it and "Odyssey" (7 letters) gives +2/+0', () => {
    const s = castVoyage(game());
    const aura = bf(s, 'Test Last Passage', 'p1')[0]!;
    const ogre = bf(s, 'Test Passage Ogre', 'p1')[0]!;
    expect(ogre).toBeDefined();
    expect(getChars(s, aura).subtypes).toContain('Aura');
    expect(s.objects[aura]!.attachedTo).toBe(ogre);
    expect(s.objects[aura]!.nameStickers?.length).toBe(1);
    expect(power(s, ogre)).toBe(5);
    expect(gy(s, 'Test Passage Ogre', 'p1').length).toBe(0);
  });

  it('ruling 2022-10-07: without a sticker it still becomes an Aura and returns and enchants the creature (no bonus)', () => {
    const s = castVoyage(game(), { yes: false });
    const aura = bf(s, 'Test Last Passage', 'p1')[0]!;
    const ogre = bf(s, 'Test Passage Ogre', 'p1')[0]!;
    expect(getChars(s, aura).subtypes).toContain('Aura');
    expect(s.objects[aura]!.attachedTo).toBe(ogre);
    expect(s.objects[aura]!.nameStickers ?? []).toEqual([]);
    expect(power(s, ogre)).toBe(3);
  });

  it('a sticker of eight letters or more gives no bonus ("Adventures" has 10)', () => {
    const s = castVoyage(game(['Test Passage Ogre'], [{ id: 's2', text: 'Adventures' }]));
    const ogre = bf(s, 'Test Passage Ogre', 'p1')[0]!;
    expect(power(s, ogre)).toBe(3);
  });

  it('negative: the creature card of an opponent\'s graveyard and a card that is not a creature are not returned', () => {
    const s = castVoyage(game(['Test Passage Relic']));
    expect(bf(s, 'Test Passage Ogre').length).toBe(0);
    expect(bf(s, 'Test Passage Relic').length).toBe(0);
    expect(gy(s, 'Test Passage Ogre', 'p2').length).toBe(1);
  });

  it('when the Aura leaves the battlefield, the enchanted creature is sacrificed', () => {
    let s = castVoyage(game());
    const aura = bf(s, 'Test Last Passage', 'p1')[0]!;
    s = run(mact(s, { type: 'cast', player: 'p1', card: mfind(s, 'Test Passage Doom', 'hand', 'p1') }), { targets: [aura] });
    expect(bf(s, 'Test Last Passage').length).toBe(0);
    expect(bf(s, 'Test Passage Ogre').length).toBe(0);
    expect(gy(s, 'Test Passage Ogre', 'p1').length).toBe(1);
  });

  it('CR 701.21a: a creature an opponent has gained control of is not sacrificed when the Aura leaves (only its controller can sacrifice it)', () => {
    let s = castVoyage(game());
    const aura = bf(s, 'Test Last Passage', 'p1')[0]!;
    const ogre = bf(s, 'Test Passage Ogre', 'p1')[0]!;
    s.objects[ogre]!.controller = 'p2';
    s = run(mact(s, { type: 'cast', player: 'p1', card: mfind(s, 'Test Passage Doom', 'hand', 'p1') }), { targets: [aura] });
    expect(bf(s, 'Test Last Passage').length).toBe(0);
    expect(bf(s, 'Test Passage Ogre', 'p2').length).toBe(1);
  });

  it('ruling 2022-10-07: if the Aura cannot become attached (protection from black), it goes to the graveyard and the creature stays', () => {
    const s = castVoyage(game(['Test Passage Knight']));
    expect(bf(s, 'Test Passage Knight', 'p1').length).toBe(1);
    expect(bf(s, 'Test Last Passage').length).toBe(0);
    expect(gy(s, 'Test Last Passage', 'p1').length).toBe(1);
  });
});
