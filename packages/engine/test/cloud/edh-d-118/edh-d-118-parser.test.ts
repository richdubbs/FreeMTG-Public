/**
 * edh-d-118 (Commander group D, own round 2026-11-10): the round's lowering and renderer changes, with their negative cases (synthetic wordings, design 6.10).
 * CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import { card, fullyAutomated } from '../../m5/templates/support';
import review from '../../m5/golden/cards/edh-d-118-review.json';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const face = (type: string, text: string) => parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-d-118: after "sacrifice ~", "that creature" is never the sacrificed object (CR 701.21a, 400.7, 201.5)', () => {
  it('"When a nonblack creature enters, sacrifice ~. If you do, destroy that creature." destroys the creature that entered', () => {
    const f = face('Enchantment', 'When a nonblack creature enters, sacrifice ~. If you do, destroy that creature.');
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('"op":"sacrifice","what":{"ref":"self"}');
    expect(s).toContain('"op":"destroy","what":{"ref":"event","role":"subject"}');
  });
  it('on a creature too, with damage: "sacrifice ~. If you do, ~ deals 4 damage to that creature."', () => {
    const f = face('Creature — Elemental', 'When another creature enters, sacrifice ~. If you do, ~ deals 4 damage to that creature.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"to":{"ref":"event","role":"subject"}');
  });
  it('a sacrifice of some other creature leaves "that creature" ambiguous (the negative case)', () => {
    expect(fullyAutomated(face('Creature — Elemental', 'When another creature enters, sacrifice a creature. If you do, destroy that creature.'))).toBe(false);
  });
});

describe('edh-d-118: the last target announced after instructions with their own targets (CR 115.1, 601.2c; render/program.ts#chosenLast)', () => {
  const W = 'Support 2.\nChoose up to one target creature an opponent controls. Each creature you control with a +1/+1 counter on it deals damage equal to its power to that creature.';
  it('"Support 2. Choose up to one target creature an opponent controls. Each creature you control with a +1/+1 counter on it deals damage ... to that creature." is automated', () => {
    const f = face('Sorcery', W);
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('"action":"support"');
    expect(s).toContain('"perSource":true');
  });
  it('"to that player" is the controller of the chosen creature, said the same way', () => {
    const f = face('Sorcery', W.replace('to that creature.', 'to that player.'));
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"to":{"ref":"controllerOf","object":{"ref":"target","id":"t1"}}');
  });
  it('a later sentence that names no single chosen creature is not said this way (the negative case)', () => {
    expect(fullyAutomated(face('Sorcery', W.replace('to that creature.', 'to each of those creatures.')))).toBe(false);
  });
});

describe('edh-d-118: "is a creature with the greatest power among creatures on the battlefield" (CR 208.1, 603.4; render/cond.ts)', () => {
  it('is one object of a type whose power is at least the greatest among creatures on the battlefield', () => {
    const f = face('Enchantment — Aura', 'Enchant artifact or creature\nWhen ~ enters, if enchanted permanent is a creature with the greatest power among creatures on the battlefield, you gain 2 life.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"filter":{"types":["Creature"],"power":{"op":">=","value":{"q":"stat","stat":"power","of":{"ref":"each","filter":{"types":["Creature"],"zone":"battlefield"}},"agg":"max"}}}');
  });
  it('"with the least power" is not read by it (the negative case)', () => {
    expect(fullyAutomated(face('Enchantment — Aura', 'Enchant artifact or creature\nWhen ~ enters, if enchanted permanent is a creature with the least power among creatures on the battlefield, you gain 2 life.'))).toBe(false);
  });
});

describe('edh-d-118: "Activate only before the end of combat step" and "only before blockers are declared" (CR 602.5b, 506.1, 511.1, 509.1)', () => {
  it('are the steps of any turn up to that step of its first combat phase', () => {
    const end = face('Artifact', '{T}: You gain 1 life. Activate only before the end of combat step.');
    expect(fullyAutomated(end)).toBe(true);
    expect(JSON.stringify(end.abilities)).toContain('"onlyIf":{"cond":"all","of":[{"cond":"turnOf","whose":"any","step":["untap","upkeep","draw","main1","beginCombat","declareAttackers","declareBlockers","combatDamage"]},{"cond":"not","of":{"cond":"happened","event":{"ev":"step","step":"endCombat"},"scope":"turn"}}]}');
    const blockers = face('Artifact', '{T}: You gain 1 life. Activate only before blockers are declared.');
    expect(fullyAutomated(blockers)).toBe(true);
    expect(JSON.stringify(blockers.abilities)).toContain('"onlyIf":{"cond":"all","of":[{"cond":"turnOf","whose":"any","step":["untap","upkeep","draw","main1","beginCombat","declareAttackers"]},{"cond":"not","of":{"cond":"happened","event":{"ev":"step","step":"declareBlockers"},"scope":"turn"}}]}');
  });
  it('"only before the end step" and "only after blockers are declared" are not read by it (the negative cases)', () => {
    expect(fullyAutomated(face('Artifact', '{T}: You gain 1 life. Activate only before the end step.'))).toBe(false);
    expect(fullyAutomated(face('Artifact', '{T}: You gain 1 life. Activate only after blockers are declared.'))).toBe(false);
  });
  it('the target is announced first and the damage waits for the end of combat', () => {
    const f = face('Creature — Dwarf', '{T}: Choose target attacking or blocking creature whose controller controls an Island. ~ deals 2 damage to that creature at end of combat. Activate only before the end of combat step.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"op":"delay","when":{"at":"endOfCombat"},"do":[{"op":"damage","source":{"ref":"self"},"to":{"ref":"target","id":"t0"},"amount":2}]');
  });
});

describe('edh-d-118: "whenever that creature is dealt damage by an attacking creature this turn" (CR 603.7c, 120.3, 506.4)', () => {
  it('is a delayed trigger of this turn on damage from an attacking creature to that object', () => {
    const f = face('Instant', 'Choose target Wall creature. Whenever that creature is dealt damage by an attacking creature this turn, you gain that much life.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"event":{"ev":"damage","source":{"types":["Creature"],"attacking":true},"recipient":{"object":{"is":{"ref":"target","id":"t0"}}}}');
    expect(JSON.stringify(f.abilities)).toContain('"duration":{"d":"endOfTurn"}');
  });
  it('"by a blocking creature" and a trigger with no "this turn" are not read by it (the negative cases)', () => {
    expect(fullyAutomated(face('Instant', 'Choose target Wall creature. Whenever that creature is dealt damage by a blocking creature this turn, you gain that much life.'))).toBe(false);
    expect(fullyAutomated(face('Instant', 'Choose target Wall creature. Whenever that creature is dealt damage by an attacking creature, you gain that much life.'))).toBe(false);
  });
});

describe('edh-d-118: "whenever target creature deals combat damage to a non-Wall creature this turn, destroy that non-Wall creature" (CR 603.7c, 510.2, 120.3)', () => {
  it('"that non-Wall creature" and "that creature" are the creature dealt the damage, never the target that dealt it', () => {
    for (const [desc, that] of [['a non-Wall creature', 'that non-Wall creature'], ['a creature', 'that creature']] as const) {
      const f = face('Artifact', `{4}, {T}: Whenever target creature deals combat damage to ${desc} this turn, destroy ${that}.`);
      expect(fullyAutomated(f), that).toBe(true);
      expect(JSON.stringify(f.abilities), that).toContain('"do":[{"op":"destroy","what":{"ref":"event","role":"object"}}],"duration":{"d":"endOfTurn"}');
    }
  });
  it('"the targeted creature" is the target', () => {
    const f = face('Artifact', '{4}, {T}: Target creature gains haste until end of turn. When the targeted creature leaves the battlefield this turn, sacrifice ~.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"event":{"ev":"zoneChange","subject":{"is":{"ref":"target","id":"t0"}},"from":"battlefield"}');
  });
  it('"that non-Wall creature" of a target, a trigger with no "this turn", and "the targeted creature" with no target are not read (the negative cases)', () => {
    expect(fullyAutomated(face('Sorcery', 'Tap target non-Wall creature. Put a +1/+1 counter on that non-Wall creature.'))).toBe(false);
    expect(fullyAutomated(face('Artifact', '{4}, {T}: Whenever target creature deals combat damage to a non-Wall creature, destroy that non-Wall creature.'))).toBe(false);
    expect(fullyAutomated(face('Artifact', 'Whenever a creature dies, destroy the targeted creature.'))).toBe(false);
  });
});

describe('edh-d-118 golden entries', () => {
  it('every card is pinned full', () => { for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full'); });
});
