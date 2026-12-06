import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type GameState, type OracleCard } from '../../src/index';
import { scenario } from '../m3/scenario';
import { act, answer, card } from '../cloud/r5-cost/support';

const ELECTRODOMINANCE = compileCard({ name: 'Electrodominance', layout: 'normal', mana_cost: '{X}{R}{R}', cmc: 2, type_line: 'Instant', colors: ['R'], keywords: [], oracle_text: 'Electrodominance deals X damage to any target. You may cast a spell with mana value X or less from your hand without paying its mana cost.' } as unknown as OracleCard);
const RITE = compileCard({ name: 'Rite of Replication', layout: 'normal', mana_cost: '{2}{U}{U}', cmc: 4, type_line: 'Sorcery', colors: ['U'], keywords: ['Kicker'], oracle_text: "Kicker {5} (You may pay an additional {5} as you cast this spell.)\nCreate a token that's a copy of target creature. If this spell was kicked, create five of those tokens instead." } as unknown as OracleCard);

/** Electrodominance with X = 4 at Bob, both players pass: the state as it resolves (its "you may cast" choice, if one is asked). */
function resolveElectrodominance(battlefield: string[]): GameState {
  let s = scenario(['Mountain', 'Grizzly Bears'], { defs: [ELECTRODOMINANCE, RITE], p1: { hand: ['Electrodominance', 'Rite of Replication'], battlefield: [...battlefield, ...Array(6).fill('Mountain')] } });
  s = act(s, legalActions(s, 'p1').find((a) => a.kind === 'cast' && a.label.includes('Electrodominance'))!.action);
  s = answer(s, { kind: 'chooseNumber', n: 4 });
  s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
  while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  for (let i = 0; i < 2 && s.pending?.kind === 'priority'; i++) s = act(s, { type: 'pass', player: s.pending.player });
  return s;
}

describe('CR 601.2c, 601.3, 608.2g: "you may cast a spell ... without paying its mana cost" offers only cards that can be cast now', () => {
  it('no creature on the battlefield: Rite of Replication (no legal target) is not offered', () => {
    let s = resolveElectrodominance([]);
    // a choice among cards in a hand is asked even with nothing to choose (the opponent can't tell), and offers none
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', min: 0, max: 0 });
    expect((s.pending as { options: string[] }).options).toEqual([]);
    s = answer(s, { kind: 'chooseObjects', ids: [] });
    expect(s.zones.hand.p1!.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Rite of Replication')).toBe(true);
  });
  it('a creature on the battlefield: Rite of Replication is offered', () => {
    const s = resolveElectrodominance(['Grizzly Bears']);
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', min: 0, max: 1 });
    expect((s.pending as { options: string[] }).options.map((id) => s.defs[s.objects[id]!.defId]!.name)).toEqual(['Rite of Replication']);
  });
  it('several cards may be cast: a spell whose only target is one cast before it is still offered (each is judged as it is cast)', () => {
    const WEALTH = card('Test Wealth', 'Sorcery', 'Target opponent exiles the top two cards of their library. You may cast any number of spells from among them without paying their mana costs.', '{0}');
    const BEAR = card('Test Bear', 'Creature — Bear', '', '{1}{G}', ['2', '2']);
    const SCATTER = card('Test Scatter', 'Instant', 'Counter target creature spell.', '{U}');
    let s = scenario([], { defs: [WEALTH, BEAR, SCATTER], p1: { hand: ['Test Wealth'] }, p2: { library: ['Test Bear', 'Test Scatter'] } });
    s = act(s, legalActions(s, 'p1').find((a) => a.kind === 'cast' && a.label.includes('Test Wealth'))!.action);
    for (let i = 0; i < 6 && s.pending?.kind !== 'chooseObjects'; i++) {
      if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      else if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (s.pending?.kind === 'priority') s = act(s, { type: 'pass', player: s.pending.player });
    }
    expect(s.pending?.kind).toBe('chooseObjects');
    expect((s.pending as { options: string[] }).options.map((id) => s.defs[s.objects[id]!.defId]!.name).sort()).toEqual(['Test Bear', 'Test Scatter']);
  });
});
