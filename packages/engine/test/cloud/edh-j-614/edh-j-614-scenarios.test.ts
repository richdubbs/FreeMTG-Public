/**
 * edh-j-614: "Equipped creature gets +1/+1 and has all names of nonlegendary creature cards in addition to its name." (Spy Kit), played with synthetic cards (invented
 * names, design 6.10). CR 201.2, 201.2a, 301.5, 613.1d (cites from memory, unverified): the creature keeps its own name and also has every name of the nonlegendary creature
 * cards of the game (not legendary ones, not noncreature ones, not tokens); unequipped it has only its own.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, find, legal, scenario } from '../../m3/scenario';
import { resolveAll, settle } from '../cmd3/helpers';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const KIT = card('Test Spy Kit', 'Artifact — Equipment', 'Equipped creature gets +1/+1 and has all names of nonlegendary creature cards in addition to its name.\nEquip {0}');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const OOZE = card('Test Ooze', 'Creature — Ooze', '', ['1', '1']);
const KING = card('Test King', 'Legendary Creature — Human', '', ['3', '3']);
const GEM = card('Test Gem', 'Artifact', '');
const SAGA = compileCard({ name: 'Test Front // Test Back', layout: 'transform', type_line: 'Legendary Creature — Human // Creature — Werewolf', colors: [], card_faces: [
  { name: 'Test Front', mana_cost: '{0}', type_line: 'Legendary Creature — Human', oracle_text: '', power: '1', toughness: '1', colors: [] },
  { name: 'Test Back', type_line: 'Creature — Werewolf', oracle_text: '', power: '2', toughness: '2', colors: [] }] } as unknown as OracleCard);
const defs = [KIT, BEAR, OOZE, KING, GEM, SAGA];

function board(equip: boolean): { s: GameState; bear: string } {
  const s0 = scenario([], { defs, p1: { battlefield: ['Test Spy Kit', 'Test Bear'], hand: ['Test Ooze', 'Test King', 'Test Front // Test Back'], graveyard: ['Test Gem'] }, p2: {} });
  const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
  if (!equip) return { s: s0, bear };
  const kit = find(s0, 'Test Spy Kit', 'battlefield', 'p1');
  const a = legal(s0, 'p1', 'activate').find((x) => x.object === kit)!;
  return { s: resolveAll(settle(act(s0, a.action), { targets: [{ kind: 'object', id: bear }] })), bear };
}

describe('Spy Kit: the equipped creature has every name of the nonlegendary creature cards', () => {
  it('the card is automated', () => expect(KIT.automation.level, JSON.stringify(KIT.automation)).toBe('full'));
  it('equipped: its own name, the names of the nonlegendary creature cards of the game, and +1/+1 (CR 201.2, 613.1d)', () => {
    const { s, bear } = board(true);
    const c = getChars(s, bear)!;
    expect(c.names).toContain('Test Bear');
    expect(c.names).toContain('Test Ooze');
    expect(Number(c.power)).toBe(3);
    expect(Number(c.toughness)).toBe(3);
  });
  it('negative: not a legendary creature card name, not a noncreature card name, not the kit', () => {
    const { s, bear } = board(true);
    const names = getChars(s, bear)!.names;
    expect(names).not.toContain('Test King');
    expect(names).not.toContain('Test Gem');
    expect(names).not.toContain('Test Spy Kit');
  });
  it('negative: a transforming card is its front face: a legendary front keeps its nonlegendary back face name out', () => {
    const { s, bear } = board(true);
    const names = getChars(s, bear)!.names;
    expect(names).not.toContain('Test Back');
    expect(names).not.toContain('Test Front');
  });
  it('negative: unequipped it has only its own name', () => {
    const { s, bear } = board(false);
    expect(getChars(s, bear)!.names).toEqual(['Test Bear']);
  });
});
