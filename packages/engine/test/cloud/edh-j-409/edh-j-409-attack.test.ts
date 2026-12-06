/**
 * Round edh-j-409: "Choose target player and any number of target attacking creatures their opponents control. Those creatures are now attacking that player." (Portal Manipulator), played
 * through the engine with synthetic cards (invented names, design 6.10). CR 506.3, 508.4a, 115.1, 608.2b (cites from memory, unverified).
 */
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { describe, expect, it } from 'vitest';
import { act, answer, find, legal, pass, scenario } from '../../m3/scenario';
import { declareAttackers, declareBlockers, lifeOf, passUntil, toDeclareAttackers, toStep } from '../../m4/helpers';
import { full } from '../cmd3/helpers';

const def = (c: Partial<OracleCard> & { name: string; type_line: string }): CardDef => compileCard({ layout: 'normal', mana_cost: '{0}', colors: [], oracle_text: '', ...c } as OracleCard);
const WARDEN = def({ name: 'Test Portal Warden', type_line: 'Creature — Human Wizard', power: '1', toughness: '1', oracle_text: 'Flash\nWhen ~ enters during the declare attackers step, choose target player and any number of target attacking creatures their opponents control. Those creatures are now attacking that player.' });
const BEAR = def({ name: 'Test Plain Bear', type_line: 'Creature — Bear', power: '2', toughness: '2' });
const WALKER = def({ name: 'Test Loyal Walker', type_line: 'Planeswalker — Test', loyalty: '5' });
const DEFS = [WARDEN, BEAR, WALKER];

/** p1 attacks p2's planeswalker with a bear; p2 has priority in the declare attackers step with the Warden in hand. */
function attackedWalker(): { s: GameState; bear: string; walker: string } {
  const s0 = scenario(['Plains'], { defs: DEFS, p1: { battlefield: ['Test Plain Bear'] }, p2: { hand: ['Test Portal Warden'], battlefield: [{ name: 'Test Loyal Walker', counters: { loyalty: 5 } }, 'Test Plain Bear'] } });
  const bear = s0.zones.battlefield.find((id) => s0.objects[id]!.controller === 'p1' && s0.defs[s0.objects[id]!.defId]!.name === 'Test Plain Bear')!;
  const walker = find(s0, 'Test Loyal Walker', 'battlefield', 'p2');
  const s = declareAttackers(toDeclareAttackers(s0), [[bear, walker]]);
  return { s, bear, walker };
}
const toP2Priority = (s0: GameState): GameState => passUntil(s0, (x) => x.pending?.kind === 'priority' && x.pending.player === 'p2' && x.turn.step === 'declareAttackers', 'p2 priority in the declare attackers step', 10);

/** Cast the Warden at p2's priority and resolve it: the player is chosen first, then the attackers (the candidates of the second decision are returned). */
function warden(s0: GameState, player: string, pick: (candidates: string[]) => string[]): { s: GameState; candidates: string[] } {
  let s = toP2Priority(s0);
  s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Portal Warden', 'hand', 'p2') });
  let candidates: string[] = [];
  for (let i = 0; i < 12 && (s.pending?.kind === 'priority' || s.pending?.kind === 'chooseTargets'); i++) {
    const d = s.pending;
    if (d?.kind === 'chooseTargets') {
      if (d.targetText === 'target player') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: player }] });
      else { candidates = d.objects as string[]; s = answer(s, { kind: 'chooseTargets', targets: pick(candidates).map((id) => ({ kind: 'object' as const, id })) }); }
    } else if (s.zones.stack.length === 0) break;
    else s = pass(s);
  }
  return { s, candidates };
}

describe('Portal Manipulator (CR 506.3, 508.4a): the chosen attackers are now attacking the chosen player', () => {
  it('the card is fully automated', () => {
    expect(full(WARDEN), JSON.stringify(WARDEN.automation)).toBe(true);
  });
  it('an attacker of a planeswalker is attacking the chosen player afterwards (no longer the planeswalker)', () => {
    const { s: s0, bear, walker } = attackedWalker();
    expect(toP2Priority(s0).combat!.attackers.find((a) => a.id === bear)!.defender).toBe(walker);
    const { s, candidates } = warden(s0, 'p2', (c) => c);
    expect(candidates).toEqual([bear]); // p2's own bear is attacking nothing and is not among them
    const a = s.combat!.attackers.find((x) => x.id === bear)!;
    expect(a.defender).toBe('p2');
    expect(a.defendingPlayer).toBe('p2');
    expect(a.atPlaneswalker).toBeUndefined();
  });
  it("its combat damage is dealt to the chosen player, not to the planeswalker it was declared attacking (CR 506.3, 510.1)", () => {
    const { s: s0, walker } = attackedWalker();
    let { s } = warden(s0, 'p2', (c) => c);
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers' || x.turn.step === 'combatDamage', 'blockers or damage', 12);
    if (s.pending?.kind === 'declareBlockers') s = declareBlockers(s, []);
    s = toStep(s, 'endCombat');
    expect(lifeOf(s, 'p2')).toBe(18);
    expect(s.objects[walker]!.counters['loyalty']).toBe(5);
  });
  it('negative: an attacker that is not chosen keeps attacking the planeswalker', () => {
    const { s: s0, bear, walker } = attackedWalker();
    let { s } = warden(s0, 'p2', () => []);
    expect(s.combat!.attackers.find((x) => x.id === bear)!.defender).toBe(walker);
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers' || x.turn.step === 'combatDamage', 'blockers or damage', 12);
    if (s.pending?.kind === 'declareBlockers') s = declareBlockers(s, []);
    s = toStep(s, 'endCombat');
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(s.objects[walker]!.counters['loyalty']).toBe(3);
  });
  it("negative: with p1 chosen, p1's own attacking bear is not a candidate (the chosen player's opponents control the targets)", () => {
    const { s: s0, bear } = attackedWalker();
    const { s, candidates } = warden(s0, 'p1', (c) => c);
    expect(candidates).not.toContain(bear);
    expect(s.combat!.attackers.find((x) => x.id === bear)!.defender).not.toBe('p1');
  });
  it('the Warden has flash: it is castable at p2 priority in the declare attackers step', () => {
    const { s: s0 } = attackedWalker();
    expect(legal(toP2Priority(s0), 'p2', 'cast').some((x) => /Portal Warden/.test(x.label))).toBe(true);
  });
});
