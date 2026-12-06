/**
 * edh-f-1 (Commander group F, round edh-f-1): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test, Bob (p2) is the opponent. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25
 * (cited from memory: unverified).
 *
 *   CR 603.3d, 400.3, 406.1, 608.2c      "put target face-up card they own in exile on the bottom of their library. If you do, you gain 3 life." (Time Reaper)
 *   CR 614.15, 608.2c, 613.4c            "Target creature gets -1/-1 until end of turn. That creature gets -4/-4 instead if C." (Festering Newt)
 *   CR 201.2, 608.2c                     "If two or more of those cards have the same name, repeat this process." (Scalpelexis)
 *   CR 702.26b-c, 611.2b-c               "Each creature target opponent controls phases out. Until the end of your next turn, they can't phase in." (Teferi, Timeless Voyager)
 *   CR 614.1a, 614.6, 614.12, 701.21a    "If this land would enter, instead sacrifice each other permanent named N you control, then put this land onto the battlefield." (Sheltered Valley)
 *   CR 303.4d, 303.4f, 608.2c            "Return this card from your graveyard to the battlefield. You may put an Aura card ... attached to it. If you don't, exile this creature." (Evershrike)
 *   CR 205.3i, 305.6, 701.23a            "search your library for a basic land card that doesn't share a land type with a land you control" (Hiveheart Shaman)
 *   CR 406.1, 122.1, 608.2d              "Then you may put a card you own in exile with a study counter on it into your hand." (Imbraham, Dean of Theory)
 *   CR 701.23a, 701.20a, 608.2c          "search your library for an Equipment card and reveal it. If you reveal a card named N this way, put it onto the battlefield. Otherwise, ..." (Nazahn)
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, ObjectId, TargetChoice } from '../../../src/index';
import { activatedAbilities } from '../../../src/index';
import { act, answer, find, findAll, pass, scenario } from '../../m3/scenario';
import { declareAttackers, declareBlockers, toDeclareAttackers } from '../../m4/helpers';
import { card, cast, counters, full, pt, resolveAll, settle, type Picks } from '../cmd3/helpers';

const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const names = (s: GameState, ids: readonly ObjectId[]): string[] => ids.map((id) => s.objects[id]!.defId);
const exiled = (s: GameState, owner: string): string[] => names(s, s.zones.exile.filter((id) => s.objects[id]!.owner === owner));
const onField = (s: GameState, name: string, p?: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name && (p === undefined || s.objects[id]!.controller === p));
const activate = (s: GameState, src: ObjectId, n = 0, p: Picks = {}): GameState => settle(act(s, { type: 'activate', player: s.objects[src]!.controller, source: src, ability: activatedAbilities(s, s.objects[src]!)[n]!.key }), p);

/** Attack with one creature, no blocks, and play the combat out to its end: decisions are answered with `p`, triggers resolve. */
function hit(s0: GameState, attacker: ObjectId, p: Picks = {}): GameState {
  let s = declareAttackers(toDeclareAttackers(s0), [[attacker]]);
  for (let i = 0; i < 80 && !(s.turn.step === 'endCombat' && s.zones.stack.length === 0 && s.pending?.kind === 'priority'); i++) {
    if (s.pending?.kind === 'declareBlockers') s = declareBlockers(s, []);
    else if (s.pending?.kind === 'priority') s = pass(s);
    else s = settle(s, p);
  }
  return s;
}
/** Pass (declaring no attackers or blockers) until `done`. */
function until(s0: GameState, done: (s: GameState) => boolean, p: Picks = {}): GameState {
  let s = s0;
  for (let i = 0; i < 600 && !done(s); i++) {
    if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (s.pending?.kind === 'priority') s = pass(s);
    else s = settle(s, p);
  }
  return s;
}

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '5']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '6']);
const ELF = card('Test Elf', 'Creature — Elf', '', ['1', '1']);
const CHARM = card('Test Charm', 'Sorcery', 'Draw a card.');

describe('CR 603.3d, 400.3, 406.1, 608.2c: "Whenever ~ deals combat damage to a player, put target face-up card they own in exile on the bottom of their library. If you do, you gain 3 life."', () => {
  const REAPER = card('Test Reaper', 'Creature — Horror', 'Flying, haste\nWhenever ~ deals combat damage to a player, put target face-up card they own in exile on the bottom of their library. If you do, you gain 3 life.', ['2', '2']);
  const game = (theirs: string[], mine: string[]): GameState => scenario([], { defs: [REAPER, BEAR, OGRE], p1: { battlefield: ['Test Reaper'], exile: mine }, p2: { exile: theirs } });
  it('is full', () => expect(full(REAPER)).toBe(true));
  it('the damaged player\'s face-up exiled card goes to the bottom of their library and you gain 3 life; a card you own in exile is no legal target', () => {
    const s0 = game(['Test Bear'], ['Test Ogre']);
    const theirs = find(s0, 'Test Bear', 'exile', 'p2');
    const mine = find(s0, 'Test Ogre', 'exile', 'p1');
    let s = declareAttackers(toDeclareAttackers(s0), [[find(s0, 'Test Reaper', 'battlefield', 'p1')]]);
    for (let i = 0; i < 40 && s.pending?.kind !== 'chooseTargets'; i++) s = s.pending?.kind === 'declareBlockers' ? declareBlockers(s, []) : pass(s);
    expect(s.pending?.kind).toBe('chooseTargets');
    const options = JSON.stringify(s.pending);
    expect(options).toContain(theirs);
    expect(options).not.toContain(`"${mine}"`);
    s = resolveAll(answer(s, { kind: 'chooseTargets', targets: [obj(theirs)] }));
    const lib = s.zones.library['p2']!;
    expect(s.objects[lib[lib.length - 1]!]!.defId).toBe('Test Bear');
    expect(exiled(s, 'p2')).toEqual([]);
    expect(exiled(s, 'p1')).toEqual(['Test Ogre']);
    expect(life(s, 'p1')).toBe(23);
    expect(life(s, 'p2')).toBe(18);
  });
  it('with no card of that player in exile the ability has no target: nothing moves and you gain no life', () => {
    const s0 = game([], ['Test Ogre']);
    const s = hit(s0, find(s0, 'Test Reaper', 'battlefield', 'p1'));
    expect(exiled(s, 'p1')).toEqual(['Test Ogre']);
    expect(life(s, 'p1')).toBe(20);
    expect(life(s, 'p2')).toBe(18);
  });
});

describe('CR 614.15, 608.2c, 613.4c: "When ~ dies, target creature an opponent controls gets -1/-1 until end of turn. That creature gets -4/-4 instead if you control a creature named Test Witch."', () => {
  const NEWT = card('Test Newt', 'Creature — Salamander', 'When ~ dies, target creature an opponent controls gets -1/-1 until end of turn. That creature gets -4/-4 instead if you control a creature named Test Witch.', ['1', '1']);
  const WITCH = card('Test Witch', 'Creature — Human', '', ['1', '3']);
  const KILL = card('Test Kill', 'Instant', 'Destroy target creature.');
  const game = (witchOf: 'p1' | 'p2' | null): GameState => scenario([], { defs: [NEWT, WITCH, KILL, OGRE], p1: { battlefield: ['Test Newt', ...(witchOf === 'p1' ? ['Test Witch'] : [])], hand: ['Test Kill'] }, p2: { battlefield: ['Test Ogre', ...(witchOf === 'p2' ? ['Test Witch'] : [])] } });
  const run = (s0: GameState): GameState => {
    const ogre = find(s0, 'Test Ogre', 'battlefield', 'p2');
    return resolveAll(cast(s0, 'Test Kill', { targets: [obj(find(s0, 'Test Newt', 'battlefield', 'p1'))] }), { targets: [obj(ogre)] });
  };
  it('is full', () => expect(full(NEWT)).toBe(true));
  it('without the named creature the target gets -1/-1', () => {
    const s = run(game(null));
    expect(pt(s, find(s, 'Test Ogre', 'battlefield', 'p2'))).toBe('3/5');
  });
  it('with the named creature under your control it gets -4/-4 instead (not both), until end of turn', () => {
    let s = run(game('p1'));
    const ogre = find(s, 'Test Ogre', 'battlefield', 'p2');
    expect(pt(s, ogre)).toBe('0/2');
    s = until(s, (x) => x.turn.activePlayer === 'p2' && x.turn.step === 'upkeep');
    expect(pt(s, ogre)).toBe('4/6');
  });
  it('the named creature under an opponent\'s control does not count', () => {
    const s = run(game('p2'));
    expect(pt(s, find(s, 'Test Ogre', 'battlefield', 'p2'))).toBe('3/5');
  });
});

describe('CR 201.2, 608.2c: "Whenever ~ deals combat damage to a player, that player exiles the top four cards of their library. If two or more of those cards have the same name, repeat this process."', () => {
  const LEXIS = card('Test Lexis', 'Creature — Beast', 'Flying\nWhenever ~ deals combat damage to a player, that player exiles the top four cards of their library. If two or more of those cards have the same name, repeat this process.', ['1', '5']);
  const A = card('Test Alpha', 'Sorcery', 'Draw a card.');
  const B = card('Test Beta', 'Sorcery', 'Draw a card.');
  const C = card('Test Gamma', 'Sorcery', 'Draw a card.');
  const D = card('Test Delta', 'Sorcery', 'Draw a card.');
  const E = card('Test Epsilon', 'Sorcery', 'Draw a card.');
  const game = (library: string[]): GameState => scenario([], { defs: [LEXIS, A, B, C, D, E], p1: { battlefield: ['Test Lexis'] }, p2: { library } });
  const run = (library: string[]): GameState => { const s0 = game(library); return hit(s0, find(s0, 'Test Lexis', 'battlefield', 'p1')); };
  it('is full', () => expect(full(LEXIS)).toBe(true));
  it('four cards with four different names: the process happens once', () => {
    const s = run(['Test Alpha', 'Test Beta', 'Test Gamma', 'Test Delta', 'Test Alpha', 'Test Alpha']);
    expect(exiled(s, 'p2')).toEqual(['Test Alpha', 'Test Beta', 'Test Gamma', 'Test Delta']);
  });
  it('two of the four share a name: the next four are exiled too, and the process stops when those four have different names', () => {
    const s = run(['Test Alpha', 'Test Beta', 'Test Alpha', 'Test Delta', 'Test Alpha', 'Test Beta', 'Test Gamma', 'Test Epsilon', 'Test Beta', 'Test Beta']);
    // the second four hold one Alpha and one Beta: names shared with cards of the first four do not count (only "those cards", the four just exiled)
    expect(exiled(s, 'p2').length).toBe(8);
    expect(s.zones.library['p2']!.slice(0, 2).map((id) => s.objects[id]!.defId)).toEqual(['Test Beta', 'Test Beta']);
  });
  it('it repeats as long as each new four share a name', () => {
    const s = run(['Test Alpha', 'Test Alpha', 'Test Beta', 'Test Gamma', 'Test Delta', 'Test Delta', 'Test Beta', 'Test Gamma', 'Test Alpha', 'Test Beta', 'Test Gamma', 'Test Delta', 'Test Epsilon']);
    expect(exiled(s, 'p2').length).toBe(12);
    expect(s.objects[s.zones.library['p2']![0]!]!.defId).toBe('Test Epsilon');
  });
});

describe('CR 702.26b-c, 611.2b-c: "-8: Each creature target opponent controls phases out. Until the end of your next turn, they can\'t phase in."', () => {
  const VOYAGER = card('Test Voyager', 'Legendary Planeswalker — Test', '−8: Each creature target opponent controls phases out. Until the end of your next turn, they can\'t phase in.');
  const game = (): GameState => scenario([], { defs: [VOYAGER, BEAR, OGRE, ELF], p1: { battlefield: [{ name: 'Test Voyager', counters: { loyalty: 9 } }, 'Test Elf'] }, p2: { battlefield: ['Test Bear', 'Test Ogre'], hand: ['Test Elf'] } });
  it('is full', () => expect(full(VOYAGER)).toBe(true));
  it('the opponent\'s creatures phase out and stay out through their own untap step and your next turn; they phase in at their untap step after that; your creature and a creature that arrives later are untouched', () => {
    const s0 = game();
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
    const ogre = find(s0, 'Test Ogre', 'battlefield', 'p2');
    const elf = find(s0, 'Test Elf', 'battlefield', 'p1');
    let s = resolveAll(activate(s0, find(s0, 'Test Voyager', 'battlefield', 'p1'), 0, { targets: [{ kind: 'player', id: 'p2' } as TargetChoice] }));
    expect(s.objects[bear]!.phasedOut).toBe(true);
    expect(s.objects[ogre]!.phasedOut).toBe(true);
    expect(s.objects[elf]!.phasedOut).toBe(false);
    // Bob's turn 2: his untap step would phase them in (CR 702.26c, 502.1), but they can't
    s = until(s, (x) => x.turn.activePlayer === 'p2' && x.turn.step === 'main1');
    expect(s.objects[bear]!.phasedOut).toBe(true);
    expect(s.objects[ogre]!.phasedOut).toBe(true);
    // a creature Bob puts onto the battlefield now is not one of "they"
    s = resolveAll(cast(s, 'Test Elf', {}, 'p2'));
    // Alice's turn 3 (her next turn): still out at its end
    s = until(s, (x) => x.turn.activePlayer === 'p1' && x.turn.step === 'end');
    expect(s.objects[bear]!.phasedOut).toBe(true);
    // Bob's turn 4: the effect ended with Alice's turn, so they phase in as he untaps
    s = until(s, (x) => x.turn.activePlayer === 'p2' && x.turn.step === 'upkeep');
    expect(s.objects[bear]!.phasedOut).toBe(false);
    expect(s.objects[ogre]!.phasedOut).toBe(false);
    expect(s.objects[find(s, 'Test Elf', 'battlefield', 'p2')]!.phasedOut).toBe(false);
  });
});

describe('CR 614.1a, 614.6, 614.12, 701.21a: "If ~ would enter, instead sacrifice each other permanent named Test Valley you control, then put ~ onto the battlefield."', () => {
  const VALLEY = card('Test Valley', 'Land', 'If ~ would enter, instead sacrifice each other permanent named Test Valley you control, then put ~ onto the battlefield.\n{T}: Add {C}.');
  const HILL = card('Test Hill', 'Land', '{T}: Add {C}.');
  const game = (mine: string[], theirs: string[]): GameState => scenario([], { defs: [VALLEY, HILL], p1: { battlefield: mine, hand: ['Test Valley'] }, p2: { battlefield: theirs } });
  const play = (s0: GameState): GameState => until(settle(act(s0, { type: 'playLand', player: 'p1', card: find(s0, 'Test Valley', 'hand', 'p1') })), (x) => x.pending?.kind === 'priority');
  it('is full', () => expect(full(VALLEY)).toBe(true));
  it('with none on the battlefield it simply enters', () => {
    const s = play(game(['Test Hill'], []));
    expect(onField(s, 'Test Valley', 'p1').length).toBe(1);
    expect(onField(s, 'Test Hill', 'p1').length).toBe(1);
  });
  it('the one you already control is sacrificed and the new one enters; an opponent\'s permanent of that name and your other lands stay', () => {
    const s0 = game(['Test Valley', 'Test Hill'], ['Test Valley']);
    const old = find(s0, 'Test Valley', 'battlefield', 'p1');
    const s = play(s0);
    expect(onField(s, 'Test Valley', 'p1').length).toBe(1);
    expect(onField(s, 'Test Valley', 'p1')[0]).not.toBe(old);
    expect(names(s, s.zones.graveyard['p1']!)).toEqual(['Test Valley']);
    expect(onField(s, 'Test Valley', 'p2').length).toBe(1);
    expect(onField(s, 'Test Hill', 'p1').length).toBe(1);
  });
});

describe('CR 303.4d, 303.4f, 608.2c: "{X}{W}{W}: Return ~ from your graveyard to the battlefield. You may put an Aura card with mana value X or less from your hand onto the battlefield attached to it. If you don\'t, exile ~."', () => {
  const SHRIKE = card('Test Shrike', 'Creature — Spirit', '{X}: Return ~ from your graveyard to the battlefield. You may put an Aura card with mana value X or less from your hand onto the battlefield attached to it. If you don\'t, exile ~.', ['2', '2']);
  const CHEAP = card('Test Cheap Aura', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.', undefined, '{1}');
  const DEAR = card('Test Dear Aura', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +3/+3.', undefined, '{5}');
  const HILL = card('Test Hill', 'Land', '{T}: Add {C}.');
  const game = (hand: string[]): GameState => scenario([], { defs: [SHRIKE, CHEAP, DEAR, HILL, BEAR], p1: { graveyard: ['Test Shrike'], hand, battlefield: ['Test Hill', 'Test Hill', 'Test Bear'] } });
  const run = (s0: GameState, p: Picks, x = 2): GameState => {
    const src = find(s0, 'Test Shrike', 'graveyard', 'p1');
    let s = act(s0, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s0, s0.objects[src]!)[0]!.key });
    for (let i = 0; i < 40 && !(s.pending?.kind === 'priority' && s.zones.stack.length === 0); i++) {
      if (s.pending?.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: x } as never);
      else if (s.pending?.kind === 'priority') s = pass(s);
      else s = settle(s, p);
    }
    return s;
  };
  it('is full', () => expect(full(SHRIKE)).toBe(true));
  it('with an Aura of mana value X or less put attached to it, it stays; the Aura is attached to the returned creature, never to another creature', () => {
    const s0 = game(['Test Cheap Aura', 'Test Dear Aura']);
    const s = run(s0, { yes: true, objects: [find(s0, 'Test Cheap Aura', 'hand', 'p1')] });
    const shrike = onField(s, 'Test Shrike', 'p1');
    expect(shrike.length).toBe(1);
    const aura = onField(s, 'Test Cheap Aura', 'p1');
    expect(aura.length).toBe(1);
    expect(s.objects[aura[0]!]!.attachedTo).toBe(shrike[0]);
    expect(pt(s, shrike[0]!)).toBe('3/3');
    expect(exiled(s, 'p1')).toEqual([]);
  });
  it('an Aura with greater mana value is no choice: nothing is put, and the creature is exiled', () => {
    const s0 = game(['Test Dear Aura']);
    const s = run(s0, { yes: true });
    expect(onField(s, 'Test Shrike', 'p1')).toEqual([]);
    expect(exiled(s, 'p1')).toEqual(['Test Shrike']);
    expect(names(s, s.zones.hand['p1']!)).toEqual(['Test Dear Aura']);
  });
  it('declining the option exiles it too', () => {
    const s0 = game(['Test Cheap Aura']);
    const s = run(s0, { yes: false, objects: [] });
    expect(onField(s, 'Test Shrike', 'p1')).toEqual([]);
    expect(exiled(s, 'p1')).toEqual(['Test Shrike']);
  });
});

describe('CR 205.3i, 305.6, 701.23a: "Whenever ~ attacks, you may search your library for a basic land card that doesn\'t share a land type with a land you control, put that card onto the battlefield, then shuffle."', () => {
  const SHAMAN = card('Test Shaman', 'Creature — Human Shaman', 'Whenever ~ attacks, you may search your library for a basic land card that doesn\'t share a land type with a land you control, put that card onto the battlefield, then shuffle.', ['3', '5']);
  const game = (): GameState => scenario(['Forest', 'Island', 'Swamp'], { defs: [SHAMAN], p1: { battlefield: ['Test Shaman', 'Forest'], library: ['Forest', 'Island'] }, p2: { battlefield: ['Island'] } });
  it('is full', () => expect(full(SHAMAN)).toBe(true));
  it('only basic land cards with no land type of a land you control can be found (an opponent\'s land does not matter); the card found enters under your control', () => {
    const s0 = game();
    let s = declareAttackers(toDeclareAttackers(s0), [[find(s0, 'Test Shaman', 'battlefield', 'p1')]]);
    for (let i = 0; i < 20 && s.pending?.kind !== 'chooseObjects'; i++) s = s.pending?.kind === 'priority' ? pass(s) : s.pending?.kind === 'yesNo' ? answer(s, { kind: 'yesNo', yes: true }) : settle(s);
    expect(s.pending?.kind).toBe('chooseObjects');
    const options = (s.pending as unknown as { options: ObjectId[] }).options.map((id) => s.objects[id]!.defId);
    // the library holds a Forest, an Island and twenty Plains: the Forest shares a type with your Forest
    expect(options).toContain('Island');
    expect(options).toContain('Plains');
    expect(options).not.toContain('Forest');
    const island = (s.pending as unknown as { options: ObjectId[] }).options.find((id) => s.objects[id]!.defId === 'Island')!;
    s = resolveAll(answer(s, { kind: 'chooseObjects', ids: [island] }));
    expect(onField(s, 'Island', 'p1').length).toBe(1);
  });
});

describe('CR 406.1, 122.1, 608.2d: "{1}, {T}: Exile the top card of your library and put a page counter on it. Then you may put a card you own in exile with a page counter on it into your hand."', () => {
  const DEAN = card('Test Dean', 'Creature — Bird Wizard', '{0}: Exile the top two cards of your library and put a page counter on each of them. Then you may put a card you own in exile with a page counter on it into your hand.', ['3', '3']);
  const game = (): GameState => scenario([], { defs: [DEAN, BEAR, OGRE, ELF, CHARM], p1: { battlefield: ['Test Dean'], library: ['Test Bear', 'Test Ogre'], exile: [{ name: 'Test Elf', counters: { page: 1 } }, 'Test Charm'] }, p2: { exile: [{ name: 'Test Elf', counters: { page: 1 } }] } });
  it('is full', () => expect(full(DEAN)).toBe(true));
  it('any card you own in exile with that counter may be taken (one exiled earlier too), never one without the counter or an opponent\'s; one card goes to your hand', () => {
    const s0 = game();
    const oldElf = find(s0, 'Test Elf', 'exile', 'p1');
    const src = find(s0, 'Test Dean', 'battlefield', 'p1');
    let s = act(s0, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s0, s0.objects[src]!)[0]!.key });
    for (let i = 0; i < 20 && s.pending?.kind !== 'chooseObjects'; i++) s = s.pending?.kind === 'priority' ? pass(s) : s.pending?.kind === 'yesNo' ? answer(s, { kind: 'yesNo', yes: true }) : settle(s);
    expect(s.pending?.kind).toBe('chooseObjects');
    const options = (s.pending as unknown as { options: ObjectId[] }).options;
    expect(options.map((id) => s.objects[id]!.defId).sort()).toEqual(['Test Bear', 'Test Elf', 'Test Ogre']);
    expect(options.every((id) => s.objects[id]!.owner === 'p1')).toBe(true);
    s = resolveAll(answer(s, { kind: 'chooseObjects', ids: [oldElf] }));
    expect(names(s, s.zones.hand['p1']!)).toEqual(['Test Elf']);
    expect(exiled(s, 'p1').sort()).toEqual(['Test Bear', 'Test Charm', 'Test Ogre']);
    expect(counters(s, find(s, 'Test Bear', 'exile', 'p1'), 'page')).toBe(1);
  });
  it('declining leaves every card in exile', () => {
    const s0 = game();
    const s = resolveAll(activate(s0, find(s0, 'Test Dean', 'battlefield', 'p1'), 0, { yes: false }), { yes: false });
    expect(names(s, s.zones.hand['p1']!)).toEqual([]);
    expect(exiled(s, 'p1').length).toBe(4);
  });
});

describe('CR 701.23a, 701.20a, 608.2c: "When ~ enters, search your library for an Equipment card and reveal it. If you reveal a card named Test Hammer this way, put it onto the battlefield. Otherwise, put that card into your hand. Then shuffle."', () => {
  const SMITH = card('Test Smith', 'Creature — Cat Artificer', 'When ~ enters, search your library for an Equipment card and reveal it. If you reveal a card named Test Hammer this way, put it onto the battlefield. Otherwise, put that card into your hand. Then shuffle.', ['5', '4']);
  const HAMMER = card('Test Hammer', 'Artifact — Equipment', 'Equipped creature gets +2/+0.\nEquip {2}');
  const BLADE = card('Test Blade', 'Artifact — Equipment', 'Equipped creature gets +1/+1.\nEquip {1}');
  const game = (library: string[]): GameState => scenario([], { defs: [SMITH, HAMMER, BLADE, BEAR], p1: { hand: ['Test Smith'], library } });
  const run = (library: string[], pick: string | null): GameState => {
    const s0 = game(library);
    let s = cast(s0, 'Test Smith');
    for (let i = 0; i < 20 && s.pending?.kind !== 'chooseObjects'; i++) s = s.pending?.kind === 'priority' ? pass(s) : settle(s);
    expect(s.pending?.kind).toBe('chooseObjects');
    const options = (s.pending as unknown as { options: ObjectId[] }).options;
    expect(options.every((id) => s.objects[id]!.defId !== 'Test Bear' && s.objects[id]!.defId !== 'Plains')).toBe(true);
    return resolveAll(answer(s, { kind: 'chooseObjects', ids: pick === null ? [] : [options.find((id) => s.objects[id]!.defId === pick)!] }));
  };
  const DEFS: CardDef[] = [SMITH];
  it('is full', () => expect(full(DEFS[0]!)).toBe(true));
  it('the named card goes onto the battlefield', () => {
    const s = run(['Test Hammer', 'Test Blade', 'Test Bear'], 'Test Hammer');
    expect(onField(s, 'Test Hammer', 'p1').length).toBe(1);
    expect(names(s, s.zones.hand['p1']!)).toEqual([]);
  });
  it('another Equipment card goes to your hand instead', () => {
    const s = run(['Test Hammer', 'Test Blade', 'Test Bear'], 'Test Blade');
    expect(onField(s, 'Test Blade', 'p1')).toEqual([]);
    expect(onField(s, 'Test Hammer', 'p1')).toEqual([]);
    expect(names(s, s.zones.hand['p1']!)).toEqual(['Test Blade']);
    expect(findAll(s, 'Test Hammer', 'library', 'p1').length).toBe(1);
  });
  it('finding nothing puts nothing anywhere', () => {
    const s = run(['Test Hammer', 'Test Bear'], null);
    expect(onField(s, 'Test Hammer', 'p1')).toEqual([]);
    expect(names(s, s.zones.hand['p1']!)).toEqual([]);
  });
});
