/**
 * The computer's crack-back reserve with several opponents (CR 802, 506-510): every opponent attacks on their own turn before the computer's next one, and
 * its attackers stay tapped until its untap step (CR 502.3), while a creature kept home can block on each of those turns (blocking does not tap, CR 509).
 * When it is the lowest player at the table, their attacks together count, not only the strongest one's.
 */
import { describe, expect, it } from 'vitest';
import { createGame, viewFor, type Action, type GameConfig, type GameState, type MultiplayerOptions, type ObjectId, type PlayerId } from '@openmtg/engine';
import { compiledDefs } from '../../../engine/test/fixtures';
import { act, put, type PutOptions } from '../../../engine/test/m3/scenario';
import { clone } from '../../../engine/src/util/clone';
import { chooseAction } from '../../src/index';

const FREE_FOR_ALL: MultiplayerOptions = { variant: 'freeForAll', attack: 'multiple' };
const CARDS = ['Plains', 'Grizzly Bears', 'Hill Giant', 'Craw Wurm', 'Air Elemental'];
type Zones = Partial<Record<PlayerId, { battlefield?: (string | PutOptions)[]; life?: number }>>;

/** A 4-player game at p1's declare attackers: hands empty, 20 Plains in each library, then `zones`. Returns the names of p1's attackers. */
function attackers(zones: Zones): string[] {
  const config: GameConfig = {
    seed: '6-75',
    players: ['Alice', 'Bob', 'Carol', 'Dan'].map((name) => ({ name, deck: Array<string>(40).fill('Plains'), stops: { fullControl: true } })),
    defs: compiledDefs(CARDS),
    options: { startingPlayer: 'p1', skipMulligans: true, multiplayer: FREE_FOR_ALL },
  };
  let s: GameState = clone(createGame(config));
  for (const p of s.players) {
    for (const z of ['hand', 'library'] as const) {
      for (const id of s.zones[z][p.id]!) delete s.objects[id];
      s.zones[z][p.id] = [];
    }
    for (let i = 0; i < 20; i++) put(s, p.id, 'library', 'Plains');
    for (const name of zones[p.id]?.battlefield ?? []) put(s, p.id, 'battlefield', name);
    if (zones[p.id]?.life !== undefined) p.life = zones[p.id]!.life!;
  }
  for (let i = 0; i < 60 && s.pending!.kind !== 'declareAttackers'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
  expect(s.pending).toMatchObject({ kind: 'declareAttackers', player: 'p1' });
  const a = chooseAction(viewFor(s, 'p1'), s.pending!, '6-75') as Extract<Action, { type: 'answer' }>;
  const list = (a.answer as { attacks: { attacker: ObjectId; defender: string }[] }).attacks;
  return list.map((x) => s.objects[x.attacker]!.defId).sort();
}

describe('6-75: the computer guards against all its opponents together', () => {
  it('at 5 life, two 3/3s v a 3/3 each for p2 and p3: one stays home (it blocks on both turns)', () => {
    expect(attackers({ p1: { battlefield: ['Hill Giant', 'Hill Giant'], life: 5 }, p2: { battlefield: ['Hill Giant'] }, p3: { battlefield: ['Hill Giant'] } })).toEqual(['Hill Giant']);
  });

  it('at 5 life, two 2/2s v a 2/2 for each of three opponents: one stays home', () => {
    expect(attackers({ p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'], life: 5 }, p2: { battlefield: ['Grizzly Bears'] }, p3: { battlefield: ['Grizzly Bears'] }, p4: { battlefield: ['Grizzly Bears'] } })).toEqual(['Grizzly Bears']);
  });

  it('not timid at 20 life with everyone at 20: all three 3/3s attack though the three boards together could deal 27', () => {
    const three = ['Hill Giant', 'Hill Giant', 'Hill Giant'];
    expect(attackers({ p1: { battlefield: three }, p2: { battlefield: three }, p3: { battlefield: three }, p4: { battlefield: three } })).toHaveLength(3);
  });

  it('not timid when another player is lower: at 5 life it attacks with both while p4 sits at 3', () => {
    expect(attackers({ p1: { battlefield: ['Hill Giant', 'Hill Giant'], life: 5 }, p2: { battlefield: ['Hill Giant'] }, p3: { battlefield: ['Hill Giant'] }, p4: { life: 3, battlefield: ['Grizzly Bears', 'Grizzly Bears'] } })).toHaveLength(2);
  });

  it('still attacks out when keeping everyone home would not save it from the opponents together', () => {
    expect(attackers({ p1: { battlefield: ['Grizzly Bears'], life: 5 }, p2: { battlefield: ['Air Elemental'] }, p3: { battlefield: ['Air Elemental'] } })).toEqual(['Grizzly Bears']);
  });
});
