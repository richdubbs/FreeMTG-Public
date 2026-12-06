/**
 * Small log leftovers, with real Oracle text:
 *  - a land that enters tapped: "Alice plays Spikefield Cave." comes before "Spikefield Cave enters tapped." (CR 305.1, 614.1c)
 *  - Spark Double's entering counter names the card itself, not only the creature it copies (CR 707.2, 707.9e, 122.6)
 *  - "Whenever a creature you control attacks" (Hellrider): each trigger put on the stack says which attacker it is for and whom it attacks (CR 508.1, 603.2, 603.3)
 *  - Lim-Dûl's Vault: the caster, who looked at and arranged the last five cards, reads their names as they are put on top; the opponent does not (CR 400.2, 401.4)
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { act, answer, find, legal, pass, scenario } from '../m3/scenario';
import { cast, resolveAll } from '../m5/cr-examples/helpers';
import { cast as castVault, card, resolveAll as resolveVault, scenario as vaultScenario } from '../cloud/r4-cost/support';

const lines = (s: GameState, v: 'p1' | 'p2', at: number): string[] => viewFor(s, v).log.slice(at).map((l) => l.text);
const SPIKEFIELD = compileCard({
  name: 'Spikefield Hazard // Spikefield Cave', layout: 'modal_dfc', type_line: 'Instant // Land', keywords: [], colors: [],
  card_faces: [
    { name: 'Spikefield Hazard', mana_cost: '{R}', type_line: 'Instant', oracle_text: 'Spikefield Hazard deals 1 damage to any target. If a permanent dealt damage this way would die this turn, exile it instead.', colors: ['R'] },
    { name: 'Spikefield Cave', mana_cost: '', type_line: 'Land', oracle_text: 'This land enters tapped.\n{T}: Add {R}.', colors: [] },
  ],
} as unknown as OracleCard) as CardDef;

describe('log leftovers', () => {
  it('Spikefield Cave: the play is told before it enters tapped', () => {
    let s = scenario([], { p1: { hand: ['Spikefield Hazard // Spikefield Cave'] }, defs: [SPIKEFIELD] });
    for (let i = 0; i < 20 && s.turn.step !== 'main1'; i++) s = pass(s);
    const at = s.log.length;
    const play = legal(s, 'p1').find((a) => a.action.type === 'playLand')!;
    s = act(s, play.action);
    for (const v of ['p1', 'p2'] as const) expect(lines(s, v, at)).toEqual(['Alice plays Spikefield Cave.', 'Spikefield Cave enters tapped.']);
  });

  it("Spark Double: the counter line names Spark Double, so it is told apart from the creature it copies", () => {
    let s = scenario(['Spark Double', 'Island', 'Grizzly Bears'], { p1: { hand: ['Spark Double'], battlefield: ['Grizzly Bears', 'Island', 'Island', 'Island', 'Island'] } });
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    const at = s.log.length;
    s = cast(s, 'Spark Double', []);
    s = resolveAll(s, [{ kind: 'chooseObjects', ids: [bears] }]);
    const p2 = lines(s, 'p2', at);
    expect(p2).toContain('Spark Double enters as a copy of Grizzly Bears.');
    expect(p2).toContain('Spark Double (a copy of Grizzly Bears) enters with 1 +1/+1 counter on it.');
    expect(p2).not.toContain('Grizzly Bears enters with 1 +1/+1 counter on it.');
  });

  it("Hellrider: each attack trigger on the stack says which attacker it is for and whom it attacks; its own attack trigger says nothing more", () => {
    let s = scenario(['Hellrider', 'Grizzly Bears'], { p1: { battlefield: ['Hellrider', 'Grizzly Bears'] } });
    for (let i = 0; i < 60 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
    const at = s.log.length;
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Hellrider', 'battlefield', 'p1'), defender: 'p2' }, { attacker: find(s, 'Grizzly Bears', 'battlefield', 'p1'), defender: 'p2' }] } as DecisionAnswer);
    for (let i = 0; i < 8 && s.pending?.kind !== 'priority'; i++) s = answer(s, { kind: s.pending!.kind, auto: true } as DecisionAnswer);
    const p2 = lines(s, 'p2', at);
    expect(p2).toContain("Alice puts Hellrider's triggered ability on the stack for Grizzly Bears attacking Bob.");
    expect(p2).toContain("Alice puts Hellrider's triggered ability on the stack.");
  });

  it("Lim-Dûl's Vault: the caster reads the names of the cards she arranged on top; the opponent reads \"A card\"", () => {
    const VAULT = card("Lim-Dûl's Vault", 'Instant', 'Look at the top five cards of your library. As many times as you choose, you may pay 1 life, put those cards on the bottom of your library in any order, then look at the top five cards of your library. Then shuffle and put the last cards you looked at this way on top in any order.', '{0}');
    const LIB = 'ABCDEFGHIJ'.split('').map((c) => `Test Card ${c}`);
    let s = vaultScenario([], { defs: [VAULT, ...LIB.map((n) => card(n, 'Sorcery', '', '{0}'))], p1: { hand: ["Lim-Dûl's Vault"], library: LIB } });
    const at = s.log.length;
    s = resolveVault(castVault(s, "Lim-Dûl's Vault"), { yes: [false] });
    const top = lines(s, 'p1', at).filter((t) => / on top of (its owner's|Alice's) library\.$/.test(t));
    expect(top).toHaveLength(5);
    expect(top.filter((t) => t.startsWith('A card'))).toEqual([]);
    expect(new Set(top.map((t) => t.replace(" is put on top of its owner's library.", '')))).toEqual(new Set(LIB.slice(0, 5)));
    expect(lines(s, 'p2', at).filter((t) => t.endsWith("on top of Alice's library."))).toEqual(Array(5).fill("A card is put on top of Alice's library."));
  });
});
