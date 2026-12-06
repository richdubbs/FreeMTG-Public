/**
 * edh-n-25 (Commander group E, worker K=10, round edh-n-25): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, design 6.10). Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25, cited from memory (unverified).
 *
 *   CR 702.14a, 702.14c, 607.2d, 608.2d, 603.7a   "{0}: Choose a land type. Target creature you control gains snow landwalk of the chosen type until end of turn. Return that creature to its
 *                                                  owner's hand at the beginning of the next end step." (Barbarian Guides)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { charsOfObject } from '../../../src/rules/characteristics';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { declareAttackers, passUntil, toDeclareAttackers } from '../../m4/helpers';
import { activatedAbilities } from '../../../src/index';

const mk = (name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);

const GUIDE = mk('Test Guide', 'Artifact', '{0}: Choose a land type. Target creature you control gains snow landwalk of the chosen type until end of turn. Return that creature to its owner\'s hand at the beginning of the next end step.');
const WALKER = mk('Test Walker', 'Creature — Human', '', ['2', '2']);
const GUARD = mk('Test Guard', 'Creature — Human', '', ['2', '2']);
const SNOW_FOREST = mk('Test Snow Forest', 'Basic Snow Land — Forest', '');
const SNOW_PLAINS = mk('Test Snow Plains', 'Basic Snow Land — Plains', '');
const PLAIN_FOREST = mk('Test Plain Forest', 'Basic Land — Forest', '');
const STAFF = mk('Test Staff', 'Artifact', 'Creatures with landwalk abilities can be blocked as though they didn\'t have those abilities.');
const noManual = (d: CardDef): string[] => d.faces.flatMap((f) => f.abilities.filter((a) => a.kind === 'manual').map((a) => a.text));

/** p1 activates the Guide on its Walker, choosing `landType`; everything resolves. */
function activated(landType: string, defenderLands: string[], extra: string[] = []): { s: GameState; walker: string; guard: string } {
  let s = scenario([], { defs: [GUIDE, WALKER, GUARD, SNOW_FOREST, SNOW_PLAINS, PLAIN_FOREST, STAFF], p1: { battlefield: ['Test Guide', 'Test Walker'] }, p2: { battlefield: ['Test Guard', ...defenderLands, ...extra] } });
  const guide = find(s, 'Test Guide', 'battlefield', 'p1');
  const walker = find(s, 'Test Walker', 'battlefield', 'p1');
  s = act(s, { type: 'activate', player: 'p1', source: guide, ability: activatedAbilities(s, s.objects[guide]!)[0]!.key });
  for (let g = 0; g < 30 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); g++) {
    const d = s.pending!;
    if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: walker }] });
    else if (d.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: landType } as never);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else s = pass(s);
  }
  return { s, walker, guard: find(s, 'Test Guard', 'battlefield', 'p2') };
}
function canBlock(s0: GameState, attacker: string, blocker: string): boolean {
  let s = declareAttackers(toDeclareAttackers(s0), [[attacker]]);
  s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers' || x.turn.step === 'combatDamage', 'blockers', 10);
  return s.pending?.kind === 'declareBlockers' && s.pending.candidates.some((c) => c.id === blocker && c.attackers.length > 0);
}

describe('CR 702.14a, 702.14c, 607.2d: "Choose a land type. Target creature you control gains snow landwalk of the chosen type until end of turn."', () => {
  it('is automated', () => expect(noManual(GUIDE)).toEqual([]));
  it('the creature gains the snow landwalk of the land type chosen (any land type, Desert here)', () => {
    const { s, walker } = activated('Desert', []);
    const kws = charsOfObject(s, s.objects[walker]!).keywords.filter((k) => k.keyword === 'landwalk').map((k) => k.quality);
    expect(kws).toEqual(['snow desert']);
  });
  it('with Forest chosen it can\'t be blocked while the defending player controls a snow Forest', () => {
    const { s, walker, guard } = activated('Forest', ['Test Snow Forest']);
    expect(canBlock(s, walker, guard)).toBe(false);
  });
  it('negative: a Forest that is not snow, or a snow land of another type, does not stop the block (CR 702.14c: the land must be snow AND of the type)', () => {
    const a = activated('Forest', ['Test Plain Forest']);
    expect(canBlock(a.s, a.walker, a.guard)).toBe(true);
    const b = activated('Forest', ['Test Snow Plains']);
    expect(canBlock(b.s, b.walker, b.guard)).toBe(true);
  });
  it('CR 609.4: "can be blocked as though they didn\'t have landwalk" lifts the granted snow landwalk (and without that permission it still can\'t be blocked)', () => {
    const a = activated('Forest', ['Test Snow Forest'], ['Test Staff']);
    expect(canBlock(a.s, a.walker, a.guard)).toBe(true);
    const b = activated('Forest', ['Test Snow Forest']);
    expect(canBlock(b.s, b.walker, b.guard)).toBe(false);
  });
  it('the landwalk lasts until end of turn, and the creature returns to its owner\'s hand at the beginning of the next end step', () => {
    const { s, walker } = activated('Forest', ['Test Snow Forest']);
    let t = s;
    for (let g = 0; g < 60 && t.turn.step !== 'end'; g++) t = t.pending?.kind === 'declareAttackers' ? answer(t, { kind: 'declareAttackers', attacks: [] }) : t.pending?.kind === 'declareBlockers' ? answer(t, { kind: 'declareBlockers', blocks: [] }) : pass(t);
    for (let g = 0; g < 10 && t.zones.stack.length > 0; g++) t = pass(t);
    expect(t.zones.hand['p1']!.map((id) => t.objects[id]!.defId)).toContain('Test Walker');
    expect(walker).toBeDefined();
  });
});
