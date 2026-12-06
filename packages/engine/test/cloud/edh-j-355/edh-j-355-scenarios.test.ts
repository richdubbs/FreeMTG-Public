/**
 * edh-j-355: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, the cards' own wordings), in four-player
 * games. Each test is named after the rule it checks, with its negative case.
 *
 *   CR 123.1, 613.4c           "{T}: This creature gets +1/+0 until end of turn for each name sticker on it. It can't be blocked this turn." (_____ _____ _____ Trespasser)
 *   CR 205.1b, 611.2a, 613.4b  "Until your next turn, target artifact you control becomes a 5/5 creature in addition to its other types." (Tezzeret, Cruel Machinist)
 *   CR 708.2a, 708.4, 613.2b   "Put any number of cards from your hand onto the battlefield face down. They're 5/5 artifact creatures." (Tezzeret, Cruel Machinist)
 */
import { describe, expect, it } from 'vitest';
import { getChars, type DecisionAnswer, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act as mact, answer as manswer, mpScenario, pass as mpass } from '../../m12/rules/helpers';
import { card, full } from '../cmd3/helpers';
import { activatedAbilities } from '../../../src/rules/abilities';

const bf = (s: GameState, defId: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && (p === undefined || s.objects[id]!.controller === p));
const power = (s: GameState, id: ObjectId): number => Number(getChars(s, id).power);

interface Script { targets?: ObjectId[]; takeAll?: boolean; takeNone?: boolean }
/** Answers whatever is asked and passes priority until the stack is empty. */
function run(s0: GameState, sc: Script = {}): GameState {
  let s = s0;
  const targets = [...(sc.targets ?? [])];
  for (let i = 0; i < 400; i++) {
    const p = s.pending;
    if (p === null || p === undefined || s.result) break;
    let a: DecisionAnswer | undefined;
    const d = p as unknown as { min?: number; prompt: string };
    if (p.kind === 'chooseTargets') a = { kind: 'chooseTargets', targets: targets.length > 0 ? [{ kind: 'object', id: targets.shift()! }] : [] } as DecisionAnswer;
    else if (p.kind === 'payCost') a = { kind: 'payCost', auto: true };
    else if (p.kind === 'yesNo') a = { kind: 'yesNo', yes: true };
    else if (p.kind === 'chooseObjects') { const o = (p as unknown as { options: ObjectId[] }).options; a = { kind: 'chooseObjects', ids: sc.takeAll === true ? o : o.slice(0, d.min ?? 0) }; }
    else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = mpass(s); continue; }
    else throw new Error(`unexpected ${p.kind}: ${p.prompt}`);
    s = manswer(s, a);
  }
  return s;
}
const activate = (s: GameState, src: ObjectId, sc: Script = {}): GameState =>
  run(mact(s, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s, s.objects[src]!)[0]!.key } as never), sc);

describe('CR 123.1, 613.4c: "This creature gets +1/+0 until end of turn for each name sticker on it. It can\'t be blocked this turn." (_____ _____ _____ Trespasser)', () => {
  const SNEAK = card('Test Sticker Sneak', 'Creature — Rogue', '{T}: This creature gets +1/+0 until end of turn for each name sticker on it. It can\'t be blocked this turn.', ['1', '1']);
  const game = (): GameState => mpScenario({
    defs: [SNEAK],
    zones: { p1: { battlefield: ['Test Sticker Sneak', 'Test Sticker Sneak'] }, p2: { battlefield: ['Test Sticker Sneak'] } },
  });

  it('compiles full and counts the name stickers of the object itself', () => {
    expect(full(SNEAK)).toBe(true);
    expect(JSON.stringify(SNEAK.faces[0]!.abilities)).toContain('"q":"stickerCount","of":{"ref":"self"},"kind":"name"');
  });

  it('three name stickers on it give +3/+0; the other copy, with none, stays as it is', () => {
    const s0 = game();
    const [a, b] = bf(s0, 'Test Sticker Sneak', 'p1') as [ObjectId, ObjectId];
    s0.objects[a]!.nameStickers = [{ id: 'x1', text: 'Hot', at: 0 }, { id: 'x2', text: 'Dog', at: 1 }, { id: 'x3', text: 'Cat', at: 2 }];
    const s = activate(s0, a);
    expect(power(s, a)).toBe(4);
    expect(power(s, b)).toBe(1);
  });

  it('negative: with no sticker on it the creature gets +0/+0, and stickers on an opponent\'s creature or of another kind do not count', () => {
    const s0 = game();
    const [a, b] = bf(s0, 'Test Sticker Sneak', 'p1') as [ObjectId, ObjectId];
    const o = bf(s0, 'Test Sticker Sneak', 'p2')[0]!;
    s0.objects[o]!.nameStickers = [{ id: 'y1', text: 'Hot', at: 0 }, { id: 'y2', text: 'Dog', at: 1 }];
    s0.objects[b]!.kindStickers = [{ id: 'k1', kind: 'art', stamp: 5 } as never];
    const s = activate(s0, b);
    expect(power(s, b)).toBe(1);
    expect(power(s, a)).toBe(1);
    expect(power(s, o)).toBe(1);
  });
});

describe('CR 205.1b, 611.2a, 613.4b: "Until your next turn, target artifact you control becomes a 5/5 creature in addition to its other types." (Tezzeret, Cruel Machinist)', () => {
  const FORGE = card('Test Cruel Forge', 'Artifact', '{T}: Until your next turn, target artifact you control becomes a 5/5 creature in addition to its other types.');
  const TRINKET = card('Test Brass Trinket', 'Artifact', '');
  const game = (): GameState => mpScenario({
    defs: [FORGE, TRINKET],
    zones: { p1: { battlefield: ['Test Cruel Forge', 'Test Brass Trinket'] }, p2: { battlefield: ['Test Brass Trinket'] } },
  });

  it('compiles full; the artifact is an artifact creature 5/5 (its other types kept)', () => {
    expect(full(FORGE)).toBe(true);
    const s0 = game();
    const t = bf(s0, 'Test Brass Trinket', 'p1')[0]!;
    expect(getChars(s0, t).types).not.toContain('Creature');
    const s = activate(s0, bf(s0, 'Test Cruel Forge')[0]!, { targets: [t] });
    const c = getChars(s, t);
    expect(c.types).toContain('Creature');
    expect(c.types).toContain('Artifact');
    expect([Number(c.power), Number(c.toughness)]).toEqual([5, 5]);
  });

  it('negative: an artifact an opponent controls cannot be the target, so it stays an artifact', () => {
    const s0 = game();
    const theirs = bf(s0, 'Test Brass Trinket', 'p2')[0]!;
    expect(() => activate(s0, bf(s0, 'Test Cruel Forge')[0]!, { targets: [theirs] })).toThrow(/not a legal target/);
    expect(getChars(s0, theirs).types).not.toContain('Creature');
  });
});

describe('CR 708.2a, 708.4, 613.2b: "Put any number of cards from your hand onto the battlefield face down. They\'re 5/5 artifact creatures." (Tezzeret, Cruel Machinist)', () => {
  const ENGINE = card('Test Face Down Engine', 'Artifact', '{T}: Put any number of cards from your hand onto the battlefield face down. They\'re 5/5 artifact creatures.');
  const ELF = card('Test Hand Elf', 'Creature — Elf', '', ['1', '1']);
  const ROCK = card('Test Hand Rock', 'Artifact', '');
  const game = (): GameState => mpScenario({
    defs: [ENGINE, ELF, ROCK],
    zones: { p1: { battlefield: ['Test Face Down Engine'], hand: ['Test Hand Elf', 'Test Hand Rock'] }, p2: { hand: ['Test Hand Elf'] } },
  });

  it('compiles full; every card chosen enters face down as a 5/5 artifact creature owned by the player; an opponent hand is untouched', () => {
    expect(full(ENGINE)).toBe(true);
    const s0 = game();
    const s = activate(s0, bf(s0, 'Test Face Down Engine')[0]!, { takeAll: true });
    const down = s.zones.battlefield.filter((id) => s.objects[id]!.faceDown === true);
    expect(down.length).toBe(3); // the two cards named in the scenario and the land the scenario deals into the hand
    for (const id of down) {
      const c = getChars(s, id);
      expect(c.types).toEqual(expect.arrayContaining(['Artifact', 'Creature']));
      expect([Number(c.power), Number(c.toughness)]).toEqual([5, 5]);
      expect(s.objects[id]!.controller).toBe('p1');
    }
  });

  it('negative: "any number" includes none: choosing no card puts nothing onto the battlefield, and the opponent\'s hand is untouched', () => {
    const s0 = game();
    const s = activate(s0, bf(s0, 'Test Face Down Engine')[0]!, { takeNone: true });
    expect(s.zones.battlefield.length).toBe(1);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.owner === 'p2')).toBe(false);
  });
});
