/**
 * Commander group E, round edh-e-146: played scenarios with synthetic cards (invented names, design 6.10), compiled by the default compiler. CR cites are from memory of the
 * Comprehensive Rules (checked against the 2026-09-25 text where the round's record says so).
 *
 *   CR 608.2b, 115   a move whose destination owner is a target player who is an illegal target as the spell resolves does nothing (Witness the Future ruling 2021-11-19)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, advanceTo, answer, find, findAll, scenario, pass } from '../../m3/scenario';

function card(name: string, type: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

describe('CR 608.2b, 115: "Target player shuffles up to N target cards from their graveyard into their library." with the player illegal as it resolves', () => {
  const SPELL = card('Test Foresight', 'Sorcery', 'Target player shuffles up to four target cards from their graveyard into their library.');
  const SHIELD = card('Test Ward Charm', 'Instant', 'You gain hexproof until end of turn.');
  const RELIC = card('Test Old Relic', 'Artifact', '');
  const defs = [SPELL, SHIELD, RELIC];
  /** p1 casts the spell at `victim` (their graveyard: two relics); `ward` = the victim answers with hexproof on themselves. */
  const play = (victim: 'p1' | 'p2', ward: boolean): GameState => {
    let s = scenario([], { defs, p1: { hand: ['Test Foresight'], graveyard: ['Test Old Relic'] }, p2: { hand: ['Test Ward Charm'], graveyard: ['Test Old Relic', 'Test Old Relic'] } } as never);
    s = advanceTo(s, 1, 'main1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Foresight', 'hand', 'p1') } as never);
    let warded = false;
    for (let guard = 0; guard < 60 && (s.pending?.kind !== 'priority' || s.zones.stack.length > 0 || guard < 1); guard++) {
      const p = s.pending!;
      if (p.kind === 'chooseTargets') {
        const wantsPlayer = JSON.stringify(p).includes('"player"') && !JSON.stringify(p).includes('graveyard');
        const gy = s.zones.graveyard[victim]!.map((id) => ({ kind: 'object', id }));
        s = answer(s, { kind: 'chooseTargets', targets: wantsPlayer ? [{ kind: 'player', id: victim }] : gy } as never);
      } else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [(p as unknown as { options: string[] }).options[0]!] } as never);
      else if (p.kind === 'priority' && ward && !warded && p.player === victim && s.zones.stack.length > 0) {
        warded = true;
        s = act(s, { type: 'cast', player: victim, card: find(s, 'Test Ward Charm', 'hand', victim) } as never);
      } else s = pass(s);
    }
    return s;
  };
  it('is automated', () => expect(full(SPELL)).toBe(true));
  it('the player stays a legal target: the cards are shuffled into their library', () => {
    const s = play('p2', false);
    expect(findAll(s, 'Test Old Relic', 'graveyard', 'p2').length).toBe(0);
    expect(findAll(s, 'Test Old Relic', 'library', 'p2').length).toBe(2);
  });
  it('hexproof granted to the player in response: they are an illegal target, so nothing moves and the targeted cards stay in the graveyard', () => {
    const s = play('p2', true);
    expect(findAll(s, 'Test Old Relic', 'graveyard', 'p2').length).toBe(2);
    expect(findAll(s, 'Test Old Relic', 'library', 'p2').length).toBe(0);
  });
  it('a caster who targets themselves can still shuffle (hexproof does not stop its controller)', () => {
    const s = play('p1', false);
    expect(findAll(s, 'Test Old Relic', 'library', 'p1').length).toBe(1);
  });
});
