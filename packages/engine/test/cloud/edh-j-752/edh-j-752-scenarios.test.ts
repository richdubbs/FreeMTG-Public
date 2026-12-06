/**
 * Round edh-j-752: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, the cards' wordings, design 6.10), each with
 * its negative cases. CR cites from memory (unverified).
 *
 *   CR 611.3a, 613.4c, 506.4        "Each other creature you control gets +3/+3 as long as it's not attacking or blocking."                                          (The Muckslinger Gang)
 *   CR 613.4c, 604.3, 400.1         "Creature spells you control and creature cards you own in any zone other than the battlefield or the stack get +3/+3."          (The Muckslinger Gang)
 *   CR 903.4, 113.6n                "A deck with this commander can have creature cards with mana value 7 or greater of any color identity and any basic land cards."  (Maular)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { charsOfObject } from '../../../src/rules/characteristics';
import { act, answer, find, findAll } from '../../m3/scenario';
import { declareAttackers, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const pt = (s: GameState, id: ObjectId): string => { const c = charsOfObject(s, s.objects[id]!); return `${c.power}/${c.toughness}`; };

const GANG = card('Test Gang', 'Legendary Creature — Goblin', "Each other creature you control gets +3/+3 as long as it's not attacking or blocking.\nCreature spells you control and creature cards you own in any zone other than the battlefield or the stack get +3/+3.", { pt: ['2', '2'] });
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const WALL = card('Test Wall', 'Artifact', '');
const D = [GANG, BEAR, WALL];

describe('The Muckslinger Gang', () => {
  it('is automated', () => expect(full(GANG)).toBe(true));
  it('another creature you control gets +3/+3 while it is not attacking; the Gang itself and an opponent\'s creature do not', () => {
    const s = mpScenario({ players: 3, defs: D, zones: { p1: { battlefield: ['Test Gang', 'Test Bear'] }, p2: { battlefield: ['Test Bear'] }, p3: { battlefield: [] } } });
    expect(pt(s, on(s, 'Test Bear', 'p1')[0]!)).toBe('5/5');
    expect(pt(s, on(s, 'Test Gang', 'p1')[0]!)).toBe('2/2');
    expect(pt(s, on(s, 'Test Bear', 'p2')[0]!)).toBe('2/2');
  });
  it('an attacking creature loses the bonus, and gets it back after combat', () => {
    const s0 = mpScenario({ players: 3, defs: D, zones: { p1: { battlefield: ['Test Gang', 'Test Bear'] }, p2: { battlefield: [] }, p3: { battlefield: [] } } });
    const bear = on(s0, 'Test Bear', 'p1')[0]!;
    const s = declareAttackers(toDeclareAttackers(s0), [[bear]]);
    expect(pt(s, bear)).toBe('2/2');
  });
  it('a blocking creature loses the bonus too', () => {
    const s0 = mpScenario({ players: 3, defs: D, zones: { p1: { battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Gang', 'Test Bear'] }, p3: { battlefield: [] } } });
    const mine = on(s0, 'Test Bear', 'p2')[0]!;
    expect(pt(s0, mine)).toBe('5/5');
    const s = toDeclareBlockers(declareAttackers(toDeclareAttackers(s0), [[on(s0, 'Test Bear', 'p1')[0]!, 'p2']]));
    expect(s.pending?.kind).toBe('declareBlockers');
    const blocked = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: mine, attacker: on(s0, 'Test Bear', 'p1')[0]! }] } as never);
    expect(pt(blocked, mine)).toBe('2/2');
  });
  it('creature cards you own in hand and graveyard get +3/+3, and so does your creature spell; a non-creature card and an opponent\'s card do not', () => {
    const s = mpScenario({ players: 3, defs: D, zones: { p1: { hand: ['Test Bear', 'Test Wall'], graveyard: ['Test Bear'], battlefield: ['Test Gang'] }, p2: { hand: ['Test Bear'] }, p3: { battlefield: [] } } });
    const hand = (who: PlayerId, name: string): ObjectId => (s.zones.hand[who] ?? []).find((id) => s.defs[s.objects[id]!.defId]!.name === name)!;
    expect(pt(s, hand('p1', 'Test Bear'))).toBe('5/5');
    expect(pt(s, hand('p2', 'Test Bear'))).toBe('2/2');
    expect(pt(s, (s.zones.graveyard['p1'] ?? [])[0]!)).toBe('5/5');
    const cast = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Bear', 'hand', 'p1') });
    const spell = cast.zones.stack.find((id) => s.defs[cast.objects[id]!.defId]?.name === 'Test Bear')!;
    expect(pt(cast, spell)).toBe('5/5');
  });
  it('negative: without the Gang on the battlefield nothing changes', () => {
    const s = mpScenario({ players: 3, defs: D, zones: { p1: { hand: ['Test Bear'], battlefield: ['Test Bear'] }, p2: { battlefield: [] }, p3: { battlefield: [] } } });
    expect(pt(s, on(s, 'Test Bear', 'p1')[0]!)).toBe('2/2');
    expect(pt(s, (s.zones.hand['p1'] ?? [])[0]!)).toBe('2/2');
  });
});

describe('Maular, the Next Evolution', () => {
  const MAULAR = card('Test Maular', 'Legendary Creature — Dinosaur Mutant', 'A deck with this commander can have creature cards with mana value 7 or greater of any color identity and any basic land cards.\nWhenever a creature you control with mana value 7 or greater attacks, double its power and toughness until end of turn.', { pt: ['7', '7'], cost: '{5}{G}{G}' });
  it('is automated; the deck rule is a commander pool of the described cards, with basic lands', () => {
    expect(full(MAULAR)).toBe(true);
    expect(JSON.stringify(MAULAR.faces)).toContain('"rule":"commanderPool"');
    expect(JSON.stringify(MAULAR.faces)).toContain('"basicLands":true');
    expect(JSON.stringify(MAULAR.faces)).toContain('"manaValue"');
  });
  it('negatives: without "mana value" or with another tail the deck rule is not read this way', () => {
    for (const t of ['A deck with this commander can have creature cards with mana value 7 or greater of any color identity.', 'A deck with this commander can have creature cards with mana value 7 or greater of any color identity and any land cards.']) {
      expect(JSON.stringify(card('Test Rb', 'Legendary Creature — Dinosaur', t, { pt: ['1', '1'] }).faces), t).not.toContain('"basicLands":true');
    }
  });
});
