/**
 * The bot's vote for words counts what it would really lose (CR 701.38a-b, src/votes.ts): a discard or a sacrifice for each vote costs a player nothing
 * when they have no card in hand or no creature, and "for each time vote, take an extra turn" / "for each money vote, choose a permanent owned by the voter
 * and gain control of it" are valued, so an opponent's bot with nothing to give away votes money instead of handing the caster an extra turn.
 * Real Oracle wordings (Capital Punishment, Expropriate), paid with white mana in this test.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type Action, type CardDef, type GameState, type OracleCard, type PlayerId } from '@openmtg/engine';
import { act, answer, drive, find, mpScenario, pass } from '../../engine/test/m12/rules/helpers';
import { chooseAction } from '../src/index';

const sorcery = (name: string, cost: string, text: string): CardDef =>
  compileCard({ name, layout: 'normal', type_line: 'Sorcery', mana_cost: cost, oracle_text: text, colors: [] } as unknown as OracleCard);

const CAPITAL = sorcery('Capital Punishment', '{4}{W}{W}', "Council's dilemma — Starting with you, each player votes for death or taxes. Each opponent sacrifices a creature of their choice for each death vote and discards a card for each taxes vote.");
const EXPROPRIATE = sorcery('Expropriate', '{7}{W}{W}', "Council's dilemma — Starting with you, each player votes for time or money. For each time vote, take an extra turn after this one. For each money vote, choose a permanent owned by the voter and gain control of it. Exile Expropriate.");

const ai = (s: GameState): Action => chooseAction(viewFor(s, s.pending!.player), s.pending!, 'vote-losses');

function votes(s0: GameState, name: string): Record<string, string> {
  let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') }));
  for (let i = 0; i < 8 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
  const out: Record<string, string> = {};
  while (s.pending?.kind === 'chooseOption' && s.pending.rules?.includes('CR 701.38a')) {
    const voter = s.pending.player;
    const ids = ((ai(s) as Extract<Action, { type: 'answer' }>).answer as { ids: string[] }).ids;
    out[voter] = ids.join('+');
    s = answer(s, { kind: 'chooseOption', ids });
  }
  return out;
}

const game = (spell: string, zones: Partial<Record<PlayerId, { battlefield?: string[]; hand?: string[] }>>, players = 2): GameState => mpScenario({
  players, defs: [CAPITAL, EXPROPRIATE], cards: ['Plains', 'Craw Wurm', 'Serra Angel', 'Hill Giant'], ...(players === 2 ? { options: { multiplayer: undefined } } : {}),
  zones: Object.fromEntries((['p1', 'p2', 'p3', 'p4'] as const).slice(0, players).map((p) => [p, {
    hand: p === 'p1' ? [spell] : (zones[p]?.hand ?? []),
    battlefield: [...(p === 'p1' ? Array<string>(9).fill('Plains') : []), ...(zones[p]?.battlefield ?? [])],
  }])),
});

describe('Capital Punishment: a vote for what costs the voter nothing', () => {
  it('an opponent with no creature but cards in hand votes death; one with a creature and an empty hand votes taxes', () => {
    expect(votes(game('Capital Punishment', { p2: { hand: ['Hill Giant', 'Hill Giant'] } }), 'Capital Punishment')).toEqual({ p1: 'taxes', p2: 'death' });
    expect(votes(game('Capital Punishment', { p2: { battlefield: ['Serra Angel'] } }), 'Capital Punishment')).toEqual({ p1: 'death', p2: 'taxes' });
  });
});

describe('Expropriate: time or money', () => {
  it('the caster takes time; an opponent who owns nothing votes money; one with a big creature keeps it and votes time', () => {
    expect(votes(game('Expropriate', { p2: { battlefield: ['Craw Wurm'] }, p4: { battlefield: ['Serra Angel'] } }, 4), 'Expropriate'))
      .toEqual({ p1: 'time', p2: 'time', p3: 'money', p4: 'time' });
    expect(votes(game('Expropriate', {}), 'Expropriate')).toEqual({ p1: 'time', p2: 'money' });
  });
});
