/**
 * Whom the computer attacks first with several opponents (CR 802, 508.1b): when every opponent is as safe to attack, the opponent its attackers could
 * finish soon, else the one with the biggest board, not the emptiest board that sits a little lower on life or comes first in turn order.
 */
import { describe, expect, it } from 'vitest';
import { createGame, viewFor, type Action, type GameConfig, type GameState, type MultiplayerOptions, type ObjectId, type PlayerId } from '@openmtg/engine';
import { compiledDefs } from '../../../engine/test/fixtures';
import { act, put, type PutOptions } from '../../../engine/test/m3/scenario';
import { clone } from '../../../engine/src/util/clone';
import { chooseAction } from '../../src/index';

const FREE_FOR_ALL: MultiplayerOptions = { variant: 'freeForAll', attack: 'multiple' };
const CARDS = ['Plains', 'Grizzly Bears', 'Hill Giant', 'Craw Wurm', 'Air Elemental', 'Serra Angel'];
type Zones = Partial<Record<PlayerId, { battlefield?: (string | PutOptions)[]; life?: number }>>;

/** A 4-player game at p1's declare attackers: hands empty, 20 Plains in each library, then `zones`. */
function attacks(zones: Zones): { s: GameState; at: (p: string) => string[] } {
  const config: GameConfig = {
    seed: '9-92',
    players: ['Alice', 'Bob', 'Carol', 'Dan'].map((name) => ({ name, deck: Array<string>(40).fill('Plains'), stops: { fullControl: true } })),
    defs: compiledDefs(CARDS),
    options: { startingPlayer: 'p1', skipMulligans: true, multiplayer: FREE_FOR_ALL },
  };
  let s = clone(createGame(config));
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
  const a = chooseAction(viewFor(s, 'p1'), s.pending!, '9-92') as Extract<Action, { type: 'answer' }>;
  const list = (a.answer as { attacks: { attacker: ObjectId; defender: string }[] }).attacks;
  return { s, at: (p) => list.filter((x) => x.defender === p).map((x) => s.objects[x.attacker]!.defId).sort() };
}
const tapped = (name: string): PutOptions => ({ name, tapped: true });

describe('9-92: the computer attacks the threat with several opponents', () => {
  const wurms = [tapped('Craw Wurm'), tapped('Craw Wurm'), tapped('Craw Wurm')];
  it('all at 20: both 3/3s at the player with three 6/4s, not the empty board first in turn order', () => {
    const { at } = attacks({ p1: { battlefield: ['Hill Giant', 'Hill Giant'] }, p3: { battlefield: wurms } });
    expect(at('p3')).toEqual(['Hill Giant', 'Hill Giant']);
  });
  it('the empty board at 18 does not draw the attack from the player with three 6/4s at 20', () => {
    const { at } = attacks({ p1: { battlefield: ['Hill Giant', 'Hill Giant'] }, p2: { life: 18 }, p4: { battlefield: wurms } });
    expect(at('p4')).toEqual(['Hill Giant', 'Hill Giant']);
  });
  it('at 8 life: attacks the player whose tapped 6/4s threaten it, and keeps a 3/3 home', () => {
    const { at } = attacks({ p1: { life: 8, battlefield: ['Hill Giant', 'Hill Giant', 'Hill Giant'] }, p2: { battlefield: ['Grizzly Bears'] }, p3: { battlefield: [tapped('Craw Wurm'), tapped('Craw Wurm')] } });
    expect(at('p3')).toEqual(['Hill Giant', 'Hill Giant']);
  });
  it('untapped 6/4s that would block: the attack goes to an open player instead', () => {
    const { at } = attacks({ p1: { battlefield: ['Hill Giant', 'Hill Giant'] }, p3: { battlefield: ['Craw Wurm', 'Craw Wurm', 'Craw Wurm'] } });
    expect(at('p3')).toEqual([]);
    expect(at('p2')).toEqual(['Hill Giant', 'Hill Giant']);
  });
  it('a player it can finish within two attacks still comes first (5 life, two 3/3s)', () => {
    const { at } = attacks({ p1: { battlefield: ['Hill Giant', 'Hill Giant'] }, p2: { life: 5, battlefield: ['Grizzly Bears'] }, p3: { battlefield: [tapped('Serra Angel'), tapped('Serra Angel')] } });
    expect(at('p2')).toEqual(['Hill Giant', 'Hill Giant']);
  });
});
