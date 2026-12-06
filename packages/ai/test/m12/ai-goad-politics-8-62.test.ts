/**
 * Forced and taxed attacks with several opponents: a goaded creature attacks a player other than its goader if able (CR 701.15b), an attack cost is never
 * required (CR 508.1d, 508.1h), and the computer pays one (Propaganda) when that attack finishes the player, though it could attack someone else for free.
 * The attack's log line names who goaded the attacker.
 */
import { describe, expect, it } from 'vitest';
import { createGame, viewFor, type Action, type GameConfig, type GameState, type MultiplayerOptions, type ObjectId, type PlayerId } from '@openmtg/engine';
import { compiledDefs } from '../../../engine/test/fixtures';
import { act, put } from '../../../engine/test/m3/scenario';
import { clone } from '../../../engine/src/util/clone';
import { chooseAction } from '../../src/index';

const FREE_FOR_ALL: MultiplayerOptions = { variant: 'freeForAll', attack: 'multiple' };
const CARDS = ['Plains', 'Grizzly Bears', 'Craw Wurm', 'Propaganda', 'Ghostly Prison'];
type Zones = Partial<Record<PlayerId, { battlefield?: string[]; life?: number; goadedBy?: PlayerId[] }>>;

/** A 4-player game at p1's (the computer's) declare attackers; p1's creatures goaded by `goadedBy`. */
function atAttack(zones: Zones): GameState {
  const config: GameConfig = {
    seed: '8-62',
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
    for (const name of zones[p.id]?.battlefield ?? []) {
      const id = put(s, p.id, 'battlefield', name);
      if (name === 'Grizzly Bears' && zones[p.id]?.goadedBy) s.objects[id]!.goaded = zones[p.id]!.goadedBy!.map((by) => ({ by }));
    }
    if (zones[p.id]?.life !== undefined) p.life = zones[p.id]!.life!;
  }
  for (let i = 0; i < 60 && s.pending!.kind !== 'declareAttackers'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
  expect(s.pending).toMatchObject({ kind: 'declareAttackers', player: 'p1' });
  return s;
}

const answer = (s: GameState): Action => chooseAction(viewFor(s, s.pending!.player), s.pending!, '8-62');
const attacks = (a: Action): string[] =>
  ((a as Extract<Action, { type: 'answer' }>).answer as { attacks: { attacker: ObjectId; defender: string }[] }).attacks.map((x) => x.defender);
const BEARS_AND_MANA = ['Grizzly Bears', 'Plains', 'Plains', 'Plains', 'Plains'];

describe('8-62: the computer under goad and attack taxes, several opponents', () => {
  it('pays Propaganda to finish the player at 2 life rather than attack a player at 20 for free', () => {
    let s = atAttack({ p1: { battlefield: BEARS_AND_MANA }, p3: { life: 2, battlefield: ['Propaganda'] } });
    const a = answer(s);
    expect(attacks(a)).toEqual(['p3']);
    s = act(s, a);
    for (let i = 0; i < 80 && s.players.find((p) => p.id === 'p3')!.life > 0 && s.pending; i++) s = act(s, s.pending.player === 'p1' ? answer(s) : { type: 'pass', player: s.pending.player });
    expect(s.players.find((p) => p.id === 'p3')!.life).toBeLessThanOrEqual(0);
  });

  it('the same goaded by Bob, with Propaganda on Carol and Dan: it finishes Carol', () => {
    expect(attacks(answer(atAttack({ p1: { battlefield: BEARS_AND_MANA, goadedBy: ['p2'] }, p3: { life: 2, battlefield: ['Propaganda'] }, p4: { battlefield: ['Propaganda'] } })))).toEqual(['p3']);
  });

  it('pays nothing when the tax would not finish anyone: a goaded creature attacks its goader for free (no other player is free to attack)', () => {
    expect(attacks(answer(atAttack({ p1: { battlefield: ['Grizzly Bears', 'Plains', 'Plains'], goadedBy: ['p2'] }, p3: { battlefield: ['Propaganda'] }, p4: { battlefield: ['Ghostly Prison'] } })))).toEqual(['p2']);
  });

  it('without the mana for the tax it attacks a free player', () => {
    expect(attacks(answer(atAttack({ p1: { battlefield: ['Grizzly Bears', 'Plains'] }, p3: { life: 2, battlefield: ['Propaganda'] } })))).not.toContain('p3');
  });

  it('a goaded creature goes past the goader and the big blocker to the open player; the log names the goader', () => {
    const s = atAttack({ p1: { battlefield: ['Grizzly Bears'], goadedBy: ['p2'] }, p3: { battlefield: ['Craw Wurm'] } });
    const a = answer(s);
    expect(attacks(a)).toEqual(['p4']);
    const texts = (act(s, a).log as { text: string }[]).map((l) => l.text);
    expect(texts).toContain('Alice attacks with Grizzly Bears (attacking Dan, goaded by Bob).');
  });
});
