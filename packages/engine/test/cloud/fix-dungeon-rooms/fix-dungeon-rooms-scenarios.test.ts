/**
 * fix-dungeon-rooms: the four dungeon rooms that were resolved by hand (Oubliette, Runestone Caverns, Mad Wizard's Lair, Throne of the Dead Three) played through applyAction
 * with the real dungeon cards (core/dungeons.json) and synthetic venturing cards (design 6.10). CR cites from memory (rules/cr/ absent): unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type DecisionAnswer, type GameState, type OracleCard } from '../../../src/index';
import { charsOfObject } from '../../../src/rules/characteristics';
import { act, advanceTo, answer, castAuto, find, pass, scenario } from '../../m3/scenario';
import { tweak } from '../../m4/helpers';

function compiled(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', type_line: type, oracle_text: text, mana_cost: '{0}', ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard as never);
}
const DELVER = compiled('Test Delver', 'Creature — Human Rogue', '{0}: Venture into the dungeon.', ['1', '1']);
const PATHFINDER = compiled('Test Pathfinder', 'Creature — Human Warrior', 'When this creature enters, you take the initiative.', ['2', '2']);
const DEFS = [DELVER, PATHFINDER];

/** Answers every decision until a player has priority: `chooseOption` and `chooseObjects` take the next entry of `picks` (an option id, a label start or a card name); others the least they allow. */
function drive(s0: GameState, picks: (string | null)[] = []): GameState {
  let s = s0;
  for (let guard = 0; guard < 60 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const d = s.pending;
    switch (d.kind) {
      case 'chooseOption': {
        const want = picks.shift();
        const o = d.options.find((x) => x.id === want || (typeof want === 'string' && x.label.startsWith(want)));
        if (!o) throw new Error(`no pick for "${d.prompt}" (${d.options.map((x) => x.label).join(' / ')})`);
        s = answer(s, { kind: 'chooseOption', ids: [o.id] });
        break;
      }
      case 'chooseObjects': {
        const named = picks.length > 0 && (picks[0] === null || d.options.some((id) => s.defs[s.objects[id]!.defId]!.name === picks[0])) ? picks.shift() : undefined;
        const ids = named === undefined ? d.options.slice(0, d.min) : named === null ? [] : [d.options.find((id) => s.defs[s.objects[id]!.defId]!.name === named)!];
        s = answer(s, { kind: 'chooseObjects', ids });
        break;
      }
      case 'order': s = answer(s, { kind: 'order', ids: d.items.map((i) => i.id) }); break;
      case 'chooseTargets': s = answer(s, { kind: 'chooseTargets', targets: [...d.players.map((id) => ({ kind: 'player' as const, id })), ...d.objects.map((id) => ({ kind: 'object' as const, id }))].slice(0, d.min) }); break;
      case 'payCost': s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer); break;
      case 'yesNo': s = answer(s, { kind: 'yesNo', yes: true }); break;
      case 'manualResolve': throw new Error(`resolved by hand: ${d.prompt}`);
      default: throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
    }
  }
  return s;
}
function resolveAll(s0: GameState, picks: (string | null)[] = []): GameState {
  let s = drive(s0, picks);
  for (let guard = 0; guard < 40 && s.zones.stack.length > 0; guard++) s = drive(pass(s), picks);
  return s;
}
function venture(s0: GameState, picks: (string | null)[] = []): GameState {
  const s = drive(act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Delver', 'battlefield', 'p1'), ability: 'p:0:0' }), picks);
  return resolveAll(s, picks);
}
/** Puts p1's venture marker in room `room` of the dungeon p1 is in. */
function markerAt(s: GameState, room: number): GameState {
  return tweak(s, (t) => {
    const id = t.zones.command.find((x) => t.objects[x]?.owner === 'p1' && t.objects[x]!.defId.startsWith('dungeon:'))!;
    t.objects[id]!.ventureRoom = room;
  });
}
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const namesIn = (s: GameState, zone: 'hand' | 'graveyard' | 'library', p = 'p1'): string[] => s.zones[zone][p]!.map((id) => nameOf(s, id));
const exiled = (s: GameState): string[] => s.zones.exile.map((id) => nameOf(s, id));
const mine = (s: GameState): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1').map((id) => nameOf(s, id));
const noByHand = (s: GameState): void => expect(s.log.some((e) => /by hand|manually/i.test(e.text))).toBe(false);

describe('Tomb of Annihilation, Oubliette (CR 701.9a, 701.21a, 110.4, 205.2a; unverified): "Discard a card and sacrifice a creature, an artifact, and a land."', () => {
  it('discards, then sacrifices one creature, one artifact and one land', () => {
    const s0 = scenario(['Lightning Bolt', 'Grizzly Bears', 'Sol Ring', 'Mountain', 'Forest'], { defs: DEFS, p1: { hand: ['Lightning Bolt'], battlefield: ['Test Delver', 'Grizzly Bears', 'Sol Ring', 'Mountain', 'Forest'] } });
    let s = venture(s0, ['Tomb of Annihilation']);
    s = venture(s, ['Oubliette', 'Grizzly Bears', 'Mountain']);
    noByHand(s);
    expect(namesIn(s, 'hand')).toEqual([]);
    expect(namesIn(s, 'graveyard').sort()).toEqual(['Grizzly Bears', 'Lightning Bolt', 'Mountain', 'Sol Ring']);
    expect(mine(s).sort()).toEqual(['Forest', 'Test Delver']);
  });
  it('an artifact creature fills one place only: with no other artifact it is the artifact, and another creature is sacrificed', () => {
    const s0 = scenario(['Ornithopter', 'Grizzly Bears', 'Mountain'], { defs: DEFS, p1: { battlefield: ['Test Delver', 'Grizzly Bears', 'Ornithopter', 'Mountain'] } });
    let s = venture(s0, ['Tomb of Annihilation']);
    s = venture(s, ['Oubliette', 'Grizzly Bears']);
    noByHand(s);
    expect(namesIn(s, 'graveyard').sort()).toEqual(['Grizzly Bears', 'Mountain', 'Ornithopter']);
    expect(mine(s)).toEqual(['Test Delver']);
  });
  it('with nothing to discard and no artifact, the rest still happens (CR 608.2c, 609.3)', () => {
    const s0 = scenario(['Grizzly Bears', 'Mountain'], { defs: DEFS, p1: { battlefield: ['Test Delver', 'Grizzly Bears', 'Mountain'] } });
    let s = venture(s0, ['Tomb of Annihilation']);
    s = venture(s, ['Oubliette', 'Grizzly Bears']);
    noByHand(s);
    expect(namesIn(s, 'graveyard').sort()).toEqual(['Grizzly Bears', 'Mountain']);
    expect(mine(s)).toEqual(['Test Delver']);
  });
});

describe('Dungeon of the Mad Mage, Runestone Caverns (CR 611.2a, 400.7, 601.3, 305.1; unverified): "Exile the top two cards of your library. You may play them."', () => {
  const setup = (): GameState => {
    const s0 = scenario(['Grizzly Bears', 'Mountain', 'Forest'], { defs: DEFS, p1: { library: ['Mountain', 'Grizzly Bears'], battlefield: ['Test Delver', 'Forest', 'Forest'] } });
    const s = venture(s0, ['Dungeon of the Mad Mage']);
    return venture(markerAt(s, 4), ['Runestone Caverns']);
  };
  const playable = (s: GameState, p: 'p1' | 'p2' = 'p1'): string[] =>
    legalActions(s, p).flatMap((a) => (a.object !== undefined && s.objects[a.object]?.zone === 'exile' && (a.kind === 'cast' || a.kind === 'playLand') ? [nameOf(s, a.object)] : []));
  it('the two cards are exiled and you may play them, the land as your land play and the spell paid for normally', () => {
    const s = setup();
    noByHand(s);
    expect(exiled(s).sort()).toEqual(['Grizzly Bears', 'Mountain']);
    expect([...new Set(playable(s))].sort()).toEqual(['Grizzly Bears', 'Mountain']);
    expect(playable(s, 'p2')).toEqual([]);
  });
  it('the permission has no end of turn: on your next turn they are still playable', () => {
    let s = setup();
    s = advanceTo(s, 3, 'main1');
    expect(exiled(s).sort()).toEqual(['Grizzly Bears', 'Mountain']);
    expect([...new Set(playable(s))].sort()).toEqual(['Grizzly Bears', 'Mountain']);
  });
});

describe("Dungeon of the Mad Mage, Mad Wizard's Lair (CR 121.1, 701.20a, 608.2g, 118.9; unverified): \"Draw three cards and reveal them. You may cast one of them without paying its mana cost.\"", () => {
  const setup = (picks: (string | null)[]): GameState => {
    const s0 = scenario(['Grizzly Bears', 'Lightning Bolt', 'Mountain'], { defs: DEFS, p1: { library: ['Grizzly Bears', 'Lightning Bolt', 'Mountain'], battlefield: ['Test Delver'] } });
    const s = venture(s0, ['Dungeon of the Mad Mage']);
    return venture(markerAt(s, 7), picks);
  };
  it('draws the three cards, reveals them, and casts the chosen one for free during the resolution', () => {
    const s = setup(['Grizzly Bears']);
    noByHand(s);
    expect(mine(s).sort()).toEqual(['Grizzly Bears', 'Test Delver']);
    expect(namesIn(s, 'hand').sort()).toEqual(['Lightning Bolt', 'Mountain']);
    expect(s.log.some((e) => /reveal/i.test(e.text) && e.text.includes('Lightning Bolt'))).toBe(true);
  });
  it('the cast is optional: choosing none keeps the three cards in hand', () => {
    const s = setup([null]);
    noByHand(s);
    expect(namesIn(s, 'hand').sort()).toEqual(['Grizzly Bears', 'Lightning Bolt', 'Mountain']);
    expect(mine(s)).toEqual(['Test Delver']);
  });
  it('a land among them cannot be cast (CR 305.9): only the spells are offered', () => {
    const s0 = scenario(['Grizzly Bears', 'Lightning Bolt', 'Mountain'], { defs: DEFS, p1: { library: ['Grizzly Bears', 'Lightning Bolt', 'Mountain'], battlefield: ['Test Delver'] } });
    let s = venture(s0, ['Dungeon of the Mad Mage']);
    s = markerAt(s, 7);
    s = act(s, { type: 'activate', player: 'p1', source: find(s, 'Test Delver', 'battlefield', 'p1'), ability: 'p:0:0' });
    for (let guard = 0; guard < 20 && s.pending?.kind === 'priority'; guard++) s = pass(s);
    expect(s.pending?.kind).toBe('chooseObjects');
    const offered = s.pending?.kind === 'chooseObjects' ? s.pending.options.map((id) => nameOf(s, id)).sort() : [];
    expect(offered).not.toContain('Mountain');
  });
});

describe('Undercity, Throne of the Dead Three (CR 701.20a, 608.2d, 122.6, 611.2a, 701.24a; unverified)', () => {
  const setup = (library: string[], picks: (string | null)[] = []): GameState => {
    const s0 = scenario(['Grizzly Bears', 'Hill Giant', 'Mountain'], { defs: DEFS, p1: { library, hand: ['Test Pathfinder'], battlefield: ['Test Delver'] } });
    let s = resolveAll(castAuto(s0, 'Test Pathfinder'));
    expect(s.designations.initiative).toBe('p1');
    // Secret Entrance searched and shuffled the library: put the scenario's cards back on top, in order
    s = tweak(s, (t) => {
      const lib = t.zones.library['p1']!;
      const top: string[] = [];
      for (const name of library) { const id = lib.find((x) => !top.includes(x) && t.defs[t.objects[x]!.defId]!.name === name); if (id !== undefined) top.push(id); }
      t.zones.library['p1'] = [...top, ...lib.filter((x) => !top.includes(x))];
    });
    s = venture(markerAt(s, 6), picks);
    return s;
  };
  it('reveals the top ten, puts the chosen creature card onto the battlefield with three +1/+1 counters, it gains hexproof until your next turn, then you shuffle', () => {
    const lib = ['Mountain', 'Grizzly Bears', 'Mountain', 'Hill Giant', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain'];
    let s = setup(lib, ['Hill Giant']);
    noByHand(s);
    const giant = s.zones.battlefield.find((id) => nameOf(s, id) === 'Hill Giant');
    expect(giant).toBeDefined();
    expect(s.objects[giant!]!.counters['+1/+1']).toBe(3);
    expect(charsOfObject(s, s.objects[giant!]!).keywords.map((k) => (typeof k === 'string' ? k : (k as { keyword?: string }).keyword ?? JSON.stringify(k))).join(' ')).toMatch(/hexproof/i);
    expect(namesIn(s, 'library')).toContain('Grizzly Bears');
    expect(s.log.some((e) => /shuffle/i.test(e.text))).toBe(true);
    s = advanceTo(s, 2, 'main1');
    expect(JSON.stringify(charsOfObject(s, s.objects[giant!]!).keywords)).toMatch(/hexproof/i);
    s = advanceTo(s, 3, 'upkeep');
    const g2 = s.zones.battlefield.find((id) => nameOf(s, id) === 'Hill Giant')!;
    expect(JSON.stringify(charsOfObject(s, s.objects[g2]!).keywords)).not.toMatch(/hexproof/i);
  });
  it('with no creature card among them, nothing is put onto the battlefield and the library is shuffled (CR 608.2d)', () => {
    const lib = Array(10).fill('Mountain') as string[];
    const s = setup(lib);
    noByHand(s);
    expect(mine(s).sort()).toEqual(['Test Delver', 'Test Pathfinder']);
  });
});
