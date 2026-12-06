/**
 * What the bot removes and which land it plays: Assassin's Trophy gives the destroyed land's controller a basic land back (CR 701.8, 701.23), so it waits
 * for a better target than a land; strong removal waits while the only target is a 1-power flier whose enters ability is used and the bot has life to
 * spare; a dual land is played over a filter land (Capital City) when only the dual land pays for a three-mana card in hand (CR 106.1, 605.1a).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { battlefieldNames, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { applyAction, compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Opts = Parameters<typeof scenario>[1];
function sc(names: string[], opts: Opts = {}): GameState {
  const fixture = names.filter((n) => FIXTURE.has(n));
  const index = [...new Set(names.filter((n) => !FIXTURE.has(n)))].map(indexCard);
  return scenario(fixture, { ...opts, defs: [...index, ...(opts?.defs ?? [])] });
}

/** p1 = the bot; p2 only passes and never attacks. Until turn `upTo` begins. */
function play(s: GameState, upTo: number): GameState {
  for (let n = 0; n < 900 && !s.result && s.pending && s.turn.number < upTo; n++) {
    const d = s.pending;
    const v = viewFor(s, d.player);
    const a = d.player === 'p1' ? chooseAction(v, v.pending!, 'k' + n)
      : d.kind === 'declareAttackers' ? { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } }
      : d.kind === 'priority' ? { type: 'pass', player: 'p2' } : chooseAction(v, v.pending!, 'k' + n);
    const r = applyAction(s, a as never);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}

const TROPHY = ["Assassin's Trophy", 'Scene of the Crime', 'Swamp', 'Forest', 'Plains'];
const SCENE = { name: 'Scene of the Crime', tapped: true };

describe("Assassin's Trophy and a land that comes back", () => {
  it('only a tapped Scene of the Crime and Novice Inspector: the Trophy is kept', () => {
    const s = play(sc([...TROPHY, 'Novice Inspector'], { p1: { hand: ["Assassin's Trophy"], battlefield: ['Swamp', 'Forest'] }, p2: { battlefield: [SCENE, 'Novice Inspector'], library: ['Plains'] } }), 3);
    expect(battlefieldNames(s, 'p2')).toContain('Scene of the Crime');
    
  }, 60000);
  it('a tapped Scene of the Crime and Grizzly Bears: the Bears', () => {
    const s = play(sc([...TROPHY, 'Grizzly Bears'], { p1: { hand: ["Assassin's Trophy"], battlefield: ['Swamp', 'Forest'] }, p2: { battlefield: [SCENE, 'Grizzly Bears'], library: ['Plains'] } }), 3);
    expect(battlefieldNames(s, 'p2')).not.toContain('Grizzly Bears');
    expect(battlefieldNames(s, 'p2')).toContain('Scene of the Crime');
  }, 60000);
});

describe('strong removal and a 1/1 flier', () => {
  const cut = (life?: number): GameState => play(sc(['Murderous Cut', 'Spyglass Siren', 'Swamp', 'Grizzly Bears'], { ...(life !== undefined ? { life } : {}), p1: { hand: ['Murderous Cut'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp'], graveyard: ['Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: ['Spyglass Siren'] } }), 3);
  it('Murderous Cut is kept while the bot has 20 life', () => {
    expect(battlefieldNames(cut(), 'p2')).toContain('Spyglass Siren');
  }, 60000);
  it('Murderous Cut kills it at 6 life', () => {
    expect(battlefieldNames(cut(6), 'p2')).not.toContain('Spyglass Siren');
  }, 60000);
  it('Bitter Triumph is kept too', () => {
    const s = play(sc(['Bitter Triumph', 'Spyglass Siren', 'Swamp', 'Grizzly Bears'], { p1: { hand: ['Bitter Triumph', 'Grizzly Bears'], battlefield: ['Swamp', 'Swamp'] }, p2: { battlefield: ['Spyglass Siren'] } }), 3);
    expect(battlefieldNames(s, 'p2')).toContain('Spyglass Siren');
  }, 60000);
});

describe('a dual land over a second Capital City', () => {
  it('Centaur Courser in hand: Overgrown Tomb, then the Courser', () => {
    const s = play(sc(['Capital City', 'Overgrown Tomb', 'Centaur Courser', 'Swamp'], { p1: { hand: ['Capital City', 'Overgrown Tomb', 'Centaur Courser'], battlefield: ['Swamp', 'Capital City'] } }), 2);
    expect(battlefieldNames(s, 'p1')).toContain('Overgrown Tomb');
    expect(battlefieldNames(s, 'p1')).toContain('Centaur Courser');
  }, 60000);
  it('Putrefy in hand: Overgrown Tomb, then Putrefy on the Bears', () => {
    const s = play(sc(['Capital City', 'Overgrown Tomb', 'Putrefy', 'Swamp', 'Grizzly Bears'], { p1: { hand: ['Capital City', 'Overgrown Tomb', 'Putrefy'], battlefield: ['Swamp', 'Capital City'] }, p2: { battlefield: ['Grizzly Bears'] } }), 3);
    expect(battlefieldNames(s, 'p1')).toContain('Overgrown Tomb');
    expect(battlefieldNames(s, 'p2')).not.toContain('Grizzly Bears');
  }, 60000);
});
