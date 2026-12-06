/**
 * Commander lane edh-e, round edh-e-103: scenarios with synthetic cards (invented names, design 6.10), compiled by the default compiler.
 * CR cites are from the Comprehensive Rules 2026-09-25 (fetched from media.wizards.com in the session; see the round's record for any cite that was not checked).
 *
 *   CR 702.55   haunt: a creature card exiles itself haunting a target creature when it dies, a spell card when it is put into a graveyard as it finishes resolving;
 *               the haunting card's own trigger ("... or the creature it haunts dies" / "When the creature this card haunts dies") works from exile (CR 702.55c)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, advanceTo, answer, castAuto, find, findAll, legal, life, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [],
    ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}),
  } as OracleCard);
}

const HAUNT_C = 'Haunt (When this creature dies, exile it haunting target creature.)';
const HAUNT_S = 'Haunt (When this spell card is put into a graveyard after resolving, exile it haunting target creature.)';
const HAUNTER = card('Test Haunter', 'Creature — Thrull', `${HAUNT_C}\nWhen this creature enters or the creature it haunts dies, you gain 2 life.`, { pt: ['2', '2'] });
const SPELL = card('Test Haunt Spell', 'Sorcery', `You gain 1 life.\n${HAUNT_S}\nWhen the creature this card haunts dies, you gain 3 life.`);
const TARGETED = card('Test Haunt Bolt', 'Instant', `Destroy target creature.\n${HAUNT_S}\nWhen the creature this card haunts dies, you gain 3 life.`);
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const WOLF = card('Test Wolf', 'Creature — Wolf', '', { pt: ['3', '3'] });
const SMITE = card('Test Smite', 'Instant', 'Destroy target creature.');
const PLAYERS = card('Test Moons', 'Sorcery', `You gain 1 life for each player.\n${HAUNT_S}\nWhen the creature this card haunts dies, you gain 1 life for each player.`);
const EXILE = card('Test Exile Spell', 'Instant', 'Exile target creature.');
const DEFS = [HAUNTER, SPELL, TARGETED, BEAR, WOLF, SMITE, PLAYERS, EXILE];

const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const inZone = (s: GameState, zone: 'battlefield' | 'exile', name: string): boolean => s.zones[zone].some((id) => nameOf(s, id) === name);
const inGraveyard = (s: GameState, owner: 'p1' | 'p2', name: string): boolean => s.zones.graveyard[owner]!.some((id) => nameOf(s, id) === name);
const target = (s: GameState, name: string, zone: 'battlefield' = 'battlefield') => ({ kind: 'chooseTargets' as const, targets: [{ kind: 'object' as const, id: find(s, name, zone) }] });

/** Pass priority (p2 passes whenever it holds it) until the stack is empty or a decision other than priority is waiting. */
const settle = (s: GameState): GameState => {
  let t = s;
  for (let i = 0; i < 16 && t.pending?.kind === 'priority' && (t.zones.stack.length > 0 || i === 0); i++) t = pass(t);
  return t;
};
const smite = (s: GameState, name: string): GameState => settle(castAuto(s, 'Test Smite', { answers: [target(s, name)] }));

describe('CR 702.55a: a creature card with haunt exiles itself haunting a target creature when it dies', () => {
  it('is automated, as every card of the family', () => {
    expect(HAUNTER.automation.level).toBe('full');
    expect(SPELL.automation.level).toBe('full');
  });
  it('dies -> trigger targets a creature -> the card is in exile, linked to it; the enters half does not trigger from exile', () => {
    const s = scenario([], { defs: DEFS, p1: { hand: ['Test Smite'], battlefield: ['Test Haunter', 'Test Bear'] } });
    let t = castAuto(s, 'Test Smite', { answers: [target(s, 'Test Haunter')] });
    t = settle(t); // the Smite resolves; Test Haunter dies; its haunt trigger needs a target
    expect(t.pending?.kind).toBe('chooseTargets');
    t = settle(answer(t, target(s, 'Test Bear')));
    expect(inZone(t, 'exile', 'Test Haunter')).toBe(true);
    expect(inGraveyard(t, 'p1', 'Test Haunter')).toBe(false);
    expect(life(t, 'p1')).toBe(life(s, 'p1')); // nothing but the haunt itself happened (the "enters" half is not the haunted creature dying)
    const haunter = t.objects[find(t, 'Test Haunter', 'exile')]!;
    expect(haunter.links?.['haunting']?.objects?.[0]?.id).toBe(find(s, 'Test Bear', 'battlefield'));
  });
  it('CR 702.55c: when the haunted creature dies, the exiled card\'s trigger goes on the stack and resolves (its owner controls it)', () => {
    const s = scenario([], { defs: DEFS, p1: { hand: ['Test Smite', 'Test Smite'], battlefield: ['Test Haunter', 'Test Bear'] } });
    let t = settle(castAuto(s, 'Test Smite', { answers: [target(s, 'Test Haunter')] }));
    t = settle(answer(t, target(s, 'Test Bear')));
    const before = life(t, 'p1');
    t = smite(t, 'Test Bear');
    expect(inZone(t, 'battlefield', 'Test Bear')).toBe(false);
    expect(life(t, 'p1')).toBe(before + 2);
    expect(inZone(t, 'exile', 'Test Haunter')).toBe(true); // it stays in exile
  });
  it('negative: another creature dying does not trigger the haunting card', () => {
    const s = scenario([], { defs: DEFS, p1: { hand: ['Test Smite', 'Test Smite'], battlefield: ['Test Haunter', 'Test Bear', 'Test Wolf'] } });
    let t = settle(castAuto(s, 'Test Smite', { answers: [target(s, 'Test Haunter')] }));
    t = settle(answer(t, target(s, 'Test Bear')));
    const before = life(t, 'p1');
    t = smite(t, 'Test Wolf');
    expect(life(t, 'p1')).toBe(before);
  });
  it('negative: no creature to target when it dies -> it stays in the graveyard', () => {
    const s = scenario([], { defs: DEFS, p1: { hand: ['Test Smite'], battlefield: ['Test Haunter'] } });
    const t = smite(s, 'Test Haunter');
    expect(inGraveyard(t, 'p1', 'Test Haunter')).toBe(true);
    expect(inZone(t, 'exile', 'Test Haunter')).toBe(false);
  });
  it('the haunted creature may be an opponent\'s: its death triggers the exiled card of the player who owns it, not the creature\'s controller', () => {
    const s = scenario([], { defs: DEFS, p1: { hand: ['Test Smite', 'Test Smite'], battlefield: ['Test Haunter'] }, p2: { hand: [], battlefield: ['Test Wolf'] } });
    let t = settle(castAuto(s, 'Test Smite', { answers: [target(s, 'Test Haunter')] }));
    t = settle(answer(t, target(s, 'Test Wolf')));
    expect(inZone(t, 'exile', 'Test Haunter')).toBe(true);
    const [b1, b2] = [life(t, 'p1'), life(t, 'p2')];
    t = smite(t, 'Test Wolf');
    expect(life(t, 'p1')).toBe(b1 + 2);
    expect(life(t, 'p2')).toBe(b2);
  });
  it('CR 702.55c: the enters half works as a plain enters trigger: casting the creature gains 2 life', () => {
    const s = scenario([], { defs: DEFS, p1: { hand: ['Test Haunter'] } });
    const t = settle(castAuto(advanceTo(s, 1, 'main1'), 'Test Haunter'));
    expect(life(t, 'p1')).toBe(life(s, 'p1') + 2);
  });
});

describe('CR 702.55a: a spell card with haunt is exiled haunting a creature when it is put into a graveyard as it finishes resolving', () => {
  it('resolves, then exiles itself haunting the target creature; the haunted creature dying triggers it', () => {
    const s = scenario([], { defs: DEFS, p1: { hand: ['Test Haunt Spell', 'Test Smite'], battlefield: ['Test Bear'] } });
    let t = advanceTo(s, 1, 'main1');
    t = castAuto(t, 'Test Haunt Spell');
    t = settle(t);
    expect(life(t, 'p1')).toBe(life(s, 'p1') + 1);
    expect(t.pending?.kind).toBe('chooseTargets');
    t = settle(answer(t, target(s, 'Test Bear')));
    expect(inZone(t, 'exile', 'Test Haunt Spell')).toBe(true);
    expect(inGraveyard(t, 'p1', 'Test Haunt Spell')).toBe(false);
    const before = life(t, 'p1');
    t = smite(t, 'Test Bear');
    expect(life(t, 'p1')).toBe(before + 3);
  });
  it('negative: a spell that does not resolve (all its targets illegal, CR 608.2b) is not exiled haunting', () => {
    const s = scenario([], { defs: DEFS, p1: { hand: ['Test Haunt Bolt'], battlefield: ['Test Bear', 'Test Wolf'] }, p2: { hand: ['Test Smite'] } });
    let t = castAuto(s, 'Test Haunt Bolt', { answers: [target(s, 'Test Bear')] });
    t = pass(t); // p2 holds priority with the Bolt on the stack
    t = castAuto(t, 'Test Smite', { player: 'p2', answers: [target(s, 'Test Bear')] });
    t = settle(t);
    expect(inZone(t, 'battlefield', 'Test Bear')).toBe(false);
    expect(inZone(t, 'exile', 'Test Haunt Bolt')).toBe(false);
    expect(inGraveyard(t, 'p1', 'Test Haunt Bolt')).toBe(true);
  });
  it('a creature spell resolving onto the battlefield does not haunt (only a spell card put into a graveyard does)', () => {
    const s = scenario([], { defs: DEFS, p1: { hand: ['Test Haunter'], battlefield: ['Test Bear'] } });
    let t = advanceTo(s, 1, 'main1');
    t = settle(castAuto(t, 'Test Haunter'));
    expect(inZone(t, 'battlefield', 'Test Haunter')).toBe(true);
    expect(t.pending?.kind === 'chooseTargets').toBe(false);
  });
});

describe('CR 702.55b, 702.55c: "the creature it haunts" is the object the haunt ability targeted', () => {
  it('negative: the haunted creature leaving the battlefield some other way than dying (exiled) does not trigger the haunting card', () => {
    const s = scenario([], { defs: DEFS, p1: { hand: ['Test Smite', 'Test Exile Spell'], battlefield: ['Test Haunter', 'Test Bear'] } });
    let t = settle(castAuto(s, 'Test Smite', { answers: [target(s, 'Test Haunter')] }));
    t = settle(answer(t, target(s, 'Test Bear')));
    const before = life(t, 'p1');
    t = settle(castAuto(t, 'Test Exile Spell', { answers: [target(t, 'Test Bear')] }));
    expect(inZone(t, 'battlefield', 'Test Bear')).toBe(false);
    expect(life(t, 'p1')).toBe(before);
  });
  it('the exiled card triggers once: a second creature of the same name entering and dying later does not (a new object, CR 400.7)', () => {
    const s = scenario([], { defs: DEFS, p1: { hand: ['Test Smite', 'Test Smite', 'Test Smite', 'Test Bear'], battlefield: ['Test Haunter', 'Test Bear'] } });
    let t = settle(castAuto(advanceTo(s, 1, 'main1'), 'Test Smite', { answers: [target(s, 'Test Haunter')] }));
    t = settle(answer(t, target(s, 'Test Bear')));
    t = smite(t, 'Test Bear');
    const before = life(t, 'p1');
    t = settle(castAuto(t, 'Test Bear'));
    t = smite(t, 'Test Bear');
    expect(life(t, 'p1')).toBe(before);
  });
});

describe('edh-e-103: a haunt card whose spell text needs a new reading', () => {
  it('Benediction shape: "You gain 1 life for each player" gains one life for every player in the game, you included (CR 102.1)', () => {
    expect(PLAYERS.automation.level).toBe('full');
    const s = scenario([], { defs: DEFS, p1: { hand: ['Test Moons'] } });
    const t = settle(castAuto(advanceTo(s, 1, 'main1'), 'Test Moons'));
    expect(life(t, 'p1')).toBe(life(s, 'p1') + s.players.length);
  });
});

void act; void legal; void findAll;
