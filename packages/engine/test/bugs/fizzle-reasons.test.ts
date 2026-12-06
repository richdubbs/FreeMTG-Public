/**
 * CR 608.2b: a spell or ability whose targets are all illegal as it resolves doesn't resolve, and the log line says which target is illegal and why (it
 * left its zone, it can't be targeted now, it no longer fits the target's words). With only some targets illegal it resolves, and a line says it did nothing
 * to those. Real card wordings: Shock, Electrolyze, Pacifism, Gladecover Scout.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { Game } from '../../src/core/game';
import { moveObject } from '../../src/core/zones';
import { find, passBoth, scenario } from '../m3/scenario';
import { chosenObject, chosenPlayer, putOnStack } from '../m5/eval/helpers';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; keywords?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: o.keywords ?? [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const SHOCK = card('Shock', 'Instant', 'Shock deals 2 damage to any target.', { cost: '{R}' });
const ELECTROLYZE = card('Electrolyze', 'Instant', 'Electrolyze deals 2 damage divided as you choose among one or two targets.\nDraw a card.', { cost: '{1}{U}{R}' });
const PACIFISM = card('Pacifism', 'Enchantment — Aura', "Enchant creature\nEnchanted creature can't attack or block.", { cost: '{1}{W}' });
const SCOUT = card('Gladecover Scout', 'Creature — Elf Scout', 'Hexproof', { pt: ['1', '1'], cost: '{G}', keywords: ['Hexproof'] });
const BEARS = card('Grizzly Bears', 'Creature — Bear', '', { pt: ['2', '2'], cost: '{1}{G}' });
const DEFS = [SHOCK, ELECTROLYZE, PACIFISM, SCOUT, BEARS];

const exile = (s: GameState, id: string): void => { moveObject(new Game(s), id, 'exile', { cause: 'test' }); };
const line = (s: GameState, re: RegExp): string | undefined => s.log.find((l) => re.test(l.text))?.text;

describe('CR 608.2b: the log says why a spell lost its targets', () => {
  it('Shock whose target left the battlefield fizzles and names it', () => {
    let s = scenario([], { p2: { battlefield: ['Grizzly Bears'] }, defs: DEFS });
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    putOnStack(s, { name: 'Shock', targets: [[chosenObject(bears)]] });
    exile(s, bears);
    s = passBoth(s);
    expect(line(s, /fizzles/)).toBe('Shock fizzles: all of its targets are illegal: Grizzly Bears left the battlefield.');
  });

  it('Shock aimed at a creature with hexproof fizzles and says it has hexproof', () => {
    let s = scenario([], { p2: { battlefield: ['Gladecover Scout'] }, defs: DEFS });
    const scout = find(s, 'Gladecover Scout', 'battlefield', 'p2');
    putOnStack(s, { name: 'Shock', targets: [[chosenObject(scout)]] });
    s = passBoth(s);
    expect(line(s, /fizzles/)).toBe("Shock fizzles: all of its targets are illegal: Gladecover Scout can't be targeted (it has hexproof).");
    expect(s.objects[scout]?.damage ?? 0).toBe(0);
  });

  it('Electrolyze with one of two targets gone resolves for the other and says it did nothing to the gone one', () => {
    let s = scenario([], { p1: { library: ['Grizzly Bears'] }, p2: { battlefield: ['Grizzly Bears'] }, defs: DEFS });
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    const lifeBefore = s.players.find((p) => p.id === 'p2')!.life;
    const id = putOnStack(s, { name: 'Electrolyze', targets: [[chosenObject(bears), chosenPlayer('p2')]] });
    s.objects[id]!.stack!.division = { t0: [1, 1] };
    exile(s, bears);
    s = passBoth(s);
    expect(line(s, /fizzles/)).toBeUndefined();
    expect(line(s, /does nothing to/)).toBe('Electrolyze does nothing to one of its targets, which is no longer legal: Grizzly Bears left the battlefield.');
    expect(line(s, /Electrolyze resolves\./)).toBeDefined();
    expect(s.players.find((p) => p.id === 'p2')!.life).toBeLessThan(lifeBefore);
  });

  it('Pacifism (a permanent spell) whose creature left fizzles and names it', () => {
    let s = scenario([], { p2: { battlefield: ['Grizzly Bears'] }, defs: DEFS });
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    putOnStack(s, { name: 'Pacifism', targets: [[chosenObject(bears)]] });
    exile(s, bears);
    s = passBoth(s);
    expect(line(s, /fizzles/)).toBe('Pacifism fizzles: all of its targets are illegal: Grizzly Bears left the battlefield.');
  });
});
