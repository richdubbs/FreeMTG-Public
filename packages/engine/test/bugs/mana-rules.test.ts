/**
 * Mana rules of the payment and the mana pool: the automatic payment spends mana that does something for this spell before plain mana (CR 106.6, 601.2g-h),
 * restricted mana reads a prototyped or bestowed spell as it would be cast (CR 719.3b, 702.103b), "until end of turn, you don't lose this mana" ends with the
 * turn (CR 500.5, 514.2), "spend mana as though it were mana of any color" covers the cost of a mana ability (CR 609.4b), and the log names the mana a mana
 * ability with a mana cost really adds (CR 106.12).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, advanceTo, answer, find, findAll, labels, passBoth, pool, scenario } from '../m3/scenario';

const ORACLE: Record<string, Omit<OracleCard, 'layout'> & { layout?: string }> = {
  'Cavern of Souls': { name: 'Cavern of Souls', mana_cost: '', type_line: 'Land', colors: [], oracle_text: "As this land enters, choose a creature type.\n{T}: Add {C}.\n{T}: Add one mana of any color. Spend this mana only to cast a creature spell of the chosen type, and that spell can't be countered." },
  'Ancient Ziggurat': { name: 'Ancient Ziggurat', mana_cost: '', type_line: 'Land', colors: [], oracle_text: '{T}: Add one mana of any color. Spend this mana only to cast a creature spell.' },
  'Pillar of the Paruns': { name: 'Pillar of the Paruns', mana_cost: '', type_line: 'Land', colors: [], oracle_text: '{T}: Add one mana of any color. Spend this mana only to cast a multicolored spell.' },
  'Azorius Charm': { name: 'Azorius Charm', mana_cost: '{W}{U}', type_line: 'Instant', colors: ['U', 'W'], oracle_text: 'Choose one —\n• Creatures you control gain lifelink until end of turn.\n• Draw a card.\n• Put target attacking or blocking creature on top of its owner\'s library.' },
  'Delighted Halfling': { name: 'Delighted Halfling', mana_cost: '{G}', type_line: 'Creature — Halfling Citizen', colors: ['G'], power: '1', toughness: '2', oracle_text: "{T}: Add {C}.\n{T}: Add one mana of any color. Spend this mana only to cast a legendary spell, and that spell can't be countered." },
  'Castle Garenbrig': { name: 'Castle Garenbrig', mana_cost: '', type_line: 'Land', colors: [], oracle_text: 'This land enters tapped unless you control a Forest.\n{T}: Add {G}.\n{2}{G}{G}, {T}: Add six {G}. Spend this mana only to cast creature spells or activate abilities of creatures.' },
  'Blitz Automaton': { name: 'Blitz Automaton', layout: 'prototype', mana_cost: '{7}', type_line: 'Artifact Creature — Construct', colors: [], power: '6', toughness: '4', oracle_text: 'Prototype {2}{R} — 3/2 (You may cast this spell with different mana cost, color, and size. It keeps its abilities and types.)\nHaste' },
  Biophagus: { name: 'Biophagus', mana_cost: '{1}{G}', type_line: 'Creature — Human Tyranid Wizard', colors: ['G'], power: '1', toughness: '3', oracle_text: 'Genomic Enhancement — {T}: Add one mana of any color. If this mana is spent to cast a creature spell, that creature enters with an additional +1/+1 counter on it.' },
  'Six Legend': { name: 'Six Legend', mana_cost: '{G}{G}{G}{G}{G}{G}', type_line: 'Legendary Creature — Elf', colors: ['G'], power: '6', toughness: '6', oracle_text: '' },
  Boomerang: { name: 'Boomerang', mana_cost: '{U}{U}', type_line: 'Instant', colors: ['U'], oracle_text: 'Return target permanent to its owner\'s hand.' },
};
const DEFS = new Map<string, CardDef>();
const def = (name: string): CardDef => {
  let d = DEFS.get(name);
  if (!d) DEFS.set(name, (d = compileCard({ layout: 'normal', ...ORACLE[name]! } as OracleCard)));
  return d;
};
const defs = (...names: string[]): CardDef[] => names.map(def);

const target = (...ids: string[]) => ({ kind: 'chooseTargets' as const, targets: ids.map((id) => (id === 'p1' || id === 'p2' ? { kind: 'player' as const, id } : { kind: 'object' as const, id })) });
const auto = { kind: 'payCost' as const, auto: true as const };
const tapped = (s: GameState, name: string): boolean[] => findAll(s, name, 'battlefield').map((id) => s.objects[id]!.tapped === true);

/** `player` casts `name` (with `method`), answering targets, modes and every payment automatically. */
function cast(s0: GameState, name: string, o: { player?: 'p1' | 'p2'; method?: string; tgt?: string; mode?: string } = {}): GameState {
  const player = o.player ?? 'p1';
  let s = act(s0, { type: 'cast', player, card: find(s0, name, 'hand'), ...(o.method ? { method: o.method } : {}) } as never);
  for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'priority'; i++) {
    if (s.pending.kind === 'payCost') s = answer(s, auto);
    else if (s.pending.kind === 'chooseTargets' && o.tgt) s = answer(s, target(o.tgt));
    else if (s.pending.kind === 'chooseOption' && o.mode) s = answer(s, { kind: 'chooseOption', ids: [o.mode] } as never);
    else break;
  }
  return s;
}

describe('mana that does something for this spell is spent first (CR 106.6, 601.2g-h)', () => {
  it('Cavern of Souls (Elf) pays for Llanowar Elves, the Forest stays untapped', () => {
    let s = scenario(['Forest', 'Llanowar Elves'], { defs: defs('Cavern of Souls'), p1: { hand: ['Cavern of Souls', 'Llanowar Elves'], battlefield: ['Forest'] } });
    s = act(s, { type: 'playLand', player: 'p1', card: find(s, 'Cavern of Souls', 'hand') } as never);
    for (let i = 0; i < 3 && s.pending && s.pending.kind !== 'priority'; i++) s = answer(s, { kind: 'chooseName', name: 'Elf' } as never);
    s = cast(s, 'Llanowar Elves');
    expect(tapped(s, 'Cavern of Souls')).toEqual([true]);
    expect(tapped(s, 'Forest')).toEqual([false]);
  });

  it("Pyromancer's Goggles pays for Lightning Bolt, and the copy trigger goes on the stack", () => {
    let s = scenario(["Pyromancer's Goggles", 'Mountain', 'Lightning Bolt'], { p1: { hand: ['Lightning Bolt'], battlefield: ["Pyromancer's Goggles", 'Mountain'] } });
    s = cast(s, 'Lightning Bolt', { tgt: 'p2' });
    expect(tapped(s, "Pyromancer's Goggles")).toEqual([true]);
    expect(s.zones.stack.length).toBe(2);
  });

  it("Pyromancer's Goggles is kept when the spell is not one its trigger copies (Raging Goblin)", () => {
    let s = scenario(["Pyromancer's Goggles", 'Mountain', 'Raging Goblin'], { p1: { hand: ['Raging Goblin'], battlefield: ["Pyromancer's Goggles", 'Mountain'] } });
    s = cast(s, 'Raging Goblin');
    expect(tapped(s, 'Mountain')).toEqual([true]);
    expect(tapped(s, "Pyromancer's Goggles")).toEqual([false]);
  });

  it('Delighted Halfling pays for Isamaru with its legendary mana, the Plains stays for Swords', () => {
    let s = scenario(['Plains', 'Isamaru, Hound of Konda'], { defs: defs('Delighted Halfling'), p1: { hand: ['Isamaru, Hound of Konda'], battlefield: ['Delighted Halfling', 'Plains'] } });
    s = cast(s, 'Isamaru, Hound of Konda');
    expect(tapped(s, 'Delighted Halfling')).toEqual([true]);
    expect(tapped(s, 'Plains')).toEqual([false]);
  });

  it('Ancient Ziggurat pays for Raging Goblin, the Mountain stays for Lightning Bolt', () => {
    let s = scenario(['Mountain', 'Raging Goblin', 'Lightning Bolt', 'Grizzly Bears'], { defs: defs('Ancient Ziggurat'), p1: { battlefield: ['Ancient Ziggurat', 'Mountain'], hand: ['Raging Goblin', 'Lightning Bolt'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = passBoth(cast(s, 'Raging Goblin'));
    expect(tapped(s, 'Ancient Ziggurat')).toEqual([true]);
    expect(labels(s, 'p1')).toContain('Cast Lightning Bolt');
  });

  it('Biophagus (any color, a rider) is kept for Lightning Bolt: the Forest pays for Llanowar Elves', () => {
    let s = scenario(['Forest', 'Llanowar Elves', 'Lightning Bolt'], { defs: defs('Biophagus'), p1: { hand: ['Llanowar Elves', 'Lightning Bolt'], battlefield: ['Biophagus', 'Forest'] } });
    s = passBoth(cast(s, 'Llanowar Elves'));
    expect(tapped(s, 'Forest')).toEqual([true]);
    expect(labels(s, 'p1')).toContain('Cast Lightning Bolt');
  });

  it('six Delighted Halflings still pay {G}{G}{G}{G}{G}{G} for a legendary spell', () => {
    const s = scenario(['Forest'], { defs: defs('Delighted Halfling', 'Six Legend'), p1: { hand: ['Six Legend'], battlefield: Array(6).fill('Delighted Halfling') } });
    expect(labels(s, 'p1')).toContain('Cast Six Legend');
    const t = cast(s, 'Six Legend');
    expect(find(t, 'Six Legend', 'stack')).toBeTruthy();
  });

  it("floating mana from Pyromancer's Goggles is spent on Lightning Bolt before the Mountain's", () => {
    let s = scenario(["Pyromancer's Goggles", 'Mountain', 'Lightning Bolt'], { p1: { hand: ['Lightning Bolt'], battlefield: ["Pyromancer's Goggles", 'Mountain'] } });
    for (const name of ['Mountain', "Pyromancer's Goggles"]) {
      const a = legalActions(s, 'p1').find((x) => x.label.startsWith(`${name}: {T}: Add {R}`));
      expect(a).toBeTruthy();
      s = act(s, a!.action);
    }
    expect(pool(s, 'p1')).toBe('RR');
    s = cast(s, 'Lightning Bolt', { tgt: 'p2' });
    expect(s.zones.stack.length).toBe(2);
  });

  it('Azorius Charm is paid with the two Pillars of the Paruns, the Island is kept for Unsummon', () => {
    let s = scenario(['Island', 'Unsummon', 'Grizzly Bears'], { defs: defs('Pillar of the Paruns', 'Azorius Charm'), p1: { hand: ['Azorius Charm', 'Unsummon'], battlefield: ['Pillar of the Paruns', 'Pillar of the Paruns', 'Island', 'Grizzly Bears'] } });
    s = cast(s, 'Azorius Charm', { mode: '1' });
    expect(tapped(s, 'Island')).toEqual([false]);
    expect(tapped(s, 'Pillar of the Paruns')).toEqual([true, true]);
  });
});

describe('restricted mana reads the spell as it would be cast (CR 719.3b, 702.103b)', () => {
  it("Throne of Eldraine's red mana casts a prototyped Blitz Automaton", () => {
    let s = scenario(['Throne of Eldraine', 'Sol Ring', 'Mountain'], { defs: defs('Blitz Automaton'), p1: { hand: ['Throne of Eldraine', 'Blitz Automaton'], battlefield: ['Sol Ring', 'Sol Ring', 'Mountain'] } });
    s = passBoth(cast(s, 'Throne of Eldraine'));
    for (let i = 0; i < 3 && s.pending && s.pending.kind !== 'priority'; i++) s = answer(s, { kind: 'chooseColor', color: 'R' } as never);
    expect(find(s, 'Throne of Eldraine', 'battlefield')).toBeTruthy();
    s = cast(s, 'Blitz Automaton', { method: 'prototype' });
    expect(find(s, 'Blitz Automaton', 'stack')).toBeTruthy();
    expect(tapped(s, 'Throne of Eldraine')).toEqual([true]);
  });

  it("Cultivator Drone's colourless mana can't cast a prototyped Blitz Automaton (a red spell)", () => {
    const s = scenario(['Cultivator Drone', 'Mountain'], { defs: defs('Blitz Automaton'), p1: { hand: ['Blitz Automaton'], battlefield: ['Cultivator Drone', 'Cultivator Drone', 'Mountain'] } });
    expect(labels(s, 'p1')).not.toContain('Cast Blitz Automaton (prototype)');
  });

  it("Ancient Ziggurat's mana can't cast Nyxborn Wolf for its bestow cost (an Aura spell)", () => {
    const s = scenario(['Nyxborn Wolf', 'Grizzly Bears'], { defs: defs('Ancient Ziggurat'), p1: { hand: ['Nyxborn Wolf'], battlefield: [...Array(5).fill('Ancient Ziggurat'), 'Grizzly Bears'] } });
    expect(labels(s, 'p1')).toContain('Cast Nyxborn Wolf');
    expect(labels(s, 'p1')).not.toContain('Cast Nyxborn Wolf (bestow)');
  });
});

describe('"until end of turn, you don\'t lose this mana" ends with the turn (CR 514.2, 500.5, 106.4)', () => {
  const BIRGI = 'Birgi, God of Storytelling // Harnfel, Horn of Bounty';
  for (const keeper of ['Upwelling', 'Kruphix, God of Horizons']) {
    it(`Birgi's {R} kept into the next turn by ${keeper} is lost once ${keeper} is gone`, () => {
      let s = scenario([BIRGI, keeper, 'Forest', 'Llanowar Elves', 'Island'], {
        defs: defs('Boomerang'),
        p1: { battlefield: [BIRGI, keeper, 'Forest'], hand: ['Llanowar Elves'] },
        p2: { hand: ['Boomerang'], battlefield: ['Island', 'Island'] },
      });
      s = cast(s, 'Llanowar Elves');
      s = passBoth(s);
      s = advanceTo(s, 2, 'upkeep');
      expect(pool(s, 'p1')).toBe(keeper === 'Upwelling' ? 'R' : 'C');
      s = cast(s, 'Boomerang', { player: 'p2', tgt: find(s, keeper, 'battlefield') });
      s = passBoth(s);
      expect(find(s, keeper, 'hand')).toBeTruthy();
      s = advanceTo(s, 2, 'main1');
      expect(pool(s, 'p1')).toBe('');
    });
  }
});

describe('"spend mana as though it were mana of any color to pay the activation costs" covers mana abilities (CR 609.4b, 605.1a)', () => {
  it("Manascape Refractor activates Castle Garenbrig's {2}{G}{G} ability with four Mountains, and Craw Wurm can be cast", () => {
    const s = scenario(['Manascape Refractor', 'Mountain', 'Craw Wurm'], { defs: defs('Castle Garenbrig'), p1: { hand: ['Craw Wurm'],
      battlefield: ['Manascape Refractor', { name: 'Castle Garenbrig', tapped: true } as never, 'Mountain', 'Mountain', 'Mountain', 'Mountain'] } });
    expect(labels(s, 'p1').some((l) => /^Manascape Refractor: \{2\}\{G\}\{G\}, \{T\}: Add six \{G\}/.test(l))).toBe(true);
    expect(labels(s, 'p1')).toContain('Cast Craw Wurm');
    const t = cast(s, 'Craw Wurm');
    expect(find(t, 'Craw Wurm', 'stack')).toBeTruthy();
    expect(tapped(t, 'Mountain')).toEqual([true, true, true, true]);
  });

  it('without the Refractor the Mountains do not pay {G}{G}', () => {
    const s = scenario(['Mountain', 'Craw Wurm', 'Forest'], { defs: defs('Castle Garenbrig'), p1: { hand: ['Craw Wurm'], battlefield: ['Castle Garenbrig', 'Mountain', 'Mountain', 'Mountain', 'Mountain'] } });
    expect(labels(s, 'p1')).not.toContain('Cast Craw Wurm');
  });
});

describe('a mana ability with a mana cost logs the mana it really adds (CR 106.12, 614.1a)', () => {
  const garenbrig = (with_: string): GameState => {
    let s = scenario([with_, 'Forest'], { defs: defs('Castle Garenbrig'), p1: { battlefield: [with_, 'Castle Garenbrig', 'Forest', 'Forest', 'Forest', 'Forest'] } });
    const a = legalActions(s, 'p1').find((x) => /^Castle Garenbrig: \{2\}/.test(x.label));
    expect(a).toBeTruthy();
    s = act(s, a!.action);
    while (s.pending?.kind === 'payCost') s = answer(s, auto);
    return s;
  };
  it('under Damping Sphere: one {C}, and the log says so', () => {
    const s = garenbrig('Damping Sphere');
    expect(pool(s, 'p1')).toBe('C');
    const text = s.log.map((e) => e.text);
    expect(text).not.toContain('Alice adds {G}{G}{G}{G}{G}{G} (restricted).');
    expect(text).toContain('Alice adds {C} (restricted).');
  });
  it('under Nyxbloom Ancient: eighteen {G}, and the log says so', () => {
    const s = garenbrig('Nyxbloom Ancient');
    expect(s.players.find((p) => p.id === 'p1')!.manaPool.filter((u) => u.restriction !== undefined).length).toBe(18);
    const text = s.log.map((e) => e.text);
    expect(text).not.toContain('Alice adds {G}{G}{G}{G}{G}{G} (restricted).');
  });
});
