/** The computer's companion special action (CR 702.139a, 116.2g) and a counterspell it holds (CR 701.6). */
import { describe, expect, it } from 'vitest';
import { createGame, viewFor, type GameState } from '@openmtg/engine';
import { clone } from '../../engine/src/util/clone';
import { compiledDefs } from '../../engine/test/fixtures';
import { act, put } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const LURRUS = 'Lurrus of the Dream-Den';
const COMPANION = { type: 'special', player: 'p1', kind: 'companion' };

/** The bot's precombat main phase with `lands` Islands, two Grizzly Bears and `hand` (its land drop already made). */
function atMain(lands: number, hand: string[], land = 'Island'): GameState {
  const deck = Array(40).fill('Island') as string[];
  let s = clone(createGame({
    seed: 'cmp-947',
    players: [{ name: 'Bot', deck, companion: LURRUS, stops: { fullControl: true } }, { name: 'Ann', deck, stops: { fullControl: true } }],
    defs: compiledDefs(['Island', 'Plains', 'Counterspell', 'Grizzly Bears', 'Rootwater Shaman', LURRUS]),
    options: { startingPlayer: 'p1', skipMulligans: true },
  }));
  for (let i = 0; i < lands; i++) put(s, 'p1', 'battlefield', land);
  put(s, 'p1', 'battlefield', 'Grizzly Bears'); put(s, 'p1', 'battlefield', 'Grizzly Bears');
  s.zones.hand.p1 = [];
  for (const h of hand) put(s, 'p1', 'hand', h);
  while (s.turn.step !== 'main1') s = act(s, { type: 'pass', player: s.pending!.player });
  return s;
}
const choice = (s: GameState) => { const v = viewFor(s, 'p1'); return chooseAction(v, v.pending!, 'x'); };

describe('the computer keeps counterspell mana open rather than paying {3} for its companion', () => {
  it('with three Islands and Counterspell in hand, it neither casts a three-mana creature nor takes the companion', () => {
    const s = atMain(3, ['Counterspell', 'Rootwater Shaman']);
    expect(choice(s)).not.toEqual(COMPANION);
    expect(choice(s).type).toBe('pass');
  });
  it('with five Islands it takes the companion and still has {U}{U} open', () => {
    expect(choice(atMain(5, ['Counterspell']))).toEqual(COMPANION);
  });
  it('without a counterspell it takes the companion with three Islands', () => {
    expect(choice(atMain(3, []))).toEqual(COMPANION);
  });
  it('with six Plains it takes the companion and then casts it the same turn, and the log says so', () => {
    let s = atMain(6, [], 'Plains');
    expect(choice(s)).toEqual(COMPANION);
    s = act(s, choice(s));
    while (s.pending?.player === 'p1' && s.pending.kind !== 'priority') s = act(s, choice(s));
    // the rest of its turn (it casts creatures after combat): Lurrus ends up on the battlefield
    for (let i = 0; i < 60 && s.turn.number === 1; i++) s = act(s, s.pending!.player === 'p1' ? choice(s) : { type: 'pass', player: s.pending!.player } as never);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === LURRUS)).toBe(true);
    expect(JSON.stringify(s.log)).toContain('pays {3} and puts their companion Lurrus of the Dream-Den into their hand');
  });
});

describe('the computer develops its board before paying {3} for its companion', () => {
  const turn = (s: GameState): { s: GameState; seen: string[] } => {
    const seen: string[] = [];
    for (let i = 0; i < 60 && s.turn.number === 1; i++) {
      const a = s.pending!.player === 'p1' ? choice(s) : ({ type: 'pass', player: s.pending!.player } as never);
      if ((a as { type: string }).type === 'special') seen.push('companion');
      s = act(s, a);
    }
    return { s, seen };
  };
  it('with three Islands, attackers and Rootwater Shaman held for after combat, it casts the Shaman, not the companion', () => {
    const { s, seen } = turn(atMain(3, ['Rootwater Shaman']));
    expect(seen).toEqual([]);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Rootwater Shaman')).toBe(true);
  });
  it('with six Islands it casts the Shaman after combat and takes the companion too', () => {
    const { s, seen } = turn(atMain(6, ['Rootwater Shaman']));
    expect(seen).toEqual(['companion']);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Rootwater Shaman')).toBe(true);
  });
});
