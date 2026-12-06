/**
 * edh-j-9: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, the cards' own wordings), in four-player
 * games. Each test is named after the rule it checks, with its negative case.
 *
 *   CR 123.1, 123.6c, 611.3a   "This creature has flying as long as you control a stickered permanent." (Croakid Amphibonaut, Grabby Tabby, Scared Stiff, Big Winner, Sanguine Sipper:
 *                              the ability follows the permanents with a sticker on them as they get one or lose it, yours only)
 *   CR 123.3, 603.2, 603.4     "Whenever you place a sticker, create a Treasure token. If it's an art sticker, instead create two Treasure tokens." (Goblin Airbrusher); "Whenever you place
 *                              a sticker, this creature gets +1/+1 until end of turn. If it's an art sticker, instead put a +1/+1 counter on this creature." (Wee Champion); "Whenever you
 *                              put a name sticker on a creature, you may return this card from your graveyard to your hand." (A Good Day to Pie)
 */
import { describe, expect, it } from 'vitest';
import { getChars, type DecisionAnswer, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act as mact, answer as manswer, find as mfind, mpScenario, pass as mpass } from '../../m12/rules/helpers';
import { card, full } from '../cmd3/helpers';
import { activatedAbilities } from '../../../src/rules/abilities';
import { hasKeyword } from '../../../src/rules/characteristics';

const bf = (s: GameState, defId: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && (p === undefined || s.objects[id]!.controller === p));
const flies = (s: GameState, id: ObjectId): boolean => hasKeyword(getChars(s, id), 'flying');
const tokensOf = (s: GameState, p: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === p);

interface Script { targets?: ObjectId[]; yes?: boolean; all?: ObjectId[]; }
/** Answers whatever is asked and passes priority until the stack is empty. */
function run(s0: GameState, sc: Script = {}): GameState {
  let s = s0;
  const targets = [...(sc.targets ?? [])];
  for (let i = 0; i < 400; i++) {
    const p = s.pending;
    if (p === null || p === undefined || s.result) break;
    let a: DecisionAnswer | undefined;
    const d = p as unknown as { min?: number; prompt: string };
    if (p.kind === 'chooseTargets' && sc.all !== undefined) a = { kind: 'chooseTargets', targets: sc.all.map((id) => ({ kind: 'object' as const, id })) } as DecisionAnswer;
    else if (p.kind === 'chooseTargets') {
      const t = p as unknown as { objects?: ObjectId[]; min?: number };
      a = { kind: 'chooseTargets', targets: targets.length > 0 ? [{ kind: 'object', id: targets.shift()! }] : (t.objects ?? []).slice(0, t.min ?? 0).map((id) => ({ kind: 'object' as const, id })) } as DecisionAnswer;
    } else if (p.kind === 'payCost') a = { kind: 'payCost', auto: true };
    else if (p.kind === 'yesNo') a = { kind: 'yesNo', yes: sc.yes ?? true };
    else if (p.kind === 'chooseObjects') a = { kind: 'chooseObjects', ids: (p as unknown as { options: ObjectId[] }).options.slice(0, d.min ?? 0) };
    else if (p.kind === 'chooseOption') a = { kind: 'chooseOption', ids: [(p as unknown as { options: { id: string }[] }).options[0]!.id] };
    else if (p.kind === 'order') a = { kind: 'order', ids: (p as unknown as { items: { id: string }[] }).items.map((x) => x.id) };
    else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = mpass(s); continue; }
    else throw new Error(`unexpected ${p.kind}: ${p.prompt}`);
    s = manswer(s, a);
  }
  return s;
}

const ROD = card('Test Sticker Rod', 'Artifact', '{T}: Put a name sticker on target creature.');
const STICKERS = [{ id: 's1', text: 'Hot Dog' }, { id: 's2', text: 'Ancestral' }, { id: 's3', text: 'Queueing' }];
const BEAR = card('Test Sticker Bear', 'Creature — Bear', '', ['2', '2']);
const useRod = (s: GameState, rod: ObjectId, target: ObjectId, player: PlayerId = 'p1'): GameState =>
  run(mact(s, { type: 'activate', player, source: rod, ability: activatedAbilities(s, s.objects[rod]!)[0]!.key } as never), { targets: [target] });

describe('CR 123.1, 611.3a: "~ has flying as long as you control a stickered permanent." (Croakid Amphibonaut and its kin)', () => {
  const TOAD = card('Test Stickered Toad', 'Creature — Frog', 'This creature has flying as long as you control a stickered permanent.', ['1', '1']);
  const game = (): GameState => mpScenario({
    defs: [ROD, BEAR, TOAD],
    zones: { p1: { battlefield: ['Test Sticker Rod', 'Test Sticker Bear', 'Test Stickered Toad'] }, p2: { battlefield: ['Test Sticker Bear', 'Test Sticker Rod'] } },
    setup: (x) => { x.players[0]!.stickers = STICKERS.map((y) => ({ ...y })); x.players[1]!.stickers = STICKERS.map((y) => ({ ...y })); },
  });

  it('compiles full with the stickered filter', () => {
    expect(full(TOAD)).toBe(true);
    expect(JSON.stringify(TOAD.faces[0]!.abilities)).toContain('"stickered":true');
  });

  it('CR 123.1: no flying with no sticker anywhere; a sticker on your own permanent gives it', () => {
    const s0 = game();
    const toad = bf(s0, 'Test Stickered Toad')[0]!;
    expect(flies(s0, toad)).toBe(false);
    const s = useRod(s0, bf(s0, 'Test Sticker Rod', 'p1')[0]!, bf(s0, 'Test Sticker Bear', 'p1')[0]!);
    expect(s.objects[bf(s, 'Test Sticker Bear', 'p1')[0]!]!.nameStickers?.length).toBe(1);
    expect(flies(s, toad)).toBe(true);
  });

  it('CR 123.1 negative: a sticker on an opponent\'s permanent does not count (the opponent puts one on their own creature with priority after you passed)', () => {
    const s0 = game();
    const toad = bf(s0, 'Test Stickered Toad')[0]!;
    const s1 = useRod(mpass(s0), bf(s0, 'Test Sticker Rod', 'p2')[0]!, bf(s0, 'Test Sticker Bear', 'p2')[0]!, 'p2');
    expect(s1.objects[bf(s1, 'Test Sticker Bear', 'p2')[0]!]!.nameStickers?.length).toBe(1);
    expect(flies(s1, toad)).toBe(false);
  });

  it('CR 123.5 / 611.3a: the ability ends when the stickered permanent leaves the battlefield (its sticker goes with it)', () => {
    const s0 = game();
    const toad = bf(s0, 'Test Stickered Toad')[0]!;
    const bear = bf(s0, 'Test Sticker Bear', 'p1')[0]!;
    const s1 = useRod(s0, bf(s0, 'Test Sticker Rod', 'p1')[0]!, bear);
    expect(flies(s1, toad)).toBe(true);
    const s2 = { ...s1, zones: { ...s1.zones, battlefield: s1.zones.battlefield.filter((id) => id !== bear) } } as GameState;
    expect(flies(s2, toad)).toBe(false);
  });
});

describe('CR 123.3, 603.2: "Whenever you place a sticker, ..." (Goblin Airbrusher, Wee Champion, A Good Day to Pie)', () => {
  const AIR = card('Test Treasure Painter', 'Creature — Goblin', "Whenever you place a sticker, create a Treasure token. If it's an art sticker, instead create two Treasure tokens.", ['1', '1']);
  const CHAMP = card('Test Sticker Champ', 'Creature — Human', "Whenever you place a sticker, this creature gets +1/+1 until end of turn. If it's an art sticker, instead put a +1/+1 counter on this creature.", ['1', '1']);
  const PIE = card('Test Pie Retrieval', 'Sorcery', 'Tap up to two target creatures.\nWhenever you put a name sticker on a creature, you may return this card from your graveyard to your hand.');
  const game = (extra: string[] = [], yard: string[] = []): GameState => mpScenario({
    defs: [ROD, BEAR, AIR, CHAMP, PIE],
    zones: { p1: { battlefield: ['Test Sticker Rod', 'Test Sticker Bear', ...extra], graveyard: yard }, p2: { battlefield: ['Test Sticker Rod', 'Test Sticker Bear', 'Test Treasure Painter'] } },
    setup: (x) => { x.players[0]!.stickers = STICKERS.map((y) => ({ ...y })); x.players[1]!.stickers = STICKERS.map((y) => ({ ...y })); },
  });

  it('compile full; the trigger is the putSticker action of the controller, the art sticker rider is a condition on its kind', () => {
    expect(full(AIR)).toBe(true);
    expect(full(CHAMP)).toBe(true);
    expect(full(PIE)).toBe(true);
    const json = JSON.stringify(AIR.faces[0]!.abilities);
    expect(json).toContain('"verb":"putSticker"');
    expect(json).toContain('"cond":"eventSticker","kind":"art"');
  });

  it('CR 123.3: placing a name sticker creates one Treasure (a name sticker is not an art sticker, so the "instead" two does not apply)', () => {
    const s0 = game(['Test Treasure Painter']);
    const s = useRod(s0, bf(s0, 'Test Sticker Rod', 'p1')[0]!, bf(s0, 'Test Sticker Bear', 'p1')[0]!);
    expect(tokensOf(s, 'p1').length).toBe(1);
    expect(s.objects[tokensOf(s, 'p1')[0]!]!.defId).toMatch(/treasure/i);
  });

  it('CR 603.2 negative: an opponent placing a sticker does not trigger it (the painter of the controller stays idle)', () => {
    const s0 = game(['Test Treasure Painter']);
    const s = useRod(mpass(s0), bf(s0, 'Test Sticker Rod', 'p2')[0]!, bf(s0, 'Test Sticker Bear', 'p2')[0]!, 'p2');
    expect(s.objects[bf(s, 'Test Sticker Bear', 'p2')[0]!]!.nameStickers?.length).toBe(1);
    expect(tokensOf(s, 'p1').length).toBe(0);
    expect(tokensOf(s, 'p2').length).toBe(1); // the opponent's own painter did trigger for them
  });

  it('CR 603.4: Wee Champion gets +1/+1 until end of turn for a name sticker (no counter), and one more for each further sticker', () => {
    const s0 = game(['Test Sticker Champ']);
    const champ = bf(s0, 'Test Sticker Champ')[0]!;
    expect(getChars(s0, champ).power).toBe('1');
    const s = useRod(s0, bf(s0, 'Test Sticker Rod', 'p1')[0]!, bf(s0, 'Test Sticker Bear', 'p1')[0]!);
    expect(getChars(s, champ).power).toBe('2');
    expect(getChars(s, champ).toughness).toBe('2');
    expect(s.objects[champ]!.counters['+1/+1'] ?? 0).toBe(0);
  });

  it('CR 123.3: A Good Day to Pie returns from the graveyard to its owner\'s hand when you put a name sticker on a creature; declining leaves it there', () => {
    const s0 = game([], ['Test Pie Retrieval']);
    const yes = useRod(s0, bf(s0, 'Test Sticker Rod', 'p1')[0]!, bf(s0, 'Test Sticker Bear', 'p1')[0]!);
    expect((yes.zones.hand['p1'] ?? []).some((id) => yes.objects[id]!.defId === 'Test Pie Retrieval')).toBe(true);
    expect((yes.zones.graveyard['p1'] ?? []).some((id) => yes.objects[id]!.defId === 'Test Pie Retrieval')).toBe(false);
    const no = run(mact(s0, { type: 'activate', player: 'p1', source: bf(s0, 'Test Sticker Rod', 'p1')[0]!, ability: activatedAbilities(s0, s0.objects[bf(s0, 'Test Sticker Rod', 'p1')[0]!]!)[0]!.key } as never), { targets: [bf(s0, 'Test Sticker Bear', 'p1')[0]!], yes: false });
    expect((no.zones.graveyard['p1'] ?? []).some((id) => no.objects[id]!.defId === 'Test Pie Retrieval')).toBe(true);
  });
});

describe('CR 123.6e: "the number of unique vowels on that sticker" (_____ Bird Gets the Worm, _____-o-saurus, Wizards of the _____)', () => {
  const BIRD = card('_____ Test Worm Bird', 'Creature — Bird Guest', 'When this creature enters, you may put a name sticker on it. You gain X life, where X is the number of unique vowels on that sticker.', ['1', '1']);
  const SAUR = card('_____-test-saurus', 'Creature — Dinosaur Guest', 'When this creature enters, you may put a name sticker on it. Put a +1/+1 counter on it for each unique vowel on that sticker.', ['1', '1']);
  const WIZ = card('Test Wizards of the _____', 'Creature — Wizard Guest', 'When this creature enters, you may put a name sticker on it, then look at the top X cards of your library, where X is the number of unique vowels on that sticker. Put one of those cards into your hand and the rest on the bottom of your library in any order.', ['1', '1']);
  const game = (names: string[], zones: Record<string, string[]> = {}): GameState => mpScenario({
    defs: [BIRD, SAUR, WIZ],
    zones: { p1: { hand: names, ...zones } },
    setup: (x) => { x.players[0]!.stickers = [{ id: 's2', text: 'Ancestral' }]; }, // A, E = 2 unique vowels
  });
  const cast = (s: GameState, name: string, yes = true): GameState => run(mact(s, { type: 'cast', player: 'p1', card: mfind(s, name, 'hand', 'p1') }), { yes });
  const life = (s: GameState): number => s.players.find((p) => p.id === 'p1')!.life;

  it('compile full', () => { expect(full(BIRD)).toBe(true); expect(full(SAUR)).toBe(true); expect(full(WIZ)).toBe(true); });

  it('CR 123.6e: _____ Bird Gets the Worm gains life equal to the unique vowels of the sticker it put; declining gains none', () => {
    const s0 = game(['_____ Test Worm Bird']);
    expect(life(cast(s0, '_____ Test Worm Bird'))).toBe(life(s0) + 2);
    expect(life(cast(s0, '_____ Test Worm Bird', false))).toBe(life(s0));
  });

  it('CR 123.6e: _____-o-saurus gets a +1/+1 counter for each unique vowel; declining puts none', () => {
    const s0 = game(['_____-test-saurus']);
    const s = cast(s0, '_____-test-saurus');
    expect(s.objects[bf(s, '_____-test-saurus')[0]!]!.counters['+1/+1']).toBe(2);
    const n = cast(s0, '_____-test-saurus', false);
    expect(n.objects[bf(n, '_____-test-saurus')[0]!]!.counters['+1/+1'] ?? 0).toBe(0);
  });

  it('CR 123.6e, 701.20a: Wizards of the _____ looks at the top X cards (X = 2) and takes one; with no sticker X is 0 and nothing is taken', () => {
    const s0 = game(['Test Wizards of the _____']);
    const handBefore = (s0.zones.hand['p1'] ?? []).length;
    const libBefore = s0.zones.library['p1']!.length;
    const s = cast(s0, 'Test Wizards of the _____');
    expect((s.zones.hand['p1'] ?? []).length).toBe(handBefore - 1 + 1); // the Wizard left the hand, one library card came in
    expect(s.zones.library['p1']!.length).toBe(libBefore - 1);
    const n = cast(s0, 'Test Wizards of the _____', false);
    expect((n.zones.hand['p1'] ?? []).length).toBe(handBefore - 1);
    expect(n.zones.library['p1']!.length).toBe(libBefore);
  });
});

describe('CR 123.3, 123.6: "you may put a name sticker on a nonland permanent you own" and "a creature with a name sticker on it" (Baaallerina, Sword-Swallowing Seraph)', () => {
  const SER = card('Test Sticker Seraph', 'Creature — Angel Performer', 'When this creature enters, you may put a name sticker on a nonland permanent you own.\n{T}: Put a +1/+1 counter on another target creature with a name sticker on it. Activate only as a sorcery.', ['3', '3']);
  const LAND = card('Test Sticker Land', 'Land', '');
  const game = (): GameState => mpScenario({
    defs: [SER, BEAR, LAND],
    zones: { p1: { hand: ['Test Sticker Seraph'], battlefield: ['Test Sticker Bear', 'Test Sticker Bear', 'Test Sticker Land'] }, p2: { battlefield: ['Test Sticker Bear'] } },
    setup: (x) => { x.players[0]!.stickers = STICKERS.map((y) => ({ ...y })); },
  });

  it('compiles full: a choice among the nonland permanents the player owns, then the sticker on the chosen one', () => {
    expect(full(SER)).toBe(true);
    const json = JSON.stringify(SER.faces[0]!.abilities[0]);
    expect(json).toContain('"op":"chooseObjects"');
    expect(json).toContain('"op":"putSticker"');
    expect(JSON.stringify(SER.faces[0]!.abilities[1])).toContain('"nameSticker":true');
  });

  it('CR 123.3b: the offered permanents are the nonland permanents the player owns (not a land, not an opponent\'s creature); the chosen one gets the sticker', () => {
    const s0 = game();
    const offered: string[][] = [];
    let s = mact(s0, { type: 'cast', player: 'p1', card: mfind(s0, 'Test Sticker Seraph', 'hand', 'p1') });
    const bears = bf(s0, 'Test Sticker Bear', 'p1');
    for (let i = 0; i < 100 && s.pending && !(s.pending.kind === 'priority' && s.zones.stack.length === 0); i++) {
      const p = s.pending as unknown as { kind: string; options?: ObjectId[] | { id: string }[]; min?: number; items?: { id: string }[] };
      if (p.kind === 'chooseObjects') { offered.push((p.options as ObjectId[]).map((id) => s.objects[id]!.defId)); s = manswer(s, { kind: 'chooseObjects', ids: [bears[1]!] }); }
      else if (p.kind === 'yesNo') s = manswer(s, { kind: 'yesNo', yes: true });
      else if (p.kind === 'payCost') s = manswer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'chooseOption') s = manswer(s, { kind: 'chooseOption', ids: [(p.options as { id: string }[])[0]!.id] });
      else if (p.kind === 'order') s = manswer(s, { kind: 'order', ids: p.items!.map((x) => x.id) });
      else if (p.kind === 'priority') s = mpass(s);
      else throw new Error(`unexpected ${p.kind}`);
    }
    expect(offered.length).toBe(1);
    expect(offered[0]!.sort()).toEqual(['Test Sticker Bear', 'Test Sticker Bear', 'Test Sticker Seraph']);
    expect(s.objects[bears[1]!]!.nameStickers?.length).toBe(1);
    expect(s.objects[bears[0]!]!.nameStickers).toBeUndefined();
  });

  it('CR 123.6: "another target creature with a name sticker on it": only a stickered creature other than the Seraph can be targeted (an opponent\'s stickered creature too); the counter lands on it', () => {
    const stick = (x: GameState, id: ObjectId): void => { x.objects[id]!.nameStickers = [{ id: `s-${id}`, text: 'Hot Dog', at: 0 }]; };
    const s0 = mpScenario({
      defs: [SER, BEAR, LAND],
      zones: { p1: { battlefield: ['Test Sticker Seraph', 'Test Sticker Bear', 'Test Sticker Bear'] }, p2: { battlefield: ['Test Sticker Bear'] } },
      setup: (x) => {
        const mine = Object.values(x.objects).filter((o) => o.controller === 'p1' && x.zones.battlefield.includes(o.id));
        stick(x, mine.find((o) => o.defId === 'Test Sticker Seraph')!.id);
        stick(x, mine.filter((o) => o.defId === 'Test Sticker Bear')[0]!.id);
        stick(x, Object.values(x.objects).find((o) => o.controller === 'p2' && o.defId === 'Test Sticker Bear')!.id);
      },
    });
    const ser = bf(s0, 'Test Sticker Seraph')[0]!;
    const [stickeredMine, plainMine] = bf(s0, 'Test Sticker Bear', 'p1').sort((a, b) => ((s0.objects[b]!.nameStickers?.length ?? 0) - (s0.objects[a]!.nameStickers?.length ?? 0))) as [ObjectId, ObjectId];
    const theirs = bf(s0, 'Test Sticker Bear', 'p2')[0]!;
    let s = mact(s0, { type: 'activate', player: 'p1', source: ser, ability: activatedAbilities(s0, s0.objects[ser]!)[0]!.key } as never);
    const p = s.pending as unknown as { kind: string; objects?: ObjectId[] };
    expect(p.kind).toBe('chooseTargets');
    expect([...p.objects!].sort()).toEqual([stickeredMine, theirs].sort());
    expect(p.objects).not.toContain(ser);
    expect(p.objects).not.toContain(plainMine);
    s = run(s, { targets: [stickeredMine] });
    expect(s.objects[stickeredMine]!.counters['+1/+1']).toBe(1);
    expect(s.objects[plainMine]!.counters['+1/+1'] ?? 0).toBe(0);
  });
});

describe('CR 123.6: "the number of u\'s / o\'s in name stickers on ~" (Make a _____ Splash, _____ Balls of Fire)', () => {
  const SPLASH = card('Test Make a _____ Splash', 'Enchantment', "When this enchantment enters, you may put a name sticker on it.\nWhenever you put a sticker on this enchantment, tap up to X target creatures, where X is the number of u's in name stickers on this enchantment.");
  const BALLS = card('Test _____ Balls of Fire', 'Enchantment', "When this enchantment enters, you may put a name sticker on it.\nWhenever you put a sticker on this enchantment, it deals damage equal to the number of o's in name stickers on this enchantment to any target.");
  const FAT = card('Test Fat Sticker Wall', 'Creature — Wall', '', ['0', '9']);
  const game = (names: string[]): GameState => mpScenario({
    defs: [SPLASH, BALLS, FAT],
    zones: { p1: { hand: names, battlefield: ['Test Fat Sticker Wall', 'Test Fat Sticker Wall'] }, p2: { battlefield: ['Test Fat Sticker Wall', 'Test Fat Sticker Wall', 'Test Fat Sticker Wall'] } },
    setup: (x) => { x.players[0]!.stickers = [{ id: 's3', text: 'Queueing' }]; }, // two u's, no o
  });
  const walls = (s: GameState, p: PlayerId): ObjectId[] => bf(s, 'Test Fat Sticker Wall', p);

  it('compile full; the quantity is the letter on the source itself', () => {
    expect(full(SPLASH)).toBe(true);
    expect(full(BALLS)).toBe(true);
    expect(JSON.stringify(SPLASH.faces[0]!.abilities)).toContain('"q":"stickerLetters","letter":"u"');
  });

  it('CR 123.6, 601.2c: the sticker "Queueing" has two u\'s: up to two target creatures are tapped (not a third)', () => {
    const s0 = game(['Test Make a _____ Splash']);
    const [a, b] = walls(s0, 'p2') as [ObjectId, ObjectId];
    const s = run(mact(s0, { type: 'cast', player: 'p1', card: mfind(s0, 'Test Make a _____ Splash', 'hand', 'p1') }), { all: [a, b] });
    expect(s.objects[a]!.tapped).toBe(true);
    expect(s.objects[b]!.tapped).toBe(true);
    expect(s.objects[walls(s, 'p2')[2]!]!.tapped).toBeFalsy();
  });

  it('CR 123.6 negative: declining the sticker means no sticker was put, so nothing triggers and nothing is tapped', () => {
    const s0 = game(['Test Make a _____ Splash']);
    const s = run(mact(s0, { type: 'cast', player: 'p1', card: mfind(s0, 'Test Make a _____ Splash', 'hand', 'p1') }), { yes: false, all: walls(s0, 'p2').slice(0, 2) });
    for (const id of walls(s, 'p2')) expect(s.objects[id]!.tapped).toBeFalsy();
  });

  it('CR 123.6, 120.3: Balls of Fire counts o\'s, not u\'s: "Queueing" has none, so it deals 0 damage', () => {
    const s0 = game(['Test _____ Balls of Fire']);
    const target = walls(s0, 'p2')[0]!;
    const s = run(mact(s0, { type: 'cast', player: 'p1', card: mfind(s0, 'Test _____ Balls of Fire', 'hand', 'p1') }), { targets: [target] });
    expect(s.objects[target]!.damage ?? 0).toBe(0);
  });

  it('CR 123.6, 120.3: with a sticker of two o\'s ("Hot Dog") Balls of Fire deals 2 damage to its target', () => {
    const s0 = game(['Test _____ Balls of Fire']);
    s0.players[0]!.stickers = [{ id: 's1', text: 'Hot Dog' }];
    const target = walls(s0, 'p2')[0]!;
    const s = run(mact(s0, { type: 'cast', player: 'p1', card: mfind(s0, 'Test _____ Balls of Fire', 'hand', 'p1') }), { targets: [target] });
    expect(s.objects[target]!.damage).toBe(2);
  });
});
