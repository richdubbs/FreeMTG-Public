/**
 * edh-j-737: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, the cards' own wordings). Alice (p1) acts,
 * Bob (p2) is the opponent. CR cites are from memory (unverified).
 *
 *   CR 702.16b, 702.16e   "protection from A and from B" in a keyword line is one protection ability for each quality
 *   CR 406.1, 611.2c      "Exile cards from the top of your library until you exile a nonland card. You may play those cards this turn."
 *   CR 701.23a, 400.3     "Search your library for a card, put it into your hand or graveyard, then shuffle."
 *   CR 702.127a (by analogy) "(Cast only from your graveyard. Then exile it.)" of a Vengeance half
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type GameState, type OracleCard } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, advanceTo, answer, find, legal, pass, scenario } from '../../m3/scenario';
import { card, full, resolveAll } from '../cmd3/helpers';

const hasKeyword = (s: GameState, id: string, q: string): boolean => getChars(s, id)!.abilities.some((a) => a.def.kind === 'keyword' && (a.def as { keyword: string; quality?: string }).keyword === 'protection' && (a.def as { quality?: string }).quality === q);

describe('CR 702.16b, 702.16e: "protection from red and from blue" in a keyword line is one protection ability for each quality', () => {
  const PRO = card('Test Warden', 'Creature — Human', 'Flying, protection from red and from blue', ['2', '2']);
  it('is full and has a protection ability for red and one for blue, none for green', () => {
    expect(full(PRO)).toBe(true);
    const s = scenario([], { defs: [PRO], p1: { battlefield: ['Test Warden'] } });
    const id = find(s, 'Test Warden', 'battlefield', 'p1');
    expect(hasKeyword(s, id, 'color:R')).toBe(true);
    expect(hasKeyword(s, id, 'color:U')).toBe(true);
    expect(hasKeyword(s, id, 'color:G')).toBe(false);
    expect(getChars(s, id)!.abilities.map((a) => a.def.text)).toEqual(expect.arrayContaining(['protection from red', 'protection from blue']));
  });
  it('a creature subtype quality in a list works too (Angels and Archons)', () => {
    const LORD = card('Test Pit Lord', 'Creature — Demon Dragon', 'Flying, protection from Angels and from Archons', ['6', '6']);
    expect(full(LORD)).toBe(true);
    const s = scenario([], { defs: [LORD], p1: { battlefield: ['Test Pit Lord'] } });
    const id = find(s, 'Test Pit Lord', 'battlefield', 'p1');
    expect(hasKeyword(s, id, 'subtype:angels')).toBe(true);
    expect(hasKeyword(s, id, 'subtype:archons')).toBe(true);
    expect(hasKeyword(s, id, 'subtype:demons')).toBe(false);
  });
  it('negative: a red source can not target it, a green one can (the first quality of the list is not the only one)', () => {
    const red = compileCard({ name: 'Test Red Shot', layout: 'normal', mana_cost: '{0}', type_line: 'Instant', oracle_text: 'Test Red Shot deals 1 damage to target creature.', colors: ['R'] } as OracleCard);
    const green = compileCard({ name: 'Test Green Shot', layout: 'normal', mana_cost: '{0}', type_line: 'Instant', oracle_text: 'Test Green Shot deals 1 damage to target creature.', colors: ['G'] } as OracleCard);
    const s0 = scenario([], { defs: [PRO, red, green], p2: { battlefield: ['Test Warden'] }, p1: { hand: ['Test Red Shot', 'Test Green Shot'] } });
    const tgt = find(s0, 'Test Warden', 'battlefield', 'p2');
    const targetable = (name: string): boolean => {
      const a = legal(s0, 'p1').find((x) => x.kind === 'cast' && s0.objects[(x as unknown as { object: string }).object]?.defId === name);
      if (a === undefined) return false;
      const s = act(s0, a.action);
      const opts = JSON.stringify(s.pending ?? {});
      return opts.includes(tgt);
    };
    expect(targetable('Test Red Shot')).toBe(false);
    expect(targetable('Test Green Shot')).toBe(true);
  });
});

describe('CR 406.1, 611.2c: "Exile cards from the top of your library until you exile a nonland card. You may play those cards this turn." (Darkchild, Demon Uncaged)', () => {
  const DARK = card('Test Dark Child', 'Sorcery', 'Exile cards from the top of your library until you exile a nonland card. You may play those cards this turn.');
  const BOLT = card('Test Spark', 'Instant', 'Test Spark deals 1 damage to any target.', undefined, '{0}');
  const board = (): GameState => scenario(['Plains', 'Forest', 'Swamp'], { defs: [DARK, BOLT], p1: { hand: ['Test Dark Child'], library: ['Plains', 'Forest', 'Test Spark', 'Swamp'] } });
  it('is full', () => expect(full(DARK)).toBe(true));
  it('exiles through the first nonland card and lets you play every card it exiled this turn (both lands and the spell), and no card below them', () => {
    const s0 = board();
    const s = resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Dark Child', 'hand', 'p1') }));
    const exiled = s.zones.exile.map((i) => s.objects[i]!.defId).sort();
    expect(exiled).toEqual(['Forest', 'Plains', 'Test Spark']);
    expect(s.objects[s.zones.library.p1![0]!]!.defId).toBe('Swamp'); // the card below the stopping card is untouched, on top again
    const plays = (st: GameState): string[] => legal(st, 'p1').filter((a) => a.kind === 'playLand' || a.kind === 'cast').map((a) => st.objects[(a as unknown as { object: string }).object]?.defId ?? '');
    const got = plays(s);
    expect(got).toContain('Test Spark');
    expect(got.filter((n) => n === 'Plains' || n === 'Forest').length).toBeGreaterThan(0);
    expect(got).not.toContain('Swamp');
  });
  it('negative: the permission ends with the turn', () => {
    const s0 = board();
    const s1 = resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Dark Child', 'hand', 'p1') }));
    const s2 = advanceTo(s1, s1.turn.number + 1, 'upkeep');
    const later = legal(s2, 'p1').filter((a) => a.kind === 'playLand' || a.kind === 'cast').map((a) => s2.objects[(a as unknown as { object: string }).object]?.defId);
    expect(later).not.toContain('Test Spark');
    expect(later).not.toContain('Plains');
  });
});

describe('CR 701.23a, 400.3, 608.2d: "Search your library for a card, put it into your hand or graveyard, then shuffle. You lose 3 life." (Dark Tutor)', () => {
  const TUTOR = card('Test Dark Tutor', 'Sorcery', 'Search your library for a card, put it into your hand or graveyard, then shuffle. You lose 3 life.');
  const board = (): GameState => scenario(['Plains', 'Forest'], { defs: [TUTOR], p1: { hand: ['Test Dark Tutor'], library: ['Plains', 'Forest', 'Plains'] } });
  it('is full', () => expect(full(TUTOR)).toBe(true));
  /** Cast, find the Forest, and answer the choice of destination with the option labelled `dest`. */
  const run = (dest: 'hand' | 'graveyard'): GameState => {
    const s0 = board();
    let s = pass(pass(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Dark Tutor', 'hand', 'p1') })));
    const forest = (s.pending as unknown as { options: string[] }).options.find((o) => s.objects[o]!.defId === 'Forest')!;
    s = answer(s, { kind: 'chooseObjects', ids: [forest] });
    expect(s.pending?.kind).toBe('chooseOption');
    const opts = (s.pending as unknown as { options: { id: string; label: string }[] }).options;
    expect(opts.map((o) => o.label)).toEqual(['hand', 'graveyard']);
    return resolveAll(answer(s, { kind: 'chooseOption', ids: [opts.find((o) => o.label === dest)!.id] }));
  };
  const names = (s: GameState, z: 'hand' | 'graveyard'): string[] => s.zones[z].p1!.map((i) => s.objects[i]!.defId);
  it('puts the found card into the graveyard when that is chosen, and you lose 3 life', () => {
    const s = run('graveyard');
    expect(names(s, 'graveyard')).toContain('Forest');
    expect(names(s, 'hand')).not.toContain('Forest');
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(board().players.find((p) => p.id === 'p1')!.life - 3);
  });
  it('puts the found card into the hand when that is chosen', () => {
    const s = run('hand');
    expect(names(s, 'hand')).toContain('Forest');
    expect(names(s, 'graveyard')).not.toContain('Forest');
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(board().players.find((p) => p.id === 'p1')!.life - 3);
  });
});

describe('Vengeance: "(Cast only from your graveyard. Then exile it.)" (Hela, Mistress of Darkness // Dark Tutor)', () => {
  const HELA = compileCard({ name: 'Test Dark Queen // Test Dark Draw', layout: 'adventure', mana_cost: '{4}{B}{B}', type_line: 'Legendary Creature — God Villain // Sorcery — Vengeance', colors: ['B'], power: '3', toughness: '3',
    card_faces: [
      { name: 'Test Dark Queen', mana_cost: '{4}{B}{B}', type_line: 'Legendary Creature — God Villain', oracle_text: 'Flying', power: '3', toughness: '3', colors: ['B'] },
      { name: 'Test Dark Draw', mana_cost: '{0}', type_line: 'Sorcery — Vengeance', oracle_text: '(Cast only from your graveyard. Then exile it.)\nYou draw a card.', colors: ['B'] },
    ] } as unknown as OracleCard);
  const faces = (s: GameState, id: string): number[] => legal(s, 'p1').filter((a) => a.kind === 'cast' && (a as unknown as { object: string }).object === id).map((a) => (a.action as unknown as { face?: number }).face ?? 0);
  it('negative: from the hand only the creature half can be cast', () => {
    const s = scenario(['Plains'], { defs: [HELA], p1: { hand: ['Test Dark Queen // Test Dark Draw'] } });
    const id = find(s, 'Test Dark Queen // Test Dark Draw', 'hand', 'p1');
    expect(faces(s, id)).not.toContain(1);
  });
  it('from the graveyard the Vengeance half can be cast, and it is exiled after it resolves', () => {
    const s0 = scenario(['Plains'], { defs: [HELA], p1: { graveyard: ['Test Dark Queen // Test Dark Draw'] } });
    const id = find(s0, 'Test Dark Queen // Test Dark Draw', 'graveyard', 'p1');
    expect(faces(s0, id)).toContain(1);
    const s = resolveAll(act(s0, { type: 'cast', player: 'p1', card: id, face: 1 } as never));
    expect(s.zones.exile.some((i) => s.objects[i]!.defId === 'Test Dark Queen // Test Dark Draw')).toBe(true);
    expect(s.zones.graveyard.p1!.some((i) => s.objects[i]!.defId === 'Test Dark Queen // Test Dark Draw')).toBe(false);
    expect(s.objects[find(s, 'Test Dark Queen // Test Dark Draw', 'exile', 'p1')]!.chosen?.onAdventure).toBeUndefined(); // not an Adventure: it can't be cast again as the creature
    expect(s.zones.hand.p1!.length).toBe(s0.zones.hand.p1!.length + 1);
  });
});
