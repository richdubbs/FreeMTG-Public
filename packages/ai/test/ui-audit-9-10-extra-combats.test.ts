/**
 * Added combat phases from a main phase (CR 500.8): Relentless Assault, Seize the Day and Aggravated Assault wait for the postcombat main phase, so the
 * untap comes after the first attack and the creatures attack twice; with no creature able to attack they are not used at all. A repeatable one is
 * taken again in the added main phase, not twice in a row. Sword of Feast and Famine is equipped before combat when its hit gives the lands back.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type Action, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario, type Zones } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const oracle = (name: string, mana_cost: string, type_line: string, oracle_text: string): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost, type_line, oracle_text, colors: ['R'], keywords: [] } as never);
const RELENTLESS = oracle('Relentless Assault', '{2}{R}{R}', 'Sorcery',
  'Untap all creatures that attacked this turn. After this main phase, there is an additional combat phase followed by an additional main phase.');
const SEIZE = oracle('Seize the Day', '{3}{R}', 'Sorcery',
  'Untap target creature. After this main phase, there is an additional combat phase followed by an additional main phase.');
const AGGRAVATED = oracle('Aggravated Assault', '{2}{R}', 'Enchantment',
  '{3}{R}{R}: Untap all creatures you control. After this main phase, there is an additional combat phase followed by an additional main phase. Activate only as a sorcery.');

const ai = (s: GameState): Action => { const v = viewFor(s, s.pending!.player); return chooseAction(v, v.pending!, 'scenario'); };
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

/** Both players played by the bot through turn 1; what p1 did ("step action card"), and the state at the end. */
function playTurn(cards: string[], defs: CardDef[], p1: Zones, p2: Zones = {}): { s: GameState; did: string[] } {
  let s = scenario(cards, { p1, p2, defs });
  const did: string[] = [];
  for (let n = 0; !s.result && s.turn.number === 1 && n < 600; n++) {
    const a = ai(s);
    if (s.pending!.player === 'p1' && a.type !== 'pass' && a.type !== 'answer') {
      const id = (a as { card?: string; source?: string }).card ?? (a as { source?: string }).source;
      did.push(`${s.turn.step} ${a.type}${id && s.objects[id] ? ' ' + s.defs[s.objects[id]!.defId]!.name : ''}`);
    }
    if (s.pending!.player === 'p1' && a.type === 'answer' && a.answer.kind === 'declareAttackers' && a.answer.attacks.length > 0) did.push('attack');
    s = act(s, a);
  }
  return { s, did };
}

const M = (n: number): string[] => Array(n).fill('Mountain') as string[];

describe('added combat phases', () => {
  it('Relentless Assault: attacks first, casts it after combat, attacks again', () => {
    const { s, did } = playTurn(['Mountain', 'Grizzly Bears'], [RELENTLESS], { hand: ['Relentless Assault'], battlefield: [...M(4), 'Grizzly Bears', 'Grizzly Bears'] });
    expect(did).toEqual(['attack', 'main2 cast Relentless Assault', 'attack']);
    expect(lifeOf(s, 'p2')).toBe(12);
  });

  it('Relentless Assault with no creature is kept in hand', () => {
    const { did } = playTurn(['Mountain'], [RELENTLESS], { hand: ['Relentless Assault'], battlefield: M(4) });
    expect(did).toEqual([]);
  });

  it('Seize the Day on a creature without vigilance: after the first attack', () => {
    const { s, did } = playTurn(['Mountain', 'Grizzly Bears'], [SEIZE], { hand: ['Seize the Day'], battlefield: [...M(4), 'Grizzly Bears'] });
    expect(did).toEqual(['attack', 'main2 cast Seize the Day', 'attack']);
    expect(lifeOf(s, 'p2')).toBe(16);
  });

  it('Aggravated Assault: once after combat, once more in the added main phase (three attacks)', () => {
    const { s, did } = playTurn(['Mountain', 'Grizzly Bears'], [AGGRAVATED], { battlefield: [...M(10), 'Aggravated Assault', 'Grizzly Bears', 'Grizzly Bears'] });
    expect(did).toEqual(['attack', 'main2 activate Aggravated Assault', 'attack', 'main2 activate Aggravated Assault', 'attack']);
    expect(lifeOf(s, 'p2')).toBe(8);
  });

  it('Aggravated Assault with no creature is not activated', () => {
    const { did } = playTurn(['Mountain'], [AGGRAVATED], { battlefield: [...M(10), 'Aggravated Assault'] });
    expect(did).toEqual([]);
  });

  it('Sword of Feast and Famine is equipped before combat although a creature waits in hand: the hit untaps the lands for it', () => {
    const { s, did } = playTurn(['Mountain', 'Grizzly Bears', 'Sword of Feast and Famine', 'Hill Giant'], [], { hand: ['Hill Giant'], battlefield: [...M(4), 'Grizzly Bears', 'Sword of Feast and Famine'] }, { hand: ['Mountain'] });
    expect(did).toEqual(['main1 activate Sword of Feast and Famine', 'attack', 'main2 cast Hill Giant']);
    expect(lifeOf(s, 'p2')).toBe(16);
  });
});
