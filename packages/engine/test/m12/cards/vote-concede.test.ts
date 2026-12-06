/**
 * CR 104.3a, 800.4a, 701.38a: a player concedes while Council's Judgment's vote is going on: the spell goes on for the players left, it is not taken back.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, answer, concede, drive, find, logHas, mpScenario, pass } from '../rules/helpers';

const setup = (): GameState => mpScenario({
  cards: ["Council's Judgment", 'Grizzly Bears', 'Hill Giant', 'Plains'],
  zones: { p1: { hand: ["Council's Judgment"], battlefield: ['Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Grizzly Bears'] }, p3: { battlefield: ['Hill Giant'] } },
});
const cast = (s: GameState): GameState => {
  let t = drive(act(s, { type: 'cast', player: 'p1', card: find(s, "Council's Judgment", 'hand', 'p1') }));
  for (let i = 0; i < 8 && t.pending?.kind === 'priority' && t.zones.stack.length > 0; i++) t = pass(t);
  return t;
};
const exiled = (s: GameState) => s.zones.exile.map((id) => s.defs[s.objects[id]!.defId]!.name);

describe("CR 800.4a: a concession during Council's Judgment's vote", () => {
  it('Alice voted for Bob\'s Bears; Carol concedes while Bob votes: Alice\'s vote stands, Bob, then Dan vote, the Bears are exiled', () => {
    let s = cast(setup());
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    s = answer(s, { kind: 'chooseObjects', ids: [bears] });
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p2' });
    const t = concede(s, 'p3').state;
    expect(logHas(t, /taken back/)).toBe(false);
    expect(t.pending).toMatchObject({ kind: 'chooseObjects', player: 'p2' }); // Alice is not asked again
    expect((t.pending as { options: string[] }).options).toEqual([bears]); // Carol's Hill Giant left with her
    let u = answer(t, { kind: 'chooseObjects', ids: [bears] });
    expect(u.pending).toMatchObject({ kind: 'chooseObjects', player: 'p4' }); // Carol does not vote
    u = answer(u, { kind: 'chooseObjects', ids: [bears] });
    expect(exiled(u)).toEqual(['Grizzly Bears']);
    expect(u.zones.graveyard['p1']!.map((id) => u.defs[u.objects[id]!.defId]!.name)).toContain("Council's Judgment");
  });

  it('Alice voted for Carol\'s Hill Giant; Carol concedes: the spell goes on (not taken back); the vote is asked again from Alice (her object left)', () => {
    let s = cast(setup());
    const giant = find(s, 'Hill Giant', 'battlefield', 'p3');
    s = answer(s, { kind: 'chooseObjects', ids: [giant] });
    const t = concede(s, 'p3').state;
    expect(logHas(t, /taken back/)).toBe(false);
    expect(t.zones.hand['p1']!.map((id) => t.defs[t.objects[id]!.defId]!.name)).not.toContain("Council's Judgment");
    expect(t.pending).toMatchObject({ kind: 'chooseObjects', player: 'p1' });
    expect(logHas(t, /it starts resolving again/, 'CR 800.4a')).toBe(true);
    let u = answer(t, { kind: 'chooseObjects', ids: [find(t, 'Grizzly Bears', 'battlefield', 'p2')] });
    u = answer(u, { kind: 'chooseObjects', ids: [find(t, 'Grizzly Bears', 'battlefield', 'p2')] });
    expect(u.pending).toMatchObject({ kind: 'chooseObjects', player: 'p4' }); // Carol does not vote
  });
});
