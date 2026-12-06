/**
 * Dead on board: when the opponent's creatures kill the bot on their next attack whatever it keeps home (its creatures can't block fliers), every creature
 * that can deal damage attacks (CR 508.1, 509.1a, 702.9b), unless the bot holds an instant that could still save it on the opponent's turn (Fog), or a
 * trampler attacks (a chump blocker still soaks some of its damage, CR 702.19b).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

const TRAMPLER = compileCard({ layout: 'normal', colors: ['G'], name: 'Trample Six', mana_cost: '{5}{G}', type_line: 'Creature — Beast', power: '6', toughness: '6', oracle_text: 'Trample' } as OracleCard);
const CARDS = ['Plains', 'Forest', 'Grizzly Bears', 'Hill Giant', 'Craw Wurm', 'Air Elemental', 'Giant Growth', 'Fog'];

/** The bot (p1) declares attackers with these boards, hand and life totals: the names of its attackers. */
function attacks(p1: string[], p2: string[], life1: number, life2: number, hand: string[] = []): string[] {
  let s: GameState = scenario(CARDS, { defs: [TRAMPLER], stops: AI_STOPS, p1: { battlefield: [...p1, 'Forest'], hand }, p2: { battlefield: p2 } });
  s.players.find((p) => p.id === 'p1')!.life = life1;
  s.players.find((p) => p.id === 'p2')!.life = life2;
  for (let i = 0; i < 10 && s.pending?.kind !== 'declareAttackers'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
  const v = viewFor(s, 'p1');
  const a = chooseAction(v, v.pending!, 'behind');
  if (a.type !== 'answer' || a.answer.kind !== 'declareAttackers') throw new Error('no attack answer');
  return a.answer.attacks.map((x) => s.defs[s.objects[x.attacker]!.defId]!.name).sort();
}

describe('dead on board: the bot attacks instead of waiting to die', () => {
  it('two Air Elementals kill it next turn whatever stays home: Hill Giant and Grizzly Bears attack, with Giant Growth in hand', () => {
    expect(attacks(['Hill Giant', 'Grizzly Bears'], ['Air Elemental', 'Air Elemental'], 8, 5, ['Giant Growth'])).toEqual(['Grizzly Bears', 'Hill Giant']);
  });
  it('an Air Elemental kills it at 4 life: everything attacks into the blockers', () => {
    expect(attacks(['Hill Giant', 'Hill Giant', 'Grizzly Bears'], ['Air Elemental', 'Grizzly Bears'], 4, 6)).toEqual(['Grizzly Bears', 'Hill Giant', 'Hill Giant']);
  });
  it('with Fog in hand it is not dead yet: nothing attacks into the blockers', () => {
    expect(attacks(['Hill Giant', 'Hill Giant', 'Grizzly Bears'], ['Air Elemental', 'Grizzly Bears'], 4, 6, ['Fog'])).toEqual([]);
  });
  it('blocking keeps it alive (two Hill Giants against a Craw Wurm at 6 life): no attack into the Wurm', () => {
    expect(attacks(['Hill Giant', 'Hill Giant'], ['Craw Wurm'], 6, 20)).toEqual([]);
  });
  it('a trampler is not stopped in the count but a chump still soaks its damage: the Craw Wurm stays home against Trample Six at 6 life', () => {
    expect(attacks(['Craw Wurm'], ['Trample Six'], 6, 20)).toEqual([]);
  });
});
