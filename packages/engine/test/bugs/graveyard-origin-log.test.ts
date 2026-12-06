/**
 * CR 400.3, 404.1, 110.2a: a card that leaves a graveyard for the battlefield, a hand or exile says in the log whose graveyard it left, and a reanimated card
 * that enters under another player's control than its owner says under whose (Reanimate on the opponent's creature, Raise Dead, Coffin Purge, Bloodghast's
 * landfall return), so a player can follow what came back and from where. Real Oracle wordings, costs set to {0}.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const D = [
  card('Reanimate', 'Sorcery', 'Put target creature card from a graveyard onto the battlefield under your control. You lose life equal to its mana value.'),
  card('Raise Dead', 'Sorcery', 'Return target creature card from your graveyard to your hand.'),
  card('Coffin Purge', 'Instant', 'Exile target card from a graveyard.\nFlashback {B} (You may cast this card from your graveyard for its flashback cost. Then exile it.)'),
  card('Bloodghast', 'Creature — Vampire Spirit', "Bloodghast can't block.\nBloodghast has haste as long as an opponent has 10 or less life.\nLandfall — Whenever a land you control enters, you may return Bloodghast from your graveyard to the battlefield.", ['2', '1']),
  card('Serra Angel', 'Creature — Angel', 'Flying\nVigilance', ['4', '4']),
  card('Grizzly Bears', 'Creature — Bear', '', ['2', '2']),
];

/** Alice plays `play` (a spell or a land) with the target `tgt`, answers yes to a yes/no; the new log lines as each player sees them. */
function run(p1: Record<string, string[]>, p2: Record<string, string[]>, play: string, tgt?: (s: GameState) => unknown): { p1: string[]; p2: string[] } {
  let s: GameState = scenario(['Swamp'], { p1, p2, defs: D });
  const at = s.log.length;
  s = act(s, { type: play === 'Swamp' ? 'playLand' : 'cast', player: 'p1', card: find(s, play, 'hand', 'p1') } as never);
  for (let i = 0; i < 20 && s.pending && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); i++) {
    const p = s.pending;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [tgt!(s)] } as DecisionAnswer);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true } as DecisionAnswer);
    else s = pass(s);
  }
  const lines = (v: 'p1' | 'p2'): string[] => viewFor(s, v).log.slice(at).map((l) => l.text);
  return { p1: lines('p1'), p2: lines('p2') };
}
const inYard = (n: string, o: 'p1' | 'p2') => (s: GameState) => ({ kind: 'object', id: find(s, n, 'graveyard', o) });
const both = (r: { p1: string[]; p2: string[] }, line: string): void => {
  expect(r.p1).toContain(line);
  expect(r.p2).toContain(line);
};

describe('a card leaving a graveyard says whose graveyard in the log', () => {
  it("Reanimate on the opponent's creature: from whose graveyard, and under whose control", () => {
    const r = run({ hand: ['Reanimate'] }, { graveyard: ['Serra Angel'] }, 'Reanimate', inYard('Serra Angel', 'p2'));
    both(r, "Reanimate resolves: Serra Angel is put onto the battlefield from Bob's graveyard under Alice's control.");
  });
  it('Reanimate on an own creature: from whose graveyard, no control words', () => {
    const r = run({ hand: ['Reanimate'], graveyard: ['Serra Angel'] }, {}, 'Reanimate', inYard('Serra Angel', 'p1'));
    both(r, "Reanimate resolves: Serra Angel is put onto the battlefield from Alice's graveyard.");
  });
  it('Raise Dead: back to the hand from the graveyard', () => {
    const r = run({ hand: ['Raise Dead'], graveyard: ['Grizzly Bears'] }, {}, 'Raise Dead', inYard('Grizzly Bears', 'p1'));
    both(r, "Raise Dead resolves: Grizzly Bears is put into its owner's hand from Alice's graveyard.");
  });
  it("Coffin Purge: graveyard hate names whose graveyard lost the card", () => {
    const r = run({ hand: ['Coffin Purge'] }, { graveyard: ['Serra Angel'] }, 'Coffin Purge', inYard('Serra Angel', 'p2'));
    both(r, "Coffin Purge resolves: Serra Angel is put into exile from Bob's graveyard.");
  });
  it("Bloodghast's landfall return", () => {
    const r = run({ hand: ['Swamp'], graveyard: ['Bloodghast'] }, {}, 'Swamp');
    both(r, "Bloodghast is put onto the battlefield from Alice's graveyard.");
  });
});
