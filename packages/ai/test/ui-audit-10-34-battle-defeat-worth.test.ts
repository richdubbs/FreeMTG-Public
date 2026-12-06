/**
 * The bot attacks its own Siege only when defeating it gets it something (CR 310.12b: exile it, then cast it transformed):
 *  - a token copy of a Siege (Mythos of Illuna on a battle): a token can't be cast, so defeating it gives nothing;
 *  - a Siege whose back face is a legendary permanent the bot already controls: the new one goes to the graveyard at once (legend rule, CR 704.5j);
 *  - otherwise the attack on the battle stays.
 */
import { describe, expect, it } from 'vitest';
import { viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { compiledDef } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

function toP2Attack(s: GameState): GameState {
  while (!(s.turn.number === 2 && s.pending?.kind === 'declareAttackers')) {
    const p = s.pending!;
    s = act(s, p.kind === 'declareAttackers' ? { type: 'answer', player: p.player, decisionId: p.id, answer: { kind: 'declareAttackers', attacks: [] } } : { type: 'pass', player: p.player });
  }
  return s;
}
const attacks = (s: GameState) => { const v = viewFor(s, 'p2'); const a = chooseAction(v, v.pending!, 'seed'); if (a.type !== 'answer' || a.answer.kind !== 'declareAttackers') throw new Error(a.type); return a.answer.attacks; };
const ERGAMON = 'Invasion of Ergamon // Truga Cliffcharger';

/** Invasion of Ergamon with a legendary back face (a stand-in for Invasion of Kaladesh // Aetherwing, Golden-Scale Flagship). */
function legendaryBack(): CardDef {
  const d = structuredClone(compiledDef(ERGAMON)) as CardDef & { id: string; name: string };
  (d as { id: string }).id = 'Legend Siege // Truga Cliffcharger';
  (d as { name: string }).name = 'Legend Siege // Truga Cliffcharger';
  const back = d.faces[1] as { supertypes: string[] };
  back.supertypes = ['Legendary'];
  return d;
}

describe('the bot attacks its own Siege only for something', () => {
  it('Invasion of Ergamon (a card) at 5 defense, two Hill Giants: both attack the battle', () => {
    const s0 = scenario(['Hill Giant', ERGAMON], { stops: AI_STOPS, p2: { battlefield: ['Hill Giant', 'Hill Giant', { name: ERGAMON, counters: { defense: 5 } }] } });
    const battle = find(s0, ERGAMON, 'battlefield');
    expect(attacks(toP2Attack(s0)).map((x) => x.defender)).toEqual([battle, battle]);
  });

  it('a token copy of Invasion of Ergamon at 5 defense: the Giants attack the player', () => {
    const s0 = scenario(['Hill Giant', ERGAMON], { stops: AI_STOPS, p2: { battlefield: ['Hill Giant', 'Hill Giant', { name: ERGAMON, counters: { defense: 5 } }] } });
    const battle = find(s0, ERGAMON, 'battlefield');
    (s0.objects[battle] as { kind: string }).kind = 'token';
    const a = attacks(toP2Attack(s0));
    expect(a.length).toBe(2);
    expect(a.filter((x) => x.defender === battle)).toEqual([]);
  });

  it('a Siege whose legendary back face the bot already has on the battlefield: the Giants attack the player', () => {
    const def = legendaryBack();
    const s0 = scenario(['Hill Giant'], { stops: AI_STOPS, defs: [def], p2: { battlefield: ['Hill Giant', 'Hill Giant', { name: def.id, counters: { defense: 5 } }, { name: def.id, face: 1 }] } });
    const battle = s0.zones.battlefield.find((id) => s0.objects[id]?.defId === def.id && s0.objects[id]?.face === 0)!;
    const a = attacks(toP2Attack(s0));
    expect(a.length).toBeGreaterThanOrEqual(2);
    expect(a.filter((x) => x.defender === battle)).toEqual([]);
  });

  it('the same Siege with no copy of its legend out: the Giants attack the battle', () => {
    const def = legendaryBack();
    const s0 = scenario(['Hill Giant'], { stops: AI_STOPS, defs: [def], p2: { battlefield: ['Hill Giant', 'Hill Giant', { name: def.id, counters: { defense: 5 } }] } });
    const battle = s0.zones.battlefield.find((id) => s0.objects[id]?.defId === def.id)!;
    expect(attacks(toP2Attack(s0)).map((x) => x.defender)).toEqual([battle, battle]);
  });
});
