/**
 * Commander group F, part 4, round edh-f-39 (2026-11-10): the round's reading played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the card's wording, design 6.10), three-player games, with its negative cases. CR cites from memory (unverified and no network in this session).
 *
 *   CR 601.2b, 118.8, 607.2d, 604.3, 208.2a  "As an additional cost to cast this spell, choose a creature type. / ~'s power and toughness are each equal to the number of creatures of
 *                                             the chosen type on the battlefield."                                                                        (Caller of the Hunt)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { getChars } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, pt: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], power: pt[0], toughness: pt[1] } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const pt = (s: GameState, id: ObjectId): string => { const c = getChars(s, id)!; return `${c.power}/${c.toughness}`; };

const CALLER = card('Test Caller', 'Creature — Human', "As an additional cost to cast this spell, choose a creature type.\nTest Caller's power and toughness are each equal to the number of creatures of the chosen type on the battlefield.", ['*', '*']);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['3', '3']);
const start = (): GameState => mpScenario({ players: 3, defs: [CALLER, BEAR, OGRE], zones: { p1: { hand: ['Test Caller'], battlefield: ['Test Bear', 'Test Ogre'] }, p2: { battlefield: ['Test Bear', 'Test Bear'] } } });

/** p1 casts the Caller naming `type`; the state after it resolved, and the kinds of decisions asked while casting. */
function cast(type: string): { s: GameState; asked: string[] } {
  const s0 = start();
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Caller', 'hand', 'p1') });
  const asked: string[] = [];
  for (let guard = 0; guard < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
    const d = s.pending!;
    if (d.kind !== 'priority') asked.push(`${d.kind}:${d.player}`);
    if (d.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: type });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else s = pass(s);
  }
  return { s, asked };
}

describe('CR 601.2b, 607.2d, 604.3: "As an additional cost to cast this spell, choose a creature type." and "the chosen type" of the permanent it becomes', () => {
  it('is automated', () => expect(full(CALLER)).toBe(true));
  it('the caster names a creature type while casting; on the battlefield its power and toughness are the number of creatures of that type, whoever controls them', () => {
    const r = cast('Bear');
    expect(r.asked).toContain('chooseName:p1');
    expect(pt(r.s, on(r.s, 'Test Caller', 'p1')[0]!)).toBe('3/3');
  });
  it('another type counts the creatures of that type (itself too when it has the type): Human, only itself: 1/1; Ogre: 1/1', () => {
    const h = cast('Human');
    expect(pt(h.s, on(h.s, 'Test Caller', 'p1')[0]!)).toBe('1/1');
    const o = cast('Ogre');
    expect(pt(o.s, on(o.s, 'Test Caller', 'p1')[0]!)).toBe('1/1');
  });
  it('negative: a type no creature has makes it 0/0: it is put into the graveyard', () => {
    const r = cast('Wizard');
    expect(on(r.s, 'Test Caller', 'p1')).toEqual([]);
    expect((r.s.zones.graveyard['p1'] ?? []).some((id) => r.s.defs[r.s.objects[id]!.defId]!.name === 'Test Caller')).toBe(true);
  });
  it('negative: a word that is no creature type is refused', () => {
    const s0 = start();
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Caller', 'hand', 'p1') });
    for (let guard = 0; guard < 10 && s.pending?.kind !== 'chooseName'; guard++) s = s.pending?.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : pass(s);
    expect(() => answer(s, { kind: 'chooseName', name: 'Blorfty' })).toThrow();
  });
  it('negative: put onto the battlefield without being cast, no type was chosen: it is 0/0 and is put into the graveyard', () => {
    const s = mpScenario({ players: 3, defs: [CALLER, BEAR, OGRE], zones: { p1: { battlefield: ['Test Caller', 'Test Bear'] } } });
    expect(on(s, 'Test Caller', 'p1')).toEqual([]);
  });
  it('a copy of the spell has the chosen type too (CR 707.10): it is 3/3 on the stack and the token it becomes stays on the battlefield as a 3/3', () => {
    const TWIN = compileCard({ name: 'Test Twin', layout: 'normal', mana_cost: '{0}', type_line: 'Instant', oracle_text: 'Copy target creature spell. You may choose new targets for the copy.', colors: [], keywords: [] } as unknown as OracleCard);
    expect(full(TWIN)).toBe(true);
    const s0 = mpScenario({ players: 3, defs: [CALLER, BEAR, OGRE, TWIN], zones: { p1: { hand: ['Test Caller', 'Test Twin'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Bear', 'Test Bear'] } } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Caller', 'hand', 'p1') });
    for (let guard = 0; guard < 10 && s.pending?.kind !== 'priority'; guard++) s = s.pending?.kind === 'chooseName' ? answer(s, { kind: 'chooseName', name: 'Bear' }) : answer(s, { kind: 'payCost', auto: true });
    const spell = s.zones.stack[s.zones.stack.length - 1]!;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Twin', 'hand', 'p1') });
    for (let guard = 0; guard < 10 && s.pending?.kind !== 'priority'; guard++) {
      const d = s.pending!;
      s = d.kind === 'chooseTargets' ? answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: spell }] }) : d.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : d.kind === 'yesNo' ? answer(s, { kind: 'yesNo', yes: false }) : pass(s);
    }
    // resolve the Twin: the copy is on the stack above the original
    for (let guard = 0; guard < 20 && !(s.zones.stack.length === 2 && s.zones.stack.every((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Caller')); guard++) s = s.pending?.kind === 'yesNo' ? answer(s, { kind: 'yesNo', yes: false }) : pass(s);
    expect(s.zones.stack.map((id) => pt(s, id))).toEqual(['3/3', '3/3']);
    for (let guard = 0; guard < 40 && s.zones.stack.length > 0; guard++) s = pass(s);
    const callers = on(s, 'Test Caller', 'p1');
    expect(callers.length).toBe(2);
    // three Bears on the battlefield; neither Caller is a Bear
    expect(callers.map((id) => pt(s, id))).toEqual(['3/3', '3/3']);
  });
  it('the choice can be cancelled: the cast is taken back and the card is in hand again', () => {
    const s0 = start();
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Caller', 'hand', 'p1') });
    for (let guard = 0; guard < 10 && s.pending?.kind !== 'chooseName'; guard++) s = answer(s, { kind: 'payCost', auto: true });
    s = act(s, { type: 'cancel', player: 'p1' } as never);
    expect((s.zones.hand['p1'] ?? []).some((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Caller')).toBe(true);
    expect(s.zones.stack.length).toBe(0);
  });
});
