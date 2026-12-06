/**
 * Commander EDHREC top 30,000 list (group E), round edh-e-155: "bands with other [quality]" played through the engine with synthetic cards (invented names, design 6.10),
 * compiled by the game's default compiler. Each group has its negative cases. CR cites are from the Comprehensive Rules text of 2026-09-25 (media.wizards.com), read in the session.
 *
 *   CR 702.22b       losing banding also loses every "bands with other" ability
 *   CR 702.22c       an attacking band may also be [quality] creatures, one or more with "bands with other [quality]", and any number of other [quality] creatures
 *   CR 702.22j-k     the damage of a blocker / of a blocked attacker is divided by the other side's player when both a [quality] creature with the ability and another [quality] creature are involved
 *   CR 702.22m       several "bands with other" of the same kind are redundant
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find, scenario } from '../../m3/scenario';
import { declareBlockers, passUntil, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';
import { cast, resolveAll } from '../cmd3/helpers';

const def = (name: string, type: string, text: string, colors: string[], pt?: [string, string], cost = '{1}'): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, ...(pt ? { power: pt[0], toughness: pt[1] } : {}), oracle_text: text, colors } as OracleCard);

// Grants: green legendary creatures you control have "bands with other legendary creatures." (a land like Adventurers' Guildhouse)
const GUILD = def('Test Band Hall', 'Land', 'Green legendary creatures you control have "bands with other legendary creatures."', []);
const LEAD = def('Test Green Leader', 'Legendary Creature — Test', '', ['G'], ['2', '2']); // green legendary: has the ability
const LEAD2 = def('Test Green Chief', 'Legendary Creature — Test', '', ['G'], ['2', '2']); // green legendary: has it too
const RED = def('Test Red Hero', 'Legendary Creature — Test', '', ['R'], ['3', '3']); // legendary, no ability
const PLAIN = def('Test Plain Ogre', 'Creature — Test', '', ['G'], ['3', '3']); // not legendary
const GREENNL = def('Test Green Brute', 'Creature — Test', '', ['G'], ['3', '3']); // green, not legendary: no ability

const idOf = (s: GameState, name: string, owner: string): ObjectId => find(s, name, 'battlefield', owner);
const game = (p1: string[], p2: string[], extra: CardDef[] = []): GameState => scenario([], { defs: [GUILD, LEAD, LEAD2, RED, PLAIN, GREENNL, ...extra], p1: { battlefield: p1 }, p2: { battlefield: p2 } });
const keywordsOf = (s: GameState, id: ObjectId): string[] => (getChars(s, id)?.keywords ?? []).map((k) => k.keyword);

function declare(s0: GameState, attackers: string[], bands: string[][]): GameState {
  const s = toDeclareAttackers(s0);
  const id = (n: string): ObjectId => idOf(s, n, 'p1');
  return answer(s, { kind: 'declareAttackers', attacks: attackers.map((a) => ({ attacker: id(a), defender: 'p2' })), ...(bands.length > 0 ? { bands: bands.map((b) => b.map(id)) } : {}) });
}
const refused = (g: GameState, attackers: string[], bands: string[][]): boolean => {
  try { declare(g, attackers, bands); return false; } catch { return true; }
};

describe('CR 702.22c: the land grants "bands with other legendary creatures" to the green legendary creatures only', () => {
  const g = game(['Test Band Hall', 'Test Green Leader', 'Test Red Hero', 'Test Green Brute'], []);
  it('the green legendary creature has it; the red legendary one and the green non-legendary one do not', () => {
    expect(keywordsOf(g, idOf(g, 'Test Green Leader', 'p1'))).toContain('bands with other');
    expect(keywordsOf(g, idOf(g, 'Test Red Hero', 'p1'))).not.toContain('bands with other');
    expect(keywordsOf(g, idOf(g, 'Test Green Brute', 'p1'))).not.toContain('bands with other');
  });
});

describe('CR 702.22c: declaring an attacking band of legendary creatures', () => {
  const names = ['Test Green Leader', 'Test Green Chief', 'Test Red Hero', 'Test Plain Ogre'];
  const g = game(['Test Band Hall', ...names], []);
  it('legendary creatures, one with "bands with other legendary creatures", form a band, and any number of other legendary creatures may join it', () => {
    expect(refused(g, names, [['Test Green Leader', 'Test Red Hero']])).toBe(false);
    expect(refused(g, names, [['Test Green Leader', 'Test Green Chief', 'Test Red Hero']])).toBe(false); // two without a limit
  });
  it('negative: two legendary creatures without the ability (nothing has banding either), a non-legendary member, or a lone creature are refused', () => {
    const h = game(['Test Red Hero', 'Test Green Brute', 'Test Plain Ogre'], []); // no land: nobody has the ability
    expect(refused(h, ['Test Red Hero', 'Test Plain Ogre'], [['Test Red Hero', 'Test Plain Ogre']])).toBe(true);
    expect(refused(g, names, [['Test Green Leader', 'Test Plain Ogre']])).toBe(true); // Test Plain Ogre is not legendary
    expect(refused(g, names, [['Test Green Leader', 'Test Red Hero', 'Test Plain Ogre']])).toBe(true); // one non-legendary member spoils the band
    expect(refused(g, names, [['Test Green Leader']])).toBe(true);
    expect(refused(g, names, [['Test Green Leader', 'Test Red Hero'], ['Test Green Chief', 'Test Red Hero']])).toBe(true); // a creature in two bands
  });
  it('negative: the ability holder must itself be a legendary creature: with the land gone no band is accepted', () => {
    const h = game(['Test Green Leader', 'Test Red Hero'], []); // the land is not there
    expect(refused(h, ['Test Green Leader', 'Test Red Hero'], [['Test Green Leader', 'Test Red Hero']])).toBe(true);
  });
});

describe('CR 702.22j: an attacker blocked by a legendary creature with the ability and another legendary creature is divided by the defending player', () => {
  const ATT = def('Test Big Ogre', 'Creature — Test', '', ['B'], ['5', '5']);
  const attackedBy = (blockers: string[], p2: string[]): GameState => {
    let s = toDeclareAttackers(game(['Test Big Ogre'], p2, [ATT]));
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: idOf(s, 'Test Big Ogre', 'p1'), defender: 'p2' }] });
    return passUntil(declareBlockers(toDeclareBlockers(s), blockers.map((b) => [idOf(s, b, 'p2'), idOf(s, 'Test Big Ogre', 'p1')] as [ObjectId, ObjectId])), (x) => x.pending?.kind === 'assignDamage' || x.turn.step === 'endCombat', 'the damage', 12);
  };
  // The hall is Bob's here (it grants to the creatures its controller controls)
  it('Bob divides when the blockers are a green legendary creature (with the ability) and a red legendary creature', () => {
    const s = attackedBy(['Test Green Leader', 'Test Red Hero'], ['Test Band Hall', 'Test Green Leader', 'Test Red Hero']);
    expect(s.pending?.kind).toBe('assignDamage');
    expect((s.pending as unknown as { player: string }).player).toBe('p2');
  });
  it('negative: the same two blockers without the hall, or a second blocker that is not legendary, have Alice divide', () => {
    const noHall = attackedBy(['Test Green Leader', 'Test Red Hero'], ['Test Green Leader', 'Test Red Hero']);
    expect((noHall.pending as unknown as { player: string }).player).toBe('p1');
    const nonLegendary = attackedBy(['Test Green Leader', 'Test Plain Ogre'], ['Test Band Hall', 'Test Green Leader', 'Test Plain Ogre']);
    expect((nonLegendary.pending as unknown as { player: string }).player).toBe('p1');
    const onlyRed = attackedBy(['Test Red Hero', 'Test Plain Ogre'], ['Test Band Hall', 'Test Red Hero', 'Test Plain Ogre', 'Test Green Leader']);
    expect((onlyRed.pending as unknown as { player: string }).player).toBe('p1'); // the ability holder does not block
  });
});

describe('CR 702.22k: a legendary blocker blocking a legendary creature with the ability and another one is divided by the active player', () => {
  const BLOCK = def('Test Wall Guard', 'Creature — Test', '', ['W'], ['6', '6']);
  const blockedBand = (attackers: string[], bands: string[][]): GameState => {
    const g = game(['Test Band Hall', ...attackers], ['Test Wall Guard'], [BLOCK]);
    const s = declare(g, attackers, bands);
    const first = idOf(s, attackers[0]!, 'p1');
    return passUntil(declareBlockers(toDeclareBlockers(s), [[idOf(s, 'Test Wall Guard', 'p2'), first]]), (x) => x.pending?.kind === 'assignDamage' || x.turn.step === 'endCombat', 'the damage', 12);
  };
  it('Alice divides the blocker\'s damage among the two legendary members of the band it blocks', () => {
    const s = blockedBand(['Test Green Leader', 'Test Red Hero'], [['Test Green Leader', 'Test Red Hero']]);
    const d = s.pending as unknown as { kind: string; attacker: ObjectId; player: string } | null;
    expect(d?.kind).toBe('assignDamage');
    expect(d!.attacker).toBe(idOf(s, 'Test Wall Guard', 'p2')); // the blocker's assignment
    expect(d!.player).toBe('p1');
  });
});

describe('CR 702.22b: a creature that loses banding loses "bands with other" too', () => {
  const UNBAND = def('Test Unband', 'Instant', 'Target creature loses banding until end of turn.', ['U'], undefined, '{0}');
  const NOFLY = def('Test Unfly', 'Instant', 'Target creature loses flying until end of turn.', ['U'], undefined, '{0}');
  const play = (spell: string): GameState => {
    const g = scenario([], { defs: [GUILD, LEAD, UNBAND, NOFLY], p1: { battlefield: ['Test Band Hall', 'Test Green Leader'], hand: [spell] } });
    const lead = idOf(g, 'Test Green Leader', 'p1');
    return resolveAll(cast(g, spell, { targets: [{ kind: 'object', id: lead }] }));
  };
  it('losing banding takes away the "bands with other" ability the creature got from the land', () => {
    const s = play('Test Unband');
    expect(keywordsOf(s, idOf(s, 'Test Green Leader', 'p1'))).not.toContain('bands with other');
  });
  it('negative: losing flying (a keyword it does not have) leaves it', () => {
    const s = play('Test Unfly');
    expect(keywordsOf(s, idOf(s, 'Test Green Leader', 'p1'))).toContain('bands with other');
  });
});

describe('CR 601.2c, 303.4a: "You can\'t choose an untapped creature as ~\'s target as you cast it." (rulings 2005-10-01, 2020-06-23)', () => {
  const HOLD = def('Test Tapped Hold', 'Enchantment — Aura', "Enchant creature\nYou can't choose an untapped creature as ~'s target as you cast it.\nYou control enchanted creature.", ['U'], undefined, '{0}');
  const OGRE = def('Test Sleepy Ogre', 'Creature — Test', '', ['G'], ['3', '3']);
  const ELF = def('Test Awake Elf', 'Creature — Test', '', ['G'], ['1', '1']);
  const tapped = (g: GameState, name: string, owner: string): GameState => { g.objects[find(g, name, 'battlefield', owner)]!.tapped = true; return g; };
  const base = (): GameState => {
    const g = scenario([], { defs: [HOLD, OGRE, ELF], p1: { hand: ['Test Tapped Hold'] }, p2: { battlefield: ['Test Sleepy Ogre', 'Test Awake Elf'] } });
    return tapped(g, 'Test Sleepy Ogre', 'p2');
  };
  it('compiles to a full ability set (rule castTargetNot, kind static, zone stack)', () => {
    expect(HOLD.automation.level).toBe('full');
    const rule = JSON.stringify(HOLD.faces[0]!.abilities);
    expect(rule).toContain('"rule":"castTargetNot"');
  });
  it('only the tapped creature is offered as the target of the cast spell; the untapped one is not', () => {
    const s = act(base(), { type: 'cast', player: 'p1', card: find(base(), 'Test Tapped Hold', 'hand', 'p1') });
    const d = s.pending as unknown as { kind: string; objects: ObjectId[] };
    expect(d.kind).toBe('chooseTargets');
    expect(d.objects).toContain(find(s, 'Test Sleepy Ogre', 'battlefield', 'p2'));
    expect(d.objects).not.toContain(find(s, 'Test Awake Elf', 'battlefield', 'p2'));
  });
  it('negative: when no creature is tapped the spell can\'t be cast', () => {
    const g = scenario([], { defs: [HOLD, ELF], p1: { hand: ['Test Tapped Hold'] }, p2: { battlefield: ['Test Awake Elf'] } });
    expect(() => act(g, { type: 'cast', player: 'p1', card: find(g, 'Test Tapped Hold', 'hand', 'p1') })).toThrow();
  });
  it('the spell still resolves when the creature untaps first: Alice controls it (only the choice of target as it is cast is restricted)', () => {
    let s = act(base(), { type: 'cast', player: 'p1', card: find(base(), 'Test Tapped Hold', 'hand', 'p1') });
    const ogre = find(s, 'Test Sleepy Ogre', 'battlefield', 'p2');
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: ogre }] });
    s.objects[ogre]!.tapped = false; // it untaps while the spell is on the stack
    s = resolveAll(s);
    expect(s.objects[ogre]!.controller).toBe('p1');
  });
});
