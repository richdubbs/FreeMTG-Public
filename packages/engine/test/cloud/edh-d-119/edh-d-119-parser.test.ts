/**
 * edh-d-119 (Commander group D, own round 2026-11-10): the round's templates, lowering and renderer changes, with their negative cases (synthetic wordings, design 6.10).
 * CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import { card, fullyAutomated } from '../../m5/templates/support';
import review from '../../m5/golden/cards/edh-d-119-review.json';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const face = (type: string, text: string) => parseCard(card('Test Card', type, text, /Creature/.test(type) ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-d-119: "those creatures" after an untap of a target and each other creature that shares a color with it (CR 701.26b, 608.2c)', () => {
  it('the untap binds the objects it named and the next sentence acts on them', () => {
    const f = face('Instant', 'Untap target creature and each other creature that shares a color with it. Those creatures get +2/+0 until end of turn.');
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('"op":"untap","what":{"ref":"union","of":[{"ref":"target","id":"t0"},{"ref":"each","filter":{"other":true,"types":["Creature"],"sharesWith":{"with":{"ref":"target","id":"t0"},"quality":"color"}}}]},"as":');
    expect(s).toContain('"affects":{"ref":"bound","name":');
  });
  it('"those artifacts" after it names nothing (the negative case)', () => {
    expect(fullyAutomated(face('Instant', 'Untap target creature and each other creature that shares a color with it. Those artifacts get +2/+0 until end of turn.'))).toBe(false);
  });
});

describe('edh-d-119: "gets an additional +N/+N and gains ..." of one object (CR 613.4c, 611.2a)', () => {
  it('is the same change and grant, after a clash too', () => {
    const f = face('Instant', 'Target creature gets +2/+2 until end of turn. Clash with an opponent. If you win, that creature gets an additional +2/+2 and gains trample until end of turn.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"onWin":[{"op":"effect","duration":{"d":"endOfTurn"},"effects":[{"s":"continuous","affects":{"ref":"target","id":"t0"},"mods":[{"layer":"7c","power":2,"toughness":2},{"layer":6,"add":[');
  });
  it('with no duration it is not read (the negative case)', () => {
    expect(fullyAutomated(face('Instant', 'Target creature gets +2/+2 until end of turn. That creature gets an additional +2/+2 and gains trample.'))).toBe(false);
  });
});

describe('edh-d-119: "for each Spirit sacrificed this way, that creature gets an additional +3/+0 until end of turn" (CR 601.2b, 608.2h)', () => {
  const W = 'As an additional cost to cast this spell, you may sacrifice any number of Spirits.\nTarget creature gets +3/+0 until end of turn. For each Spirit sacrificed this way, that creature gets an additional +3/+0 until end of turn.';
  it('counts the permanents sacrificed to pay the additional cost', () => {
    const f = face('Instant', W);
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"power":{"q":"math","op":"*","args":[3,{"q":"count","of":{"ref":"costSacrificed"}}]},"toughness":{"q":"math","op":"*","args":[0,{"q":"count","of":{"ref":"costSacrificed"}}]}');
  });
  it('another noun than the cost\'s, or no such cost, is not said this way (the negative cases)', () => {
    expect(fullyAutomated(face('Instant', W.replace('For each Spirit sacrificed', 'For each Goblin sacrificed')))).toBe(false);
    expect(fullyAutomated(face('Instant', 'Target creature gets +3/+0 until end of turn. For each Spirit sacrificed this way, that creature gets an additional +3/+0 until end of turn.'))).toBe(false);
  });
});

describe('edh-d-119: "Then ~ deals N damage to ... if C" (CR 608.2c, 608.2h)', () => {
  it('is the damage under that condition', () => {
    const f = face('Instant', '~ deals 4 damage to target creature an opponent controls. Then ~ deals 2 damage to each other creature that player controls if you control a creature with power 4 or greater.');
    expect(fullyAutomated(f)).toBe(true);
    const s = JSON.stringify(f.abilities);
    expect(s).toContain('{"op":"if","cond":{"cond":"exists","of":{"ref":"each","filter":{"types":["Creature"],"power":{"op":">=","value":4},"controller":"you"}}},"then":[{"op":"damage","source":{"ref":"self"}');
    expect(s).toContain('"controller":{"ref":"controllerOf","object":{"ref":"target","id":"t0"}},"not":{"is":{"ref":"target","id":"t0"}}');
  });
  it('"unless" in that place is the opposite test, never this reading (the negative case)', () => {
    const f = face('Instant', '~ deals 4 damage to target creature an opponent controls. Then ~ deals 2 damage to each other creature that player controls unless you control a creature with power 4 or greater.');
    expect(JSON.stringify(f.abilities)).not.toContain('{"op":"if","cond":{"cond":"exists"');
  });
});

describe('edh-d-119: "gets an additional -1/-1 until end of turn for each modified creature you controlled as you cast ~" (CR 601.2i, 608.2h)', () => {
  it('is the count of your permanents of that description as the spell became cast', () => {
    const f = face('Instant', 'Target creature gets -2/-2 until end of turn. It gets an additional -1/-1 until end of turn for each modified creature you controlled as you cast ~.');
    expect(fullyAutomated(f)).toBe(true);
    expect(JSON.stringify(f.abilities)).toContain('"power":{"q":"math","op":"*","args":[-1,{"q":"asCast","value":{"q":"count","of":{"ref":"each","filter":{"modified":true,"types":["Creature"],"controller":"you"}}}}]}');
  });
  it('"an opponent controlled as you cast ~" is not read (the negative case)', () => {
    expect(fullyAutomated(face('Instant', 'Target creature gets -2/-2 until end of turn. It gets an additional -1/-1 until end of turn for each modified creature an opponent controlled as you cast ~.'))).toBe(false);
  });
});

describe('edh-d-119 golden entries', () => {
  it('every card is pinned full', () => { for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full'); });
});
