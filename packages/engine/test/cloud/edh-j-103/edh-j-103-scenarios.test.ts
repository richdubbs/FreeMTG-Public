/**
 * edh-j-103: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, the cards' own wordings), in four-player
 * games. Each test is named after the rule it checks, with its negative case.
 *
 *   CR 700.2, 608.2c, 509.1b-c   "Whenever you scry, choose one and ~ gets +1/+1 until end of turn. • ~ must be blocked this turn if able. • ~ can't be blocked by more than one creature each
 *                                combat this turn." (Glorfindel, Dauntless Rescuer): the +1/+1 whichever mode is chosen, then the chosen mode's restriction on blocks
 *   CR 120.3, 608.2c, 115.3     "Target creature an opponent controls deals damage equal to its power to each other creature that player controls, then each of those creatures deals damage equal to its
 *                                power to that creature." (Alpha Brawl): the target hits the others, then every one of the others (even one that took lethal damage) hits the target
 *   CR 701.20a, 601.2, 608.2c, 614.15 "Target opponent reveals the top seven cards of their library. You may cast an instant or sorcery spell from among them without paying its mana cost. Then that player puts the
 *                                rest into their graveyard. If there are two or more instant and/or sorcery cards in your graveyard, you may cast up to two ... instead of one." (Talent of the Telepath)
 *   CR 406.3, 406.3a, 607.2a, 601.2   "... exile them face down. Then you may cast a Hero or noncreature spell from among cards exiled with ~ without paying its mana cost." (Scarlet Witch, Chaotic
 *                                Avenger): the cards exiled face down are read by what they are; only a Hero or noncreature card may be cast
 */
import { describe, expect, it } from 'vitest';
import { applyAction, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act as mact, answer as manswer, mpScenario, pass as mpass } from '../../m12/rules/helpers';
import { card, full, pt, resolveAll } from '../cmd3/helpers';
import { activatedAbilities } from '../../../src/rules/abilities';
import { declareAttackers, passUntil, toDeclareAttackers } from '../../m4/helpers';

const bf = (s: GameState, defId: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && (p === undefined || s.objects[id]!.controller === p));

describe('CR 700.2, 608.2c: "choose one and ~ gets +1/+1 until end of turn." (Glorfindel, Dauntless Rescuer)', () => {
  const WALKER = card('Test Mirewalker', 'Legendary Creature — Elf', 'Whenever you scry, choose one and ~ gets +1/+1 until end of turn.\n• ~ must be blocked this turn if able.\n• ~ can\'t be blocked by more than one creature each combat this turn.', ['2', '2']);
  const ROD = card('Test Scry Rod', 'Artifact', '{T}: Scry 1.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const game = (): GameState => mpScenario({
    defs: [WALKER, ROD, BEAR],
    zones: { p1: { battlefield: ['Test Mirewalker', 'Test Scry Rod'] }, p2: { battlefield: ['Test Bear', 'Test Bear'] } },
  });
  /** Activates the rod and answers the scry and the mode (`mode` is the index of the mode); everything else is passed. */
  function scryAndChoose(s0: GameState, mode: number): GameState {
    const rod = bf(s0, 'Test Scry Rod')[0]!;
    let s = mact(s0, { type: 'activate', player: 'p1', source: rod, ability: activatedAbilities(s0, s0.objects[rod]!)[0]!.key } as never);
    for (let i = 0; i < 30; i++) {
      const p = s.pending as never as { kind: string } | null;
      if (p === null || s.result) break;
      if (p.kind === 'chooseObjects') s = manswer(s, { kind: 'chooseObjects', ids: [] });
      else if (p.kind === 'chooseOption') s = manswer(s, { kind: 'chooseOption', ids: [String(mode)] });
      else if (p.kind === 'priority' && s.zones.stack.length > 0) s = mpass(s);
      else break;
    }
    return s;
  }
  const blockWith = (s: GameState, blockers: ObjectId[], attacker: ObjectId): ReturnType<typeof applyAction> => {
    const d = s.pending!;
    return applyAction(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareBlockers', blocks: blockers.map((b) => ({ blocker: b, attacker })) } });
  };
  function toBlocks(s0: GameState): GameState {
    const w = bf(s0, 'Test Mirewalker')[0]!;
    let s = declareAttackers(toDeclareAttackers(s0), [[w, 'p2']]);
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers', 'the declare blockers decision');
    return s;
  }

  it('compiles full with the mode count and its own instruction in the header', () => {
    expect(full(WALKER)).toBe(true);
    expect(JSON.stringify(WALKER.faces[0]!.abilities)).toContain('"ownFirst":true');
  });

  it('CR 700.2, 608.2c: the +1/+1 is done whichever mode is chosen', () => {
    for (const mode of [0, 1]) {
      const s = scryAndChoose(game(), mode);
      expect(pt(s, bf(s, 'Test Mirewalker')[0]!)).toBe('3/3');
    }
  });

  it('CR 700.2: no scry, no trigger: the creature stays 2/2', () => {
    const s0 = game();
    expect(pt(s0, bf(s0, 'Test Mirewalker')[0]!)).toBe('2/2');
  });

  it('CR 509.1c, first mode: must be blocked if able: no blockers declared is refused, a block is fine', () => {
    const s = toBlocks(scryAndChoose(game(), 0));
    const w = bf(s, 'Test Mirewalker')[0]!;
    expect(blockWith(s, [], w).error).toBeDefined();
    expect(blockWith(s, [bf(s, 'Test Bear', 'p2')[0]!], w).error).toBeUndefined();
  });

  it('CR 509.1b, second mode: can\'t be blocked by more than one creature: two blockers refused, one allowed, none allowed', () => {
    const s = toBlocks(scryAndChoose(game(), 1));
    const w = bf(s, 'Test Mirewalker')[0]!;
    const [b1, b2] = bf(s, 'Test Bear', 'p2');
    expect(blockWith(s, [b1!, b2!], w).error).toBeDefined();
    expect(blockWith(s, [b1!], w).error).toBeUndefined();
    expect(blockWith(s, [], w).error).toBeUndefined();
  });

  it('CR 509.1c negative: the second mode does not force a block, the first one does not limit blockers', () => {
    const s0 = toBlocks(scryAndChoose(game(), 0));
    const w = bf(s0, 'Test Mirewalker')[0]!;
    const [b1, b2] = bf(s0, 'Test Bear', 'p2');
    expect(blockWith(s0, [b1!, b2!], w).error).toBeUndefined();
  });
});

describe('CR 406.3, 607.2a, 601.2: "exile them face down. Then you may cast a Hero or noncreature spell from among cards exiled with ~ without paying its mana cost." (Scarlet Witch, Chaotic Avenger)', () => {
  const CASTER = card('Test Hexcaster', 'Legendary Creature — Mutant Hero', 'Flying\nWhenever ~ deals combat damage to a player, look at the top two cards of your library, then exile them face down. Then you may cast a Hero or noncreature spell from among cards exiled with ~ without paying its mana cost.', ['2', '2']);
  const HERO = card('Test Hero Elf', 'Creature — Elf Hero', '', ['1', '1'], '{5}');
  const PLAIN = card('Test Plain Ogre', 'Creature — Ogre', '', ['3', '3'], '{4}');
  const SPELL = card('Test Gain Spell', 'Sorcery', 'You gain 5 life.', undefined, '{4}');
  const game = (top: string[]): GameState => mpScenario({
    defs: [CASTER, HERO, PLAIN, SPELL],
    zones: { p1: { battlefield: ['Test Hexcaster'], library: ['Plains', ...top] } }, // the first card is the draw of the turn
  });
  /** Attacks with the caster; answers the cast question with `pick` (a card name, or none) when one is asked. Returns the state and the names offered. */
  function play(top: string[], pick?: string): { s: GameState; offered: string[][] } {
    let s = game(top);
    const w = bf(s, 'Test Hexcaster')[0]!;
    s = declareAttackers(toDeclareAttackers(s), [[w, 'p2']]);
    const offered: string[][] = [];
    for (let i = 0; i < 40 && !s.result; i++) {
      const p = s.pending as never as { kind: string; options?: ObjectId[]; min?: number };
      if (p === null) break;
      if (p.kind === 'chooseObjects') {
        const names = (p.options ?? []).map((id) => s.defs[s.objects[id]!.defId]!.name);
        offered.push(names);
        const ids = pick === undefined ? [] : (p.options ?? []).filter((id) => s.defs[s.objects[id]!.defId]!.name === pick);
        s = manswer(s, { kind: 'chooseObjects', ids });
      } else if (p.kind === 'yesNo') s = manswer(s, { kind: 'yesNo', yes: true });
      else if (p.kind === 'declareBlockers') s = manswer(s, { kind: 'declareBlockers', blocks: [] });
      else if (p.kind === 'payCost') s = manswer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'priority') { if (s.turn.step === 'main2' || s.turn.step === 'endCombat') break; s = mpass(s); }
      else throw new Error(`unexpected ${p.kind}: ${JSON.stringify(p).slice(0, 200)}`);
    }
    return { s, offered };
  }

  it('compiles full', () => { expect(full(CASTER)).toBe(true); });

  it('CR 406.3a, 601.2: of the two cards exiled face down only the Hero or noncreature one is offered; it is cast for free', () => {
    const { s, offered } = play(['Test Plain Ogre', 'Test Hero Elf'], 'Test Hero Elf');
    expect(offered.flat().sort()).toEqual(['Test Hero Elf']);
    expect(bf(s, 'Test Hero Elf', 'p1')).toHaveLength(1);
    expect(bf(s, 'Test Plain Ogre')).toHaveLength(0);
    const ogre = s.zones.exile.filter((id) => s.objects[id]!.defId === 'Test Plain Ogre');
    expect(ogre).toHaveLength(1);
    expect(s.objects[ogre[0]!]!.faceDown).toBe(true);
  });

  it('CR 601.2: a noncreature spell is offered too, and cast without paying its mana cost (no mana at all)', () => {
    const { s, offered } = play(['Test Plain Ogre', 'Test Gain Spell'], 'Test Gain Spell');
    expect(offered.flat()).toEqual(['Test Gain Spell']);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(25);
  });

  it('negative: two plain creatures exiled face down offer nothing and stay exiled', () => {
    const { s, offered } = play(['Test Plain Ogre', 'Test Plain Ogre']);
    expect(offered.flat()).toEqual([]);
    expect(s.zones.exile.filter((id) => s.objects[id]!.defId === 'Test Plain Ogre')).toHaveLength(2);
  });

  it('"may": declining the offered Hero leaves it in exile', () => {
    const { s, offered } = play(['Test Hero Elf', 'Test Plain Ogre']);
    expect(offered.flat()).toEqual(['Test Hero Elf']);
    expect(bf(s, 'Test Hero Elf')).toHaveLength(0);
  });
});

describe('CR 120.3, 608.2c: "Target creature an opponent controls deals damage equal to its power to each other creature that player controls, then each of those creatures deals damage equal to its power to that creature." (Alpha Brawl)', () => {
  const BRAWL = card('Test Pack Brawl', 'Sorcery', 'Target creature an opponent controls deals damage equal to its power to each other creature that player controls, then each of those creatures deals damage equal to its power to that creature.');
  const ALPHA = card('Test Alpha Wolf', 'Creature — Wolf', '', ['3', '4']);
  const TANK = card('Test Tank Boar', 'Creature — Boar', '', ['2', '5']);
  const PUP = card('Test Pup Rat', 'Creature — Rat', '', ['1', '1']);
  const OTHER = card('Test Bystander Ox', 'Creature — Ox', '', ['4', '4']);
  const game = (): GameState => mpScenario({
    defs: [BRAWL, ALPHA, TANK, PUP, OTHER],
    zones: { p1: { hand: ['Test Pack Brawl'], battlefield: ['Test Bystander Ox'] }, p2: { battlefield: ['Test Alpha Wolf', 'Test Tank Boar', 'Test Pup Rat'] }, p3: { battlefield: ['Test Bystander Ox'] } },
  });
  const brawl = (s0: GameState): GameState => {
    const target = bf(s0, 'Test Alpha Wolf', 'p2')[0]!;
    let s = mact(s0, { type: 'cast', player: 'p1', card: s0.zones.hand['p1']![0]! } as never);
    for (let i = 0; i < 20 && s.pending !== null && s.pending !== undefined; i++) {
      const p = s.pending as never as { kind: string };
      if (p.kind === 'chooseTargets') s = manswer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] });
      else if (p.kind === 'payCost') s = manswer(s, { kind: 'payCost', auto: true });
      else break;
    }
    return resolveAll(s);
  };

  it('compiles full; the group excludes the target', () => {
    expect(full(BRAWL)).toBe(true);
    expect(JSON.stringify(BRAWL.faces[0]!.abilities)).toContain('"not":{"is":{"ref":"target"');
  });

  it('CR 120.3: the target deals its power to each other creature of its controller; each of those then deals its own power to the target', () => {
    const s = brawl(game());
    const wolf = bf(s, 'Test Alpha Wolf', 'p2')[0]!;
    const boar = bf(s, 'Test Tank Boar', 'p2')[0]!;
    expect(s.objects[boar]!.damage).toBe(3); // the target's 3 power
    expect(bf(s, 'Test Pup Rat', 'p2')).toHaveLength(0); // 3 damage to a 1/1
    expect(s.objects[wolf]!.damage).toBe(3); // 2 (the boar) + 1 (the rat, which had taken lethal damage but was still on the battlefield)
  });

  it('CR 115.3 negative: the target is not hit by its own damage, and the creatures of the caster and of another opponent are untouched', () => {
    const s = brawl(game());
    for (const id of bf(s, 'Test Bystander Ox')) expect(s.objects[id]!.damage).toBe(0);
    const wolf = bf(s, 'Test Alpha Wolf', 'p2')[0]!;
    expect(s.objects[wolf]!.damage).toBe(3); // not 6: it did not damage itself
  });
});

describe('CR 701.20a, 601.2, 614.15: "Target opponent reveals the top seven cards of their library. You may cast an instant or sorcery spell from among them without paying its mana cost. Then that player puts the rest into their graveyard. ... up to two ... instead of one." (Talent of the Telepath)', () => {
  const TALENT = card('Test Telepathy', 'Sorcery', 'Target opponent reveals the top seven cards of their library. You may cast an instant or sorcery spell from among them without paying its mana cost. Then that player puts the rest into their graveyard.\nSpell mastery \u2014 If there are two or more instant and/or sorcery cards in your graveyard, you may cast up to two instant and/or sorcery spells from among the revealed cards instead of one.', undefined, '{0}');
  const GAIN = card('Test Gain Spell', 'Sorcery', 'You gain 5 life.', undefined, '{4}');
  const SIP = card('Test Sip Instant', 'Instant', 'You gain 1 life.', undefined, '{3}');
  const OGRE = card('Test Plain Ogre', 'Creature \u2014 Ogre', '', ['3', '3'], '{4}');
  const TOP = ['Test Gain Spell', 'Test Sip Instant', 'Test Plain Ogre', 'Plains', 'Plains', 'Plains', 'Plains'];
  const game = (mastery: boolean): GameState => mpScenario({
    defs: [TALENT, GAIN, SIP, OGRE],
    zones: { p1: { hand: ['Test Telepathy'], graveyard: mastery ? ['Test Sip Instant', 'Test Sip Instant'] : [] }, p2: { library: TOP } },
  });
  /** Casts the spell at p2; casts every spell offered (each choice takes all the options it may). */
  function play(mastery: boolean, take: number): { s: GameState; offered: string[][] } {
    const s0 = game(mastery);
    let s = mact(s0, { type: 'cast', player: 'p1', card: s0.zones.hand['p1']![0]! } as never);
    const offered: string[][] = [];
    for (let i = 0; i < 40 && s.pending !== null && s.pending !== undefined && !s.result; i++) {
      const p = s.pending as never as { kind: string; options?: ObjectId[]; max?: number };
      if (p.kind === 'chooseTargets') s = manswer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
      else if (p.kind === 'payCost') s = manswer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'chooseObjects') {
        offered.push((p.options ?? []).map((id) => s.defs[s.objects[id]!.defId]!.name));
        s = manswer(s, { kind: 'chooseObjects', ids: (p.options ?? []).slice(0, Math.min(take, p.max ?? 1)) });
      } else if (p.kind === 'order') s = manswer(s, { kind: 'order', ids: (p as never as { items: { id: string }[] }).items.map((x) => x.id) });
      else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = mpass(s); }
      else throw new Error(`unexpected ${p.kind}: ${JSON.stringify(p).slice(0, 200)}`);
    }
    return { s, offered };
  }
  const yard = (s: GameState, p: PlayerId): string[] => (s.zones.graveyard[p] ?? []).map((id) => s.defs[s.objects[id]!.defId]!.name);

  it('compiles full', () => { expect(full(TALENT)).toBe(true); });

  it('CR 701.20a, 601.2: without spell mastery one instant or sorcery is offered (never the creature or a land) and cast free; the rest of the seven goes to the opponent\'s graveyard', () => {
    const { s, offered } = play(false, 2);
    expect(offered[0]!.sort()).toEqual(['Test Gain Spell', 'Test Sip Instant']);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(25); // the sorcery, the first listed; only ONE was cast
    const gone = yard(s, 'p2'); // the six cards left (the instant, the creature, four lands) and the sorcery that resolved: a spell goes to its owner's graveyard
    expect(gone).toContain('Test Plain Ogre');
    expect(gone).toContain('Test Sip Instant');
    expect(gone).toHaveLength(7);
    expect(s.zones.library['p2']!.every((id) => s.objects[id]!.defId === 'Plains')).toBe(true);
    expect((s.zones.graveyard['p2'] ?? []).some((id) => s.objects[id]!.defId === 'Test Sip Instant' && s.objects[id]!.zone === 'graveyard')).toBe(true);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(25); // the Sip Instant was NOT cast: it was the rest
  });

  it('CR 614.15: with two instant and/or sorcery cards in your graveyard you may cast up to two instead of one', () => {
    const { s } = play(true, 2);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(26); // +5 and +1 on resolution: both were cast
    expect(yard(s, 'p2')).toHaveLength(7); // both resolved into their owner's graveyard with the five cards left
  });

  it('negative: one instant and/or sorcery in your graveyard is not enough', () => {
    const s0 = mpScenario({ defs: [TALENT, GAIN, SIP, OGRE], zones: { p1: { hand: ['Test Telepathy'], graveyard: ['Test Sip Instant'] }, p2: { library: TOP } } });
    let s = mact(s0, { type: 'cast', player: 'p1', card: s0.zones.hand['p1']![0]! } as never);
    let max = -1;
    for (let i = 0; i < 40 && s.pending !== null && s.pending !== undefined && !s.result; i++) {
      const p = s.pending as never as { kind: string; options?: ObjectId[]; max?: number };
      if (p.kind === 'chooseTargets') s = manswer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
      else if (p.kind === 'payCost') s = manswer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'chooseObjects') { max = p.max ?? -1; s = manswer(s, { kind: 'chooseObjects', ids: [] }); }
      else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = mpass(s); }
      else break;
    }
    expect(max).toBe(1);
  });
});

describe('CR 608.2g, 700.2: review findings of edh-j-103', () => {
  it('Talent of the Telepath (ruling 2015-06-22): a chosen spell that can\'t be cast (no legal target) goes to the opponent\'s graveyard with the rest, not back on top of the library', () => {
    const TALENT = card('Test Telepathy', 'Sorcery', 'Target opponent reveals the top seven cards of their library. You may cast an instant or sorcery spell from among them without paying its mana cost. Then that player puts the rest into their graveyard.', undefined, '{0}');
    const SHATTER = card('Test Shatter', 'Instant', 'Destroy target artifact.', undefined, '{2}');
    const s0 = mpScenario({ defs: [TALENT, SHATTER], zones: { p1: { hand: ['Test Telepathy'] }, p2: { library: ['Test Shatter', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains'] } } });
    let s = mact(s0, { type: 'cast', player: 'p1', card: s0.zones.hand['p1']![0]! } as never);
    for (let i = 0; i < 40 && s.pending !== null && s.pending !== undefined && !s.result; i++) {
      const p = s.pending as never as { kind: string; options?: ObjectId[] };
      if (p.kind === 'chooseTargets') s = manswer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
      else if (p.kind === 'payCost') s = manswer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'chooseObjects') s = manswer(s, { kind: 'chooseObjects', ids: (p.options ?? []).slice(0, 1) });
      else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = mpass(s); }
      else break;
    }
    expect((s.zones.graveyard['p2'] ?? []).some((id) => s.objects[id]!.defId === 'Test Shatter')).toBe(true);
    expect(s.zones.library['p2']!.some((id) => s.objects[id]!.defId === 'Test Shatter')).toBe(false);
  });
  it('ownFirst: with targets in both the own instruction and the chosen mode each gets its own target', () => {
    const W = card('Test Ownwalker', 'Legendary Creature \u2014 Elf', 'Whenever you scry, choose one and ~ deals 1 damage to any target.\n\u2022 ~ deals 2 damage to target creature.\n\u2022 You gain 2 life.', ['2', '2']);
    const ROD = card('Test Scry Rod', 'Artifact', '{T}: Scry 1.');
    const BEAR = card('Test Bear', 'Creature \u2014 Bear', '', ['2', '5']);
    const s0 = mpScenario({ defs: [W, ROD, BEAR], zones: { p1: { battlefield: ['Test Ownwalker', 'Test Scry Rod'] }, p2: { battlefield: ['Test Bear'] } } });
    const bear = bf(s0, 'Test Bear')[0]!;
    const rod = bf(s0, 'Test Scry Rod')[0]!;
    let s = mact(s0, { type: 'activate', player: 'p1', source: rod, ability: activatedAbilities(s0, s0.objects[rod]!)[0]!.key } as never);
    const asked: string[] = [];
    for (let i = 0; i < 40 && s.pending !== null && s.pending !== undefined && !s.result; i++) {
      const p = s.pending as never as { kind: string; prompt: string };
      if (p.kind === 'chooseObjects') s = manswer(s, { kind: 'chooseObjects', ids: [] });
      else if (p.kind === 'chooseOption') s = manswer(s, { kind: 'chooseOption', ids: ['0'] });
      else if (p.kind === 'chooseTargets') { asked.push(p.prompt); s = manswer(s, { kind: 'chooseTargets', targets: asked.length === 1 ? [{ kind: 'player', id: 'p2' }] : [{ kind: 'object', id: bear }] } as never); }
      else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = mpass(s); }
      else break;
    }
    expect(asked).toHaveLength(2);
    expect(s.players.find((x) => x.id === 'p2')!.life).toBe(19); // the own instruction's 1 damage went to the player
    expect(s.objects[bear]!.damage).toBe(2); // the mode's 2 damage went to the creature
  });
});
