/**
 * CR 704.3, 800.4a, 104.5: a player's loss and the other state-based actions of the same check are performed as one event: in a game that goes on, the
 * loser's creature with lethal damage dies (another player's "whenever a creature dies" ability sees it) and then the loser leaves the game.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type GameState, type OracleCard } from '../../src/index';
import { mpScenario } from '../m12/rules/helpers';
import { act, scenario } from '../m3/scenario';

const ANGEL = compileCard({ name: 'Platinum Angel', layout: 'normal', mana_cost: '{7}', type_line: 'Artifact Creature \u2014 Angel', power: '4', toughness: '4',
  oracle_text: "Flying\nYou can't lose the game and your opponents can't win the game." } as OracleCard);
const bloodArtistLines = (s: GameState): number => s.log.filter((l) => /^Blood Artist triggers/.test(l.text)).length;

/** The table at the first main phase, then p2 at 0 life (and its Bears with lethal damage); a pass makes the game check state-based actions. */
function check(withDamage: boolean): GameState {
  const s0 = structuredClone(mpScenario({ players: 3, cards: ['Blood Artist', 'Grizzly Bears'], zones: { p2: { battlefield: ['Grizzly Bears'] }, p3: { battlefield: ['Blood Artist'] } } }));
  s0.players.find((p) => p.id === 'p2')!.life = 0;
  if (withDamage) lethal(s0, 'Grizzly Bears', 'p2');
  return act(s0, { type: 'pass', player: s0.pending!.player });
}

function lethal(s: GameState, name: string, owner: string): void {
  const id = s.zones.battlefield.find((x) => s.objects[x]!.owner === owner && s.defs[s.objects[x]!.defId]!.name === name)!;
  s.objects[id]!.damage = 2;
}

describe('CI24-12: losses and lethal damage in one state-based action check', () => {
  it('3 players: the loser\'s Grizzly Bears with lethal damage dies (Blood Artist triggers), then the loser leaves', () => {
    const s = check(true);
    expect(s.players.find((p) => p.id === 'p2')!.hasLost).toBe(true);
    expect(s.result).toBeFalsy();
    expect(s.pending).toMatchObject({ kind: 'chooseTargets', player: 'p3' }); // Blood Artist's trigger, for the Bears that died
    expect(s.zones.graveyard['p2'] ?? []).toEqual([]); // the loser's graveyard left the game with them
  });

  it('negative: a loser\'s creature without lethal damage leaves the game with them: no Blood Artist trigger', () => {
    const s = check(false);
    expect(s.players.find((p) => p.id === 'p2')!.hasLost).toBe(true);
    expect(s.pending?.kind).not.toBe('chooseTargets');
    expect(bloodArtistLines(s)).toBe(0);
  });

  it('negative: a two-player game ends at the loss as before (the Bears does not die first: no Blood Artist trigger)', () => {
    const s0 = structuredClone(scenario(['Blood Artist', 'Grizzly Bears', 'Plains'], { p1: { battlefield: ['Blood Artist'] }, p2: { battlefield: ['Grizzly Bears'] } }));
    s0.players.find((p) => p.id === 'p2')!.life = 0;
    lethal(s0, 'Grizzly Bears', 'p2');
    const s = act(s0, { type: 'pass', player: s0.pending!.player });
    expect(s.result?.winner).toBe('p1');
    expect(bloodArtistLines(s)).toBe(0);
  });

  it('negative: Platinum Angel with lethal damage still keeps its controller in the game for this check (empty-library draw)', () => {
    const s0 = structuredClone(mpScenario({ players: 4, cards: ['Grizzly Bears'], defs: [ANGEL], zones: { p2: { battlefield: ['Grizzly Bears'] }, p3: { battlefield: ['Platinum Angel'] } } }));
    s0.players.find((p) => p.id === 'p2')!.life = 0;
    const p3 = s0.players.find((p) => p.id === 'p3')!;
    p3.drewFromEmptyLibrary = true;
    const angel = s0.zones.battlefield.find((x) => s0.defs[s0.objects[x]!.defId]!.name === 'Platinum Angel')!;
    s0.objects[angel]!.damage = 4;
    const s = act(s0, { type: 'pass', player: s0.pending!.player });
    expect(s.players.find((p) => p.id === 'p2')!.hasLost).toBe(true);
    expect(s.zones.battlefield.includes(angel)).toBe(false); // the Angel died in the same check
    expect(s.players.find((p) => p.id === 'p3')!.hasLost).toBe(false);
  });
});
