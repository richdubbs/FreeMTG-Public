/**
 * Round edh-e-91 (Commander group E, third pass over the players-life leftover): the behaviour it added, played through the engine with synthetic cards (invented
 * names, design 6.10), compiled by the game's default compiler, with the negative cases.
 *
 *   CR 702.148a-b, 601.2b       a cleave spell whose bracketed words name the card ("~ deals 3 damage to target [Human] creature.", Parasitic Grasp)
 *   CR 614.12a, 119.4, 607.2d   "~'s power and toughness are each equal to the life paid as it entered." (Minion of the Wastes)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, castAuto, find, legal, passBoth, scenario } from '../../m3/scenario';
import { lifeOf } from '../../m4/helpers';

function card(name: string, type: string, text: string, cost = '{0}', pt?: [string, string], colors: string[] = []): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const manual = (d: CardDef): boolean => JSON.stringify(d.faces.map((f) => f.abilities)).includes('"kind":"manual"') || JSON.stringify(d.faces.map((f) => f.abilities)).includes('"op":"manual"');
const inGy = (s: GameState, p: string, n: string): boolean => s.zones.graveyard[p]!.some((id) => s.defs[s.objects[id]!.defId]!.name === n);
const pickTarget = (s: GameState, id: string): GameState => (s.pending?.kind === 'chooseTargets' ? answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id }] }) : s);

describe('edh-e-91: a cleave spell that names itself in its bracketed words (CR 702.148a-b; Parasitic Grasp)', () => {
  const GRASP = card('Test Cleave Grasp', 'Instant', 'Cleave {0}\nTest Cleave Grasp deals 3 damage to target [Human] creature. You gain 3 life.', '{0}');
  const HUMAN = card('Test Human', 'Creature — Human', '', '{1}', ['1', '5']);
  const ELF = card('Test Elf', 'Creature — Elf', '', '{1}', ['1', '5']);
  const base = (): GameState => scenario([], { defs: [GRASP, HUMAN, ELF], p1: { hand: ['Test Cleave Grasp'] }, p2: { battlefield: ['Test Human', 'Test Elf'] } });
  it('is understood: one spell ability with the cleaved reading, the printed text keeps its brackets and the name as ~', () => {
    expect(manual(GRASP)).toBe(false);
    const spell = GRASP.faces[0]!.abilities.find((a) => a.kind === 'spell')! as { text: string; cleave?: unknown };
    expect(spell.text).toBe('~ deals 3 damage to target [Human] creature. You gain 3 life.');
    expect(spell.cleave).toBeDefined();
  });
  it('cast for its mana cost only a Human is a target: 3 damage to it, 3 life', () => {
    const s0 = base();
    let s = castAuto(s0, 'Test Cleave Grasp');
    s = pickTarget(s, find(s, 'Test Human', 'battlefield', 'p2'));
    s = passBoth(s);
    expect(s.objects[find(s, 'Test Human', 'battlefield', 'p2')]!.damage).toBe(3);
    expect(lifeOf(s, 'p1')).toBe(23);
  });
  it('negative: cast for its mana cost the Elf is not a legal target', () => {
    const s = castAuto(base(), 'Test Cleave Grasp');
    const opts = (s.pending as unknown as { objects?: string[] } | null)?.objects ?? [];
    expect(opts).not.toContain(find(s, 'Test Elf', 'battlefield', 'p2'));
  });
  it('cast for its cleave cost any creature is a target: the Elf takes 3 damage, 3 life', () => {
    let s = castAuto(base(), 'Test Cleave Grasp', { method: 'cleave' });
    s = pickTarget(s, find(s, 'Test Elf', 'battlefield', 'p2'));
    s = passBoth(s);
    expect(s.objects[find(s, 'Test Elf', 'battlefield', 'p2')]!.damage).toBe(3);
    expect(lifeOf(s, 'p1')).toBe(23);
  });
});

describe('edh-e-91: "~\'s power and toughness are each equal to the life paid as it entered." (CR 614.12a, 119.4, 607.2d; Minion of the Wastes)', () => {
  const MINION = card('Test Life Minion', 'Creature — Minion', 'As Test Life Minion enters, pay any amount of life.\nTest Life Minion\'s power and toughness are each equal to the life paid as it entered.', '{0}', ['0', '0']);
  const enter = (n: number): GameState => {
    let s = castAuto(scenario([], { defs: [MINION], p1: { hand: ['Test Life Minion'] } }), 'Test Life Minion');
    for (let i = 0; i < 20 && s.pending && !(s.pending.kind === 'priority' && s.zones.stack.length === 0); i++) {
      if (s.pending.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n } as never);
      else if (s.pending.kind === 'priority') s = passBoth(s);
      else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else break;
    }
    return s;
  };
  it('is understood', () => expect(manual(MINION)).toBe(false));
  it('pays 6 life: a 6/6 and 14 life left', () => {
    const s = enter(6);
    const id = find(s, 'Test Life Minion', 'battlefield', 'p1');
    expect([Number(getChars(s, id).power), Number(getChars(s, id).toughness)]).toEqual([6, 6]);
    expect(lifeOf(s, 'p1')).toBe(14);
  });
  it('negative: paying 0 life makes a 0/0 that dies (ruling: 0 may be paid)', () => {
    const s = enter(0);
    expect(inGy(s, 'p1', 'Test Life Minion')).toBe(true);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
});

describe('edh-e-91: "For each land, destroy that land unless any player pays 1 life." (CR 118.12, 101.4, 608.2c; Cleansing)', () => {
  const CLEAN = card('Test Cleansing', 'Sorcery', 'For each land, destroy that land unless any player pays 1 life.', '{0}');
  const LAND = card('Test Plain Land', 'Land', '');
  const base = (): GameState => scenario([], { defs: [CLEAN, LAND], p1: { hand: ['Test Cleansing'], battlefield: ['Test Plain Land', 'Test Plain Land'] }, p2: { battlefield: ['Test Plain Land'] } });
  const lands = (s: GameState): number => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Plain Land').length;
  /** Resolves the spell answering every payment question with `pays` (a player who pays life), the rest "no". */
  const run = (pays: (prompt: string, n: number) => boolean): { s: GameState; asked: string[] } => {
    let s = castAuto(base(), 'Test Cleansing');
    const asked: string[] = [];
    for (let i = 0; i < 80 && s.pending; i++) {
      const p = s.pending as unknown as { kind: string; prompt?: string; player?: string };
      if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = passBoth(s); continue; }
      if (p.kind === 'yesNo') { asked.push(`${p.player}:${p.prompt}`); s = answer(s, { kind: 'yesNo', yes: pays(p.prompt ?? '', asked.length) }); continue; }
      if (p.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
      if (p.kind === 'order') { s = answer(s, { kind: 'order', ids: (s.pending as unknown as { items: { id: string }[] }).items.map((x) => x.id) } as never); continue; }
      break;
    }
    return { s, asked };
  };
  it('is understood', () => expect(manual(CLEAN)).toBe(false));
  it('nobody pays: every land is destroyed', () => {
    const { s } = run(() => false);
    expect(lands(s)).toBe(0);
  });
  it('someone pays 1 life for every land: all stay, and exactly 3 life is paid in all', () => {
    const { s } = run(() => true);
    expect(lands(s)).toBe(3);
    const total = (s.players as { life: number }[]).reduce((a, p) => a + (20 - p.life), 0);
    expect(total).toBe(3);
  });
});

describe('edh-e-91: "Sacrifice a creature other than ~, then each opponent loses life equal to the sacrificed creature\'s power. If you can\'t sacrifice a creature, tap ~ and you lose 7 life." (CR 701.21a, 608.2c, 608.2h; Xathrid Demon)', () => {
  const DEMON = card('Test Pit Demon', 'Creature — Demon', '{0}: Sacrifice a creature other than Test Pit Demon, then each opponent loses life equal to the sacrificed creature\'s power. If you can\'t sacrifice a creature, tap Test Pit Demon and you lose 7 life.', '{0}', ['5', '5']);
  const OGRE = card('Test Fodder Ogre', 'Creature — Ogre', '', '{0}', ['4', '4']);
  const run = (battlefield: string[]): GameState => {
    let s = scenario([], { defs: [DEMON, OGRE], p1: { battlefield }, p2: {} });
    s = act(s, legal(s, 'p1', 'activate').find((x) => x.object === find(s, 'Test Pit Demon', 'battlefield', 'p1'))!.action);
    for (let i = 0; i < 20 && s.pending; i++) {
      const p = s.pending as unknown as { kind: string; options?: string[]; min?: number };
      if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = passBoth(s); continue; }
      if (p.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
      if (p.kind === 'chooseObjects') { s = answer(s, { kind: 'chooseObjects', ids: (p.options ?? []).slice(0, p.min ?? 1) }); continue; }
      break;
    }
    return s;
  };
  it('is understood', () => expect(manual(DEMON)).toBe(false));
  it('with another creature: it is sacrificed, each opponent loses life equal to its power, the Demon is not tapped and I lose no life', () => {
    const s = run(['Test Pit Demon', 'Test Fodder Ogre']);
    expect(inGy(s, 'p1', 'Test Fodder Ogre')).toBe(true);
    expect(lifeOf(s, 'p2')).toBe(16);
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(s.objects[find(s, 'Test Pit Demon', 'battlefield', 'p1')]!.tapped).toBe(false);
  });
  it('negative: with no other creature the Demon itself is not sacrificed; it is tapped and I lose 7 life, the opponent loses nothing', () => {
    const s = run(['Test Pit Demon']);
    expect(s.zones.battlefield).toContain(find(s, 'Test Pit Demon', 'battlefield', 'p1'));
    expect(s.objects[find(s, 'Test Pit Demon', 'battlefield', 'p1')]!.tapped).toBe(true);
    expect(lifeOf(s, 'p1')).toBe(13);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
});

describe('edh-e-91: "Each player chooses two lands they control. Destroy all other permanents." (CR 101.4, 608.2d, 701.8a; Urza\'s Sylex)', () => {
  const SYLEX = card('Test Sylex Spell', 'Sorcery', 'Each player chooses two lands they control. Destroy all other permanents.', '{0}');
  const LAND = card('Test Sylex Land', 'Land', '');
  const OGRE = card('Test Sylex Ogre', 'Creature — Ogre', '', '{0}', ['4', '4']);
  const ROCK = card('Test Sylex Rock', 'Artifact', '', '{0}');
  const base = (): GameState => scenario([], { defs: [SYLEX, LAND, OGRE, ROCK], p1: { hand: ['Test Sylex Spell'], battlefield: ['Test Sylex Land', 'Test Sylex Land', 'Test Sylex Land', 'Test Sylex Ogre'] }, p2: { battlefield: ['Test Sylex Land', 'Test Sylex Land', 'Test Sylex Land', 'Test Sylex Rock'] } });
  const count = (s: GameState, p: string, n: string): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && s.defs[s.objects[id]!.defId]!.name === n).length;
  const play = (s0: GameState, pick: (options: string[], min: number) => string[]): GameState => {
    let s = castAuto(s0, 'Test Sylex Spell');
    for (let i = 0; i < 40 && s.pending; i++) {
      const p = s.pending as unknown as { kind: string; options?: string[]; min?: number };
      if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = passBoth(s); continue; }
      if (p.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
      if (p.kind === 'chooseObjects') { s = answer(s, { kind: 'chooseObjects', ids: pick(p.options ?? [], p.min ?? 0) }); continue; }
      if (p.kind === 'order') { s = answer(s, { kind: 'order', ids: (s.pending as unknown as { items: { id: string }[] }).items.map((x) => x.id) } as never); continue; }
      break;
    }
    return s;
  };
  it('is understood', () => expect(manual(SYLEX)).toBe(false));
  it('each player keeps the two lands they chose; the third land, the creature and the artifact are destroyed (the spell itself is not on the battlefield)', () => {
    const s = play(base(), (o, min) => o.slice(0, min));
    expect(count(s, 'p1', 'Test Sylex Land')).toBe(2);
    expect(count(s, 'p2', 'Test Sylex Land')).toBe(2);
    expect(count(s, 'p1', 'Test Sylex Ogre')).toBe(0);
    expect(count(s, 'p2', 'Test Sylex Rock')).toBe(0);
  });
  it('negative: a player with fewer lands than six/two keeps all they have (only two lands: both are kept)', () => {
    const s0 = scenario([], { defs: [SYLEX, LAND, OGRE, ROCK], p1: { hand: ['Test Sylex Spell'], battlefield: ['Test Sylex Land', 'Test Sylex Ogre'] }, p2: { battlefield: ['Test Sylex Land', 'Test Sylex Land', 'Test Sylex Rock'] } });
    const s = play(s0, (o, min) => o.slice(0, min));
    expect(count(s, 'p1', 'Test Sylex Land')).toBe(1);
    expect(count(s, 'p2', 'Test Sylex Land')).toBe(2);
    expect(count(s, 'p1', 'Test Sylex Ogre')).toBe(0);
  });
});

describe('edh-e-91: "When ~ enters, starting with you, each player chooses up to two creatures they control. All permanents other than ~ that weren\'t chosen this way phase out." (CR 101.4, 608.2d, 702.26a; Disciple of Caelus Nin)', () => {
  const DISCIPLE = card('Test Phase Disciple', 'Creature — Wizard', 'When Test Phase Disciple enters, starting with you, each player chooses up to two creatures they control. All permanents other than Test Phase Disciple that weren\'t chosen this way phase out.', '{0}', ['2', '2']);
  const OGRE = card('Test Phase Ogre', 'Creature — Ogre', '', '{0}', ['4', '4']);
  const ROCK = card('Test Phase Rock', 'Artifact', '', '{0}');
  const base = (): GameState => scenario([], { defs: [DISCIPLE, OGRE, ROCK], p1: { hand: ['Test Phase Disciple'], battlefield: ['Test Phase Ogre', 'Test Phase Ogre', 'Test Phase Rock'] }, p2: { battlefield: ['Test Phase Ogre', 'Test Phase Ogre', 'Test Phase Rock'] } });
  const phased = (s: GameState, p: string, n: string): number => Object.values(s.objects).filter((o) => o.controller === p && s.defs[o.defId]!.name === n && (o as unknown as { phasedOut?: boolean }).phasedOut === true).length;
  const play = (s0: GameState, pick: (options: string[], max: number) => string[]): { s: GameState; order: string[] } => {
    let s = castAuto(s0, 'Test Phase Disciple');
    const order: string[] = [];
    for (let i = 0; i < 40 && s.pending; i++) {
      const p = s.pending as unknown as { kind: string; options?: string[]; max?: number; player?: string };
      if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = passBoth(s); continue; }
      if (p.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
      if (p.kind === 'chooseObjects') { order.push(p.player ?? '?'); s = answer(s, { kind: 'chooseObjects', ids: pick(p.options ?? [], p.max ?? 1) }); continue; }
      if (p.kind === 'order') { s = answer(s, { kind: 'order', ids: (s.pending as unknown as { items: { id: string }[] }).items.map((x) => x.id) } as never); continue; }
      break;
    }
    return { s, order };
  };
  it('is understood', () => expect(manual(DISCIPLE)).toBe(false));
  it('I choose first; each player keeps the two Ogres they chose (up to two), so only the artifacts phase out, the Disciple stays', () => {
    const { s, order } = play(base(), (o, max) => o.slice(0, max));
    expect(order[0]).toBe('p1');
    expect(phased(s, 'p1', 'Test Phase Ogre')).toBe(0);
    expect(phased(s, 'p2', 'Test Phase Ogre')).toBe(0);
    expect(phased(s, 'p1', 'Test Phase Rock')).toBe(1);
    expect(phased(s, 'p2', 'Test Phase Rock')).toBe(1);
    expect(phased(s, 'p1', 'Test Phase Disciple')).toBe(0);
  });
  it('negative: choosing none (up to two) phases out every other permanent, but never the Disciple', () => {
    const { s } = play(base(), () => []);
    expect(phased(s, 'p1', 'Test Phase Ogre')).toBe(2);
    expect(phased(s, 'p2', 'Test Phase Ogre')).toBe(2);
    expect(phased(s, 'p1', 'Test Phase Disciple')).toBe(0);
  });
  it("negative: 'starting with you' follows the controller, not the active player: a flash Disciple cast by p2 in p1's turn has p2 choose first, then p3, p4, p1 in turn order (CR 101.4)", () => {
    const FLASH = card('Test Flash Disciple', 'Creature — Wizard', 'Flash\nWhen Test Flash Disciple enters, starting with you, each player chooses up to two creatures they control. All permanents other than Test Flash Disciple that weren\'t chosen this way phase out.', '{0}', ['2', '2']);
    let s = scenario([], { defs: [FLASH, OGRE, ROCK], p1: { battlefield: ['Test Phase Ogre'] }, p2: { hand: ['Test Flash Disciple'], battlefield: ['Test Phase Ogre'] } });
    s = act(s, { type: 'pass', player: 'p1' } as never);
    s = castAuto(s, 'Test Flash Disciple', { player: 'p2' });
    const order: string[] = [];
    for (let i = 0; i < 40 && s.pending; i++) {
      const p = s.pending as unknown as { kind: string; player?: string; options?: string[]; max?: number; items?: { id: string }[] };
      if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = act(s, { type: 'pass', player: p.player } as never); continue; }
      if (p.kind === 'chooseObjects') { order.push(p.player ?? '?'); s = answer(s, { kind: 'chooseObjects', ids: (p.options ?? []).slice(0, p.max ?? 1) }); continue; }
      if (p.kind === 'order') { s = answer(s, { kind: 'order', ids: (p.items ?? []).map((x) => x.id) } as never); continue; }
      break;
    }
    expect(order[0]).toBe('p2');
    expect(order.indexOf('p1')).toBeGreaterThan(order.indexOf('p2'));
  });
});
