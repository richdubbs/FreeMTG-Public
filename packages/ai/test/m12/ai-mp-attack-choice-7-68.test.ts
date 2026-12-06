/**
 * Whom the computer attacks with several opponents: a planeswalker no single attacker finishes gets the fewest attackers that finish it together, counting
 * only the damage that gets past its controller's untapped creatures (CR 306.8, 506.3, 508.1b, 509.1a, 704.5i).
 */
import { describe, expect, it } from 'vitest';
import { createGame, viewFor, type Action, type GameConfig, type GameState, type MultiplayerOptions, type ObjectId, type PlayerId } from '@openmtg/engine';
import { compiledDefs } from '../../../engine/test/fixtures';
import { act, put, type PutOptions } from '../../../engine/test/m3/scenario';
import { clone } from '../../../engine/src/util/clone';
import { chooseAction } from '../../src/index';

const FREE_FOR_ALL: MultiplayerOptions = { variant: 'freeForAll', attack: 'multiple' };
const CARDS = ['Plains', 'Grizzly Bears', 'Llanowar Elves', 'Garruk Wildspeaker'];
type Zones = Partial<Record<PlayerId, { battlefield?: (string | PutOptions)[]; life?: number }>>;

/** A 4-player game at p1's declare attackers: hands empty, 20 Plains in each library, then `zones`; what p1 attacks with, by defender. */
function attacks(zones: Zones): { at: (d: string) => string[]; garruk: ObjectId } {
  const config: GameConfig = {
    seed: '7-68',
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
  const a = chooseAction(viewFor(s, 'p1'), s.pending!, '7-68') as Extract<Action, { type: 'answer' }>;
  const list = (a.answer as { attacks: { attacker: ObjectId; defender: string }[] }).attacks;
  const garruk = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Garruk Wildspeaker')!;
  return { garruk, at: (d) => list.filter((x) => x.defender === d).map((x) => s.objects[x.attacker]!.defId).sort() };
}
const garruk = (loyalty: number): PutOptions => ({ name: 'Garruk Wildspeaker', counters: { loyalty } });

describe('7-68: the computer attacking planeswalkers with several opponents', () => {
  it('two 2/2s kill an unguarded 3-loyalty planeswalker together instead of hitting a player at 20 for 4', () => {
    const { at, garruk: g } = attacks({ p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] }, p3: { battlefield: [garruk(3)] } });
    expect(at(g)).toEqual(['Grizzly Bears', 'Grizzly Bears']);
  });

  it('three 2/2s v a 4-loyalty planeswalker: two kill it, the third still hits a player', () => {
    const { at, garruk: g } = attacks({ p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] }, p3: { battlefield: [garruk(4)] } });
    expect(at(g)).toHaveLength(2);
    expect(at('p2').length + at('p3').length + at('p4').length).toBe(1);
  });

  it('a blocker of its controller would save it (two 2/2s, 3 loyalty, an untapped 1/1): no joint attack on it', () => {
    const { at, garruk: g } = attacks({ p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: [garruk(3), 'Llanowar Elves'] } });
    expect(at(g)).toEqual([]);
  });

  it('a lethal attack on a player still comes first', () => {
    const { at, garruk: g } = attacks({ p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] }, p2: { life: 4 }, p3: { battlefield: [garruk(3)] } });
    expect(at('p2')).toEqual(['Grizzly Bears', 'Grizzly Bears']);
    expect(at(g)).toEqual([]);
  });
});
