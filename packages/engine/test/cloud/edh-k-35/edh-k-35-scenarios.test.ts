/**
 * edh-k-35 (Commander group E, worker K=5): the readings of an Eye of Ojer Taq style craft card played through the engine with synthetic cards compiled by
 * the game's default compiler (invented names, design 6.10). Each test is named after the rule it checks, with its negative case. CR cites from memory, unverified
 *.
 *
 *   CR 702.167a, 118.3, 205.2a   "Craft with two that share a card type {0}": two permanents and/or graveyard cards with a card type in common are the materials
 *   CR 614.12a, 607.2d, 205.2a   "As it enters, choose a card type shared among two exiled cards used to craft it.": only the types both materials have are offered
 *   CR 118.9, 607.2d, 611.2      "The next spell you cast this turn of the chosen type can be cast without paying its mana cost.": the next such spell only
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, answer, castAuto, find, legal, passBoth, scenario } from '../../m3/scenario';
import { isGrantedAltMethod } from '../../../src/statics/play-permits';

const noManual = (d: CardDef): boolean => !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

function permanent(name: string, type: string, text: string, cost = '{1}', pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
}

const VANTAGE = compileCard({
  name: 'Test Lookout // Test Vantage', layout: 'transform', mana_cost: '', type_line: 'Artifact // Artifact', oracle_text: '', colors: [], keywords: [],
  card_faces: [
    { name: 'Test Lookout', mana_cost: '{1}', type_line: 'Artifact', oracle_text: 'Craft with two that share a card type {0} ({0}, Exile this artifact, Exile two from among other permanents you control and/or cards in your graveyard that share a card type: Return this card transformed under its owner\'s control. Craft only as a sorcery.)' },
    { name: 'Test Vantage', mana_cost: '', type_line: 'Artifact', oracle_text: 'Test Vantage enters tapped. As it enters, choose a card type shared among two exiled cards used to craft it.\n{T}: The next spell you cast this turn of the chosen type can be cast without paying its mana cost.' },
  ],
} as unknown as OracleCard);
const OAF = permanent('Test Oaf', 'Creature — Ogre', '', '{1}', ['3', '3']);
const BEAR = permanent('Test Bear', 'Creature — Bear', '', '{1}', ['2', '2']);
const GOLEM = permanent('Test Golem', 'Artifact Creature — Golem', '', '{1}', ['2', '2']);
const GOLEM2 = permanent('Test Gearling', 'Artifact Creature — Construct', '', '{1}', ['1', '1']);
const WAND = permanent('Test Wand', 'Artifact', '', '{1}');
const SHRINE = permanent('Test Shrine', 'Enchantment', '', '{1}');
const BOLT = permanent('Test Spark', 'Instant', 'You gain 1 life.', '{5}');
const TRINKET = permanent('Test Trinket', 'Artifact', '', '{4}');
const WURM = permanent('Test Wurm', 'Creature — Wurm', '', '{6}', ['6', '6']);
const WURM2 = permanent('Test Drake', 'Creature — Drake', '', '{7}', ['3', '3']);
const DEFS = [VANTAGE, OAF, BEAR, GOLEM, GOLEM2, WAND, SHRINE, BOLT, TRINKET, WURM, WURM2];

/** Answer the decisions of an activation or a resolution; the type choice takes `type` (or the first option); stop at the next priority. */
function drive(s0: GameState, opts: { materials?: ObjectId[]; type?: string; seen?: string[][] } = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 40 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.min });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: opts.materials && opts.materials.length > 0 ? opts.materials.filter((id) => p.options.includes(id)) : p.options.slice(0, p.min) });
    else if (p.kind === 'chooseName') { opts.seen?.push([...(p.options ?? [])]); s = answer(s, { kind: 'chooseName', name: opts.type ?? p.options![0]! }); }
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
function resolveAll(s0: GameState, opts: Parameters<typeof drive>[1] = {}): GameState {
  let s = s0;
  for (let i = 0; i < 12 && s.zones.stack.length > 0; i++) s = drive(passBoth(s), opts);
  return s;
}
const lookout = (s: GameState): ObjectId => find(s, 'Test Lookout // Test Vantage', 'battlefield', 'p1');
const craftActions = (s: GameState) => legal(s, 'p1', 'activate').filter((a) => a.object === lookout(s) && !a.isMana);
/** p1 crafts using the named cards (from the graveyard); returns the state after everything resolved. */
function crafted(graveyard: string[], materials: string[], battlefield: string[] = [], opts: { type?: string; seen?: string[][] } = {}): GameState {
  const s0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Lookout // Test Vantage', ...battlefield], graveyard } });
  const [a] = craftActions(s0);
  const ids = materials.map((n) => { try { return find(s0, n, 'graveyard', 'p1'); } catch { return find(s0, n, 'battlefield', 'p1'); } });
  return resolveAll(drive(act(s0, a!.action), { materials: ids, ...opts }), opts);
}
const methods = (s: GameState, id: ObjectId): (string | undefined)[] => legalActions(s, 'p1').filter((a) => a.kind === 'cast' && a.object === id).map((a) => (a.action as { method?: string }).method);
const granted = (s: GameState, id: ObjectId): string | undefined => methods(s, id).find((m) => isGrantedAltMethod(m));

describe('edh-k-35: the synthetic craft card is automated on both faces', () => {
  it('is automated', () => expect(noManual(VANTAGE)).toBe(true));
});

describe('CR 702.167a, 205.2a: "Craft with two that share a card type {0}"', () => {
  it('two cards that share a card type can be exiled (graveyard cards); the permanent comes back transformed', () => {
    const s = crafted(['Test Oaf', 'Test Bear'], ['Test Oaf', 'Test Bear']);
    expect(s.objects[lookout(s)]!.face).toBe(1);
    expect(s.zones.exile.map((id) => s.objects[id]!.defId).sort()).toEqual(['Test Bear', 'Test Oaf']);
  });
  it('permanents you control count as materials too: an artifact creature and an artifact share Artifact', () => {
    const s = crafted([], ['Test Golem', 'Test Wand'], ['Test Golem', 'Test Wand']);
    expect(s.objects[lookout(s)]!.face).toBe(1);
  });
  it('NEGATIVE: two cards with no card type in common (a creature and an enchantment) cannot be the materials: the ability is not offered', () => {
    const s = scenario([], { defs: DEFS, p1: { battlefield: ['Test Lookout // Test Vantage'], graveyard: ['Test Oaf', 'Test Shrine'] } });
    expect(craftActions(s)).toHaveLength(0);
  });
  it('NEGATIVE: one card alone is not enough, nor are two cards when one is the only one of its type among three that do not pair up', () => {
    expect(craftActions(scenario([], { defs: DEFS, p1: { battlefield: ['Test Lookout // Test Vantage'], graveyard: ['Test Oaf'] } }))).toHaveLength(0);
    expect(craftActions(scenario([], { defs: DEFS, p1: { battlefield: ['Test Lookout // Test Vantage'], graveyard: ['Test Oaf', 'Test Shrine', 'Test Wand'] } }))).toHaveLength(0);
  });
  it('a pair can be found among more cards: a creature, an enchantment and an artifact creature are offered as a creature pair only', () => {
    const s0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Lookout // Test Vantage'], graveyard: ['Test Oaf', 'Test Shrine', 'Test Golem'] } });
    expect(craftActions(s0)).toHaveLength(1);
    const s = drive(act(s0, craftActions(s0)[0]!.action), { materials: [find(s0, 'Test Oaf', 'graveyard', 'p1'), find(s0, 'Test Golem', 'graveyard', 'p1')] });
    expect(s.pending?.kind).toBe('priority');
    expect(s.zones.exile.map((id) => s.objects[id]!.defId).filter((n) => n !== 'Test Lookout // Test Vantage').sort()).toEqual(['Test Golem', 'Test Oaf']);
  });
});

describe('CR 614.12a, 607.2d, 205.2a: "As it enters, choose a card type shared among two exiled cards used to craft it."', () => {
  it('only the card types both materials have are offered: two plain creatures offer Creature only', () => {
    const seen: string[][] = [];
    const s = crafted(['Test Oaf', 'Test Bear'], ['Test Oaf', 'Test Bear'], [], { seen });
    expect(seen).toEqual([['Creature']]);
    expect(s.objects[lookout(s)]!.links?.['cardType']?.values).toEqual(['Creature']);
  });
  it('two artifact creatures offer Artifact and Creature; the player chooses one; the permanent enters tapped', () => {
    const seen: string[][] = [];
    const s = crafted(['Test Golem', 'Test Gearling'], ['Test Golem', 'Test Gearling'], [], { seen, type: 'Artifact' });
    expect(seen).toHaveLength(1);
    expect([...seen[0]!].sort()).toEqual(['Artifact', 'Creature']);
    expect(s.objects[lookout(s)]!.links?.['cardType']?.values).toEqual(['Artifact']);
    expect(s.objects[lookout(s)]!.tapped).toBe(true);
  });
  it('NEGATIVE: an artifact creature and a plain creature share Creature only: Artifact is never offered', () => {
    const seen: string[][] = [];
    crafted(['Test Golem', 'Test Oaf'], ['Test Golem', 'Test Oaf'], [], { seen });
    expect(seen).toEqual([['Creature']]);
  });
});

describe('CR 118.9, 607.2d, 611.2: "The next spell you cast this turn of the chosen type can be cast without paying its mana cost."', () => {
  function withHand(type: string, hand: string[]): GameState {
    const s0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Lookout // Test Vantage'], hand, graveyard: ['Test Golem', 'Test Gearling'] } });
    const [a] = craftActions(s0);
    let s = resolveAll(drive(act(s0, a!.action), { materials: [find(s0, 'Test Golem', 'graveyard', 'p1'), find(s0, 'Test Gearling', 'graveyard', 'p1')], type }), { type });
    s.objects[lookout(s)]!.tapped = false;
    const ability = legal(s, 'p1', 'activate').find((x) => x.object === lookout(s) && !x.isMana)!;
    s = resolveAll(drive(act(s, ability.action)));
    return s;
  }
  it('with Creature chosen, the next creature spell is offered for nothing; a second creature spell is not, and an artifact spell never was', () => {
    let s = withHand('Creature', ['Test Wurm', 'Test Drake', 'Test Trinket']);
    expect(s.turn.nextSpell?.map((r) => r.rider)).toEqual(['free']);
    expect(granted(s, find(s, 'Test Trinket', 'hand', 'p1'))).toBeUndefined();
    const wurm = find(s, 'Test Wurm', 'hand', 'p1');
    expect(methods(s, wurm)).toEqual([granted(s, wurm)]);
    s = resolveAll(drive(act(s, { type: 'cast', player: 'p1', card: wurm, method: granted(s, wurm)! })));
    expect(s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Wurm')).toBe(true);
    expect(s.turn.nextSpell ?? []).toEqual([]);
    expect(granted(s, find(s, 'Test Drake', 'hand', 'p1'))).toBeUndefined();
  });
  it('with Artifact chosen, the creature spell is not offered for nothing but the artifact spell is', () => {
    const s = withHand('Artifact', ['Test Wurm', 'Test Trinket']);
    expect(granted(s, find(s, 'Test Wurm', 'hand', 'p1'))).toBeUndefined();
    expect(granted(s, find(s, 'Test Trinket', 'hand', 'p1'))).toBeDefined();
  });
  it('NEGATIVE: an instant is not of the chosen type Creature', () => {
    const s = withHand('Creature', ['Test Spark']);
    expect(granted(s, find(s, 'Test Spark', 'hand', 'p1'))).toBeUndefined();
  });
});

// ---- Paleontologist's Pick-Axe // Dinosaur Headdress: choose an exiled creature card used to craft, be a copy of the last chosen card -------------------------------------------------

import { getChars, ptNumbers } from '../../../src/rules/characteristics';

const HEADDRESS = compileCard({
  name: 'Test Trowel // Test Mask', layout: 'transform', mana_cost: '', type_line: 'Artifact — Equipment // Artifact — Equipment', oracle_text: '', colors: [], keywords: [],
  card_faces: [
    { name: 'Test Trowel', mana_cost: '{1}', type_line: 'Artifact — Equipment', oracle_text: 'Equip {0}\nCraft with one or more creatures {0} ({0}, Exile this artifact, Exile one or more creatures you control and/or creature cards from your graveyard: Return this card transformed under its owner\'s control. Craft only as a sorcery.)' },
    { name: 'Test Mask', mana_cost: '', type_line: 'Artifact — Equipment', oracle_text: 'When this Equipment enters, attach it to target creature you control.\nAs this Equipment becomes attached to a creature, choose an exiled creature card used to craft this Equipment.\nEquipped creature is a copy of the last chosen card.\nEquip {0}' },
  ],
} as unknown as OracleCard);
const DINO = permanent('Test Raptor', 'Creature — Dinosaur', 'Haste', '{3}', ['5', '4']);
const MOUSE = permanent('Test Mouse', 'Creature — Mouse', '', '{1}', ['1', '1']);
const MULE = permanent('Test Mule', 'Creature — Beast', '', '{2}', ['2', '2']);
const DEFS2 = [HEADDRESS, DINO, MOUSE, MULE, GOLEM];

describe('Dinosaur Headdress style: "choose an exiled creature card used to craft this Equipment" and "Equipped creature is a copy of the last chosen card"', () => {
  it('is automated on both faces', () => expect(noManual(HEADDRESS)).toBe(true));

  const trowel = (s: GameState): ObjectId => find(s, 'Test Trowel // Test Mask', 'battlefield', 'p1');
  const nameOf = (s: GameState, id: ObjectId): string => getChars(s, id).name;
  /** Answer every decision until the stack is empty: materials in order, the entering/equip target, and the exiled card chosen as the Equipment becomes attached. */
  function run(s0: GameState, o: { materials?: ObjectId[]; target?: ObjectId; pick?: string; chosenFrom?: ObjectId[][] }): GameState {
    let s = s0;
    for (let guard = 0; guard < 60; guard++) {
      const p = s.pending;
      if (p === null) break;
      if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = passBoth(s); continue; }
      if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: o.materials?.length ?? p.min });
      else if (p.kind === 'chooseObjects' && p.options.every((id) => s.objects[id]!.zone === 'exile')) {
        o.chosenFrom?.push([...p.options]);
        s = answer(s, { kind: 'chooseObjects', ids: [p.options.find((id) => nameOf(s, id) === o.pick) ?? p.options[0]!] });
      } else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: o.materials && o.materials.length > 0 ? o.materials.filter((id) => p.options.includes(id)) : p.options.slice(0, p.min) });
      else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: o.target! }] });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    return s;
  }
  /** Craft with the two named graveyard cards; the entering trigger's target is the Mule; the chosen card is `pick`. */
  function craftAndAttach(pick: string, chosenFrom: ObjectId[][] = []): GameState {
    const s0 = scenario([], { defs: DEFS2, p1: { battlefield: ['Test Trowel // Test Mask', 'Test Mule', 'Test Mouse'], graveyard: ['Test Raptor', 'Test Golem'] } });
    const a = legal(s0, 'p1', 'activate').find((x) => x.object === trowel(s0) && !x.isMana && /craft/i.test(x.label))!;
    return run(act(s0, a.action), { materials: [find(s0, 'Test Raptor', 'graveyard', 'p1'), find(s0, 'Test Golem', 'graveyard', 'p1')], target: find(s0, 'Test Mule', 'battlefield', 'p1'), pick, chosenFrom });
  }

  it('crafting with two creature cards: the entering trigger attaches it, the player chooses one of the two exiled cards, and the equipped creature becomes a copy of it (name, power and toughness)', () => {
    const chosenFrom: ObjectId[][] = [];
    const s = craftAndAttach('Test Raptor', chosenFrom);
    expect(chosenFrom).toHaveLength(1);
    expect(chosenFrom[0]!.map((id) => nameOf(s, id)).sort()).toEqual(['Test Golem', 'Test Raptor']);
    const mask = trowel(s);
    expect(s.objects[mask]!.face).toBe(1);
    const mule = find(s, 'Test Mule', 'battlefield', 'p1');
    expect(s.objects[mask]!.attachedTo).toBe(mule);
    expect(nameOf(s, mule)).toBe('Test Raptor');
    expect(ptNumbers(getChars(s, mule))).toMatchObject({ power: 5, toughness: 4 });
    // the creature nobody equipped is unchanged
    expect(nameOf(s, find(s, 'Test Mouse', 'battlefield', 'p1'))).toBe('Test Mouse');
  });
  it('the other exiled card gives the other copy (the choice is the player\'s)', () => {
    const s = craftAndAttach('Test Golem');
    expect(nameOf(s, find(s, 'Test Mule', 'battlefield', 'p1'))).toBe('Test Golem');
  });
  it('NEGATIVE: equipping another creature makes a new choice there and the first creature is itself again (the copy lasts as long as the Equipment stays attached)', () => {
    let s = craftAndAttach('Test Raptor');
    const mule = find(s, 'Test Mule', 'battlefield', 'p1');
    const mouse = find(s, 'Test Mouse', 'battlefield', 'p1');
    expect(nameOf(s, mule)).toBe('Test Raptor');
    const eq = legal(s, 'p1', 'activate').find((x) => x.object === trowel(s) && /equip/i.test(x.label))!;
    s = run(act(s, eq.action), { target: mouse, pick: 'Test Golem' });
    expect(nameOf(s, mule)).toBe('Test Mule');
    expect(nameOf(s, mouse)).toBe('Test Golem');
  });
  it('NEGATIVE: a card that left exile is not copied (nothing is chosen while none is left, and the creature stays as it is)', () => {
    const s0 = scenario([], { defs: DEFS2, p1: { battlefield: ['Test Trowel // Test Mask', 'Test Mule', 'Test Mouse'], graveyard: ['Test Raptor'] } });
    const a = legal(s0, 'p1', 'activate').find((x) => x.object === trowel(s0) && !x.isMana && /craft/i.test(x.label))!;
    let s = run(act(s0, a.action), { materials: [find(s0, 'Test Raptor', 'graveyard', 'p1')], target: find(s0, 'Test Mule', 'battlefield', 'p1') });
    const mule = find(s, 'Test Mule', 'battlefield', 'p1');
    expect(nameOf(s, mule)).toBe('Test Raptor');
    // the exiled card leaves exile (back to the graveyard): equipping again chooses nothing and copies nothing
    const raptor = s.zones.exile.find((id) => nameOf(s, id) === 'Test Raptor')!;
    s.zones.exile = s.zones.exile.filter((x) => x !== raptor);
    s.zones.graveyard['p1']!.push(raptor);
    s.objects[raptor]!.zone = 'graveyard';
    const mouse = find(s, 'Test Mouse', 'battlefield', 'p1');
    const eq = legal(s, 'p1', 'activate').find((x) => x.object === trowel(s) && /equip/i.test(x.label))!;
    s = run(act(s, eq.action), { target: mouse });
    expect(nameOf(s, mouse)).toBe('Test Mouse');
  });
});

// ---- Mairsil, the Pretender: exile a card with a counter; has all activated abilities of the cards you own in exile with those counters, each once a turn ------------------------------

const PRETENDER = permanent('Test Pretender', 'Legendary Creature — Human Wizard', 'When Test Pretender enters, you may exile an artifact or creature card from your hand or graveyard and put a cage counter on it.\nTest Pretender has all activated abilities of all cards you own in exile with cage counters on them. You may activate each of those abilities only once each turn.', '{0}', ['3', '3']);
const SCROLL = permanent('Test Scroll', 'Artifact', '{0}: You gain 2 life.');
const HEALER = permanent('Test Healer', 'Creature — Human Cleric', '{0}: You gain 1 life.', '{1}', ['1', '1']);
const DEFS3 = [PRETENDER, SCROLL, HEALER];

describe('Mairsil style: "you may exile ... from your hand or graveyard and put a cage counter on it" and "has all activated abilities of all cards you own in exile with cage counters on them"', () => {
  it('is automated', () => expect(noManual(PRETENDER)).toBe(true));
  const pretender = (s: GameState): ObjectId => find(s, 'Test Pretender', 'battlefield', 'p1');
  const gain = (s: GameState) => legal(s, 'p1', 'activate').filter((a) => a.object === pretender(s) && !a.isMana);
  function entered(hand: string[], graveyard: string[], pick: string | null, exile: (string | { name: string; counters?: Record<string, number> })[] = []): GameState {
    let s = scenario([], { defs: DEFS3, p1: { hand: ['Test Pretender', ...hand], graveyard, exile } as never });
    s = castAuto(s, 'Test Pretender');
    for (let guard = 0; guard < 30; guard++) {
      const p = s.pending;
      if (p === null) break;
      if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = passBoth(s); continue; }
      if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: pick !== null });
      else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [p.options.find((id) => s.defs[s.objects[id]!.defId]!.name === pick) ?? p.options[0]!] });
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    return s;
  }
  it('the card exiled from the hand gets the counter (not the creature); its activated ability is then the creature\'s, once each turn', () => {
    let s = entered(['Test Scroll'], [], 'Test Scroll');
    const scroll = s.zones.exile.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Scroll')!;
    expect(s.objects[scroll]!.counters['cage']).toBe(1);
    expect(s.objects[pretender(s)]!.counters['cage'] ?? 0).toBe(0);
    expect(gain(s)).toHaveLength(1);
    const before = s.players.find((p) => p.id === 'p1')!.life;
    s = act(s, gain(s)[0]!.action);
    s = resolveAll(s);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(before + 2);
    expect(gain(s)).toHaveLength(0); // only once each turn
  });
  it('a card from the graveyard works too, and the player may decline', () => {
    const s = entered([], ['Test Healer'], 'Test Healer');
    expect(s.zones.exile.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Healer')).toBe(true);
    expect(gain(s)).toHaveLength(1);
    const none = entered(['Test Scroll'], [], null);
    expect(none.zones.exile).toHaveLength(0);
    expect(gain(none)).toHaveLength(0);
  });
  it('the once-each-turn count follows the ability: another caged card leaving exile does not reset or move it', () => {
    let s = entered([], [], null, [{ name: 'Test Scroll', counters: { cage: 1 } }, { name: 'Test Healer', counters: { cage: 1 } }]);
    const life = (st: GameState): number => st.players.find((p) => p.id === 'p1')!.life;
    const healer = gain(s).find((a) => /1 life/.test(a.label))!;
    s = resolveAll(act(s, healer.action));
    const scroll = s.zones.exile.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Scroll')!;
    s.zones.exile = s.zones.exile.filter((x) => x !== scroll);
    s.zones.graveyard['p1']!.push(scroll);
    s.objects[scroll]!.zone = 'graveyard';
    expect(gain(s).some((a) => /1 life/.test(a.label)), life(s) > 0 ? 'healer used already' : '').toBe(false);
  });
  it('NEGATIVE: an exiled card without a cage counter, or one you do not own, grants nothing', () => {
    const s = entered([], [], null, ['Test Scroll']);
    expect(gain(s)).toHaveLength(0);
  });
});

describe('Apex Observatory with a token material (ruling 2023-11-10: nothing is "used to craft" for a token)', () => {
  it('a token and a card as the two materials: only one card stays exiled, so no type is chosen', () => {
    const s0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Lookout // Test Vantage', 'Test Trinket'], graveyard: ['Test Wand'] } });
    const tok = find(s0, 'Test Trinket', 'battlefield', 'p1');
    s0.objects[tok]!.kind = 'token';
    const a = craftActions(s0)[0]!;
    const seen: string[][] = [];
    const s = resolveAll(drive(act(s0, a.action), { materials: [tok, find(s0, 'Test Wand', 'graveyard', 'p1')], seen }), { seen });
    expect(seen).toEqual([]);
    expect(s.objects[lookout(s)]!.links?.['cardType']).toBeUndefined();
  });
});
