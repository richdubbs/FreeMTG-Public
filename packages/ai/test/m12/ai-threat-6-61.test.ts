/**
 * Whom the computer attacks with several opponents (CR 802, 506.2, 508.1b): two kills in one combat when the attackers can be split that way; an attack
 * that finishes an opponent is not held back to block that opponent's creatures, which leave the game with them (CR 800.4a); a ground creature kept home
 * does not count as a blocker for a flier (CR 702.9b).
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

/** A 4-player game at p1's declare attackers: hands empty, 20 Plains in each library, then `zones`. */
function attacks(zones: Zones): { s: GameState; at: (p: string) => string[] } {
  const config: GameConfig = {
    seed: '6-61',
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
  const a = chooseAction(viewFor(s, 'p1'), s.pending!, '6-61') as Extract<Action, { type: 'answer' }>;
  const list = (a.answer as { attacks: { attacker: ObjectId; defender: string }[] }).attacks;
  return { s, at: (p) => list.filter((x) => x.defender === p).map((x) => s.objects[x.attacker]!.defId).sort() };
}
const tapped = (name: string): PutOptions => ({ name, tapped: true });

describe('6-61: whom the computer attacks with several opponents', () => {
  it('two kills: the 3/3 finishes the player at 3, the 6/4 the player at 6 (not the 6/4 at the player at 3)', () => {
    const { at } = attacks({ p1: { battlefield: ['Hill Giant', 'Craw Wurm'] }, p2: { life: 3 }, p3: { life: 6 } });
    expect(at('p2')).toEqual(['Hill Giant']);
    expect(at('p3')).toEqual(['Craw Wurm']);
  });

  it('two kills: the 2/2 finishes the player at 2, both 3/3s the player at 6', () => {
    const { at } = attacks({ p1: { battlefield: ['Hill Giant', 'Hill Giant', 'Grizzly Bears'] }, p2: { life: 2 }, p3: { life: 6 } });
    expect(at('p2')).toEqual(['Grizzly Bears']);
    expect(at('p3')).toEqual(['Hill Giant', 'Hill Giant']);
  });

  it('CR 800.4a: at 4 life it finishes the player at 5 whose two 6/4s would kill it, instead of keeping both 3/3s home', () => {
    const { at } = attacks({ p1: { battlefield: ['Hill Giant', 'Hill Giant'], life: 4 }, p2: { life: 5, battlefield: [tapped('Craw Wurm'), tapped('Craw Wurm')] } });
    expect(at('p2')).toEqual(['Hill Giant', 'Hill Giant']);
  });

  it('CR 800.4a: the same with a harmless third player: the 6/4 finishes the player at 6 whose 6/4 would kill it', () => {
    const { at } = attacks({ p1: { battlefield: ['Craw Wurm'], life: 4 }, p2: { life: 6, battlefield: [tapped('Craw Wurm')] }, p3: { battlefield: ['Grizzly Bears'] } });
    expect(at('p2')).toEqual(['Craw Wurm']);
  });

  it('CR 702.9b: a 3/3 kept home can\'t block the 4/4 flier, so both attack', () => {
    const { at } = attacks({ p1: { battlefield: ['Hill Giant', 'Hill Giant'], life: 4 }, p2: { battlefield: [tapped('Air Elemental')] } });
    expect([...at('p2'), ...at('p3'), ...at('p4')].length).toBe(2);
  });

  it('still keeps a blocker home when it stops the crack-back', () => {
    const { at } = attacks({ p1: { battlefield: ['Hill Giant', 'Hill Giant'], life: 4 }, p2: { battlefield: [tapped('Hill Giant'), tapped('Grizzly Bears')] } });
    expect([...at('p2'), ...at('p3'), ...at('p4')].length).toBe(1);
  });
});
