/**
 * The computer and poison counters (CR 122.1f, 704.5c) and commander damage (CR 903.10a, 704.6c):
 *  - a spell that gives its target player poison counters is harm to that player, whatever else it gives them: Caress of Phyrexia goes to the opponent,
 *    never to the bot at 7 poison;
 *  - poison counters that reach ten win: "target opponent gets a poison counter" (Decimator Web) and "each opponent gets a poison counter" (Phyresis
 *    Outbreak) are used when the opponent is at 9 poison;
 *  - the crack-back reserve counts a commander whose next hit reaches the commander-damage limit: the bot keeps its only blocker home.
 */
import { describe, expect, it } from 'vitest';
import { commanderOptions, compileCard, createGame, viewFor, type GameConfig, type GameState, type ObjectId, type OracleCard } from '@openmtg/engine';
import { compiledDefs } from '../../engine/test/fixtures';
import { act, put, scenario } from '../../engine/test/m3/scenario';
import { clone } from '../../engine/src/util/clone';
import { chooseAction } from '../src/index';

type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: NonNullable<Parameters<typeof scenario>[1]>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  return scenario([...names], opts) as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
function bot(s: S): S {
  for (let i = 0; i < 40 && !s.result && s.pending?.player === 'p2'; i++) { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
  return s;
}
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice passes and never attacks or blocks; the computer (Bob, p2) decides; until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 800 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const poisonOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.poison;

describe('poison counters from spells and abilities', () => {
  it('Caress of Phyrexia, both players at 7 poison: aimed at Alice, and the computer wins', () => {
    let s = sc({ p2: { battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp'], hand: ['Caress of Phyrexia'] } });
    s.players[0]!.poison = 7; s.players[1]!.poison = 7;
    s = run(s, 2);
    expect(s.result?.winner).toBe('p2');
    expect(poisonOf(s, 'p2')).toBe(7);
  });
  it('Caress of Phyrexia with nobody poisoned: still aimed at Alice, not at the computer for the cards', () => {
    let s = sc({ p2: { battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp'], hand: ['Caress of Phyrexia'] } });
    s = run(s, 2);
    expect(poisonOf(s, 'p2')).toBe(0);
    expect(poisonOf(s, 'p1')).toBe(3);
  });
  it('Decimator Web, Alice at 9 poison: activated for the win', () => {
    let s = sc({ p2: { battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Decimator Web'] } });
    s.players[0]!.poison = 9;
    s = run(s, 2);
    expect(s.result?.winner).toBe('p2');
  });
  it('Phyresis Outbreak, Alice at 9 poison: cast for the win', () => {
    let s = sc({ p2: { battlefield: ['Swamp', 'Swamp', 'Swamp'], hand: ['Phyresis Outbreak'] } });
    s.players[0]!.poison = 9;
    s = run(s, 2);
    expect(s.result?.winner).toBe('p2');
  });
});

const card = (o: Partial<OracleCard> & { name: string }) => compileCard({ layout: 'normal', colors: [], oracle_text: '', ...o } as OracleCard);
const BRUTE = card({ name: 'Test Brute', mana_cost: '{12}', type_line: 'Legendary Creature — Giant', power: '12', toughness: '12' });
const BEAR = card({ name: 'Test Bear', mana_cost: '{2}', type_line: 'Artifact Creature — Bear', power: '2', toughness: '2' });
const SOLDIER = card({ name: 'Test Soldier', mana_cost: '{1}', type_line: 'Artifact Creature — Soldier', power: '1', toughness: '1' });

/** A Commander game: Alice's 12/12 commander on the battlefield, tapped on Bob's turn, with `already` commander damage dealt to Bob; Bob's one Bear. */
function bobsAttack(already: number): { s: GameState; bear: ObjectId } {
  const deck = Array<string>(40).fill('Wastes');
  const config: GameConfig = {
    seed: 'cmdr-keep', players: [0, 1].map((i) => ({ name: `P${i + 1}`, deck, stops: { fullControl: true }, commanders: [i === 0 ? 'Test Brute' : 'Test Soldier'] })),
    defs: [...compiledDefs(['Wastes']), BRUTE, BEAR, SOLDIER], options: { startingPlayer: 'p1', skipMulligans: true, commander: commanderOptions('commander') },
  };
  let s: GameState = clone(createGame(config));
  for (const p of ['p1', 'p2']) {
    for (const z of ['hand', 'library'] as const) { for (const id of s.zones[z][p]!) delete s.objects[id]; s.zones[z][p] = []; }
    for (let i = 0; i < 20; i++) put(s, p, 'library', 'Wastes');
  }
  const bear = put(s, 'p2', 'battlefield', 'Test Bear');
  const cmd = s.zones.command.find((id) => s.objects[id]!.owner === 'p1')!;
  s.zones.command = s.zones.command.filter((x) => x !== cmd);
  s.zones.battlefield.push(cmd);
  s.objects[cmd] = { ...s.objects[cmd]!, zone: 'battlefield', controlledSinceTurn: 0 };
  if (already > 0) s.players.find((p) => p.id === 'p2')!.commanderDamage = { [s.objects[cmd]!.cardId!]: already };
  for (let i = 0; i < 200 && !(s.turn.number === 2 && s.pending?.kind === 'declareAttackers'); i++) {
    if (s.turn.number === 2) s.objects[cmd]!.tapped = true; // it attacked last turn
    const d = s.pending!;
    s = d.kind === 'declareAttackers' ? act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } }) : act(s, { type: 'pass', player: d.player });
  }
  return { s, bear };
}
const attacks = (s: GameState): ObjectId[] => {
  const v = viewFor(s, 'p2');
  const a = chooseAction(v, v.pending!, 'seed') as { answer: { attacks: { attacker: ObjectId }[] } };
  return a.answer.attacks.map((x) => x.attacker);
};

describe('commander damage on the crack-back (CR 903.10a, 704.6c)', () => {
  it('at 11 damage from a 12/12 commander, at 40 life: the only blocker stays home', () => {
    const { s } = bobsAttack(11);
    expect(attacks(s)).toEqual([]);
  });
  it('at no commander damage yet, at 40 life: the Bear attacks the tapped-out board', () => {
    const { s, bear } = bobsAttack(0);
    expect(attacks(s)).toEqual([bear]);
  });
});
