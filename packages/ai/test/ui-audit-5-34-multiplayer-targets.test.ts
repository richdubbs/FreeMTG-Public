/**
 * The computer's choice among several opponents (3-4 players, CR 800.1) for spells that target a player: discard goes to the opponent who loses the most
 * cards (CR 701.9a), a sacrifice to the one whose only creature is worth most (CR 701.21a), burn that kills a player to that player (CR 704.5a).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type GameState, type OracleCard, type PlayerId } from '@openmtg/engine';
import { act } from '../../engine/test/m3/scenario';
import { mpScenario } from '../../engine/test/m12/rules/helpers';
import { chooseAction } from '../src/index';

const syn = (name: string, type: string, text: string) => compileCard({ name, layout: 'normal', mana_cost: '{2}{B}', type_line: type, oracle_text: text } as OracleCard);
const ROT = syn('Audit Rot', 'Sorcery', 'Target player discards two cards.');
const EDICT = syn('Audit Edict', 'Sorcery', 'Target player sacrifices a creature.');
const CARDS = ['Swamp', 'Mountain', 'Lightning Bolt', 'Grizzly Bears', 'Serra Angel', 'Craw Wurm', 'Llanowar Elves'];

/** The computer (p1) plays from its first main phase until its spell is on the stack; the players it targets. */
function targetsOfCast(s: GameState): string[] {
  for (let i = 0; i < 30 && s.pending?.player === 'p1'; i++) {
    s = act(s, chooseAction(viewFor(s, 'p1'), s.pending, 'audit-5-34'));
    if (s.zones.stack.length > 0 && s.pending?.kind === 'priority') return s.objects[s.zones.stack.at(-1)!]!.stack!.targets.flat().map((t) => t.id);
  }
  throw new Error('nothing cast');
}

function table(zones: NonNullable<Parameters<typeof mpScenario>[0]>['zones'], lives: Partial<Record<PlayerId, number>> = {}): GameState {
  return mpScenario({ cards: CARDS, defs: [ROT, EDICT], zones, setup: (s) => { for (const p of s.players) if (lives[p.id] !== undefined) p.life = lives[p.id]!; } });
}
const swamps = Array<string>(3).fill('Swamp');

describe('the computer\'s player targets with three opponents', () => {
  it('"target player discards two cards" goes to the opponent holding six cards, not the one holding one (CR 701.9a)', () => {
    expect(targetsOfCast(table({ p1: { hand: ['Audit Rot'], battlefield: swamps }, p2: { hand: ['Plains'] }, p3: { hand: Array<string>(6).fill('Plains') } }))).toEqual(['p3']);
    // also when the one-card opponent has the bigger board (the usual focus)
    expect(targetsOfCast(table({ p1: { hand: ['Audit Rot'], battlefield: swamps }, p2: { hand: ['Plains'], battlefield: ['Grizzly Bears'] }, p4: { hand: Array<string>(5).fill('Plains') } }))).toEqual(['p4']);
  });

  it('"target player sacrifices a creature" goes to the opponent whose only creature is worth most (CR 701.21a)', () => {
    expect(targetsOfCast(table({ p1: { hand: ['Audit Edict'], battlefield: swamps }, p2: { battlefield: ['Llanowar Elves', 'Serra Angel'] }, p4: { battlefield: ['Serra Angel'] } }))).toEqual(['p4']);
  });

  it('burn that kills an opponent goes to that opponent (CR 704.5a)', () => {
    expect(targetsOfCast(table({ p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Craw Wurm'] } }, { p3: 3 }))).toEqual(['p3']);
  });
});
