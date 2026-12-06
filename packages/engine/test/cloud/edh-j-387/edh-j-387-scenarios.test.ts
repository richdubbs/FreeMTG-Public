/**
 * edh-j-387: the round's pieces played through the engine with synthetic cards (invented names, design 6.10).
 *   CR 701.20a, 701.3a, 303.4f, 113.6, 401.4  "At the beginning of your upkeep, destroy this creature. Reveal cards from the top of your library until you reveal a creature card. Put that card onto
 *                                             the battlefield and attach ¤ to it, then put all other cards revealed this way on the bottom of your library in a random order." (Shifting Shadow)
 *   CR 710.4, 110.5c, 400.7                   "When ~ dies, return it to the battlefield flipped." (Homura, Human Ascendant): a flip card comes back with its second half showing; any other card comes back as it is
 * CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { type GameState } from '../../../src/index';
import { advanceTo, find, findAll, pass, scenario } from '../../m3/scenario';
import { card, full } from '../r3-cost/support';
import { put } from '../../m3/scenario';

const SHADOW = card('Test Shifting Shade', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature has haste and "At the beginning of your upkeep, destroy this creature. Reveal cards from the top of your library until you reveal a creature card. Put that card onto the battlefield and attach Test Shifting Shade to it, then put all other cards revealed this way on the bottom of your library in a random order."');
const BEAR = card('Test Shade Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const OGRE = card('Test Shade Ogre', 'Creature — Ogre', '', '{0}', ['3', '3']);
const ROCK = card('Test Shade Rock', 'Artifact', '');
const WALL = card('Test Shade Wall', 'Artifact Creature — Wall', '', '{0}', ['0', '4']);

function board(library: string[]): GameState {
  const s = scenario([], { defs: [SHADOW, BEAR, OGRE, ROCK, WALL], p1: { battlefield: ['Test Shade Bear'], library } });
  const bear = find(s, 'Test Shade Bear', 'battlefield', 'p1');
  s.objects[put(s, 'p1', 'battlefield', 'Test Shifting Shade')]!.attachedTo = bear;
  return s;
}
function upkeep(s0: GameState): GameState {
  let s = advanceTo(s0, 3, 'upkeep');
  for (let i = 0; i < 10 && s.zones.stack.length === 0 && s.turn.step === 'upkeep'; i++) s = pass(s);
  for (let i = 0; i < 10 && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}

describe('CR 701.20a, 303.4f: the upkeep trigger granted by an Aura destroys its creature and moves the Aura to the creature revealed', () => {
  it('the card is automated', () => expect(full(SHADOW), JSON.stringify(SHADOW.automation)).toBe(true));
  it('destroys the enchanted creature, puts the first creature card revealed onto the battlefield, attaches the Aura to it and puts the other revealed cards on the bottom', () => {
    const s = upkeep(board(['Test Shade Rock', 'Test Shade Ogre', 'Test Shade Bear']));
    expect(findAll(s, 'Test Shade Ogre', 'battlefield', 'p1').length).toBe(1);
    const ogre = find(s, 'Test Shade Ogre', 'battlefield', 'p1');
    const aura = find(s, 'Test Shifting Shade', 'battlefield', 'p1');
    expect(s.objects[aura]!.attachedTo).toBe(ogre);
    expect(findAll(s, 'Test Shade Bear', 'graveyard', 'p1').length).toBe(1);
    expect(findAll(s, 'Test Shade Rock', 'library', 'p1').length).toBe(1);
    expect(s.zones.library.p1!.at(-1)).toBe(findAll(s, 'Test Shade Rock', 'library', 'p1')[0]);
  });
  it('negative: an artifact that is not a creature is not the card it stops at', () => {
    const s = upkeep(board(['Test Shade Rock', 'Test Shade Wall', 'Test Shade Ogre']));
    expect(findAll(s, 'Test Shade Rock', 'battlefield', 'p1').length).toBe(0);
    expect(findAll(s, 'Test Shade Wall', 'battlefield', 'p1').length).toBe(1);
    expect(findAll(s, 'Test Shade Ogre', 'battlefield', 'p1').length).toBe(0);
    expect(s.objects[find(s, 'Test Shifting Shade', 'battlefield', 'p1')]!.attachedTo).toBe(find(s, 'Test Shade Wall', 'battlefield', 'p1'));
  });
  it('not during an opponent\'s upkeep: only the enchanted creature\'s controller\'s upkeep triggers it', () => {
    const s = advanceTo(board(['Test Shade Ogre']), 2, 'upkeep');
    expect(s.zones.stack.length).toBe(0);
    expect(findAll(s, 'Test Shade Bear', 'battlefield', 'p1').length).toBe(1);
  });
});

// ---- Homura, Human Ascendant -------------------------------------------------------------------------------------------------------------------------------------------
import { cast, resolveTop, target } from '../../m6/dfc/support';
import { getChars } from '../../../src/index';
import { scenario as scenario5, find as find5 } from '../../m5/helpers';
import { instantOnTarget } from '../../m6/dfc/support';

const HOMURA = "Homura, Human Ascendant // Homura's Essence";
const KILL = instantOnTarget('Test Shade Kill', 'Destroy target creature.', (t) => [{ op: 'destroy', what: t }]);
const EXILE = instantOnTarget('Test Shade Exile', 'Exile target creature.', (t) => [{ op: 'move', what: t, to: { zone: 'exile' } }]);
const PLAIN = card('Test Shade Returner', 'Creature — Bear', 'When ~ dies, return it to the battlefield flipped.', '{0}', ['2', '2']);
const nameOf = (s: GameState, id: string): string => getChars(s, id).name;

describe('CR 710.4, 110.5c: "return it to the battlefield flipped"', () => {
  it('the cards are automated', () => {
    expect(full(PLAIN)).toBe(true);
  });
  it('Homura dies: it returns as Homura\'s Essence (flipped), a new object under its controller\'s control, with no flip event', () => {
    let s = scenario5([HOMURA], { p1: { battlefield: [HOMURA], hand: ['Test Shade Kill'] }, defs: [KILL] });
    const before = find5(s, HOMURA, 'battlefield');
    s = resolveTop(cast(s, 'Test Shade Kill', [target(before)]));
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = resolveTop(s);
    const after = find5(s, HOMURA, 'battlefield');
    expect(after).not.toBe(before);
    expect(s.objects[after]!.flipped).toBe(true);
    expect(nameOf(s, after)).toBe("Homura's Essence");
    expect(s.objects[after]!.controller).toBe('p1');
  });
  it('negative: exiled instead of dying, it does not return', () => {
    let s = scenario5([HOMURA], { p1: { battlefield: [HOMURA], hand: ['Test Shade Exile'] }, defs: [EXILE] });
    s = resolveTop(cast(s, 'Test Shade Exile', [target(find5(s, HOMURA, 'battlefield'))]));
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = resolveTop(s);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === HOMURA)).toBe(false);
  });
  it('negative: a card that is not a flip card returns as it is (unflipped)', () => {
    let s = scenario5([], { p1: { battlefield: ['Test Shade Returner'], hand: ['Test Shade Kill'] }, defs: [PLAIN, KILL] });
    const before = find5(s, 'Test Shade Returner', 'battlefield');
    s = resolveTop(cast(s, 'Test Shade Kill', [target(before)]));
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = resolveTop(s);
    const after = find5(s, 'Test Shade Returner', 'battlefield');
    expect(s.objects[after]!.flipped).toBe(false);
  });
});
