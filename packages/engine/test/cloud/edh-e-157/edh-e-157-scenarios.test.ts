/**
 * Commander round edh-e-157 (group E): the shapes of parser/templates/zz-cloud/edh-e-157.json played through the engine with synthetic cards (invented names, design 6.10),
 * compiled by the game's default compiler, each with its negative case. Nothing is mocked.
 *  - "Whenever ~ becomes the target of a spell, it gets +2/+2 until end of turn and deals 2 damage to each opponent." (parser/lower/join-edhe157.ts; The Howling Abomination)
 *  - "Until your next turn, up to one target creature attacks a player each combat if able." (eff.edhe157.attacksAPlayer.eachCombat.dur; Nahiri, the Unforgiving)
 *  - "Whenever enchanted creature becomes blocked, you may have it deal damage equal to its power to target creature. If you do, the first creature assigns no combat damage this turn."
 *    (eff.edhe157.theFirstCreature.assignsNoCombatDamage; Laccolith Rig)
 * CR cites checked against the 2026-09-25 comprehensive rules text.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { requirementsFor } from '../../../src/rules/requirements';
import { advanceTo, answer, find, pass, reject, scenario } from '../../m3/scenario';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers, tweak } from '../../m4/helpers';
import { cast, drive, pt, resolveAll, target } from '../../m5/cr-examples/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as OracleCard);
}
const noManual = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const life = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;

// ---- The Howling Abomination ---------------------------------------------------------------------------------------------------------------------------------------
const HOWLER = card('Test Howler', 'Creature — Beast', 'Whenever ~ becomes the target of a spell, it gets +2/+2 until end of turn and deals 2 damage to each opponent.', { pt: ['3', '3'] });
const AIM = card('Test Aim', 'Instant', 'Target creature gets +1/+1 until end of turn.');
const BEAR = card('Test Plain Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
describe('The Howling Abomination (CR 603.2, 611.2a, 120.3): "it gets +2/+2 until end of turn and deals 2 damage to each opponent"', () => {
  it('is automated with no manual part', () => { expect(noManual(HOWLER)).toBe(true); });
  it('a spell that targets it: it gets +2/+2 and deals 2 damage to each opponent (the target spell resolves too)', () => {
    const s0 = scenario([], { defs: [HOWLER, AIM], p1: { battlefield: ['Test Howler'], hand: ['Test Aim'] } });
    const howler = find(s0, 'Test Howler', 'battlefield', 'p1');
    let s = cast(s0, 'Test Aim', [target(howler)]);
    expect(s.zones.stack.length).toBe(2); // the trigger is above the spell
    s = resolveAll(s);
    expect(life(s, 'p2')).toBe(18);
    expect(life(s, 'p1')).toBe(20);
    expect(pt(s, howler)).toEqual([6, 6]); // +2/+2 from the trigger, +1/+1 from the spell
  });
  it('negative: a spell that does not target it triggers nothing', () => {
    const s0 = scenario([], { defs: [HOWLER, AIM, BEAR], p1: { battlefield: ['Test Howler', 'Test Plain Bear'], hand: ['Test Aim'] } });
    const bear = find(s0, 'Test Plain Bear', 'battlefield', 'p1');
    const howler = find(s0, 'Test Howler', 'battlefield', 'p1');
    const s = resolveAll(cast(s0, 'Test Aim', [target(bear)]));
    expect(life(s, 'p2')).toBe(20);
    expect(pt(s, howler)).toEqual([3, 3]);
  });
});

// ---- Nahiri, the Unforgiving ----------------------------------------------------------------------------------------------------------------------------------------
const COMPEL = card('Test Compel', 'Sorcery', 'Until your next turn, up to one target creature attacks a player each combat if able.');
describe("Nahiri, the Unforgiving (CR 508.1d, 611.2a): \"Until your next turn, up to one target creature attacks a player each combat if able\"", () => {
  it('is automated with no manual part', () => { expect(noManual(COMPEL)).toBe(true); });
  it("the creature must attack in the opponent's turn (a requirement to attack some opponent), and the requirement is gone when the caster's next turn begins", () => {
    const s0 = scenario([], { defs: [COMPEL, BEAR], p1: { hand: ['Test Compel'] }, p2: { battlefield: ['Test Plain Bear'] } });
    const bear = find(s0, 'Test Plain Bear', 'battlefield', 'p2');
    const s = resolveAll(cast(s0, 'Test Compel', [target(bear)]));
    const t2 = toDeclareAttackers(advanceTo(s, 2, 'main1'));
    const req = requirementsFor(t2, 'attack', 'p2').filter((r) => r.creature === bear);
    expect(req.length, JSON.stringify(requirementsFor(t2, 'attack', 'p2'))).toBe(1);
    expect(req[0]!.among).toEqual(['p1']);
    // the requirement is enforced: an empty declaration is refused (CR 508.1d); attacking the player obeys it
    expect(reject(t2, { type: 'answer', player: 'p2', decisionId: t2.pending!.id, answer: { kind: 'declareAttackers', attacks: [] } } as never).rules).toContain('CR 508.1d');
    const after = declareAttackers(t2, [[bear, 'p1']]);
    const t4 = toDeclareAttackers(advanceTo(after, 4, 'main1'));
    expect(requirementsFor(t4, 'attack', 'p2').filter((r) => r.creature === bear)).toEqual([]);
  });
  it('negative: with no target (up to one) nothing is required', () => {
    const s0 = scenario([], { defs: [COMPEL, BEAR], p1: { hand: ['Test Compel'] }, p2: { battlefield: ['Test Plain Bear'] } });
    const bear = find(s0, 'Test Plain Bear', 'battlefield', 'p2');
    const s = resolveAll(cast(s0, 'Test Compel', [{ kind: 'chooseTargets', targets: [] }]));
    const t2 = toDeclareAttackers(advanceTo(s, 2, 'main1'));
    expect(requirementsFor(t2, 'attack', 'p2').filter((r) => r.creature === bear)).toEqual([]);
  });
});

// ---- Laccolith Rig --------------------------------------------------------------------------------------------------------------------------------------------------
const RIG = card('Test Rigging', 'Enchantment — Aura', 'Enchant creature\nWhenever enchanted creature becomes blocked, you may have it deal damage equal to its power to target creature. If you do, the first creature assigns no combat damage this turn.', { cost: '{R}' });
const BRUTE = card('Test Brute', 'Creature — Ogre', '', { pt: ['3', '3'] });
const WALL = card('Test Tall Wall', 'Creature — Wall', '', { pt: ['0', '8'] });
const BOLTED = card('Test Bolted Ox', 'Creature — Ox', '', { pt: ['1', '3'] });
describe('Laccolith Rig (CR 509.1h, 510.1, 608.2c): "If you do, the first creature assigns no combat damage this turn"', () => {
  it('is automated with no manual part', () => { expect(noManual(RIG)).toBe(true); });
  const play = (yes: boolean): GameState => {
    let s = scenario(['Mountain'], { defs: [RIG, BRUTE, WALL, BOLTED], p1: { battlefield: ['Test Brute', 'Mountain'], hand: ['Test Rigging'] }, p2: { battlefield: ['Test Tall Wall', 'Test Bolted Ox'] } });
    const brute = find(s, 'Test Brute', 'battlefield', 'p1');
    s = resolveAll(cast(s, 'Test Rigging', [target(brute)]));
    const wall = find(s, 'Test Tall Wall', 'battlefield', 'p2');
    const ox = find(s, 'Test Bolted Ox', 'battlefield', 'p2');
    s = declareAttackers(toDeclareAttackers(s), [[brute, 'p2']]);
    s = declareBlockers(toDeclareBlockers(s), [[wall, brute]]);
    // the trigger goes on the stack aimed at the Ox; it resolves with the "may" answered
    for (let i = 0; i < 40 && !(s.turn.step === 'main2' && s.pending?.kind === 'priority'); i++) {
      if (s.pending?.kind === 'chooseTargets') s = answer(s, target(ox));
      else if (s.pending?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes });
      else if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (s.pending?.kind === 'order') s = answer(s, { kind: 'order', ids: s.pending.items.map((x) => x.id) });
      else if (s.pending?.kind === 'priority') s = pass(s);
      else s = drive(s);
    }
    return s;
  };
  it('yes: the Brute deals 3 damage to the Ox (it dies), and the Brute then deals no combat damage to the blocking Wall', () => {
    const s = play(true);
    expect(s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Bolted Ox')).toBe(false);
    const wall = find(s, 'Test Tall Wall', 'battlefield', 'p2');
    expect(s.objects[wall]!.damage ?? 0).toBe(0);
  });
  it('negative: declining the "may": no damage to the Ox, and the Brute deals its combat damage to the Wall', () => {
    const s = play(false);
    expect(s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Bolted Ox')).toBe(true);
    const wall = find(s, 'Test Tall Wall', 'battlefield', 'p2');
    expect(s.objects[wall]!.damage ?? 0).toBe(3);
  });
});
