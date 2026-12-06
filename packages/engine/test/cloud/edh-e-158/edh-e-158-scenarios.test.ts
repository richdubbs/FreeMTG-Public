/**
 * edh-e-158 (Commander group E, groups graveyard/copy/tokens/dice-random/modes-counterspell): the round's readings played through the engine with synthetic cards compiled by
 * the game's default compiler (invented names and wordings, design 6.10). Each test is named after the rule it checks, with its negative case. CR cites were checked against the
 * real text of the 2026-09-25 rules.
 *
 *   CR 705.1, 705.2, 608.2c   "Flip a coin. If it comes up heads, X. If it comes up tails, Y." (an uncalled coin: nobody wins or loses it)
 *   CR 510.1, 611.2a, 608.2d  "You may have it assign no combat damage this turn. If you do, X."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { answer, pass, scenario } from '../../m3/scenario';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';
import { cast, resolveAll, stackNames, target } from '../../m5/cr-examples/helpers';
import { find } from '../../m3/scenario';

function mk(name: string, type: string, text: string, p?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(p ? { power: p[0], toughness: p[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const life = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;

const BOLT = mk('Test Bolt', 'Instant', 'Test Bolt deals 3 damage to target player.');
const ODDS = mk('Test Odds', 'Instant', 'Flip a coin. If it comes up heads, counter target instant or sorcery spell. If it comes up tails, copy that spell and you may choose new targets for the copy.');
const LUCK = mk('Test Luck', 'Sorcery', 'Flip a coin. If it comes up heads, you gain 3 life. If it comes up tails, you lose 2 life.');
const ONLYTAILS = mk('Test Tails', 'Sorcery', 'Flip a coin. If it comes up tails, you lose 2 life.');
const PENNY = mk('Test Two-Faced Penny', 'Artifact', 'The first time you flip one or more coins each turn, those coins come up heads and you win those flips.');
const DEFS = [BOLT, ODDS, LUCK, ONLYTAILS, PENNY];

describe('the synthetic coin cards are automated', () => {
  it('plays fully', () => {
    for (const d of DEFS) expect(full(d), `${d.name}: ${JSON.stringify(d.automation)}`).toBe(true);
  });
  it('fail closed: a result sentence beside a called flip, with an "otherwise", or with no flip before it stays manual', () => {
    expect(full(mk('Test A', 'Sorcery', 'Flip a coin. If it comes up heads, draw a card. If you lose the flip, discard a card.'))).toBe(false);
    expect(full(mk('Test B', 'Sorcery', 'If it comes up heads, draw a card.'))).toBe(false);
    expect(full(mk('Test C', 'Sorcery', 'Draw a card. If it comes up heads, draw a card.'))).toBe(false);
    expect(full(mk('Test D', 'Sorcery', 'Flip a coin. If it comes up heads, draw a card. If it comes up heads, discard a card.'))).toBe(false);
  });
});

describe('CR 705.1, 705.2, 608.2c: an uncalled coin runs the branch of its side only', () => {
  function play(card: string, seed: string): GameState {
    const s0 = scenario([], { defs: DEFS, seed, p1: { hand: [card] } });
    return resolveAll(cast(s0, card));
  }
  it('Test Luck: heads gains 3, tails loses 2, never both and never a call; both sides come up over some seeds', () => {
    const seen = new Set<string>();
    for (let k = 0; k < 40 && seen.size < 2; k++) {
      const s0 = scenario([], { defs: DEFS, seed: `coin-${k}`, p1: { hand: ['Test Luck'] } });
      const s = resolveAll(cast(s0, 'Test Luck'));
      expect(s.pending?.kind, 'no call is asked for an uncalled coin').toBe('priority');
      const d = life(s, 'p1') - life(s0, 'p1');
      expect([3, -2]).toContain(d);
      seen.add(d === 3 ? 'heads' : 'tails');
    }
    expect([...seen].sort()).toEqual(['heads', 'tails']);
  });
  it('Test Tails (negative): a lone tails branch does nothing when the coin lands heads', () => {
    const deltas = new Set<number>();
    for (let k = 0; k < 40 && deltas.size < 2; k++) {
      const s0 = scenario([], { defs: DEFS, seed: `coin-${k}`, p1: { hand: ['Test Tails'] } });
      deltas.add(life(resolveAll(cast(s0, 'Test Tails')), 'p1') - life(s0, 'p1'));
    }
    expect([...deltas].sort()).toEqual([-2, 0]);
  });
  it('unused card guard: play() helper is deterministic for one seed', () => {
    expect(life(play('Test Luck', 'coin-3'), 'p1')).toBe(life(play('Test Luck', 'coin-3'), 'p1'));
  });
});

describe('CR 705.1, 707.10, 701.6a: "Flip a coin. If it comes up heads, counter target instant or sorcery spell. If it comes up tails, copy that spell and you may choose new targets for the copy."', () => {
  function run(seed: string): { outcome: 'countered' | 'copied'; s: GameState; before: GameState } {
    let s = scenario([], { defs: DEFS, seed, p1: { hand: ['Test Bolt', 'Test Odds'] } });
    s = cast(s, 'Test Bolt', [target('p2')]);
    const before = s;
    s = cast(s, 'Test Odds', [target(find(s, 'Test Bolt', 'stack'))]);
    expect(stackNames(s)).toEqual(['Test Bolt', 'Test Odds']);
    s = resolveAll(s, [{ kind: 'yesNo', yes: false }]);
    // the copy keeps its targets (the option to choose new ones declined); the original resolves too
    const hit = life(before, 'p2') - life(s, 'p2');
    expect([0, 6]).toContain(hit);
    return { outcome: hit === 0 ? 'countered' : 'copied', s, before };
  }
  it('heads counters the spell (no damage, the spell is in the graveyard); tails copies it (original and copy both deal 3); both sides come up over some seeds', () => {
    const seen = new Map<string, GameState>();
    for (let k = 0; k < 40 && seen.size < 2; k++) {
      const r = run(`odds-${k}`);
      seen.set(r.outcome, r.s);
    }
    expect([...seen.keys()].sort()).toEqual(['copied', 'countered']);
    const bolt = seen.get('countered')!;
    expect(bolt.zones.graveyard['p1']!.some((id) => bolt.objects[id]!.defId === 'Test Bolt')).toBe(true);
    expect(life(bolt, 'p2')).toBe(20);
    expect(life(seen.get('copied')!, 'p2')).toBe(14);
  });
});

describe('CR 510.1, 611.2a, 608.2d: "Whenever enchanted creature attacks and isn\'t blocked, you may have it assign no combat damage this turn. If you do, defending player discards a card at random."', () => {
  const AURA = mk('Test Veil', 'Enchantment — Aura', 'Enchant creature you control\nWhenever enchanted creature attacks and isn\'t blocked, you may have it assign no combat damage this turn. If you do, defending player discards a card at random.');
  const BEAR = mk('Test Bear', 'Creature — Bear', '', ['2', '2']);
  it('is automated', () => expect(full(AURA)).toBe(true));
  function attackUnblocked(yes: boolean): { s: GameState; before: GameState } {
    let s = scenario([], { defs: [AURA, BEAR], p1: { battlefield: ['Test Bear'], hand: ['Test Veil'] }, p2: { hand: ['Plains', 'Plains'] } });
    s = resolveAll(cast(s, 'Test Veil', [target(find(s, 'Test Bear', 'battlefield'))]));
    s = toDeclareAttackers(s);
    s = declareAttackers(s, [[find(s, 'Test Bear', 'battlefield')]]);
    for (let i = 0; i < 60 && !(s.turn.step === 'main2'); i++) {
      if (s.pending?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes });
      else if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (s.pending?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (s.pending as { options: string[] }).options.slice(0, (s.pending as { min: number }).min) });
      else s = pass(s);
    }
    const before = s;
    return { s, before };
  }
  it('yes: the creature deals no damage and the defending player discards a card', () => {
    const { s } = attackUnblocked(true);
    expect(life(s, 'p2')).toBe(20);
    expect(s.zones.hand['p2']!.length).toBe(1 + 0); // one of two discarded (it drew none yet this turn)
  });
  it('no (negative): it deals its damage and nobody discards', () => {
    const { s } = attackUnblocked(false);
    expect(life(s, 'p2')).toBe(18);
    expect(s.zones.hand['p2']!.length).toBe(2);
  });
});

describe('CR 705.2, 614.1a (review): a coin made to come up heads runs the heads branch of an uncalled flip', () => {
  it('with the penny every seed counters the spell (no damage; the coin-flip test above shows both sides without it)', () => {
    for (let k = 0; k < 6; k++) {
      let s = scenario([], { defs: DEFS, seed: `pen-${k}`, p1: { hand: ['Test Bolt', 'Test Odds'], battlefield: ['Test Two-Faced Penny'] } });
      s = cast(s, 'Test Bolt', [target('p2')]);
      s = cast(s, 'Test Odds', [target(find(s, 'Test Bolt', 'stack'))]);
      s = resolveAll(s, [{ kind: 'yesNo', yes: false }]);
      expect(life(s, 'p2'), `seed ${k}`).toBe(20);
    }
  });
});
