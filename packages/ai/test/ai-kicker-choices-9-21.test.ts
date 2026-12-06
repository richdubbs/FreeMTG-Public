/**
 * The computer and spells with a bigger version:
 *  - "Create a token that's a copy of target creature" (Rite of Replication, CR 707.2, 111.10) is cast, aimed at the best creature on either side, and
 *    kicked for five copies when the mana allows (CR 702.33a);
 *  - strive ("costs {2}{G} more for each target beyond the first", CR 601.2f; Consign to Dust, Twinflame) takes only as many targets as the mana pays for,
 *    so the spell is cast instead of being refused at the payment.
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
const lands = (n: number, name: string): string[] => Array<string>(n).fill(name);
const named = (s: GameState, ids: readonly string[]): string[] => ids.map((id) => s.defs[s.objects[id]!.defId]!.name).sort();

describe('a token copy of target creature', () => {
  it('Rite of Replication with nine Islands is kicked: five more Serra Angels', () => {
    const { s, asked } = play(sc({ battlefield: [...lands(9, 'Island'), 'Serra Angel'], hand: ['Rite of Replication'] }, { battlefield: ['Plains'] }));
    expect(asked).toContainEqual({ prompt: 'Pay the kicker cost {5} for Rite of Replication?', answer: { kind: 'yesNo', yes: true } });
    expect(on(s, 'p1', 'Serra Angel')).toHaveLength(6);
  });
  it('Rite of Replication with four Islands copies the Angel once', () => {
    const { s } = play(sc({ battlefield: [...lands(4, 'Island'), 'Serra Angel'], hand: ['Rite of Replication'] }, { battlefield: ['Plains'] }));
    expect(on(s, 'p1', 'Serra Angel')).toHaveLength(2);
  });
  it("the opponent's Serra Angel is copied when the computer has no creature", () => {
    const { s } = play(sc({ battlefield: lands(9, 'Island'), hand: ['Rite of Replication'] }, { battlefield: ['Serra Angel'] }));
    expect(on(s, 'p1', 'Serra Angel')).toHaveLength(5);
    expect(on(s, 'p2', 'Serra Angel')).toHaveLength(1);
  });
});

describe('strive takes the targets its mana pays for', () => {
  it('Consign to Dust with six Forests destroys two of three artifacts and enchantments, not Sol Ring', () => {
    const { s } = play(sc({ battlefield: [...lands(6, 'Forest'), 'Sol Ring'], hand: ['Consign to Dust'] }, { battlefield: ['Ornithopter', 'Glorious Anthem', 'Memnite'] }));
    expect(s.zones.hand['p1']!.map((id) => s.defs[s.objects[id]!.defId]!.name)).not.toContain('Consign to Dust');
    expect(named(s, s.zones.graveyard['p2']!)).toHaveLength(2);
    expect(on(s, 'p1', 'Sol Ring')).toHaveLength(1);
  });
  it('Consign to Dust with three Forests takes one target', () => {
    const { s } = play(sc({ battlefield: lands(3, 'Forest'), hand: ['Consign to Dust'] }, { battlefield: ['Ornithopter', 'Glorious Anthem', 'Memnite'] }));
    expect(named(s, s.zones.graveyard['p2']!)).toHaveLength(1);
  });
  it('Twinflame with three Mountains copies one creature, with five both', () => {
    const three = play(sc({ battlefield: [...lands(3, 'Mountain'), 'Serra Angel', 'Grizzly Bears'], hand: ['Twinflame'] }, { battlefield: ['Plains'] }));
    expect(three.asked.find((a) => a.prompt.startsWith('Choose 0 to any number'))?.answer).toMatchObject({ targets: [{ kind: 'object' }] });
    expect(named(three.s, three.s.zones.graveyard['p1']!)).toContain('Twinflame');
    const five = play(sc({ battlefield: [...lands(5, 'Mountain'), 'Serra Angel', 'Grizzly Bears'], hand: ['Twinflame'] }, { battlefield: ['Plains'] }));
    expect((five.asked.find((a) => a.prompt.startsWith('Choose 0 to any number'))?.answer as { targets: unknown[] }).targets).toHaveLength(2);
  });
});
