/**
 * edh-g-13 (Commander group B/D, part 13): "{1}: This creature's power becomes the toughness of target creature blocking or being blocked by this creature minus 1 until end of turn, and
 * its toughness becomes 1 plus the power of that creature until end of turn." played through the engine with a synthetic card (invented name, design 6.10). Scryfall ruling 2009-10-01 (Sworn
 * Defender): the effect sets power and toughness in layer 7b, so counters and +N/+N effects (7c, 7d) are applied to the new values. CR 613.4b, 611.2a, 608.2h; cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { declareAttackers, declareBlockers, passUntil, toDeclareAttackers } from '../../m4/helpers';

const card = (name: string, type: string, text: string, pt?: [string, string], cost = '{1}'): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
const DEFENDER = card('Test Sworn Shield', 'Creature — Human Knight', "{1}: This creature's power becomes the toughness of target creature blocking or being blocked by this creature minus 1 until end of turn, and its toughness becomes 1 plus the power of that creature until end of turn.", ['2', '2']);
const WALL = card('Test Big Wall', 'Creature — Wall', '', ['4', '6']);
const BYSTANDER = card('Test Bystander', 'Creature — Ogre', '', ['7', '7']);
const defs = [DEFENDER, WALL, BYSTANDER];
const pt = (s: GameState, id: ObjectId): string => `${String(getChars(s, id).power)}/${String(getChars(s, id).toughness)}`;
const obj = (id: ObjectId) => ({ kind: 'object', id }) as const;

/** p1 attacks with the Shield, p2 blocks with the Wall (or does not); stops with p1 holding priority in the declare blockers step. */
function toBlocked(blocks: boolean): { s: GameState; shield: ObjectId; wall: ObjectId; bystander: ObjectId } {
  const s0 = scenario([], { p1: { battlefield: ['Test Sworn Shield', 'Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Test Big Wall', 'Test Bystander'] }, defs });
  const shield = find(s0, 'Test Sworn Shield', 'battlefield', 'p1');
  const wall = find(s0, 'Test Big Wall', 'battlefield', 'p2');
  const bystander = find(s0, 'Test Bystander', 'battlefield', 'p2');
  let s = declareAttackers(toDeclareAttackers(s0), [[shield, 'p2']]);
  s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers', 'the declare blockers decision', 60);
  s = declareBlockers(s, blocks ? [[wall, shield]] : []);
  return { s, shield, wall, bystander };
}
const activate = (s: GameState, shield: ObjectId, target: ObjectId): GameState => {
  let r = act(s, { type: 'activate', player: 'p1', source: shield, ability: 'p:0:0' } as never);
  if (r.pending?.kind === 'chooseTargets') r = answer(r, { kind: 'chooseTargets', targets: [obj(target)] });
  if (r.pending?.kind === 'payCost') r = answer(r, { kind: 'payCost', auto: true });
  while (r.zones.stack.length > 0 && r.pending?.kind === 'priority') r = pass(r);
  return r;
};

describe('edh-g-13: Sworn Defender\'s power and toughness become values read from the creature blocking it (CR 613.4b, 608.2h)', () => {
  it('the card compiles fully automated', () => expect(DEFENDER.automation.level).toBe('full'));
  it('blocked by a 4/6 Wall: power becomes 6 - 1 = 5, toughness becomes 1 + 4 = 5', () => {
    const { s, shield, wall } = toBlocked(true);
    expect(pt(s, shield)).toBe('2/2');
    const r = activate(s, shield, wall);
    expect(pt(r, shield)).toBe('5/5');
    expect(pt(r, wall)).toBe('4/6'); // the other creature is untouched
  });
  it('negative: a creature that is neither blocking nor blocked by it is not a legal target, and nothing changes', () => {
    const { s, shield, bystander } = toBlocked(true);
    expect(() => activate(s, shield, bystander)).toThrow();
    expect(pt(s, shield)).toBe('2/2');
  });
  it('negative: without a blocker there is no target to activate with', () => {
    const { s, shield, wall } = toBlocked(false);
    expect(() => activate(s, shield, wall)).toThrow();
  });
  it('the effect ends with the turn', () => {
    const { s, shield, wall } = toBlocked(true);
    let r = activate(s, shield, wall);
    expect(pt(r, shield)).toBe('5/5');
    for (let g = 0; g < 80 && r.turn.number === s.turn.number; g++) {
      if (r.pending?.kind === 'declareBlockers') r = answer(r, { kind: 'declareBlockers', blocks: [] });
      else if (r.pending?.kind === 'declareAttackers') r = answer(r, { kind: 'declareAttackers', attacks: [] });
      else if (r.pending?.kind === 'priority') r = pass(r);
      else break;
    }
    expect(r.turn.number).toBeGreaterThan(s.turn.number);
    expect(pt(r, shield)).toBe('2/2');
  });
  it('review: a value that reads the object being changed is not this reading (the second value would be read after the first change, CR 608.2h): it stays manual', () => {
    const swap = card('Test Swapper', 'Creature — Human', "{1}: This creature's power becomes this creature's toughness until end of turn, and its toughness becomes this creature's power until end of turn.", ['2', '5']);
    expect(swap.automation.level).not.toBe('full');
  });
});
