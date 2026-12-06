/**
 * What the screen shows about battles (their protector, CR 310.9a-c), attacking bands (CR 702.22c, 702.22h), attack requirements that name a planeswalker
 * (CR 508.1d), two battles of one name in the attack menu (CR 508.1b) and trample over planeswalkers (CR 702.19c).
 */
import { screen } from '@testing-library/react';
import { compileCard, viewFor, type AssignDamageDecision, type CardDef, type DeclareAttackersDecision, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { statusLines } from '../../src/cards/objectStatus';
import { permanentMarkers } from '../../src/board/Markers';
import { permanentInfo } from '../../src/board/model';
import { armAll, assignmentProblem, requiredDefender, toggleAttacker } from '../../src/prompts/combat';
import { defenderLabels } from '../../src/prompts/names';
import { answer, click, find, renderPrompt, scenario, toDeclareAttackers, toDeclareBlockers, tweak } from '../prompts/harness';
import { act, advanceTo, card, drive, resolveAll } from '../../../engine/test/cloud/r3-cost/support';

const SIEGE = 'Invasion of Ergamon // Truga Cliffcharger';

describe('CR 310.9a-c: the protector of a battle is shown on it', () => {
  it('"Protected by Bob" to Alice, "Protected by you" to Bob', () => {
    const s = tweak(scenario([SIEGE], { p1: { battlefield: [{ name: SIEGE, counters: { defense: 3 } }] } }), (t) => { t.objects[find(t, SIEGE, 'battlefield')]!.protector = 'p2'; });
    const id = find(s, SIEGE, 'battlefield');
    const alice = viewFor(s, 'p1');
    const bob = viewFor(s, 'p2');
    expect(statusLines(alice, alice.objects[id]!).find((l) => l.key === 'protector')?.text).toBe('Protected by Bob');
    expect(statusLines(bob, bob.objects[id]!).find((l) => l.key === 'protector')?.text).toBe('Protected by you');
  });

  it('negative: a permanent that is no battle shows no protector', () => {
    const s = tweak(scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'] } }), (t) => { t.objects[find(t, 'Grizzly Bears', 'battlefield')]!.protector = 'p2'; });
    const v = viewFor(s, 'p1');
    expect(statusLines(v, v.objects[find(s, 'Grizzly Bears', 'battlefield')]!).find((l) => l.key === 'protector')).toBeUndefined();
  });
});

/** Alice attacks Bob with two Benalish Infantry and a Grizzly Bears declared as one band; Bob has a Hill Giant to block with. */
function bandedAttack(): GameState {
  let s = toDeclareAttackers(scenario(['Benalish Infantry', 'Grizzly Bears', 'Hill Giant'], { p1: { battlefield: ['Benalish Infantry', 'Benalish Infantry', 'Grizzly Bears'] }, p2: { battlefield: ['Hill Giant'] } }));
  const ids = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
  s = answer(s, { kind: 'declareAttackers', attacks: ids.map((id) => ({ attacker: id, defender: 'p2' })), bands: [ids] });
  return toDeclareBlockers(s);
}

describe('CR 702.22c, 702.22h: an attacking band is shown to the defending player', () => {
  it('each attacker of the band is marked with its band', () => {
    const s = bandedAttack();
    const v = viewFor(s, 'p2');
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    expect(permanentMarkers(permanentInfo(v, v.objects[bears]!), (x) => x).map((m) => m.text)).toContain('Attacking p2 (band 1)');
  });

  it('the block screen says which attackers are banded together', () => {
    renderPrompt(bandedAttack());
    expect(screen.getByRole('group', { name: 'Attackers' }).textContent).toContain("Grizzly Bears (Alice's, tapped) · attacking you · in a band with Benalish Infantry (Alice's, tapped) #1, Benalish Infantry (Alice's, tapped) #2 (blocking one blocks the whole band)");
  });
});

describe('CR 508.1d: "attack Gideon Jura if able" fills the declaration with Gideon', () => {
  const GIDEON: CardDef = compileCard({ name: 'Test Gideon Jura', layout: 'normal', mana_cost: '{0}', type_line: 'Legendary Planeswalker — Gideon', loyalty: '6', colors: [], oracle_text: "+2: During target opponent's next turn, creatures that player controls attack Test Gideon Jura if able.\n-2: Destroy target tapped creature.\n0: Until end of turn, Test Gideon Jura becomes a 6/6 Human Soldier creature that's still a planeswalker. Prevent all damage that would be dealt to him this turn." } as OracleCard);
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  /** Bob's declare attackers step after Alice's Gideon Jura +2 targeted Bob. */
  function underGideon(): { s: GameState; gideon: string; bears: string[] } {
    let s = advanceTo(scenario([], { p1: { battlefield: [{ name: 'Test Gideon Jura', counters: { loyalty: 6 } } as never] }, p2: { battlefield: ['Test Bear', 'Test Bear'] }, defs: [GIDEON, BEAR] }), 3, 'main1');
    const gideon = find(s, 'Test Gideon Jura', 'battlefield', 'p1');
    s = resolveAll(drive(act(s, { type: 'activate', player: 'p1', source: gideon, ability: 'p:0:0' } as never), { targets: [[{ kind: 'player', id: 'p2' }]] }));
    s = toDeclareAttackers(advanceTo(s, 4, 'main1'));
    return { s, gideon, bears: s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Test Bear') };
  }

  it('the requirement names Gideon; a creature clicked off and on again attacks Gideon, as does "Attack with all" after "Clear"', async () => {
    const { s, gideon, bears } = underGideon();
    const d = s.pending as DeclareAttackersDecision;
    expect(requiredDefender(d, bears[0]!)).toBe(gideon);
    renderPrompt(s);
    await click(`Board ${bears[0]}`);
    await click(`Board ${bears[0]}`);
    expect(screen.getByRole('button', { name: `Board ${bears[0]}` }).getAttribute('data-mark')).toBe("attacking Test Gideon Jura (Alice's)");
    await click('Clear');
    await click('Attack with all');
    for (const b of bears) expect(screen.getByRole('button', { name: `Board ${b}` }).getAttribute('data-mark')).toBe("attacking Test Gideon Jura (Alice's)");
  });

  it('multiplayer helpers: a creature whose requirement names one defender gets it; without a requirement it still needs a target', () => {
    const d = {
      kind: 'declareAttackers', candidates: [{ id: 'a', defenders: ['p2', 'p3', 'g'] }, { id: 'b', defenders: ['p2', 'p3', 'g'] }],
      requirements: [{ id: 'r', creature: 'a', kind: 'attack', among: ['g'], sourceName: 'Gideon', text: '' }],
    } as unknown as DeclareAttackersDecision;
    expect(toggleAttacker({}, d, 'a')).toEqual({ a: 'g' });
    expect(toggleAttacker({}, d, 'b')).toEqual({ b: null });
    expect(armAll({}, d)).toEqual({ a: 'g', b: null });
  });
});

describe('CR 508.1b: two battles of one name read apart in the attack menu', () => {
  it('numbered, with their defense', () => {
    const s = scenario([SIEGE], { p2: { battlefield: [{ name: SIEGE, counters: { defense: 1 } }, { name: SIEGE, counters: { defense: 3 } }] } });
    const ids = s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === SIEGE);
    const labels = defenderLabels(viewFor(s, 'p1'), ['p2', ...ids]);
    expect([labels['p2'], ...ids.map((id) => labels[id])]).toEqual(['Bob', "Invasion of Ergamon (Bob's) #1, defense 1", "Invasion of Ergamon (Bob's) #2, defense 3"]);
  });
});

describe('CR 702.19c: trample over planeswalkers', () => {
  const d = { kind: 'assignDamage', attacker: 'a', amount: 7, canTrample: true, recipients: [{ id: 'wall', lethal: 4 }, { id: 'jace', lethal: 3, attacked: true }, { id: 'p2', lethal: 0, trampleTarget: true }] } as unknown as AssignDamageDecision;
  const name = (id: string) => ({ wall: 'Wall of Omens', jace: 'Jace Beleren', p2: 'Bob' })[id] ?? id;
  it('the blocker has lethal damage, the planeswalker is short: the warning is about the planeswalker\'s loyalty, not "every blocker"', () => {
    expect(assignmentProblem(d, { wall: 4, jace: 2, p2: 1 }, name)).toBe('Jace Beleren needs damage equal to its loyalty (3) before any goes to Bob.');
  });
  it('negative: the blocker short still gets the blocker warning; a legal split none', () => {
    expect(assignmentProblem(d, { wall: 3, jace: 3, p2: 1 }, name)).toMatch(/every blocker needs lethal damage/);
    expect(assignmentProblem(d, { wall: 4, jace: 3, p2: 0 }, name)).toBeNull();
  });
});
