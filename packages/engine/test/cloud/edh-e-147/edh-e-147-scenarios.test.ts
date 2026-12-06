/**
 * Round edh-e-147 (group E, EDHREC top 30,000 concept groups library, mana, replace-prevent, control, vote-secret, turns-phases): the behaviour it added, played through the engine with
 * synthetic cards compiled by the game's default compiler (wordings invented, design 6.10), each with its negative case.
 *
 *   CR 701.21a, 508.1, 509.1, 608.2c   "Target opponent sacrifices a creature of their choice that attacked or blocked this turn. If you control a Gideon planeswalker, that player sacrifices two of those creatures of their choice instead." (eff.edhe147.sacrifice.*)
 *   CR 508.1, 506.2, 601.3, 500.1  "Cast this spell only after combat. Gain control of target nonartifact, nonblack creature that attacked you this turn and put a -1/-0 counter on it." (rst.edhe147.cast.self.afterCombat, attackedYouThisTurn)
 *   CR 601.2h, 106.6, 702.51a  "You can't spend mana to cast this spell." (sta.edhe147.spell.cantSpendMana)
 *   CR 608.2c, 608.2d, 110.2   "Search your library for a basic land card and reveal it. You may put that card onto the battlefield tapped if you control a land named Wastes. Otherwise, put that card into your hand." (eff.edhe147.may.put.bf.tapped.ifCond)
 *   CR 614.1a, 119.3, 611.2a   "If that player or that planeswalker's controller would gain life this turn, that player gains no life instead." (eff.edhe147.thisTurn.player.gainNone)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, answer, find, labels, scenario } from '../../m3/scenario';
import { card, full, resolveAll, settle } from '../cmd3/helpers';
import { pass, runCombat, toStep } from '../../m4/helpers';
import { getChars } from '../../../src/rules/characteristics';

const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const on = (s: GameState, name: string, who?: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name && (who === undefined || s.objects[id]!.controller === who))!;

describe('CR 614.1a, 119.3, 611.2a: "If that player or that planeswalker\'s controller would gain life this turn, that player gains no life instead." (Flames of the Blood Hand)', () => {
  const FLAME = card('Test Cruel Flame', 'Instant', "~ deals 2 damage to target player or planeswalker. The damage can't be prevented.\nIf that player or that planeswalker's controller would gain life this turn, that player gains no life instead.");
  const SIP = card('Test Sip', 'Instant', 'You gain 3 life.');
  const D = [FLAME, SIP, compileCard({ name: 'Test Sage', layout: 'normal', mana_cost: '{0}', type_line: 'Legendary Planeswalker — Example', oracle_text: '+1: You gain 1 life.', colors: [], loyalty: '4' } as OracleCard)];
  const start = (): GameState => scenario([], { defs: D, p1: { hand: ['Test Cruel Flame', 'Test Sip'] }, p2: { hand: ['Test Sip'] } });
  const castFlame = (s0: GameState, target: { kind: 'player'; id: string } | { kind: 'object'; id: ObjectId }): GameState =>
    resolveAll(settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Cruel Flame', 'hand', 'p1') }), { targets: [target] }));
  const sip = (s: GameState, who: string): GameState => resolveAll(settle(act(s, { type: 'cast', player: who, card: find(s, 'Test Sip', 'hand', who) })));
  it('is full', () => expect(full(FLAME), JSON.stringify(FLAME.automation)).toBe(true));
  it('the damaged player gains no life for the rest of the turn; the damage itself is dealt', () => {
    const s0 = start();
    let s = castFlame(s0, { kind: 'player', id: 'p2' });
    expect(life(s, 'p2')).toBe(life(s0, 'p2') - 2);
    s = pass(s); // p1 passes; p2 has priority
    expect(s.pending!.player).toBe('p2');
    const before = life(s, 'p2');
    s = sip(s, 'p2');
    expect(life(s, 'p2')).toBe(before);
  });
  it('negative: another player (the caster) still gains life this turn', () => {
    const s0 = start();
    const s = sip(castFlame(s0, { kind: 'player', id: 'p2' }), 'p1');
    expect(life(s, 'p1')).toBe(life(s0, 'p1') + 3);
  });
  it('negative: before the spell, the same player gains life as normal', () => {
    const s0 = start();
    const s = sip(pass(s0), 'p2');
    expect(life(s, 'p2')).toBe(life(s0, 'p2') + 3);
  });
  it("aimed at a planeswalker, its controller (a different player from the caster) gains no life this turn", () => {
    const s0 = scenario([], { defs: D, p1: { hand: ['Test Cruel Flame', 'Test Sip'] }, p2: { hand: ['Test Sip'], battlefield: [{ name: 'Test Sage', counters: { loyalty: 4 } }] } });
    let s = castFlame(s0, { kind: 'object', id: on(s0, 'Test Sage', 'p2') });
    s = pass(s);
    const before = life(s, 'p2');
    s = sip(s, 'p2');
    expect(life(s, 'p2')).toBe(before);
  });
});

describe("CR 701.21a, 508.1, 509.1: \"Target opponent sacrifices a creature of their choice that attacked or blocked this turn. If you control a Gideon planeswalker, that player sacrifices two of those creatures of their choice instead.\" (Gideon's Triumph)", () => {
  const TRIUMPH = card('Test Verdict', 'Instant', "Target opponent sacrifices a creature of their choice that attacked or blocked this turn. If you control a Gideon planeswalker, that player sacrifices two of those creatures of their choice instead.");
  const RAIDER_A = card('Test Raider A', 'Creature — Soldier', '', ['1', '1']);
  const RAIDER_B = card('Test Raider B', 'Creature — Soldier', '', ['1', '1']);
  const WALL_A = card('Test Wall A', 'Creature — Wall', '', ['0', '5']);
  const WALL_B = card('Test Wall B', 'Creature — Wall', '', ['0', '5']);
  const WALL_C = card('Test Wall C', 'Creature — Wall', '', ['0', '5']);
  const ELF = compileCard({ name: 'Test Elf Sage', layout: 'normal', mana_cost: '{0}', type_line: 'Legendary Planeswalker — Gideon', oracle_text: '', colors: [], loyalty: '4' } as OracleCard);
  const D = [TRIUMPH, RAIDER_A, RAIDER_B, WALL_A, WALL_B, WALL_C, ELF];
  const afterCombat = (withWalker: boolean, blocked = true): GameState => {
    const s0 = scenario([], { defs: D, p1: { hand: ['Test Verdict'], battlefield: ['Test Raider A', 'Test Raider B', ...(withWalker ? [{ name: 'Test Elf Sage', counters: { loyalty: 4 } }] : [])] }, p2: { battlefield: ['Test Wall A', 'Test Wall B', 'Test Wall C'] } });
    return runCombat(s0, { attack: [[on(s0, 'Test Raider A', 'p1'), 'p2'], [on(s0, 'Test Raider B', 'p1'), 'p2']], ...(blocked ? { block: [[on(s0, 'Test Wall A', 'p2'), on(s0, 'Test Raider A', 'p1')], [on(s0, 'Test Wall B', 'p2'), on(s0, 'Test Raider B', 'p1')]] } : {}) });
  };
  const cast = (s0: GameState): GameState => resolveAll(settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Verdict', 'hand', 'p1') }), { targets: [{ kind: 'player', id: 'p2' }] }));
  const walls = (s: GameState): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2').map((id) => nameOf(s, id)).sort();
  it('is full', () => expect(full(TRIUMPH), JSON.stringify(TRIUMPH.automation)).toBe(true));
  it('one creature that blocked this turn is sacrificed; the creature that did nothing is not offered', () => {
    const s = cast(afterCombat(false));
    expect(walls(s)).toHaveLength(2);
    expect(walls(s)).toContain('Test Wall C');
  });
  it('with a Gideon (a Gideon subtype) planeswalker, two of the creatures that blocked are sacrificed and the idle one stays', () => {
    const s = cast(afterCombat(true));
    expect(walls(s)).toEqual(['Test Wall C']);
  });
  it('negative: when no creature of the opponent attacked or blocked, nothing is sacrificed', () => {
    const s = cast(afterCombat(false, false));
    expect(walls(s)).toHaveLength(3);
  });
});

describe("CR 601.3, 500.1, 508.1, 506.2: \"Cast this spell only after combat. Gain control of target nonartifact, nonblack creature that attacked you this turn and put a -1/-0 counter on it.\" (Jabari's Influence)", () => {
  const INFLUENCE = card('Test Sway', 'Instant', 'Cast this spell only after combat.\nGain control of target nonartifact, nonblack creature that attacked you this turn and put a -1/-0 counter on it.');
  const raider = (name: string, type: string, color: string[]): CardDef => compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: '', colors: color, power: '2', toughness: '2' } as OracleCard);
  const RAIDER = raider('Test Raider', 'Creature — Soldier', ['W']);
  const DARK = raider('Test Dark Raider', 'Creature — Shade', ['B']);
  const IDLE = raider('Test Idle', 'Creature — Soldier', ['W']);
  const GOLEM = raider('Test Golem Raider', 'Artifact Creature — Golem', []);
  const D = [INFLUENCE, RAIDER, DARK, IDLE, GOLEM];
  const setup = (): GameState => scenario([], { defs: D, p1: { battlefield: ['Test Raider', 'Test Dark Raider', 'Test Idle', 'Test Golem Raider'] }, p2: { hand: ['Test Sway'] } });
  const afterCombat = (s0: GameState): GameState => {
    const attack: [ObjectId, string][] = ['Test Raider', 'Test Dark Raider', 'Test Golem Raider'].map((n) => [on(s0, n, 'p1'), 'p2']);
    let s = runCombat(s0, { attack });
    s = toStep(s, 'main2');
    return s.pending!.player === 'p2' ? s : pass(s);
  };
  const tryCast = (s: GameState, target: ObjectId): GameState => resolveAll(settle(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Sway', 'hand', 'p2') }), { targets: [{ kind: 'object', id: target }] }));
  it('is full', () => expect(full(INFLUENCE), JSON.stringify(INFLUENCE.automation)).toBe(true));
  it('after combat, the player who was attacked gains control of a creature that attacked them and it gets a -1/-0 counter', () => {
    const s0 = afterCombat(setup());
    const s = tryCast(s0, on(s0, 'Test Raider', 'p1'));
    const id = on(s, 'Test Raider');
    expect(s.objects[id]!.controller).toBe('p2');
    expect(String(getChars(s, id)!.power)).toBe('1');
  });
  it('negative: it cannot be cast before combat (the second main phase is the first time it can be)', () => {
    const s0 = pass(setup()); // p1 passes in the precombat main phase: p2 has priority with the spell in hand
    expect(s0.pending!.player).toBe('p2');
    expect(() => act(s0, { type: 'cast', player: 'p2', card: find(s0, 'Test Sway', 'hand', 'p2') })).toThrow();
  });
  it('negative: a creature that did not attack, a black creature and an artifact creature are not legal targets', () => {
    const s0 = afterCombat(setup());
    for (const n of ['Test Idle', 'Test Dark Raider', 'Test Golem Raider']) {
      const s = act(s0, { type: 'cast', player: 'p2', card: find(s0, 'Test Sway', 'hand', 'p2') });
      expect(() => settle(s, { targets: [{ kind: 'object', id: on(s0, n, 'p1') }] }), n).toThrow();
    }
  });
});

describe("CR 601.2h, 106.6, 702.51a: \"You can't spend mana to cast this spell.\" (Hogaak, Arisen Necropolis)", () => {
  const MOUNTAIN = card('Mountain', 'Basic Land — Mountain', '{T}: Add {R}.');
  const NOMANA = compileCard({ name: 'Test Husk', layout: 'normal', mana_cost: '{1}{R}', type_line: 'Creature — Avatar', oracle_text: "You can't spend mana to cast this spell.\nConvoke", colors: ['R'], power: '3', toughness: '3' } as OracleCard);
  const PLAIN = compileCard({ name: 'Test Plain Husk', layout: 'normal', mana_cost: '{1}{R}', type_line: 'Creature — Avatar', oracle_text: 'Convoke', colors: ['R'], power: '3', toughness: '3' } as OracleCard);
  const REDCREW = compileCard({ name: 'Test Red Crew', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Goblin', oracle_text: '', colors: ['R'], power: '1', toughness: '1' } as OracleCard);
  const CREW = card('Test Crew', 'Creature — Elf', '', ['1', '1']);
  const D = [NOMANA, PLAIN, REDCREW, CREW, MOUNTAIN];
  const board = (hand: string, crew: string[]): GameState => scenario([], { defs: D, p1: { hand: [hand], battlefield: ['Mountain', ...crew] } });
  it('is full', () => expect(full(NOMANA), JSON.stringify(NOMANA.automation)).toBe(true));
  it('with two creatures (one red) it can be cast by convoke alone; the Mountain stays untapped', () => {
    const s0 = board('Test Husk', ['Test Red Crew', 'Test Crew']);
    expect(labels(s0, 'p1')).toContain('Cast Test Husk');
    const s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Husk', 'hand', 'p1') }), { objects: [on(s0, 'Test Red Crew', 'p1'), on(s0, 'Test Crew', 'p1')] });
    expect(s.zones.stack.length).toBe(1);
    expect(s.objects[on(s0, 'Mountain', 'p1')]!.tapped).toBeFalsy();
    expect(s.objects[on(s0, 'Test Crew', 'p1')]!.tapped).toBe(true);
  });
  it('negative: with one creature and a Mountain it cannot be cast (the Mountain cannot pay), though the same card without the clause can', () => {
    expect(labels(board('Test Husk', ['Test Red Crew']), 'p1')).not.toContain('Cast Test Husk');
    expect(labels(board('Test Plain Husk', ['Test Red Crew']), 'p1')).toContain('Cast Test Plain Husk');
  });
});

describe('CR 608.2c, 608.2d, 110.2: "You may put that card onto the battlefield tapped if you control a land named Wastes. Otherwise, put that card into your hand." (Ruin in Their Wake)', () => {
  const RUIN = card('Test Quest', 'Sorcery', 'Search your library for a basic land card and reveal it. You may put that card onto the battlefield tapped if you control a land named Wastes. Otherwise, put that card into your hand. Then shuffle.');
  const WASTES = card('Wastes', 'Basic Land', '{T}: Add {C}.');
  const PLAINS = card('Plains', 'Basic Land — Plains', '{T}: Add {W}.');
  const play = (withWastes: boolean, yes: boolean): GameState => {
    const s0 = scenario([], { defs: [RUIN, WASTES, PLAINS], p1: { hand: ['Test Quest'], battlefield: withWastes ? ['Wastes'] : [] } });
    const picks = { yes, objects: [s0.zones.library['p1']!.find((id) => nameOf(s0, id) === 'Plains')!] };
    return resolveAll(settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Quest', 'hand', 'p1') }), picks), picks);
  };
  const plains = (s: GameState, zone: 'hand' | 'battlefield'): ObjectId[] => (zone === 'hand' ? s.zones.hand['p1']! : s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1')).filter((id) => nameOf(s, id) === 'Plains');
  it('is full', () => expect(full(RUIN), JSON.stringify(RUIN.automation)).toBe(true));
  it('with a land named Wastes, the player may put the land onto the battlefield tapped', () => {
    const s = play(true, true);
    expect(plains(s, 'battlefield')).toHaveLength(1);
    expect(s.objects[plains(s, 'battlefield')[0]!]!.tapped).toBe(true);
    expect(plains(s, 'hand')).toHaveLength(0);
  });
  it('negative: without a land named Wastes, the land goes to the hand and not onto the battlefield', () => {
    const s = play(false, true);
    expect(plains(s, 'hand')).toHaveLength(1);
    expect(plains(s, 'battlefield')).toHaveLength(0);
  });
  it('negative: with Wastes and the player saying no, nothing is put onto the battlefield and the land goes to the hand ("Otherwise" is whether it was put onto the battlefield)', () => {
    const s = play(true, false);
    expect(plains(s, 'battlefield')).toHaveLength(0);
    expect(plains(s, 'hand')).toHaveLength(1);
  });
});

describe('CR 601.2h, 702.51a, 702.66a: convoke and delve are used together to pay one spell (Hogaak, Arisen Necropolis, {5}{B/G}{B/G})', () => {
  const HOG = compileCard({ name: 'Test Hog', layout: 'normal', mana_cost: '{5}{B/G}{B/G}', type_line: 'Creature — Avatar', oracle_text: "You can't spend mana to cast this spell.\nConvoke, delve", colors: ['B', 'G'], power: '8', toughness: '8' } as OracleCard);
  const mk = (n: string, c: string[], t = 'Creature — Elf'): CardDef => compileCard({ name: n, layout: 'normal', mana_cost: '{0}', type_line: t, oracle_text: '', colors: c, power: '1', toughness: '1' } as OracleCard);
  const D = [HOG, mk('Test B', ['B']), mk('Test G', ['G']), mk('Test C', []), mk('Test Yard', [], 'Sorcery')];
  const board = (crew: string[], yard: number): GameState => scenario([], { defs: D, p1: { hand: ['Test Hog'], battlefield: crew, graveyard: Array<string>(yard).fill('Test Yard') } });
  it('3 creatures (one black, one green) and 4 cards in the graveyard pay {5}{B/G}{B/G}: castable, and the cast takes the creatures and the cards', () => {
    const s0 = board(['Test B', 'Test G', 'Test C'], 4);
    expect(labels(s0, 'p1')).toContain('Cast Test Hog');
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Hog', 'hand', 'p1') });
    const crew = new Set(s0.zones.battlefield.filter((id) => s0.objects[id]!.controller === 'p1'));
    for (let i = 0; i < 8 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending as unknown as { kind: string; options?: string[]; max?: number };
      if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d.options ?? []).slice(0, d.max ?? 0) });
      else s = answer(s, { kind: 'payCost', auto: true });
    }
    expect(s.zones.stack.length).toBe(1);
    expect([...crew].every((id) => s.objects[id]!.tapped === true)).toBe(true);
    expect(s.zones.graveyard['p1']!.filter((id) => nameOf(s, id) === 'Test Yard')).toHaveLength(0);
  });
  it('negative: 2 creatures and 4 cards pay only 6 of the 7 mana: not castable (and no mana is spendable)', () => {
    expect(labels(board(['Test B', 'Test G'], 4), 'p1')).not.toContain('Cast Test Hog');
  });
  it('negative: with only colorless creatures the {B/G} symbols cannot be paid (delve pays generic only)', () => {
    expect(labels(board(['Test C', 'Test C', 'Test C'], 6), 'p1')).not.toContain('Cast Test Hog');
  });
  it('a card cast from the graveyard (the spell is itself in the graveyard) can delve the other cards whatever their order (CR 601.2a, 702.66a)', () => {
    const SPOOK = compileCard({ name: 'Test Spook', layout: 'normal', mana_cost: '{4}', type_line: 'Creature — Spirit', oracle_text: "You may cast this card from your graveyard.\nConvoke, delve", colors: [], power: '2', toughness: '2' } as OracleCard);
    const mkd = [SPOOK, mk('Test C', []), mk('Test Yard', [], 'Sorcery')];
    for (const order of [['Test Spook', 'Test Yard', 'Test Yard', 'Test Yard'], ['Test Yard', 'Test Yard', 'Test Yard', 'Test Spook']]) {
      const s0 = scenario([], { defs: mkd, p1: { battlefield: ['Test C', 'Test C'], graveyard: order } });
      expect(labels(s0, 'p1'), order.join()).toContain('Cast Test Spook');
    }
  });
});
