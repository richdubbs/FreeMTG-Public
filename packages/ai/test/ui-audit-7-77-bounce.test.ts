/**
 * "Return to its owner's hand" spells aimed by the bot (CR 400.7): at the creature whose return costs its controller most (Auras on it go to the
 * graveyard, CR 303.4c, 704.5m), not at one whose enters trigger they get to use again (CR 603.6a); and at the bot's own creature in response to the
 * opponent's removal aimed at it, which then loses its target (CR 608.2b).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { battlefieldNames, put, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { applyAction, compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Zones = Parameters<typeof scenario>[1];
function sc(names: string[], opts: Zones = {}): GameState {
  const fixture = names.filter((n) => FIXTURE.has(n));
  const index = [...new Set(names.filter((n) => !FIXTURE.has(n)))].map(indexCard);
  return scenario(fixture, { ...opts, defs: [...index, ...(opts?.defs ?? [])] });
}

/** Both players are bots that never attack; until turn `upTo` begins. */
function play(s: GameState, upTo = 3): GameState {
  for (let n = 0; n < 800 && !s.result && s.pending && s.turn.number < upTo; n++) {
    const d = s.pending;
    const v = viewFor(s, d.player);
    const a = d.kind === 'declareAttackers' ? { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } } : chooseAction(v, v.pending!, 'k' + n);
    const r = applyAction(s, a as never);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}

const names = (s: GameState, zone: 'hand' | 'graveyard', p: string): string[] => s.zones[zone][p]!.map((id) => s.objects[id]!.defId);
const isl = ['Island', 'Island', 'Island'];

describe('bounce targets (CR 400.7, 603.6a)', () => {
  it("Unsummon with Mulldrifter and Hill Giant out: the Giant, not the Mulldrifter they would replay to draw two", () => {
    let s = sc(['Unsummon', 'Mulldrifter', 'Hill Giant', 'Island'], { p1: { hand: ['Unsummon'], battlefield: isl }, p2: { battlefield: ['Mulldrifter', 'Hill Giant'] } });
    s = play(s);
    expect(names(s, 'hand', 'p2')).toContain('Hill Giant');
    expect(battlefieldNames(s, 'p2')).toContain('Mulldrifter');
  }, 60000);
  it("Unsummon with Man-o'-War and Grizzly Bears out: the Bears", () => {
    let s = sc(['Unsummon', "Man-o'-War", 'Grizzly Bears', 'Island'], { p1: { hand: ['Unsummon'], battlefield: isl }, p2: { battlefield: ["Man-o'-War", 'Grizzly Bears'] } });
    s = play(s);
    expect(names(s, 'hand', 'p2')).toContain('Grizzly Bears');
    expect(battlefieldNames(s, 'p2')).toContain("Man-o'-War");
  }, 60000);
  it('Unsummon with Llanowar Elves wearing Rancor and Hill Giant out: the Elves, the Aura goes too', () => {
    let s = sc(['Unsummon', 'Llanowar Elves', 'Rancor', 'Hill Giant', 'Island'], { p1: { hand: ['Unsummon'], battlefield: isl }, p2: { battlefield: ['Llanowar Elves', 'Hill Giant'] } });
    const elves = Object.values(s.objects).find((o) => o.defId === 'Llanowar Elves')!;
    (s.objects[put(s, 'p2', 'battlefield', 'Rancor')] as { attachedTo?: string }).attachedTo = elves.id;
    s = play(s);
    expect(names(s, 'hand', 'p2')).toContain('Llanowar Elves');
    expect(battlefieldNames(s, 'p2')).toContain('Hill Giant');
  }, 60000);
});

describe('bounce to save its own creature (CR 608.2b)', () => {
  for (const spell of ['Unsummon', 'Vapor Snag', 'Into the Roil']) {
    it(`${spell} in response to Murder on its Hill Giant: the Giant back in hand`, () => {
      let s = sc([spell, 'Murder', 'Hill Giant', 'Island', 'Swamp'], { p1: { hand: [spell], battlefield: [...isl, 'Hill Giant'] }, p2: { hand: ['Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp'] } });
      s = play(s);
      expect(names(s, 'graveyard', 'p2')).toContain('Murder');
      expect(names(s, 'hand', 'p1')).toContain('Hill Giant');
      expect(names(s, 'graveyard', 'p1')).not.toContain('Hill Giant');
    }, 60000);
  }
  it('Murder on its token: Unsummon is kept (a token in hand ceases to exist, CR 111.7)', () => {
    let s = sc(['Unsummon', 'Murder', 'Island', 'Swamp', 'Grizzly Bears'], { p1: { hand: ['Unsummon'], battlefield: [...isl, 'Grizzly Bears'] }, p2: { hand: ['Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp'] } });
    (Object.values(s.objects).find((o) => o.defId === 'Grizzly Bears') as { kind: string }).kind = 'token';
    s = play(s);
    expect(names(s, 'graveyard', 'p2')).toContain('Murder');
    expect(names(s, 'hand', 'p1')).toContain('Unsummon');
  }, 60000);
});
