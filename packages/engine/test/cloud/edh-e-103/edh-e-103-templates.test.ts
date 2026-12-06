/**
 * Commander effort (group E), round edh-e-103: haunt (CR 702.55) is a keyword expansion (keywords/data/haunt.json), a hole reading (parser/holes/edhe103.ts, "the creature it
 * haunts"), one zone rule (parser/lower/trigger-zone.ts#homeZone), one render alt (render/np.ts, family haunted-creature-words), one trigger cause compare (triggers/match.ts,
 * `cause: 'resolve'`) and one Qty reading ("for each player", parser/holes/qty.ts, weak): this round adds no template file. Behavior in edh-e-103-scenarios.test.ts.
 * CR cites checked against the Comprehensive Rules of 2026-09-25 (media.wizards.com text read in the session).
 */
import { describe, expect, it } from 'vitest';
import { keywordRegistry } from '../../../src/keywords/registry';
import { expansionNeeds } from '../../../src/keywords/needs';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import { homeZone } from '../../../src/parser/lower/trigger-zone';
import { compileCard, type OracleCard } from '../../../src/index';
import reviewE103 from '../../m5/golden/cards/edh-e-103-review.json';

const compile = (type: string, text: string, pt?: [string, string]) => compileCard({
  name: 'Test Card', layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}),
} as OracleCard);
const HAUNT_C = 'Haunt (When this creature dies, exile it haunting target creature.)';

describe('edh-e-103: the haunt keyword (CR 702.55a)', () => {
  it('is implemented, and every capability its expansion needs exists (a missing one would make a haunt card not full, design 5.2)', () => {
    const d = keywordRegistry.get('haunt')!;
    expect(d.status).toBe('implemented');
    expect(d.rule).toBe('702.55');
    expect(expansionNeeds(d).filter((n) => !ENGINE_CAPABILITIES.has(n))).toEqual([]);
    expect(ENGINE_CAPABILITIES.has('keyword:haunt')).toBe(true);
  });
  it('expands into two triggered abilities: the permanent one (dies) and the spell one (put into a graveyard as it resolves, working from the graveyard)', () => {
    const d = keywordRegistry.get('haunt')!;
    const ex = (d.expand ?? []) as { kind: string; zone?: string[]; trigger: { on: { from?: string; to?: string; cause?: string }[] } }[];
    expect(ex.map((e) => e.kind)).toEqual(['triggered', 'triggered']);
    expect(ex[0]!.trigger.on[0]).toMatchObject({ from: 'battlefield', to: 'graveyard' });
    expect(ex[0]!.zone).toBeUndefined();
    expect(ex[1]!.trigger.on[0]).toMatchObject({ from: 'stack', to: 'graveyard', cause: 'resolve' });
    expect(ex[1]!.zone).toEqual(['graveyard']);
  });
});

describe('edh-e-103: "the creature it haunts" / "the creature this card haunts" (CR 702.55b, 702.55c)', () => {
  it('a creature card: "When ~ enters or the creature it haunts dies" is one triggered ability, full, working on the battlefield and in exile', () => {
    const c = compile('Creature — Thrull', `${HAUNT_C}\nWhen this creature enters or the creature it haunts dies, you gain 2 life.`, ['2', '2']);
    expect(c.automation.level).toBe('full');
    const t = c.faces[0]!.abilities.find((a) => a.kind === 'triggered')!;
    expect(t.kind === 'triggered' && t.zone).toEqual(['battlefield', 'exile']);
    expect(t.kind === 'triggered' && t.trigger.on).toEqual([
      { ev: 'zoneChange', subject: { self: true }, to: 'battlefield' },
      { ev: 'zoneChange', subject: { is: { ref: 'linked', link: 'haunting' } }, from: 'battlefield', to: 'graveyard' },
    ]);
  });
  it('a spell card: "When the creature this card haunts dies" works in exile only', () => {
    const c = compile('Sorcery', 'You gain 1 life.\nHaunt (When this spell card is put into a graveyard after resolving, exile it haunting target creature.)\nWhen the creature this card haunts dies, you gain 1 life.');
    expect(c.automation.level).toBe('full');
    const t = c.faces[0]!.abilities.find((a) => a.kind === 'triggered')!;
    expect(t.kind === 'triggered' && t.zone).toEqual(['exile']);
  });
  it('homeZone: only an event of the haunted creature moves the ability to exile; with an enters event beside it, the battlefield too; any other trigger is unchanged', () => {
    const haunted = { ev: 'zoneChange' as const, subject: { is: { ref: 'linked' as const, link: 'haunting' } }, from: 'battlefield' as const, to: 'graveyard' as const };
    const enters = { ev: 'zoneChange' as const, subject: { self: true }, to: 'battlefield' as const };
    expect(homeZone({ on: [haunted] })).toEqual(['exile']);
    expect(homeZone({ on: [enters, haunted] })).toEqual(['battlefield', 'exile']);
    expect(homeZone({ on: [enters] })).toBeNull();
    expect(homeZone({ on: [{ ev: 'zoneChange', subject: { is: { ref: 'linked', link: 'exiled' } }, from: 'battlefield', to: 'graveyard' }] })).toBeNull();
  });
  it('near misses stay manual: another verb ("the creature it haunted"), another noun ("the card it haunts"), another subject ("the creature enchanted"), "haunts" without the creature', () => {
    for (const t of [
      'When this creature enters or the creature it haunted dies, you gain 2 life.',
      'When this creature enters or the card it haunts dies, you gain 2 life.',
      'When this creature enters or the creature it haunts is exiled, you gain 2 life.',
      'When this creature enters or it haunts dies, you gain 2 life.',
    ]) {
      expect(compile('Creature — Thrull', t, ['2', '2']).automation.level, t).not.toBe('full');
    }
  });
  it('a synthetic card with the haunt keyword and a different trigger on the creature stays full (no effect on other triggers)', () => {
    const c = compile('Creature — Thrull', `${HAUNT_C}\nWhen this creature dies, you gain 2 life.`, ['2', '2']);
    expect(c.automation.level).toBe('full');
    const t = c.faces[0]!.abilities.find((a) => a.kind === 'triggered')!;
    expect(t.kind === 'triggered' && t.zone).toBeUndefined();
  });
});

describe('edh-e-103: "for each player" (CR 102.1, 119.1, 608.2h)', () => {
  it('counts every player in the game, you included', () => {
    const c = compile('Sorcery', 'You gain 1 life for each player.');
    expect(c.automation.level).toBe('full');
    const ab = c.faces[0]!.abilities[0]!;
    expect(ab.kind === 'spell' && ab.effect.steps[0]).toMatchObject({ op: 'gainLife', amount: { q: 'countPlayers', of: { ref: 'each', who: 'player' } } });
  });
  it('near misses stay manual or differ: "for each player who ..." and "for each other player"', () => {
    expect(compile('Sorcery', 'You gain 1 life for each player who has more life than you.').automation.level).not.toBe('full');
    const other = compile('Sorcery', 'You gain 1 life for each other player.');
    const ab = other.faces[0]!.abilities[0]!;
    expect(ab.kind === 'spell' && JSON.stringify(ab.effect.steps)).not.toContain('"who":"player"');
  });
});

describe('edh-e-103: the golden entries', () => {
  it('every entry is a full card and cites haunt', () => {
    const review = reviewE103 as { card: string; expect?: string; verified: string }[];
    expect(review.length).toBe(9);
    for (const g of review) {
      expect(g.expect, g.card).toBe('full');
      expect(g.verified, g.card).toContain('CR 702.55');
    }
  });
});
