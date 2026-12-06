/**
 * Token spells against a seen sweeper: the bot clearly ahead on the battlefield, with an opponent who has already cast Wrath of God and still holds
 * cards, makes one batch of tokens a turn instead of casting every token spell in its hand (a creature card already waits in that spot); with no
 * sweeper risk, or when behind, it still casts them all.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { scenario } from '../../engine/test/m3/scenario';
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
/** The bot (p1) plays its turn; p2 passes and never attacks or blocks. */
function play(s: GameState, upTo = 2): GameState {
  for (let n = 0; n < 600 && !s.result && s.pending && s.turn.number < upTo; n++) {
    const d = s.pending;
    const v = viewFor(s, d.player);
    const a = d.player === 'p1' ? chooseAction(v, v.pending!, 'k' + n)
      : d.kind === 'declareAttackers' ? { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } }
      : d.kind === 'declareBlockers' ? { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'declareBlockers', blocks: [] } }
      : d.kind === 'priority' ? { type: 'pass', player: 'p2' } : chooseAction(v, v.pending!, 'k' + n);
    const r = applyAction(s, a as never);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}

const L = (n: number, l = 'Plains'): string[] => Array(n).fill(l) as string[];
const ALL = ['Plains', 'Mountain', 'Forest', 'Wrath of God', 'Grizzly Bears', 'Llanowar Elves', 'Serra Angel', 'Craw Wurm', 'Dragon Fodder', 'Hordeling Outburst', 'Spectral Procession', 'Battle Screech', 'Savannah Lions'];
const casts = (s: GameState): string[] => s.log.flatMap((l) => /^Alice casts (.+?)( targeting .+)?( from their graveyard with flashback)?\.$/.exec(l.text)?.[1] ?? []);
const MINE = [...L(5), ...L(4, 'Mountain'), 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'];
const TOKEN_HAND = ['Dragon Fodder', 'Hordeling Outburst', 'Spectral Procession'];

describe('ahead against a seen sweeper, the bot makes one batch of tokens a turn', () => {
  it('Wrath of God in the opponent\'s graveyard, two cards in their hand: one token spell, not three', () => {
    const s = play(sc(ALL, { p1: { hand: TOKEN_HAND, battlefield: MINE }, p2: { hand: ['Plains', 'Plains'], graveyard: ['Wrath of God'], battlefield: [...L(4), 'Llanowar Elves'] } }));
    expect(casts(s)).toHaveLength(1);
  }, 60000);
  it('Battle Screech: the flashback waits once the first two Birds are out', () => {
    const s = play(sc(ALL, { p1: { hand: ['Battle Screech'], battlefield: [...L(8), 'Savannah Lions', 'Savannah Lions'] }, p2: { hand: ['Plains', 'Plains'], graveyard: ['Wrath of God'], battlefield: [...L(4), 'Llanowar Elves'] } }));
    expect(casts(s)).toEqual(['Battle Screech']);
  }, 60000);
});

describe('no sweeper risk, or behind: the bot casts its token spells', () => {
  it('a green opponent with an empty hand: all three', () => {
    const s = play(sc(ALL, { p1: { hand: TOKEN_HAND, battlefield: MINE }, p2: { battlefield: [...L(4, 'Forest'), 'Llanowar Elves'] } }));
    expect(casts(s)).toHaveLength(3);
  }, 60000);
  it('behind on the battlefield (Serra Angel and Craw Wurm), Wrath in their graveyard: all three', () => {
    const s = play(sc(ALL, { p1: { hand: TOKEN_HAND, battlefield: MINE }, p2: { hand: L(3), graveyard: ['Wrath of God'], battlefield: [...L(4), 'Serra Angel', 'Craw Wurm'] } }));
    expect(casts(s)).toHaveLength(3);
  }, 60000);
});
