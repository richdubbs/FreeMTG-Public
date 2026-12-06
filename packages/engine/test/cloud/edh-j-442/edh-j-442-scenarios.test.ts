/**
 * edh-j-442: "Each creature you control has "{T}: Add one mana of any of this creature's colors. Spend this mana only to activate an ability of a creature. Activate only if this
 * creature has another activated ability."" (Tazri, Stalwart Survivor) and "Put all creature cards with activated abilities that aren't mana abilities from among the milled
 * cards into your hand." played with synthetic cards. CR cites from memory, unverified.
 *   - only a creature with an activated ability besides the granted one can use the granted mana ability (CR 602.5b)
 *   - the mana is of the creature's own color
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { act, find, legal, scenario } from '../../m3/scenario';
import { card, resolveAll, settle } from '../cmd3/helpers';

const ELDER = card('Test Elder', 'Legendary Creature — Human', 'Each creature you control has "{T}: Add one mana of any of this creature\'s colors. Spend this mana only to activate an ability of a creature. Activate only if this creature has another activated ability."', ['1', '1'], '{G}');
const SPRITE = card('Test Sprite', 'Creature — Faerie', '{1}: You gain 1 life.', ['1', '1'], '{U}');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{R}');
const DEFS = [ELDER, SPRITE, BEAR];

const manaActions = (s: GameState, id: ObjectId) => legal(s, 'p1', 'activate').filter((a) => a.label.startsWith(`${s.defs[s.objects[id]!.defId]!.name}: `) && /add/i.test(a.label));
const start = (): GameState => scenario([], { p1: { battlefield: ['Test Elder', 'Test Sprite', 'Test Bear'] }, p2: {}, defs: DEFS });

describe('CR 602.5b, 605.1a: the granted mana ability needs another activated ability', () => {
  it('compiles fully automated', () => {
    expect(ELDER.automation.level).toBe('full');
    expect(JSON.stringify(ELDER)).toContain('"otherActivatedAbility":true');
  });
  it('a creature with another activated ability can use it (the Sprite)', () => {
    const s = start();
    expect(manaActions(s, find(s, 'Test Sprite', 'battlefield', 'p1')).length).toBe(1);
  });
  it('a creature with no other activated ability cannot (the Bear), negative case', () => {
    const s = start();
    expect(manaActions(s, find(s, 'Test Bear', 'battlefield', 'p1')).length).toBe(0);
  });
  it('the Elder itself has no other activated ability, so it cannot either', () => {
    const s = start();
    expect(manaActions(s, find(s, 'Test Elder', 'battlefield', 'p1')).length).toBe(0);
  });
});

const MILLER = card('Test Miller', 'Creature — Human', '{T}: Mill three cards. Put all creature cards with activated abilities that aren\'t mana abilities from among the milled cards into your hand.', ['1', '1']);
const ACTIVE = card('Test Active', 'Creature — Human', '{2}: You gain 1 life.', ['1', '1']);
const MANA_ONLY = card('Test Llanowar', 'Creature — Elf', '{T}: Add {G}.', ['1', '1']);
const PLAIN = card('Test Plain', 'Creature — Human', '', ['1', '1']);
const NONCREATURE = card('Test Relic', 'Artifact', '{2}: You gain 1 life.');

describe('CR 602.1, 605.1a: "Put all creature cards with activated abilities that aren\'t mana abilities from among the milled cards into your hand."', () => {
  const run = (): GameState => {
    const s = scenario([], { p1: { battlefield: ['Test Miller'], library: ['Test Active', 'Test Llanowar', 'Test Relic', 'Test Plain'] }, p2: {}, defs: [MILLER, ACTIVE, MANA_ONLY, PLAIN, NONCREATURE] });
    const a = legal(s, 'p1', 'activate').find((x) => x.label.startsWith('Test Miller'))!;
    return resolveAll(settle(act(s, { type: 'activate', player: 'p1', source: find(s, 'Test Miller', 'battlefield', 'p1'), ability: (a as { ability?: string }).ability ?? 'p:0:0' })));
  };
  const inZone = (s: GameState, name: string, zone: 'hand' | 'graveyard') => s.zones[zone].p1!.some((id) => s.defs[s.objects[id]!.defId]!.name === name);
  it('the creature card with a non-mana activated ability goes to hand', () => {
    expect(inZone(run(), 'Test Active', 'hand')).toBe(true);
  });
  it('a creature with only a mana ability, a vanilla creature and a noncreature card stay milled (negatives)', () => {
    const s = run();
    for (const n of ['Test Llanowar', 'Test Relic', 'Test Plain']) {
      expect(inZone(s, n, 'hand'), n).toBe(false);
      expect(inZone(s, n, 'graveyard') || s.zones.library.p1!.some((id) => s.defs[s.objects[id]!.defId]!.name === n), n).toBe(true);
    }
  });
});
