/**
 * Order questions with nothing to decide (CR 603.3b, 401.4): triggers that do the same thing in either order, and copies of one card put on a library.
 * A trigger or a card that can make a difference is still asked about.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

const sorcery = (name: string, text: string): CardDef => compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', oracle_text: text, colors: [] } as OracleCard);
const creature = (name: string, text: string): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Spirit', oracle_text: text, colors: [], power: '1', toughness: '1' } as OracleCard);

const SCRY = sorcery('Test Scry', 'Scry 3.');
const INDEX = sorcery('Test Index', 'Look at the top three cards of your library, then put them back in any order.');
const TOLL = creature('Death Toll Spirit', "Whenever another creature dies, that creature's controller loses 1 life.");

/** Answer every question in the plain way until priority returns, and record the order questions asked. */
function drive(s: GameState): { s: GameState; orders: string[][] } {
  const orders: string[][] = [];
  for (let i = 0; i < 60; i++) {
    const d = s.pending as any;
    if (!d || s.result || d.kind === 'priority') break;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'order') { orders.push(d.items.map((x: any) => x.label)); s = answer(s, { kind: 'order', ids: d.items.map((x: any) => x.id) }); }
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: d.players.length > 0 ? [{ kind: 'player', id: 'p2' }] : [{ kind: 'object', id: d.objects[0] }] });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [] });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else throw new Error(`unexpected ${d.kind}`);
  }
  return { s, orders };
}

function wrath(p1: string[], p2: string[], defs: CardDef[] = []): { s: GameState; orders: string[][] } {
  let s = scenario(['Wrath of God', 'Plains', 'Blood Artist', 'Grizzly Bears'], { defs, p1: { hand: ['Wrath of God'], battlefield: [...Array(4).fill('Plains'), ...p1] }, p2: { battlefield: p2 } });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Wrath of God', 'hand') });
  let r = drive(s);
  const wrathOnStack = (x: GameState): boolean => x.zones.stack.some((id) => x.objects[id]!.defId === 'Wrath of God');
  for (let i = 0; i < 4 && wrathOnStack(r.s); i++) { const { orders } = r; r = drive(pass(r.s)); r.orders.unshift(...orders); }
  return r;
}

function cast(name: string, library: string[], defs: CardDef[]): { s: GameState; orders: string[][] } {
  let s = scenario(['Plains', 'Grizzly Bears'], { defs, p1: { hand: [name], library } });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand') });
  let r = drive(s);
  for (let i = 0; i < 4 && r.s.zones.stack.length > 0; i++) r = drive(pass(r.s));
  return r;
}

describe('triggers that do the same thing in either order', () => {
  it('CR 603.3b: Blood Artist, a creature of each player dies: the drain triggers are not ordered', () => {
    const { s, orders } = wrath(['Blood Artist'], ['Grizzly Bears', 'Grizzly Bears']);
    expect(orders).toEqual([]);
    expect(s.zones.stack.filter((id) => s.objects[id]!.stack?.sourceName === 'Blood Artist')).toHaveLength(3);
  });

  it('two Blood Artists and creatures of both players: no order question either', () => {
    const { orders } = wrath(['Blood Artist', 'Blood Artist', 'Grizzly Bears'], ['Grizzly Bears']);
    expect(orders).toEqual([]);
  });

  it("an ability that reads whose creature died is still ordered when the players differ", () => {
    expect(wrath(['Death Toll Spirit', 'Grizzly Bears'], ['Grizzly Bears'], [TOLL]).orders).toHaveLength(1);
  });
});

describe('copies of one card put on a library', () => {
  it('CR 401.4: scry 3 keeping three copies of one card on top: no order question', () => {
    const { s, orders } = cast('Test Scry', ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Plains'], [SCRY]);
    expect(orders).toEqual([]);
    expect(s.zones.library.p1!.slice(0, 3).map((id) => s.objects[id]!.defId)).toEqual(['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears']);
  });

  it('scry 3 keeping different cards on top is still ordered', () => {
    expect(cast('Test Scry', ['Grizzly Bears', 'Plains', 'Grizzly Bears'], [SCRY]).orders).toHaveLength(1);
  });

  it('"put them back in any order" with three copies of one card: no order question; different cards are asked', () => {
    expect(cast('Test Index', ['Plains', 'Plains', 'Plains', 'Grizzly Bears'], [INDEX]).orders).toEqual([]);
    expect(cast('Test Index', ['Plains', 'Grizzly Bears', 'Plains'], [INDEX]).orders).toHaveLength(1);
  });
});
