/**
 * Whom the computer attacks with several opponents, among those its attackers can hit equally safely (CR 506.3, 508.1b): one it can finish in two such
 * attacks first (CR 104.3a); with none in reach, the leader (the most creature power on the battlefield), not simply the one with the least life, so the
 * whole table does not wear down the weakest player while the strongest grows.
 */
import { describe, expect, it } from 'vitest';
import { createGame, viewFor, type Action, type GameConfig, type GameState, type MultiplayerOptions, type ObjectId, type PlayerId } from '@openmtg/engine';
import { compiledDefs } from '../../../engine/test/fixtures';
import { act, put, type PutOptions } from '../../../engine/test/m3/scenario';
import { clone } from '../../../engine/src/util/clone';
import { chooseAction } from '../../src/index';

const FREE_FOR_ALL: MultiplayerOptions = { variant: 'freeForAll', attack: 'multiple' };
const CARDS = ['Plains', 'Grizzly Bears', 'Llanowar Elves', 'Garruk Wildspeaker', 'Craw Wurm'];
type Zones = Partial<Record<PlayerId, { battlefield?: (string | PutOptions)[]; life?: number }>>;

/** A 4-player game at p1's declare attackers: hands empty, 20 Plains in each library, then `zones`; what p1 attacks with, by defender. */
function attacks(zones: Zones): { at: (d: string) => string[]; garruk: ObjectId } {
  const config: GameConfig = {
    seed: '9-69',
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
  const a = chooseAction(viewFor(s, 'p1'), s.pending!, '9-69') as Extract<Action, { type: 'answer' }>;
  const list = (a.answer as { attacks: { attacker: ObjectId; defender: string }[] }).attacks;
  const garruk = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Garruk Wildspeaker')!;
  return { garruk, at: (d) => list.filter((x) => x.defender === d).map((x) => s.objects[x.attacker]!.defId).sort() };
}
const garruk = (loyalty: number): PutOptions => ({ name: 'Garruk Wildspeaker', counters: { loyalty } });

const tappedWurm: PutOptions = { name: 'Craw Wurm', tapped: true };

describe('9-69: whom the computer attacks when no one can be finished', () => {
  it('the leader (three Craw Wurms that attacked last turn, 40 life) over a player at 30 with an empty board', () => {
    const { at } = attacks({ p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] }, p2: { life: 30 }, p3: { life: 40, battlefield: [tappedWurm, tappedWurm, tappedWurm] }, p4: { life: 40 } });
    expect(at('p3')).toEqual(['Grizzly Bears', 'Grizzly Bears']);
  });

  it('a player it finishes in two attacks (6 life, two 2/2s) still comes before the leader', () => {
    const { at } = attacks({ p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] }, p2: { life: 6 }, p3: { life: 40, battlefield: [tappedWurm, tappedWurm, tappedWurm] } });
    expect(at('p2')).toEqual(['Grizzly Bears', 'Grizzly Bears']);
  });

  it('the leader with an untapped Craw Wurm that eats a 2/2: the attack goes to an open player instead', () => {
    const { at } = attacks({ p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] }, p2: { life: 30 }, p3: { life: 40, battlefield: ['Craw Wurm', tappedWurm] } });
    expect(at('p3')).toEqual([]);
  });

  it('no boards anywhere: the one with the least life, as before', () => {
    const { at } = attacks({ p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] }, p2: { life: 30 }, p3: { life: 25 }, p4: { life: 40 } });
    expect(at('p3')).toEqual(['Grizzly Bears', 'Grizzly Bears']);
  });
});
