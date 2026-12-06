/**
 * The bot and lethal damage:
 *  - a value double block is undone when it leaves the unblocked damage lethal and a different block survives (CR 509.1, 702.19b, 704.5a);
 *  - in the first main phase, burn at the player counts the coming attack of creatures the player has nothing to block (CR 506-510, 704.5a);
 *  - Equipment that only gives keywords every creature of the bot has is not equipped again (CR 702.2f, 702.15f).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type CardDef, type DecisionAnswer, type GameState, type OracleCard } from '@openmtg/engine';
import { act, battlefieldNames, findAll, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

const card = (o: Partial<OracleCard> & { name: string }) => compileCard({ layout: 'normal', colors: [], oracle_text: '', ...o } as OracleCard);
const BIG = card({ name: 'Test Trampler', mana_cost: '{G}', type_line: 'Creature — Dinosaur', colors: ['G'], power: '12', toughness: '12', oracle_text: 'Trample' });

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const CACHE = new Map<string, CardDef>();
const indexed = (name: string): CardDef => {
  let d = CACHE.get(name);
  if (!d) {
    const line = LINES.find((l) => l.includes(`"name":${JSON.stringify(name)}`) && (JSON.parse(l) as { name: string }).name === name);
    if (!line) throw new Error(`not in the index: ${name}`);
    d = compileCard(JSON.parse(line) as OracleCard);
    CACHE.set(name, d);
  }
  return d;
};
const BASICS = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'];
type Z = Record<string, (string | { name: string; counters?: Record<string, number> })[]>;
/** A two-player scenario: basics from the fixtures, every other card compiled from the index. */
function game(opts: { p1?: Z; p2?: Z }): GameState {
  const names = [...new Set([...Object.values(opts.p1 ?? {}), ...Object.values(opts.p2 ?? {})].flat().map((x) => (typeof x === 'string' ? x : x.name)))].filter((n) => !BASICS.includes(n));
  return scenario(BASICS, { defs: names.map(indexed), ...opts } as Parameters<typeof scenario>[1]);
}
const bot = (s: GameState, n: number) => { const v = viewFor(s, s.pending!.player); return chooseAction(v, v.pending!, 'lethal-' + n); };
const step = (s: GameState, a: Parameters<typeof applyAction>[1]): GameState => { const r = applyAction(s, a); if (r.error) throw new Error(r.error.message); return r.state; };
/** p1 is the bot; p2 passes, never attacks and never blocks, until turn `upTo` begins. */
function computerTurns(s: GameState, upTo = 2): GameState {
  for (let n = 0; n < 400 && !s.result && s.pending && s.turn.number < upTo; n++) {
    const d = s.pending;
    const a = d.player === 'p1' ? bot(s, n)
      : d.kind === 'declareAttackers' ? { type: 'answer' as const, player: d.player, decisionId: d.id, answer: { kind: 'declareAttackers' as const, attacks: [] } }
      : d.kind === 'declareBlockers' ? { type: 'answer' as const, player: d.player, decisionId: d.id, answer: { kind: 'declareBlockers' as const, blocks: [] } }
      : d.kind === 'priority' ? { type: 'pass' as const, player: d.player } : bot(s, n);
    s = step(s, a);
  }
  return s;
}

const botAnswer = (s: GameState, p: 'p1' | 'p2'): DecisionAnswer => {
  const v = viewFor(s, p);
  const a = chooseAction(v, v.pending!, 'seed');
  if (a.type !== 'answer') throw new Error(`expected an answer, got ${a.type}`);
  return a.answer;
};

/** p1 attacks p2 with these creatures; returns the state at p2's declare-blockers decision. */
function toBlocks(s: GameState, attackers: string[]): GameState {
  s = act(s, { type: 'pass', player: 'p1' });
  const d = s.pending!;
  if (d.kind !== 'declareAttackers') throw new Error(`expected the attack, got ${d.kind}`);
  const ids = [...new Set(attackers)].flatMap((n) => findAll(s, n, 'battlefield', 'p1'));
  s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: ids.map((id) => ({ attacker: id, defender: 'p2' })) } });
  for (let i = 0; i < 20 && s.pending?.kind !== 'declareBlockers'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
  if (s.pending?.kind !== 'declareBlockers') throw new Error('no block decision');
  return s;
}

describe('a value double block that leaves lethal damage unblocked is not made', () => {
  it('at 12 life against a 12/12 trampler and a Craw Wurm it puts one Bear on each', () => {
    let s = scenario(['Craw Wurm', 'Grizzly Bears'], {
      defs: [BIG], stops: AI_STOPS,
      p1: { battlefield: ['Test Trampler', 'Craw Wurm'] },
      p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] },
    });
    s.players.find((p) => p.id === 'p2')!.life = 12;
    s = toBlocks(s, ['Test Trampler', 'Craw Wurm']);
    const a = botAnswer(s, 'p2');
    if (a.kind !== 'declareBlockers') throw new Error('not a block');
    const on = (n: string) => a.blocks.filter((b) => s.defs[s.objects[b.attacker]!.defId]!.name === n).length;
    expect(on('Test Trampler')).toBe(1);
    expect(on('Craw Wurm')).toBe(1);
  });

  it('at 20 life it still double-blocks the Craw Wurm', () => {
    let s = scenario(['Craw Wurm', 'Grizzly Bears'], {
      defs: [BIG], stops: AI_STOPS,
      p1: { battlefield: ['Test Trampler', 'Craw Wurm'] },
      p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] },
    });
    s = toBlocks(s, ['Test Trampler', 'Craw Wurm']);
    const a = botAnswer(s, 'p2');
    if (a.kind !== 'declareBlockers') throw new Error('not a block');
    expect(a.blocks.filter((b) => s.defs[s.objects[b.attacker]!.defId]!.name === 'Craw Wurm')).toHaveLength(2);
  });

  it('at 12 life with one Centaur Courser against the trampler and Grizzly Bears: the Courser blocks the trampler, not the Bears', () => {
    let s = scenario(['Grizzly Bears'], { defs: [BIG, indexed('Centaur Courser')], stops: AI_STOPS, p1: { battlefield: ['Test Trampler', 'Grizzly Bears'] }, p2: { battlefield: ['Centaur Courser'] } });
    s.players.find((p) => p.id === 'p2')!.life = 12;
    s = toBlocks(s, ['Test Trampler', 'Grizzly Bears']);
    const a = botAnswer(s, 'p2');
    if (a.kind !== 'declareBlockers') throw new Error('not a block');
    expect(a.blocks.map((b) => s.defs[s.objects[b.attacker]!.defId]!.name)).toEqual(['Test Trampler']);
  });
});

describe('burn plus the coming unblockable attack is lethal before combat', () => {
  it('Lightning Bolt goes at the face, not at Jace, when two Grizzly Bears attack an opponent at 7 with no creatures', () => {
    let s = game({
      p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain', 'Grizzly Bears', 'Grizzly Bears'] },
      p2: { battlefield: ['Island', { name: 'Jace, the Mind Sculptor', counters: { loyalty: 3 } }] },
    });
    s.players.find((p) => p.id === 'p2')!.life = 7;
    s = computerTurns(s);
    expect(battlefieldNames(s, 'p2')).toContain('Jace, the Mind Sculptor');
    expect(s.players.find((p) => p.id === 'p2')!.life).toBeLessThanOrEqual(0);
  });

  it('one of the Bears is under Pacifism: Lightning Bolt goes at Jace', () => {
    let s = game({
      p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain', 'Grizzly Bears', 'Grizzly Bears'] },
      p2: { battlefield: ['Island', 'Plains', { name: 'Jace, the Mind Sculptor', counters: { loyalty: 3 } }], hand: ['Pacifism'] },
    });
    const bear = findAll(s, 'Grizzly Bears', 'battlefield', 'p1')[0]!;
    const pac = findAll(s, 'Pacifism', 'hand', 'p2')[0]!;
    s.zones.hand.p2 = s.zones.hand.p2!.filter((id) => id !== pac);
    s.zones.battlefield.push(pac);
    Object.assign(s.objects[pac]!, { zone: 'battlefield', attachedTo: bear });
    s.players.find((p) => p.id === 'p2')!.life = 7;
    s = computerTurns(s);
    expect(battlefieldNames(s, 'p2')).not.toContain('Jace, the Mind Sculptor');
  });

  it('Llanowar Elves pays for Searing Spear: it is not counted as an attacker, the Spear goes at Jace', () => {
    let s = game({
      p1: { hand: ['Searing Spear'], battlefield: ['Mountain', 'Llanowar Elves', 'Grizzly Bears'] },
      p2: { battlefield: ['Island', { name: 'Jace, the Mind Sculptor', counters: { loyalty: 3 } }] },
    });
    s.players.find((p) => p.id === 'p2')!.life = 6;
    s = computerTurns(s);
    expect(battlefieldNames(s, 'p2')).not.toContain('Jace, the Mind Sculptor');
  });

  it('with an untapped creature to block, Lightning Bolt still goes at Jace', () => {
    let s = game({
      p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain', 'Grizzly Bears', 'Grizzly Bears'] },
      p2: { battlefield: ['Island', 'Wall of Wood', { name: 'Jace, the Mind Sculptor', counters: { loyalty: 3 } }] },
    });
    s.players.find((p) => p.id === 'p2')!.life = 7;
    s = computerTurns(s);
    expect(battlefieldNames(s, 'p2')).not.toContain('Jace, the Mind Sculptor');
  });
});

describe('a second Equipment that only gives keywords the creature has is not equipped', () => {
  const collarsOn = (s: GameState): number[] => findAll(s, 'Grizzly Bears', 'battlefield', 'p1')
    .map((b) => s.zones.battlefield.filter((id) => s.objects[id]!.attachedTo === b && s.defs[s.objects[id]!.defId]!.name === 'Basilisk Collar').length);

  it('one Grizzly Bears and two Basilisk Collars: one Collar on it, the second kept off (CR 702.2f, 702.15f)', () => {
    let s = game({ p1: { battlefield: ['Forest', 'Forest', 'Forest', 'Forest', 'Grizzly Bears', 'Basilisk Collar', 'Basilisk Collar'] } });
    s = computerTurns(s);
    expect(collarsOn(s)).toEqual([1]);
  });

  it('two Grizzly Bears and two Basilisk Collars: one on each', () => {
    let s = game({ p1: { battlefield: ['Forest', 'Forest', 'Forest', 'Forest', 'Grizzly Bears', 'Grizzly Bears', 'Basilisk Collar', 'Basilisk Collar'] } });
    s = computerTurns(s);
    expect(collarsOn(s).sort()).toEqual([1, 1]);
  });
});
