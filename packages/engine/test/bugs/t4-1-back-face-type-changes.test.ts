/**
 * A modal double-faced card cast as its back face is a spell with that face up (CR 712.8b, 712.6e), so effects that change the types of spells see that face
 * (CR 601.2a, 601.2f): Conspiracy makes a creature spell you control the chosen type, and Herald's Horn then reduces it.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { clone } from '../../src/util/clone';
import { act, answer, find, pass, scenario } from '../m3/scenario';

const face = (name: string, mana_cost: string, type_line: string, oracle_text: string, pt?: { power: string; toughness: string }) => ({ name, mana_cost, type_line, oracle_text, colors: [], ...(pt ?? {}) });
const MDFC: CardDef = compileCard({
  name: 'Test Quiet Ritual // Test Grove Bear', layout: 'modal_dfc', mana_cost: '{5}', type_line: 'Sorcery // Creature — Bear', oracle_text: '', colors: [], keywords: [],
  card_faces: [face('Test Quiet Ritual', '{5}', 'Sorcery', 'You gain 1 life.'), face('Test Grove Bear', '{1}{G}', 'Creature — Bear', '', { power: '2', toughness: '2' })],
} as unknown as OracleCard);
const NAME = 'Test Quiet Ritual // Test Grove Bear';

const mana = (s: GameState, m: string): GameState => { const t = clone(s); for (const c of m) t.players[0]!.manaPool.push({ type: c as never } as never); return t; };
const resolve = (s: GameState, type?: string): GameState => {
  let t = s;
  for (let i = 0; i < 20 && t.zones.stack.length > 0; i++) {
    if (t.pending?.kind === 'chooseName') t = answer(t, { kind: 'chooseName', name: type! } as never);
    else if (t.pending?.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true } as never);
    else t = pass(t);
  }
  return t;
};
const castCard = (s: GameState, name: string): GameState => {
  let t = act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  while (t.pending?.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true } as never);
  return t;
};
const castLabels = (s: GameState): string[] => legalActions(s, 'p1').filter((a) => a.kind === 'cast').map((a) => a.label);

describe("Conspiracy + Herald's Horn and a creature back face cast from hand", () => {
  function board(conspiracy: boolean): GameState {
    let s = scenario(["Herald's Horn", 'Conspiracy'], { defs: [MDFC], p1: { hand: ["Herald's Horn", 'Conspiracy', NAME] } });
    s = resolve(castCard(mana(s, 'CCC'), "Herald's Horn"), 'Goblin');
    if (conspiracy) s = resolve(castCard(mana(s, 'BBCCC'), 'Conspiracy'), 'Goblin');
    return mana(s, 'G');
  }
  it('with Conspiracy (Goblin) the back face costs {G}: castable with one green mana', () => {
    const labels = castLabels(board(true));
    expect(labels.some((l) => /Grove Bear/.test(l)), labels.join(' | ')).toBe(true);
    const s = board(true);
    const back = legalActions(s, 'p1').find((a) => a.kind === 'cast' && /Grove Bear/.test(a.label))!;
    let t = act(s, back.action);
    while (t.pending?.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true } as never);
    t = resolve(t);
    const id = find(t, NAME, 'battlefield');
    expect(t.objects[id]!.face).toBe(1);
  }, 30000);
  it('without Conspiracy it is a Bear, not reduced: not castable with one green mana', () => {
    const labels = castLabels(board(false));
    expect(labels.some((l) => /Grove Bear/.test(l)), labels.join(' | ')).toBe(false);
  }, 30000);
});

const ADVENTURER: CardDef = compileCard({
  name: 'Test Hill Brute // Test Rock Toss', layout: 'adventure', mana_cost: '{2}{R}', type_line: 'Creature — Giant // Sorcery — Adventure', oracle_text: '', colors: [], keywords: [],
  card_faces: [face('Test Hill Brute', '{2}{R}', 'Creature — Giant', '', { power: '3', toughness: '3' }), face('Test Rock Toss', '{1}{R}', 'Sorcery — Adventure', 'You gain 1 life.')],
} as unknown as OracleCard);

describe("Conspiracy + Herald's Horn and an Adventure (no creature spell)", () => {
  it('the Adventure is not reduced (one red mana is not enough), the creature face is ({R}{R} is)', () => {
    let s = scenario(["Herald's Horn", 'Conspiracy'], { defs: [ADVENTURER], p1: { hand: ["Herald's Horn", 'Conspiracy', 'Test Hill Brute // Test Rock Toss'] } });
    s = resolve(castCard(mana(s, 'CCC'), "Herald's Horn"), 'Goblin');
    s = resolve(castCard(mana(s, 'BBCCC'), 'Conspiracy'), 'Goblin');
    expect(castLabels(mana(s, 'R')).some((l) => /Rock Toss|Hill Brute/.test(l))).toBe(false);
    expect(castLabels(mana(s, 'RR')).some((l) => /Hill Brute/.test(l))).toBe(true);
  }, 30000);
});

describe('a card exiled face down, looked at as the spell it would be (CR 601.2a, 708.4)', () => {
  it('a face-down instant in exile is not a 2/2 creature spell, so Conspiracy gives it no creature type', async () => {
    const { spellWithTypeChanges, spellFaceChars } = await import('../../src/statics/rule-sources');
    let s = scenario(["Herald's Horn", 'Conspiracy', 'Lightning Bolt'], { p1: { hand: ["Herald's Horn", 'Conspiracy'], exile: ['Lightning Bolt'] } });
    s = resolve(castCard(mana(s, 'CCC'), "Herald's Horn"), 'Goblin');
    s = resolve(castCard(mana(s, 'BBCCC'), 'Conspiracy'), 'Goblin');
    const t = clone(s);
    const id = find(t, 'Lightning Bolt', 'exile');
    t.objects[id]!.faceDown = true;
    const own = spellFaceChars(t, { ...t.objects[id]!, faceDown: false }, 0, 'p1')!;
    const c = spellWithTypeChanges(t, id, 'p1', own);
    expect(c.types).toEqual(['Instant']);
    expect(c.subtypes).not.toContain('Goblin');
  }, 30000);
});
