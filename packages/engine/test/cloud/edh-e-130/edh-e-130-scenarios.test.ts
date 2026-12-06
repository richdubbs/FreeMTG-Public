/**
 * Commander group E, round edh-e-130: played scenarios with synthetic cards (invented names, design 6.10), compiled by the default compiler. Alice (p1) is the active
 * player of turn 1; the checks run in her upkeep of turn 3. CR cites are from memory of the Comprehensive Rules (unverified).
 *
 *   CR 113.6m, 603.4, 608.2c, 109.2   "At the beginning of your upkeep, if ~ is in your graveyard, you may exile a black creature card other than ~ from your graveyard. If you do, return ~ to the battlefield." (Ichorid)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, advanceTo, answer, find, findAll, scenario, put, pass } from '../../m3/scenario';

function card(name: string, type: string, text: string, colors: string[], pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors, keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

/** Alice's graveyard (bottom first); her upkeep trigger resolves, answering "yes" and choosing the first card offered. */
function upkeep(defs: CardDef[], gy: string[]): GameState {
  const s0 = scenario([], { defs, p1: {} } as never);
  const ids = gy.map((n) => put(s0, 'p1', 'graveyard', n));
  s0.zones.graveyard['p1'] = ids;
  let s = advanceTo(s0, 3, 'upkeep');
  for (let guard = 0; guard < 40 && (s.pending?.kind !== 'priority' || s.zones.stack.length > 0); guard++) {
    const p = s.pending!;
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [(p as unknown as { options: string[] }).options[0]!] } as never);
    else s = pass(s);
  }
  return s;
}
const inZone = (s: GameState, name: string, zone: 'battlefield' | 'graveyard' | 'exile'): number => findAll(s, name, zone, 'p1').length;

describe('CR 113.6m, 608.2c: "you may exile a black creature card other than ~ from your graveyard. If you do, return ~ to the battlefield."', () => {
  const GHOUL = card('Test Grave Ghoul', 'Creature — Horror', 'At the beginning of your upkeep, if ~ is in your graveyard, you may exile a black creature card other than ~ from your graveyard. If you do, return ~ to the battlefield.', ['B'], ['3', '1']);
  const BLACK = card('Test Black Bear', 'Creature — Bear', '', ['B'], ['2', '2']);
  const GREEN = card('Test Green Bear', 'Creature — Bear', '', ['G'], ['2', '2']);
  const defs = [GHOUL, BLACK, GREEN];
  it('is automated', () => expect(full(GHOUL)).toBe(true));
  it('a black creature card besides it: that card is exiled and Ghoul returns', () => {
    const s = upkeep(defs, ['Test Grave Ghoul', 'Test Black Bear']);
    expect(inZone(s, 'Test Black Bear', 'exile')).toBe(1);
    expect(inZone(s, 'Test Grave Ghoul', 'battlefield')).toBe(1);
  });
  it('only itself and a green creature card: nothing can be exiled, so it stays', () => {
    const s = upkeep(defs, ['Test Grave Ghoul', 'Test Green Bear']);
    expect(inZone(s, 'Test Grave Ghoul', 'graveyard')).toBe(1);
    expect(inZone(s, 'Test Green Bear', 'graveyard')).toBe(1);
  });
  it('alone in the graveyard: it cannot exile itself, so it stays', () => {
    expect(inZone(upkeep(defs, ['Test Grave Ghoul']), 'Test Grave Ghoul', 'graveyard')).toBe(1);
  });
});

describe('CR 701.20e, 401.4, 608.2c: "You look at the top four cards of your library, then put one of those cards into your hand and the rest on the bottom of your library in a random order." (after a sentence that names other cards)', () => {
  const FUTURE = card('Test Foresight', 'Sorcery', 'Target player shuffles up to four target cards from their graveyard into their library. You look at the top four cards of your library, then put one of those cards into your hand and the rest on the bottom of your library in a random order.', []);
  const OLD = card('Test Old Relic', 'Artifact', '', []);
  const defs = [FUTURE, OLD];
  const play = (): GameState => {
    let s = scenario([], { defs, p1: { hand: ['Test Foresight'], graveyard: ['Test Old Relic', 'Test Old Relic'] } } as never);
    s = advanceTo(s, 1, 'main1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Foresight', 'hand', 'p1') } as never);
    for (let guard = 0; guard < 40 && (s.pending?.kind !== 'priority' || s.zones.stack.length > 0 || guard < 1); guard++) {
      const p = s.pending!;
      if (p.kind === 'chooseTargets') {
        const wantsPlayer = JSON.stringify(p).includes('"player"') && !JSON.stringify(p).includes('graveyard');
        const gy = s.zones.graveyard['p1']!.map((id) => ({ kind: 'object', id }));
        s = answer(s, { kind: 'chooseTargets', targets: wantsPlayer ? [{ kind: 'player', id: 'p1' }] : gy } as never);
      } else if (p.kind === 'chooseObjects') { s = answer(s, { kind: 'chooseObjects', ids: [(p as unknown as { options: string[] }).options[0]!] } as never); }
      else s = pass(s);
    }
    return s;
  };
  it('is automated', () => expect(full(FUTURE)).toBe(true));
  it('the graveyard cards are shuffled in, then exactly one of the top four goes to hand and the library keeps the other three', () => {
    const before = scenario([], { defs, p1: { hand: ['Test Foresight'], graveyard: ['Test Old Relic', 'Test Old Relic'] } } as never);
    const lib0 = before.zones.library['p1']!.length;
    const s = play();
    expect(findAll(s, 'Test Old Relic', 'graveyard', 'p1').length).toBe(0);
    expect(s.zones.hand['p1']!.length).toBe(1);
    expect(s.zones.library['p1']!.length).toBe(lib0 + 2 - 1);
  });
});
