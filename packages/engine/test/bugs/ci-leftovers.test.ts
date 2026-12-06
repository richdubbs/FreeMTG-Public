import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { compileCard, getChars, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { castAuto, scenario } from '../m3/scenario';
import { act, answer, find, mpScenario } from '../m12/rules/helpers';

const ORACLE: Record<string, Omit<OracleCard, 'layout'>> = {
  'Notion Thief': { name: 'Notion Thief', mana_cost: '{2}{U}{B}', type_line: 'Creature — Human Rogue', colors: ['B', 'U'], power: '3', toughness: '1', oracle_text: 'Flash\nIf an opponent would draw a card except the first one they draw in each of their draw steps, instead that player skips that draw and you draw a card.' },
  'Test Gift of Cards': { name: 'Test Gift of Cards', mana_cost: '{U}', type_line: 'Sorcery', colors: ['U'], oracle_text: 'Target player draws two cards.' },
  'Underrealm Lich': { name: 'Underrealm Lich', mana_cost: '{3}{B}{G}', type_line: 'Creature — Zombie Elf Shaman', colors: ['B', 'G'], power: '4', toughness: '3', oracle_text: 'If you would draw a card, instead look at the top three cards of your library, then put one into your hand and the rest into your graveyard.\nPay 4 life: Underrealm Lich gains indestructible until end of turn. Tap it.' },
};
const extra = (...ns: string[]): CardDef[] => ns.map((n) => compileCard({ layout: 'normal', ...ORACLE[n]! } as OracleCard));

/** Answers the pending decisions until priority with an empty stack, recording the replacement questions; `pick` picks an option by its index. */
function settle(s: GameState, pick: (d: any, n: number) => number, asked: any[]): GameState {
  for (let i = 0; i < 200 && s.pending && !s.result; i++) {
    const d = s.pending as any;
    if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = act(s, { type: 'pass', player: d.player }); }
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseReplacement') { asked.push(d); s = answer(s, { kind: 'chooseReplacement', id: d.options[pick(d, asked.length - 1)].id }); }
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p3' }] });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x: any) => x.id) });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, Math.max(d.min, 1)) } as any);
    else throw new Error(`unexpected ${d.kind}`);
  }
  return s;
}

describe('CR 616.1: replacement questions name each effect apart', () => {
  it("Notion Thieves of two players and a third player's draw: the options name each Thief's controller, and the pick decides who draws", () => {
    for (const first of [0, 1]) {
      let s = mpScenario({ players: 4, cards: ['Island'], defs: extra('Notion Thief', 'Test Gift of Cards'), zones: { p1: { hand: ['Test Gift of Cards'], battlefield: ['Island', 'Notion Thief'] }, p2: { battlefield: ['Notion Thief'] } } });
      const hands = (t: GameState) => ['p1', 'p2', 'p3'].map((p) => t.zones.hand[p]!.length);
      const before = hands(s);
      s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Gift of Cards', 'hand', 'p1') });
      const asked: any[] = [];
      s = settle(s, () => first, asked);
      expect(asked.length).toBe(2);
      const labels = asked[0].options.map((o: any) => o.label);
      expect(new Set(labels).size).toBe(2);
      expect(labels.some((l: string) => /Alice/.test(l))).toBe(true);
      expect(labels.some((l: string) => /Bob/.test(l))).toBe(true);
      const pickedAlice = /Alice/.test(labels[first]);
      const after = hands(s);
      expect(after[2]).toBe(before[2]);
      // CR 616.1f, 614.5: the Thief picked first gives the draw to its controller, whose draw the other Thief then takes
      expect([after[0]! - before[0]!, after[1]! - before[1]!]).toEqual(pickedAlice ? [-1, 2] : [2 - 1, 0]);
    }
  }, 60_000);

  it("Underrealm Lich and an opponent's Notion Thief: both are offered for the Lich player's second draw (CR 616.1e)", () => {
    for (const thiefFirst of [true, false]) {
      let s = mpScenario({ players: 3, cards: ['Island'], defs: extra('Notion Thief', 'Test Gift of Cards', 'Underrealm Lich'), zones: { p1: { hand: ['Test Gift of Cards'], battlefield: ['Island', 'Notion Thief'] }, p3: { battlefield: ['Underrealm Lich'] } } });
      const before = [s.zones.hand['p1']!.length, s.zones.hand['p3']!.length, s.zones.graveyard['p3']!.length];
      s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Gift of Cards', 'hand', 'p1') });
      const asked: any[] = [];
      s = settle(s, (d) => d.options.findIndex((o: any) => /Notion Thief/.test(o.label) === thiefFirst), asked);
      expect(asked.length).toBe(2);
      for (const d of asked) {
        expect(d.player).toBe('p3');
        // CR 109.5: the effects are two players', so each option says whose it is ("you" in each text is that player)
        expect(d.options.map((o: any) => o.label).sort().map((l: string) => l.split(':')[0])).toEqual(["Notion Thief (Alice's)", 'Underrealm Lich (yours)']);
      }
      const after = [s.zones.hand['p1']!.length, s.zones.hand['p3']!.length, s.zones.graveyard['p3']!.length];
      expect(after).toEqual(thiefFirst ? [before[0]! - 1 + 2, before[1], before[2]] : [before[0]! - 1, before[1]! + 2, before[2]! + 4]);
    }
  }, 60_000);
});

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));

describe("Painter's Servant and Mycosynth Lattice: both color effects are layer 5, applied in timestamp order (CR 613.1e, 613.7, 105.3)", () => {
  /** Casts the two in the given order (p1, every answer automatic, Painter's Servant naming black); returns Grizzly Bears' colors. */
  function colorsAfter(order: string[]): string[] {
    let s = scenario(['Grizzly Bears', 'Swamp'], { defs: [indexCard("Painter's Servant"), indexCard('Mycosynth Lattice')], p1: { hand: order, battlefield: [...Array(8).fill('Swamp'), 'Grizzly Bears'] } });
    for (const name of order) {
      s = castAuto(s, name);
      for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) {
        const d = s.pending as any;
        s = d.kind === 'chooseColor' ? answer(s, { kind: 'chooseColor', color: 'B' }) : act(s, { type: 'pass', player: d.player });
      }
    }
    return [...getChars(s, find(s, 'Grizzly Bears', 'battlefield')).colors].sort();
  }
  it("Lattice after the Servant: the Lattice's \"are colorless\" is applied last, so the Bears are colorless", () => {
    expect(colorsAfter(["Painter's Servant", 'Mycosynth Lattice'])).toEqual([]);
  }, 60_000);
  it('the Servant after the Lattice: "in addition" black is applied last, so the Bears are black', () => {
    expect(colorsAfter(['Mycosynth Lattice', "Painter's Servant"])).toEqual(['B']);
  }, 60_000);
});
