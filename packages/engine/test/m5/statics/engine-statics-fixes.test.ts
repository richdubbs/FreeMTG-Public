import { describe, expect, it } from 'vitest';
import { getChars, legalActions, type GameState } from '../../../src/index';
import { clone } from '../../../src/util/clone';
import { act, answer, castAuto, find, legal, pass, passBoth, scenario } from '../../m3/scenario';
import { activate, cast, countOn, resolveAll, target } from '../cr-examples/helpers';
import { reduceColored, reduceGeneric } from '../../../src/rules/payment-options';

const L = (n: number, name: string): string[] => Array(n).fill(name);
const castLabels = (s: GameState, p = 'p1'): string[] => legalActions(s, p).filter((a) => a.kind === 'cast').map((a) => a.label);
const activatedKeys = (s: GameState, id: string): string[] => getChars(s, id).abilities.filter((a) => a.def.kind === 'activated').map((a) => a.key);

describe('layer 6 dependency on abilities read from other objects (CR 613.8a)', () => {
  it('Necrotic Ooze older than Yixlid Jailer gets no graveyard ability', () => {
    const s = scenario(['Necrotic Ooze', 'Yixlid Jailer', 'Mannichi, the Fevered Dream'], { p1: { battlefield: ['Necrotic Ooze', 'Yixlid Jailer'], graveyard: ['Mannichi, the Fevered Dream'] } });
    expect(activatedKeys(s, find(s, 'Necrotic Ooze', 'battlefield'))).toEqual([]);
  });
  it('Necrotic Ooze older than Yixlid Jailer: no Mirror Entity ability offered', () => {
    const s = scenario(['Necrotic Ooze', 'Yixlid Jailer', 'Mirror Entity', 'Plains'], {
      p1: { graveyard: ['Mirror Entity'], battlefield: ['Necrotic Ooze', 'Yixlid Jailer', 'Plains', 'Plains', 'Plains'] },
    });
    expect(legal(s, 'p1').some((a) => a.kind === 'activate' && /Necrotic Ooze/.test(a.label) && /creatures you control/i.test(a.label))).toBe(false);
  });
  it('Necrotic Ooze younger than Yixlid Jailer gets nothing either', () => {
    const s = scenario(['Necrotic Ooze', 'Yixlid Jailer', 'Mannichi, the Fevered Dream'], { p1: { battlefield: ['Yixlid Jailer', 'Necrotic Ooze'], graveyard: ['Mannichi, the Fevered Dream'] } });
    expect(activatedKeys(s, find(s, 'Necrotic Ooze', 'battlefield'))).toEqual([]);
  });
  it('Necrotic Ooze without the Jailer has the graveyard ability', () => {
    const s = scenario(['Necrotic Ooze', 'Mannichi, the Fevered Dream'], { p1: { battlefield: ['Necrotic Ooze'], graveyard: ['Mannichi, the Fevered Dream'] } });
    expect(activatedKeys(s, find(s, 'Necrotic Ooze', 'battlefield')).length).toBeGreaterThan(0);
  });
});

describe('layer 4 dependency through a static ability condition (CR 613.8a)', () => {
  it('Starfield of Nyx + Enchanted Evening: the artifacts are creatures', () => {
    for (const order of [
      ['Enchanted Evening', 'Starfield of Nyx', 'Panharmonicon', 'Static Orb', 'Void Mirror'],
      ['Starfield of Nyx', 'Enchanted Evening', 'Panharmonicon', 'Static Orb', 'Void Mirror'],
    ]) {
      const s = scenario(['Starfield of Nyx', 'Enchanted Evening', 'Panharmonicon', 'Static Orb', 'Void Mirror'], { p1: { battlefield: order } });
      const c = getChars(s, find(s, 'Panharmonicon', 'battlefield'));
      expect(c.types).toContain('Creature');
      expect([c.power, c.toughness]).toEqual(['4', '4']);
    }
  });
});

describe("Volrath's Shapeshifter has the full text of the top creature card (card rulings)", () => {
  it('takes name, colour, types and P/T of Serra Angel', () => {
    const s = scenario(["Volrath's Shapeshifter", 'Serra Angel'], { p1: { battlefield: ["Volrath's Shapeshifter"], graveyard: ['Serra Angel'] } });
    const c = getChars(s, find(s, "Volrath's Shapeshifter", 'battlefield'));
    expect(c.names).toEqual(['Serra Angel']);
    expect(c.colors).toEqual(['W']);
    expect(c.types).toEqual(['Creature']);
    expect(c.subtypes).toEqual(['Angel']);
    expect([c.power, c.toughness]).toEqual(['4', '4']);
    expect(c.keywords.map((k) => k.keyword)).toEqual(expect.arrayContaining(['flying', 'vigilance']));
    expect(c.abilities.some((a) => a.def.kind === 'activated')).toBe(true); // its own "{2}: Discard a card."
  });
});

describe('X spells and "can\'t cast spells with mana value N" (CR 601.2b, 601.2e)', () => {
  it('Brisela does not stop Fireball before X is chosen', () => {
    let s = scenario(['Brisela, Voice of Nightmares', 'Fireball', 'Mountain'], { p1: { hand: ['Fireball'], battlefield: L(8, 'Mountain') }, p2: { battlefield: ['Brisela, Voice of Nightmares'] } });
    expect(castLabels(s)).toContain('Cast Fireball');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Fireball', 'hand') });
    s = answer(s, { kind: 'chooseNumber', n: 5 });
    expect(s.pending?.kind).toBe('chooseTargets');
  });
});

describe('generic reductions and {2/B} (CR 601.2f)', () => {
  it('Baral makes Beseech the Queen castable with five Islands', () => {
    const s = scenario(['Beseech the Queen', 'Baral, Chief of Compliance', 'Island'], { p1: { hand: ['Beseech the Queen'], battlefield: ['Baral, Chief of Compliance', ...L(5, 'Island')] } });
    expect(castLabels(s)).toContain('Cast Beseech the Queen');
  });
});

describe("Konda's Banner and the equipped creature", () => {
  it('Isamaru shares a colour and a type with itself', () => {
    let s = scenario(["Konda's Banner", 'Isamaru, Hound of Konda', 'Elite Vanguard', 'Mountain'], { p1: { battlefield: ["Konda's Banner", 'Isamaru, Hound of Konda', 'Elite Vanguard', 'Mountain', 'Mountain'] } });
    const isamaru = find(s, 'Isamaru, Hound of Konda', 'battlefield');
    s = resolveAll(activate(s, find(s, "Konda's Banner", 'battlefield'), [target(isamaru)], /Equip/));
    const ptOf = (id: string): string => { const c = getChars(s, id); return `${c.power}/${c.toughness}`; };
    expect(ptOf(find(s, 'Elite Vanguard', 'battlefield'))).toBe('3/2');
    expect(ptOf(isamaru)).toBe('4/4');
  });
});

describe('a creature type given to a spell by another card (CR 601.2f)', () => {
  const mana = (s: GameState, m: string): GameState => { const t = clone(s); for (const c of m) t.players[0]!.manaPool.push({ type: c as never } as never); return t; };
  const resolve = (s: GameState, type?: string): GameState => {
    let t = s;
    for (let i = 0; i < 20 && t.zones.stack.length > 0; i++) {
      if (t.pending?.kind === 'chooseName') t = answer(t, { kind: 'chooseName', name: type! } as never);
      else if (t.pending?.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true } as never);
      else t = pass(t);
    }
    return t;
  };
  const castCard = (s: GameState, name: string): GameState => {
    let t = act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
    while (t.pending?.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true } as never);
    return t;
  };
  it("Herald's Horn + Conspiracy reduce Grizzly Bears", () => {
    let s = scenario(["Herald's Horn", 'Conspiracy', 'Grizzly Bears'], { p1: { hand: ["Herald's Horn", 'Conspiracy', 'Grizzly Bears'] } });
    s = resolve(castCard(mana(s, 'CCC'), "Herald's Horn"), 'Goblin');
    s = resolve(castCard(mana(s, 'BBCCC'), 'Conspiracy'), 'Goblin');
    s = resolve(castCard(mana(s, 'G'), 'Grizzly Bears'));
    expect(countOn(s, 'Grizzly Bears')).toBe(1);
  }, 30000);
  it("Progenitor's Icon + Conspiracy give Grizzly Bears flash", () => {
    let s = scenario(["Progenitor's Icon", 'Conspiracy', 'Grizzly Bears', 'Shock'], { p1: { hand: ["Progenitor's Icon", 'Conspiracy', 'Grizzly Bears', 'Shock'] } });
    s = resolve(castCard(mana(s, 'CCC'), "Progenitor's Icon"), 'Goblin');
    s = resolve(castCard(mana(s, 'BBCCC'), 'Conspiracy'), 'Goblin');
    const icon = find(s, "Progenitor's Icon", 'battlefield');
    const la = legalActions(s, 'p1').find((a) => a.kind === 'activate' && (a as { object?: string }).object === icon && /flash/i.test(a.label))!;
    s = resolve(act(s, la.action));
    s = act(mana(s, 'RGG'), { type: 'cast', player: 'p1', card: find(s, 'Shock', 'hand') });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
    s = castCard(s, 'Grizzly Bears');
    expect(s.zones.stack.length).toBe(2);
  }, 30000);
});

describe('Angry Mob without its abilities (CR 208.2a, 604.3)', () => {
  it('is a 2/2 and dies to Lightning Bolt', () => {
    let s = scenario(['Stop Cold', 'Angry Mob', 'Island', 'Lightning Bolt', 'Mountain'], { p1: { battlefield: ['Angry Mob', ...L(8, 'Island')], hand: ['Stop Cold'] }, p2: { battlefield: ['Mountain'], hand: ['Lightning Bolt'] } });
    const id = find(s, 'Angry Mob', 'battlefield');
    s = resolveAll(cast(s, 'Stop Cold', [target(id)]));
    expect([getChars(s, id).power, getChars(s, id).toughness]).toEqual(['2', '2']);
    while (s.pending?.player !== 'p2') s = pass(s);
    s = passBoth(castAuto(s, 'Lightning Bolt', { player: 'p2', answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id }] }] }));
    expect(s.objects[id]?.zone).not.toBe('battlefield');
  });
});

describe('a noncreature permanent has no power or toughness (CR 208.3)', () => {
  it('Tarmogoyf under Imprisoned in the Moon', () => {
    let s = scenario(['Imprisoned in the Moon', 'Tarmogoyf', 'Island'], { p1: { hand: ['Imprisoned in the Moon'], battlefield: L(3, 'Island') }, p2: { battlefield: ['Tarmogoyf'] } });
    const goyf = find(s, 'Tarmogoyf', 'battlefield');
    s = resolveAll(cast(s, 'Imprisoned in the Moon', [target(goyf)]));
    const c = getChars(s, goyf);
    expect(c.types).toEqual(['Land']);
    expect(c.power).toBeUndefined();
    expect(c.toughness).toBeUndefined();
  });
});

describe('two permissions to cast the top card of the library (CR 601.3)', () => {
  it("Bolas's Citadel + Future Sight, no mana: the Bolt can be cast for life", () => {
    const s = scenario(["Bolas's Citadel", 'Future Sight', 'Lightning Bolt', 'Swamp'], { p1: { battlefield: ["Bolas's Citadel", 'Future Sight'], library: ['Lightning Bolt', 'Swamp'] } });
    expect(castLabels(s).length).toBeGreaterThan(0);
  });
});

describe('two permissions to cast the top card: the player picks', () => {
  it("Bolas's Citadel + Future Sight with mana: both ways are offered, the life way pays life", () => {
    let s = scenario(["Bolas's Citadel", 'Future Sight', 'Lightning Bolt', 'Mountain'], { p1: { battlefield: ["Bolas's Citadel", 'Future Sight', 'Mountain'], library: ['Lightning Bolt', 'Mountain'] } });
    const labels = castLabels(s);
    expect(labels).toEqual(expect.arrayContaining(['Cast Lightning Bolt from library (pay mana)', 'Cast Lightning Bolt from library (pay life)']));
    const la = legalActions(s, 'p1').find((a) => a.label === 'Cast Lightning Bolt from library (pay life)')!;
    s = act(s, la.action);
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
    expect(s.players[0]!.life).toBe(19);
    expect(s.objects[find(s, 'Mountain', 'battlefield')]!.tapped).toBe(false);
  });
});

describe('neighbours of the fixes', () => {
  it('Cairn Wanderer older than Yixlid Jailer gets no keyword from a graveyard card (CR 613.8a)', () => {
    const s = scenario(['Cairn Wanderer', 'Yixlid Jailer', 'Serra Angel'], { p1: { battlefield: ['Cairn Wanderer', 'Yixlid Jailer'], graveyard: ['Serra Angel'] } });
    expect(getChars(s, find(s, 'Cairn Wanderer', 'battlefield')).keywords.map((k) => k.keyword)).not.toContain('flying');
  });
  it('Cairn Wanderer without the Jailer has flying from Serra Angel', () => {
    const s = scenario(['Cairn Wanderer', 'Serra Angel'], { p1: { battlefield: ['Cairn Wanderer'], graveyard: ['Serra Angel'] } });
    expect(getChars(s, find(s, 'Cairn Wanderer', 'battlefield')).keywords.map((k) => k.keyword)).toContain('flying');
  });
  it('Angry Mob keeps its own size with its abilities', () => {
    const s = scenario(['Angry Mob', 'Swamp'], { p1: { battlefield: ['Angry Mob'] }, p2: { battlefield: ['Swamp', 'Swamp'] } });
    const c = getChars(s, find(s, 'Angry Mob', 'battlefield'));
    expect([c.power, c.toughness]).toEqual(['4', '4']);
  });
  it('Serra Angel under Minimus Containment has no power or toughness (CR 208.3)', () => {
    let s = scenario(['Minimus Containment', 'Serra Angel', 'Plains'], { p1: { hand: ['Minimus Containment'], battlefield: L(3, 'Plains') }, p2: { battlefield: ['Serra Angel'] } });
    const angel = find(s, 'Serra Angel', 'battlefield');
    s = resolveAll(cast(s, 'Minimus Containment', [target(angel)]));
    const c = getChars(s, angel);
    expect(c.types).not.toContain('Creature');
    expect(c.power).toBeUndefined();
  });
  it('a Vehicle that is not crewed keeps its printed values for display', () => {
    const s = scenario(['Smuggler\'s Buggy'], { p1: { battlefield: ["Smuggler's Buggy"] } });
    const c = getChars(s, find(s, "Smuggler's Buggy", 'battlefield'));
    expect([c.power, c.toughness]).toEqual(['5', '5']);
  });
  it('Brisela still stops Fireball with X = 1 (mana value 2)', () => {
    let s = scenario(['Brisela, Voice of Nightmares', 'Fireball', 'Mountain'], { p1: { hand: ['Fireball'], battlefield: L(8, 'Mountain') }, p2: { battlefield: ['Brisela, Voice of Nightmares'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Fireball', 'hand') });
    expect(() => answer(s, { kind: 'chooseNumber', n: 1 })).toThrow();
  });
  it('Brisela stops a spell of mana value 3 with no X', () => {
    const s = scenario(['Brisela, Voice of Nightmares', 'Lightning Bolt', 'Mountain'], { p1: { hand: ['Lightning Bolt'], battlefield: L(3, 'Mountain') }, p2: { battlefield: ['Brisela, Voice of Nightmares'] } });
    expect(castLabels(s)).not.toContain('Cast Lightning Bolt');
  });
  it('convoke and delve pay the generic half of a {2/B} symbol once the generic mana is gone (reduceGeneric)', () => {
    const r = reduceGeneric([{ kind: 'generic', amount: 1 }, { kind: 'monoHybrid', color: 'W', generic: 2 }, { kind: 'monoHybrid', color: 'U', generic: 2 }], 4);
    expect(r.removed).toBe(4);
    expect(r.mana).toEqual([{ kind: 'monoHybrid', color: 'U', generic: 1 }]);
  });
  it('Baral takes {1} off the generic half of one {2/B}, not more', () => {
    const s = scenario(['Beseech the Queen', 'Baral, Chief of Compliance', 'Island'], { p1: { hand: ['Beseech the Queen'], battlefield: ['Baral, Chief of Compliance', ...L(4, 'Island')] } });
    expect(castLabels(s)).not.toContain('Cast Beseech the Queen');
  });
});

describe('review follow-ups', () => {
  it('Brisela: Fireball is not offered when no payable X reaches mana value 4', () => {
    const s = scenario(['Brisela, Voice of Nightmares', 'Fireball', 'Mountain'], { p1: { hand: ['Fireball'], battlefield: L(2, 'Mountain') }, p2: { battlefield: ['Brisela, Voice of Nightmares'] } });
    expect(castLabels(s)).not.toContain('Cast Fireball');
  });
  it('Brisela: Fireball is offered with four Mountains (X = 3 is mana value 4)', () => {
    const s = scenario(['Brisela, Voice of Nightmares', 'Fireball', 'Mountain'], { p1: { hand: ['Fireball'], battlefield: L(4, 'Mountain') }, p2: { battlefield: ['Brisela, Voice of Nightmares'] } });
    expect(castLabels(s)).toContain('Cast Fireball');
  });
  it('convoke: a creature of the color pays the whole {2/B} symbol', () => {
    expect(reduceColored([{ kind: 'monoHybrid', color: 'B', generic: 2 }], 'B')).toEqual([]);
  });
});
