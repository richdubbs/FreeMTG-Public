/**
 * The computer's optional extra costs (CR 601.2b, 118.8):
 *  - a repeatable cost paid in mana (multikicker CR 702.33c, squad CR 702.157a) is paid as many times as the mana allows (Everflowing Chalice, Joraga
 *    Warcaller, Ultramarines Honour Guard);
 *  - overload (CR 702.96a) is paid when the spell would hit two or more of the opponent's permanents (Cyclonic Rift, Vandalblast), not for one;
 *  - an optional cost that sacrifices a real permanent for a small bonus (casualty CR 702.153a, bargain CR 702.166a) is left unpaid; a Treasure pays it.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const CARDS = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const TOKEN_LINES = readFileSync('.cache/scryfall/tokens.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const TOKENS = new Set(['Treasure']);
const FIXTURE = new Set(fixtureCardNames());
const indexCard = (name: string): CardDef => {
  const line = (TOKENS.has(name) ? TOKEN_LINES : CARDS).find((l) => (JSON.parse(l) as { name: string }).name === name);
  if (line === undefined) throw new Error(`no card ${name}`);
  return compileCard(JSON.parse(line));
};

/** p1 (the computer) at its first main phase with these cards; p2 passes and never blocks. */
function sc(p1: Record<string, string[]>, p2: Record<string, string[]>): GameState {
  const names = new Set<string>(['Plains']);
  for (const p of [p1, p2]) for (const z of Object.values(p)) for (const n of z) names.add(n);
  const fixture = [...names].filter((n) => FIXTURE.has(n) && !TOKENS.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n) || TOKENS.has(n)).map(indexCard);
  const lib = ['Plains', 'Plains', 'Plains', 'Plains', 'Plains'];
  const s = scenario(fixture, { defs: index, stops: AI_STOPS, p1: { library: lib, ...p1 }, p2: { library: lib, ...p2 } });
  for (const o of Object.values(s.objects)) if (TOKENS.has(o.defId)) o.kind = 'token';
  return s;
}

/** The computer plays its first turn; the answers it gave are recorded by prompt. */
function play(s: GameState): { s: GameState; asked: { prompt: string; answer: unknown }[] } {
  const asked: { prompt: string; answer: unknown }[] = [];
  for (let n = 0; n < 200 && s.pending && s.turn.number === 1 && !s.result; n++) {
    const d = s.pending;
    if (d.player === 'p1') {
      const a = chooseAction(viewFor(s, 'p1'), d, 'seed');
      if (a.type === 'answer') asked.push({ prompt: (d as { prompt?: string }).prompt ?? '', answer: a.answer });
      if (a.type === 'cast') asked.push({ prompt: 'cast', answer: `${s.defs[s.objects[a.card]!.defId]!.name}${a.method ? ` (${a.method})` : ''}` });
      s = act(s, a);
    } else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
    else if (d.kind === 'declareBlockers') s = act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareBlockers', blocks: [] } });
    else s = act(s, chooseAction(viewFor(s, 'p2'), d, 'seed'));
  }
  return { s, asked };
}
const on = (s: GameState, who: string, name: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === who && s.defs[s.objects[id]!.defId]!.name === name);
const counters = (s: GameState, id: string): Record<string, number> => (s.objects[id] as { counters?: Record<string, number> }).counters ?? {};
const lands = (n: number, name: string): string[] => Array<string>(n).fill(name);

describe('a repeatable extra cost paid in mana is paid as often as the mana allows', () => {
  it('Everflowing Chalice with six lands gets three charge counters', () => {
    const { s } = play(sc({ battlefield: lands(6, 'Island'), hand: ['Everflowing Chalice'] }, { battlefield: ['Plains'] }));
    const [chalice] = on(s, 'p1', 'Everflowing Chalice');
    expect(chalice).toBeDefined();
    expect(counters(s, chalice!)['charge']).toBe(3);
  });

  it('Joraga Warcaller with six Forests is kicked twice', () => {
    const { s } = play(sc({ battlefield: lands(6, 'Forest'), hand: ['Joraga Warcaller'] }, { battlefield: ['Plains'] }));
    const [elf] = on(s, 'p1', 'Joraga Warcaller');
    expect(counters(s, elf!)['+1/+1']).toBe(2);
  });

  it('Ultramarines Honour Guard with eight Plains brings two copies', () => {
    const { s } = play(sc({ battlefield: lands(8, 'Plains'), hand: ['Ultramarines Honour Guard'] }, { battlefield: ['Plains'] }));
    expect(on(s, 'p1', 'Ultramarines Honour Guard').length).toBe(3);
  });
});

describe('overload', () => {
  it('Cyclonic Rift with seven Islands returns all three of the opponent\'s creatures', () => {
    const { s, asked } = play(sc({ battlefield: lands(7, 'Island'), hand: ['Cyclonic Rift'] }, { battlefield: ['Hill Giant', 'Grizzly Bears', 'Serra Angel'] }));
    expect(asked).toContainEqual({ prompt: 'cast', answer: 'Cyclonic Rift (overload)' });
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2').length).toBe(0);
  });

  it('Cyclonic Rift against a single creature is cast for its normal cost', () => {
    const { s, asked } = play(sc({ battlefield: lands(7, 'Island'), hand: ['Cyclonic Rift'] }, { battlefield: ['Serra Angel'] }));
    expect(asked).toContainEqual({ prompt: 'cast', answer: 'Cyclonic Rift' });
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && s.objects[id]!.tapped).length).toBe(2);
  });

  it('Vandalblast with five Mountains destroys all three of the opponent\'s artifacts', () => {
    const { s, asked } = play(sc({ battlefield: lands(5, 'Mountain'), hand: ['Vandalblast'] }, { battlefield: ['Sol Ring', 'Mind Stone', 'Millstone'] }));
    expect(asked).toContainEqual({ prompt: 'cast', answer: 'Vandalblast (overload)' });
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2').length).toBe(0);
  });
});

describe('an optional extra cost that sacrifices a permanent', () => {
  it('Torch the Tower kills Grizzly Bears without sacrificing Sol Ring', () => {
    const { s } = play(sc({ battlefield: [...lands(3, 'Mountain'), 'Sol Ring'], hand: ['Torch the Tower'] }, { battlefield: ['Grizzly Bears'] }));
    expect(on(s, 'p2', 'Grizzly Bears').length).toBe(0);
    expect(on(s, 'p1', 'Sol Ring').length).toBe(1);
  });

  it('Torch the Tower is bargained with a Treasure', () => {
    const { s, asked } = play(sc({ battlefield: [...lands(3, 'Mountain'), 'Treasure'], hand: ['Torch the Tower'] }, { battlefield: ['Hill Giant'] }));
    expect(asked.find((x) => /^Pay the bargain cost/.test(x.prompt))?.answer).toEqual({ kind: 'yesNo', yes: true });
    expect(on(s, 'p2', 'Hill Giant').length).toBe(0);
  });

  it('Light \'Em Up kills Grizzly Bears without sacrificing Serra Angel for a copy', () => {
    const { s, asked } = play(sc({ battlefield: [...lands(2, 'Mountain'), 'Serra Angel'], hand: ['Light \'Em Up'] }, { battlefield: ['Grizzly Bears'] }));
    expect(asked.find((x) => /^Pay the casualty cost/.test(x.prompt))?.answer).toEqual({ kind: 'yesNo', yes: false });
    expect(on(s, 'p1', 'Serra Angel').length).toBe(1);
    expect(on(s, 'p2', 'Grizzly Bears').length).toBe(0);
  });
});
