/**
 * `activationDenials` (CR 602.2, 602.5, 302.6, 601.2h): for each activated ability of a permanent that can't be activated now, the engine's reason, so an app can
 * explain a click on the permanent instead of doing nothing. Real card wordings.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { activationDenials, compileCard } from '../../src/index';
import { find, legal, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const PYRO = card('Prodigal Pyromancer', 'Creature — Human Wizard', '{T}: Prodigal Pyromancer deals 1 damage to any target.', { pt: ['1', '1'], cost: '{2}{R}' });
const HASTY = card('Hasty Pyromancer', 'Creature — Human Wizard', 'Haste\n{T}: Hasty Pyromancer deals 1 damage to any target.', { pt: ['1', '1'], cost: '{2}{R}' });
const ROOTWALLA = card('Basking Rootwalla', 'Creature — Lizard', '{1}{G}: Basking Rootwalla gets +2/+2 until end of turn. Activate only once each turn.\nMadness {0}', { pt: ['1', '1'], cost: '{G}' });
const BONESPLITTER = card('Bonesplitter', 'Artifact — Equipment', 'Equipped creature gets +2/+0.\nEquip {1}', { cost: '{1}' });
const MONGREL = card('Wild Mongrel', 'Creature — Dog', 'Discard a card: Wild Mongrel gets +1/+1 and becomes the color of your choice until end of turn.', { pt: ['2', '2'], cost: '{1}{G}' });
const NULL_ROD = card('Null Rod', 'Artifact', 'Activated abilities of artifacts can\'t be activated.', { cost: '{2}' });
const STONY = card('Stony Silence', 'Enchantment', 'Activated abilities of artifacts can\'t be activated.', { cost: '{1}{W}' });
const defs = [PYRO, HASTY, ROOTWALLA, BONESPLITTER, MONGREL, NULL_ROD, STONY];

const why = (s: GameState, name: string): string[] => activationDenials(s, 'p1', find(s, name, 'battlefield', 'p1')).map((d) => d.message);

describe('activationDenials: why an ability of a permanent cannot be activated now', () => {
  it('CR 302.6: a {T} ability of a creature that arrived this turn is denied for summoning sickness; haste lifts it', () => {
    const s = scenario([], { p1: { battlefield: [{ name: 'Prodigal Pyromancer', since: 1 }, { name: 'Hasty Pyromancer', since: 1 }] }, defs });
    expect(why(s, 'Prodigal Pyromancer').join(' ')).toMatch(/came under your control this turn.*summoning sickness/);
    expect(why(s, 'Hasty Pyromancer')).toEqual([]);
  });

  it('CR 601.2h, 602.5b: no mana for the ability; then once each turn already used', () => {
    const s = scenario([], { p1: { battlefield: ['Basking Rootwalla'] }, defs });
    expect(why(s, 'Basking Rootwalla').join(' ')).toMatch(/pay|mana/i);
    const used = { ...s, turnActivations: { [`${find(s, 'Basking Rootwalla', 'battlefield', 'p1')}|${activationDenials(s, 'p1', find(s, 'Basking Rootwalla', 'battlefield', 'p1'))[0]!.key}`]: 1 } } as GameState;
    expect(why(used, 'Basking Rootwalla').join(' ')).toMatch(/only once each turn|no more than 1 time/);
  });

  it('CR 702.6a: equip only as a sorcery, denied on the opponent\'s turn', () => {
    const s = scenario([], { p1: { battlefield: ['Bonesplitter', 'Wild Mongrel', 'Plains'] }, defs });
    expect(why(s, 'Bonesplitter')).toEqual([]);
    const theirs = { ...s, turn: { ...s.turn, activePlayer: 'p2' } } as GameState;
    expect(why(theirs, 'Bonesplitter').join(' ')).toMatch(/sorcery|your turn|main phase|You can only activate this ability du/i);
  });

  it('CR 118.3: a discard cost with an empty hand', () => {
    const s = scenario([], { p1: { battlefield: ['Wild Mongrel'] }, defs });
    expect(why(s, 'Wild Mongrel').length).toBe(1);
  });

  it('CR 602.5: Null Rod stops an artifact\'s ability, and the reason names Null Rod', () => {
    const s = scenario([], { p1: { battlefield: ['Bonesplitter', 'Wild Mongrel', 'Plains'] }, p2: { battlefield: ['Null Rod'] }, defs });
    expect(why(s, 'Bonesplitter').join(' ')).toMatch(/Null Rod/);
    expect(legal(s, 'p1').some((a) => a.kind === 'activate' && a.object === find(s, 'Bonesplitter', 'battlefield', 'p1'))).toBe(false);
  });

  it('CR 101.2: with Null Rod and Stony Silence both out, the reason names the first and says the other stops it too; one Null Rod each side is named once', () => {
    const s = scenario([], { p1: { battlefield: ['Bonesplitter', 'Wild Mongrel', 'Plains'] }, p2: { battlefield: ['Null Rod', 'Stony Silence'] }, defs });
    expect(why(s, 'Bonesplitter').join(' ')).toMatch(/\(Null Rod\)\. Stony Silence also stops this\.$/);
    const two = scenario([], { p1: { battlefield: ['Bonesplitter', 'Null Rod', 'Plains'] }, p2: { battlefield: ['Null Rod'] }, defs });
    expect(why(two, 'Bonesplitter').join(' ')).not.toMatch(/also stop/);
  });

  it('an ability that can be activated is left out; not a permanent the player controls: empty', () => {
    const s = scenario([], { p1: { battlefield: ['Prodigal Pyromancer'] }, p2: { battlefield: ['Null Rod'] }, defs });
    expect(why(s, 'Prodigal Pyromancer')).toEqual([]);
    expect(activationDenials(s, 'p1', find(s, 'Null Rod', 'battlefield', 'p2'))).toEqual([]);
  });
});
