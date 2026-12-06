/**
 * The bot's mana and land choices:
 *  - paying a cost automatically, it keeps untapped the lands whose colour another card in its hand needs, when another land pays as well (CR 601.2g-h:
 *    the player chooses the sources);
 *  - the engine's automatic payment with sources to avoid: they are spent only when no payment as good exists without them;
 *  - a land that enters tapped is not played over one that lets it cast a spell this turn (CR 305.2, 305.7 unverified).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, createGame, viewFor, type Action, type GameState } from '@openmtg/engine';
import { act, advanceTo, answer, find, scenario } from '../../engine/test/m3/scenario';
import { clone } from '../../engine/src/util/clone';
import { chooseAction } from '../src/index';
import { gameConfig } from './decks';

const ai = (s: GameState, seed = 'mana'): Action => {
  const v = viewFor(s, s.pending!.player);
  return chooseAction(v, v.pending!, seed);
};
const cardOf = (s: GameState, a: Action): string => s.defs[s.objects[(a as { card: string }).card]!.defId]!.name;

describe('the bot pays with the lands its other cards do not need', () => {
  for (const order of [['Forest', 'Mountain', 'Island'], ['Mountain', 'Forest', 'Island'], ['Forest', 'Island', 'Mountain'], ['Island', 'Mountain', 'Forest']]) {
    it(`Grizzly Bears then Lightning Bolt, lands ${order.join(', ')}: the Mountain stays untapped`, () => {
      let s = scenario(['Forest', 'Mountain', 'Island', 'Grizzly Bears', 'Lightning Bolt'], {
        p1: { hand: ['Grizzly Bears', 'Lightning Bolt'], battlefield: order }, p2: { battlefield: ['Grizzly Bears'] },
      });
      const cast = ai(s);
      expect(cardOf(s, cast)).toBe('Grizzly Bears');
      s = act(s, cast);
      expect(s.pending?.kind).toBe('payCost');
      s = act(s, ai(s));
      expect(s.objects[find(s, 'Mountain', 'battlefield')]!.tapped).toBe(false);
      expect(s.objects[find(s, 'Island', 'battlefield')]!.tapped).toBe(true);
    });
  }
});

describe('the bot keeps lands of a color it has two of', () => {
  it('Forest, Mountain, Mountain, Island; Grizzly Bears then two Lightning Bolts: both Mountains stay untapped', () => {
    let s = scenario(['Forest', 'Mountain', 'Island', 'Grizzly Bears', 'Lightning Bolt'], {
      p1: { hand: ['Grizzly Bears', 'Lightning Bolt', 'Lightning Bolt'], battlefield: ['Forest', 'Mountain', 'Mountain', 'Island'] }, p2: { battlefield: ['Grizzly Bears'] },
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Grizzly Bears', 'hand') });
    s = act(s, ai(s));
    expect(s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Mountain' && !s.objects[id]!.tapped)).toHaveLength(2);
  });

  it('Forest, Forest, Mountain, Island; Grizzly Bears with Lightning Bolt and Giant Growth: a Forest and the Mountain stay untapped', () => {
    let s = scenario(['Forest', 'Mountain', 'Island', 'Grizzly Bears', 'Lightning Bolt', 'Giant Growth'], {
      p1: { hand: ['Grizzly Bears', 'Lightning Bolt', 'Giant Growth'], battlefield: ['Forest', 'Forest', 'Mountain', 'Island'] },
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Grizzly Bears', 'hand') });
    s = act(s, ai(s));
    const untapped = s.zones.battlefield.filter((id) => !s.objects[id]!.tapped).map((id) => s.defs[s.objects[id]!.defId]!.name).sort();
    expect(untapped).toEqual(['Forest', 'Mountain']);
  });
});

describe('the bot keeps the land its other card needs over a snow land', () => {
  it('Forest, Mountain, Snow-Covered Forest; Grizzly Bears then Lightning Bolt: the Mountain stays untapped', () => {
    let s = scenario(['Forest', 'Mountain', 'Snow-Covered Forest', 'Grizzly Bears', 'Lightning Bolt'], {
      p1: { hand: ['Grizzly Bears', 'Lightning Bolt'], battlefield: ['Forest', 'Mountain', 'Snow-Covered Forest'] },
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Grizzly Bears', 'hand') });
    s = act(s, ai(s));
    expect(s.objects[find(s, 'Mountain', 'battlefield')]!.tapped).toBe(false);
  });
});

describe('payCost auto with avoid (CR 601.2g-h)', () => {
  const start = (battlefield: string[], card: string): GameState => {
    const s = scenario([...new Set([...battlefield, card])], { p1: { hand: [card], battlefield } });
    return act(s, { type: 'cast', player: 'p1', card: find(s, card, 'hand') });
  };
  const tapped = (s: GameState): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.tapped).map((id) => s.defs[s.objects[id]!.defId]!.name).sort();

  it('a source to avoid is still spent when no other payment exists', () => {
    const s = start(['Forest', 'Mountain'], 'Grizzly Bears');
    const t = answer(s, { kind: 'payCost', auto: true, avoid: [find(s, 'Mountain', 'battlefield')] });
    expect(tapped(t)).toEqual(['Forest', 'Mountain']);
  });

  it('avoid never makes the payment worse: Taiga is kept over a Mountain the bot asked to avoid', () => {
    const s = start(['Taiga', 'Mountain'], 'Raging Goblin');
    const t = answer(s, { kind: 'payCost', auto: true, avoid: [find(s, 'Mountain', 'battlefield')] });
    expect(tapped(t)).toEqual(['Mountain']);
  });

  it('among equal sources the avoided one stays untapped', () => {
    const s = start(['Mountain', 'Forest', 'Island'], 'Grizzly Bears');
    expect(tapped(answer(s, { kind: 'payCost', auto: true }))).toEqual(['Forest', 'Mountain']);
    expect(tapped(answer(s, { kind: 'payCost', auto: true, avoid: [find(s, 'Mountain', 'battlefield')] }))).toEqual(['Forest', 'Island']);
  });

  it('a malformed avoid is refused', () => {
    const s = start(['Forest', 'Island'], 'Grizzly Bears');
    const r = applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'payCost', auto: true, avoid: 'Forest' as unknown as string[] } });
    expect(r.error?.message).toMatch(/avoid/);
  });
});

describe('the bot plays an untapped land when a spell needs its mana this turn', () => {
  it('Swamp over Creeping Tar Pit with Vampire Nighthawk in hand and two Swamps', () => {
    const s = scenario(['Swamp', 'Creeping Tar Pit', 'Vampire Nighthawk'], { p1: { hand: ['Vampire Nighthawk', 'Creeping Tar Pit', 'Swamp'], battlefield: ['Swamp', 'Swamp'] } });
    expect(cardOf(s, ai(s))).toBe('Swamp');
  });

  it('Swamp over Creeping Tar Pit with Typhoid Rats in hand and no land', () => {
    const s = scenario(['Swamp', 'Creeping Tar Pit', 'Typhoid Rats'], { p1: { hand: ['Typhoid Rats', 'Creeping Tar Pit', 'Swamp'] } });
    expect(cardOf(s, ai(s))).toBe('Swamp');
  });

  for (const hand of [['Grizzly Bears', 'Fertile Thicket', 'Forest'], ['Grizzly Bears', 'Forest', 'Fertile Thicket']]) {
    it(`Forest over Fertile Thicket with Grizzly Bears in hand and one Forest (hand ${hand.join(', ')})`, () => {
      const s = scenario(['Forest', 'Fertile Thicket', 'Grizzly Bears'], { p1: { hand, battlefield: ['Forest'] } });
      expect(cardOf(s, ai(s))).toBe('Forest');
    });
  }

  it('Creeping Tar Pit when nothing in hand could be cast this turn anyway', () => {
    const s = scenario(['Swamp', 'Creeping Tar Pit', 'Vampire Nighthawk'], { p1: { hand: ['Vampire Nighthawk', 'Creeping Tar Pit', 'Swamp'] } });
    expect(cardOf(s, ai(s))).toBe('Creeping Tar Pit');
  });

  it('Creeping Tar Pit when the spell is castable with the lands already out', () => {
    const s = scenario(['Swamp', 'Creeping Tar Pit', 'Typhoid Rats'], { p1: { hand: ['Typhoid Rats', 'Creeping Tar Pit', 'Swamp'], battlefield: ['Swamp'] } });
    expect(cardOf(s, ai(s))).toBe('Creeping Tar Pit');
  });
});

/** Drive p1 with the bot (p2 passes) through turn 1; the names of the cards p1 cast, and the state after. */
function turnOne(s: GameState): { s: GameState; cast: string[] } {
  const cast: string[] = [];
  for (let i = 0; i < 120 && s.pending && s.turn.number === 1; i++) {
    const d = s.pending;
    const a = d.player === 'p1' ? ai(s) : ({ type: 'pass', player: d.player } as Action);
    if (a.type === 'cast') cast.push(cardOf(s, a));
    s = act(s, a);
  }
  return { s, cast };
}

describe('the bot keeps the mana creature home when its spell after combat needs the mana', () => {
  it('Llanowar Elves does not attack; Hill Giant is cast with its mana', () => {
    const s = scenario(['Mountain', 'Llanowar Elves', 'Hill Giant'], { p1: { hand: ['Hill Giant'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Llanowar Elves'] } });
    expect(turnOne(s).cast).toContain('Hill Giant');
  });

  it('a cheap spell still castable does not send the Elves: Hill Giant and Lightning Bolt in hand', () => {
    const s = scenario(['Mountain', 'Llanowar Elves', 'Hill Giant', 'Lightning Bolt'], { p1: { hand: ['Hill Giant', 'Lightning Bolt'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Llanowar Elves'] } });
    expect(turnOne(s).cast).toContain('Hill Giant');
  });

  it('with mana to spare the Elves still attack an empty board', () => {
    const s = scenario(['Mountain', 'Llanowar Elves', 'Hill Giant'], { p1: { hand: ['Hill Giant'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Llanowar Elves'] } });
    const r = turnOne(s);
    expect(r.cast).toContain('Hill Giant');
    expect(r.s.players.find((p) => p.id === 'p2')!.life).toBe(19);
  });
});

const WILDS = { name: 'Evolving Wilds', layout: 'normal', mana_cost: '', cmc: 0, type_line: 'Land', colors: [], color_identity: [], keywords: [], oracle_id: 'test-evolving-wilds',
  oracle_text: '{T}, Sacrifice this land: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.' };

describe('the bot cracks a land that searches for a land (CR 602.2, 701.23)', () => {
  it('Evolving Wilds is activated', () => {
    const def = compileCard(WILDS as unknown as Parameters<typeof compileCard>[0]);
    expect(def.automation?.level).toBe('full');
    const s = scenario(['Forest', 'Mountain', 'Lightning Bolt', 'Grizzly Bears'], {
      defs: [def], p1: { hand: ['Lightning Bolt'], battlefield: ['Evolving Wilds', 'Forest'], library: ['Mountain', 'Mountain'] }, p2: { battlefield: ['Grizzly Bears'] },
    });
    const a = ai(s);
    expect(a.type).toBe('activate');
    const r = turnOne(s);
    expect(r.s.zones.battlefield.some((id) => r.s.defs[r.s.objects[id]!.defId]!.name === 'Mountain')).toBe(true);
  });
});

describe('the bot mulligans a hand whose lands make none of its spells\' colors (CR 103.5)', () => {
  const first = (deck: [string, number][]): boolean => {
    const s = createGame(gameConfig('n3-5', deck, [['Plains', 40]]));
    let t = s;
    for (let i = 0; i < 6 && t.pending && !(t.pending.kind === 'mulligan' && t.pending.player === 'p1'); i++) t = act(t, ai(t));
    const d = t.pending!;
    expect(d).toMatchObject({ kind: 'mulligan', player: 'p1', mulligans: 0 });
    const a = chooseAction(viewFor(t, d.player), d, 'm') as Extract<Action, { type: 'answer' }>;
    return (a.answer as { keep: boolean }).keep;
  };

  it('Mountain x3, Grizzly Bears x4: mulligan', () => {
    expect(first([['Mountain', 3], ['Grizzly Bears', 4]])).toBe(false);
  });

  it('Mountain x2, Turntimber Symbiosis, Grizzly Bears x2, Llanowar Elves, Craw Wurm: keep (the back face is a Forest-type land)', () => {
    expect(first([['Mountain', 2], ['Turntimber Symbiosis // Turntimber, Serpentine Wood', 1], ['Grizzly Bears', 2], ['Llanowar Elves', 1], ['Craw Wurm', 1]])).toBe(true);
  });

  it('Forest x3, Grizzly Bears x4: keep', () => {
    expect(first([['Forest', 3], ['Grizzly Bears', 4]])).toBe(true);
  });
});

describe('the bot casts a ritual when its mana lets it cast another spell this turn (CR 106.4)', () => {
  it('Dark Ritual then Gravedigger with two Swamps', () => {
    const s = scenario(['Swamp', 'Dark Ritual', 'Gravedigger'], { p1: { hand: ['Dark Ritual', 'Gravedigger'], battlefield: ['Swamp', 'Swamp'] } });
    expect(turnOne(s).cast).toEqual(['Dark Ritual', 'Gravedigger']);
  });

  it('Rite of Flame then Hill Giant with three Mountains', () => {
    const s = scenario(['Mountain', 'Rite of Flame', 'Hill Giant'], { p1: { hand: ['Rite of Flame', 'Hill Giant'], battlefield: ['Mountain', 'Mountain', 'Mountain'] } });
    expect(turnOne(s).cast).toEqual(['Rite of Flame', 'Hill Giant']);
  });

  it('no ritual for a spell with no target: Dark Ritual and Zombify with empty graveyards', () => {
    const s = scenario(['Swamp', 'Dark Ritual', 'Zombify'], { p1: { hand: ['Dark Ritual', 'Zombify'], battlefield: ['Swamp', 'Swamp'] } });
    expect(turnOne(s).cast).toEqual([]);
  });

  it('no ritual for nothing: Dark Ritual alone stays in hand', () => {
    const s = scenario(['Swamp', 'Dark Ritual'], { p1: { hand: ['Dark Ritual'], battlefield: ['Swamp', 'Swamp'] } });
    expect(turnOne(s).cast).toEqual([]);
  });
});

const SPHERE = { name: 'Sphere of Safety', layout: 'normal', mana_cost: '{4}{W}', cmc: 5, type_line: 'Enchantment', colors: ['W'], color_identity: ['W'], keywords: [], oracle_id: 'test-sphere-of-safety',
  oracle_text: "Creatures can't attack you or planeswalkers you control unless their controller pays {X} for each of those creatures, where X is the number of enchantments you control." };

describe('the bot declares no attack whose tax it does not pay (CR 508.1d, 508.1h)', () => {
  it('Goblin Brigand ("attacks each combat if able") stays home against Sphere of Safety it cannot pay for', () => {
    const def = compileCard(SPHERE as unknown as Parameters<typeof compileCard>[0]);
    let s = scenario(['Goblin Brigand', 'Mountain', 'Pacifism'], { defs: [def], p1: { battlefield: ['Goblin Brigand'] }, p2: { battlefield: ['Sphere of Safety', 'Pacifism', 'Pacifism'] } });
    s = advanceTo(s, 1, 'declareAttackers');
    expect(s.pending?.kind).toBe('declareAttackers');
    const a = ai(s);
    const r = applyAction(s, a);
    expect(r.error).toBeUndefined();
    expect((a as Extract<Action, { type: 'answer' }>).answer).toEqual({ kind: 'declareAttackers', attacks: [] });
  });

  it('a requirement hint that names a taxed attack is not followed (Goblin Brigand, Sphere of Safety)', () => {
    const def = compileCard(SPHERE as unknown as Parameters<typeof compileCard>[0]);
    let s = scenario(['Goblin Brigand', 'Mountain', 'Pacifism'], { defs: [def], p1: { battlefield: ['Goblin Brigand'] }, p2: { battlefield: ['Sphere of Safety', 'Pacifism', 'Pacifism'] } });
    s = advanceTo(s, 1, 'declareAttackers');
    const d = s.pending as Extract<NonNullable<GameState['pending']>, { kind: 'declareAttackers' }>;
    const brigand = find(s, 'Goblin Brigand', 'battlefield');
    const hinted = { ...d, requirements: d.requirements ?? [{ id: 'r1', kind: 'attack', creature: brigand }], mustObey: 1, obeying: [{ attacker: brigand, defender: 'p2' }] } as typeof d;
    const v = viewFor({ ...s, pending: hinted }, 'p1');
    const a = chooseAction(v, v.pending!, 'tax') as Extract<Action, { type: 'answer' }>;
    expect(a.answer).toEqual({ kind: 'declareAttackers', attacks: [] });
  });
});


/** p1 is scripted (passes, attacks with nothing), every p2 decision is the bot's, until `until` holds or the step budget runs out. */
function botAsP2(s: GameState, until: (s: GameState) => boolean, steps = 400): GameState {
  for (let i = 0; i < steps && s.pending && !s.result && !until(s); i++) {
    const d = s.pending;
    if (d.player === 'p2') { s = act(s, ai(s)); continue; }
    if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else s = act(s, { type: 'pass', player: d.player });
  }
  return s;
}
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

describe('the bot orders replacement effects in its favor (CR 616.1)', () => {
  const boltAtP2 = (p1: string[], p2: string[]): GameState => {
    let s = scenario(['Lightning Bolt', 'Mountain', ...p1, ...p2], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain', ...p1] }, p2: { battlefield: p2 } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand') });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    return botAsP2(s, (t) => t.zones.stack.length === 0 && t.log.some((e) => /Lightning Bolt/.test(e.text) && /deals|damage|loses/.test(e.text)));
  };

  it('Furnace of Rath against Protection of the Hekma: prevent 1, then double (4, not 5)', () => {
    expect(lifeOf(boltAtP2(['Furnace of Rath'], ['Protection of the Hekma']), 'p2')).toBe(16);
  });

  it('Furnace of Rath against Benevolent Unicorn: minus 1, then double (4, not 5)', () => {
    expect(lifeOf(boltAtP2(['Furnace of Rath'], ['Benevolent Unicorn']), 'p2')).toBe(16);
  });

  it('Furnace of Rath against Gisela, Blade of Goldnight: prevent half, then double (2)', () => {
    expect(lifeOf(boltAtP2(['Furnace of Rath'], ['Gisela, Blade of Goldnight']), 'p2')).toBe(18);
  });

  it('Furnace of Rath against Forethought Amulet: double, then the cap (2)', () => {
    expect(lifeOf(boltAtP2(['Furnace of Rath'], ['Forethought Amulet']), 'p2')).toBe(18);
  });

  it('Dauthi Voidwalker and Rest in Peace: the bot\'s creature is exiled without a void counter', () => {
    let s = scenario(['Murder', 'Swamp', 'Dauthi Voidwalker', 'Rest in Peace', 'Grizzly Bears'], {
      p1: { hand: ['Murder'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Dauthi Voidwalker', 'Rest in Peace'] }, p2: { battlefield: ['Grizzly Bears'] },
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Murder', 'hand') });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Grizzly Bears', 'battlefield') }] });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = botAsP2(s, (t) => t.zones.stack.length === 0);
    const bears = find(s, 'Grizzly Bears', 'exile');
    expect(s.objects[bears]!.counters['void'] ?? 0).toBe(0);
  });
});

describe('the bot weighs optional replacements of its draws (CR 616.1, 609.3)', () => {
  it('Obstinate Familiar: the bot draws its cards', () => {
    const s = botAsP2(scenario(['Obstinate Familiar'], { p2: { battlefield: ['Obstinate Familiar'] } }), (t) => t.turn.number === 2 && t.turn.step === 'main1');
    expect(s.turn.number).toBe(2);
    expect(s.log.some((e) => /skips that draw/.test(e.text))).toBe(false);
    expect(s.zones.hand['p2']!.length).toBeGreaterThan(0);
  });

  it('Golgari Thug with four cards in the library: no dredge', () => {
    let s = scenario(['Golgari Thug'], { p2: { graveyard: ['Golgari Thug'] } });
    s = clone(s);
    for (const id of s.zones.library['p2']!.slice(4)) delete s.objects[id];
    s.zones.library['p2'] = s.zones.library['p2']!.slice(0, 4);
    s = botAsP2(s, (t) => t.turn.number === 2 && t.turn.step === 'main1');
    expect(s.zones.library['p2']!.length).toBe(3);
    expect(s.zones.graveyard['p2']!.map((id) => s.defs[s.objects[id]!.defId]!.name)).toEqual(['Golgari Thug']);
  });

  it('Golgari Thug with a full library: dredge', () => {
    const s = botAsP2(scenario(['Golgari Thug'], { p2: { graveyard: ['Golgari Thug'] } }), (t) => t.turn.number === 2 && t.turn.step === 'main1');
    expect(s.zones.hand['p2']!.map((id) => s.defs[s.objects[id]!.defId]!.name)).toContain('Golgari Thug');
  });
});

describe('the bot keeps the painless land of a color over a pain land (CR 601.2g-h)', () => {
  const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
  const indexCard = (name: string) => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
  it('Karplusan Forest, Forest, Mountain; Grizzly Bears then Lightning Bolt: the Bears take the Forest and the {C}, the Bolt the Mountain, no damage', () => {
    let s = scenario(['Forest', 'Mountain', 'Grizzly Bears', 'Lightning Bolt'], {
      defs: [indexCard('Karplusan Forest')], p1: { hand: ['Grizzly Bears', 'Lightning Bolt'], battlefield: ['Karplusan Forest', 'Forest', 'Mountain'] }, p2: { battlefield: ['Grizzly Bears'] },
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Grizzly Bears', 'hand') });
    s = act(s, ai(s));
    expect(s.objects[find(s, 'Mountain', 'battlefield')]!.tapped).toBe(false);
    expect(s.objects[find(s, 'Karplusan Forest', 'battlefield')]!.tapped).toBe(true);
    expect(s.players[0]!.life).toBe(20);
  }, 60000);

  it('Karplusan Forest and Forest only; Grizzly Bears with Lightning Bolt in hand: paid without damage as before', () => {
    let s = scenario(['Forest', 'Grizzly Bears', 'Lightning Bolt'], { defs: [indexCard('Karplusan Forest')], p1: { hand: ['Grizzly Bears', 'Lightning Bolt'], battlefield: ['Karplusan Forest', 'Forest'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Grizzly Bears', 'hand') });
    s = act(s, ai(s));
    expect(s.players[0]!.life).toBe(20);
    expect(s.zones.stack).toHaveLength(1);
  }, 60000);
});
