/**
 * Blocking in Commander: combat damage from one commander counts toward the commander-damage limit (CR 903.10a, 704.6c), so the bot blocks a commander
 * whose hit would reach the limit as it blocks a lethal attack, also when it tramples over a chump block (CR 702.19b, 510.1c-d).
 */
import { describe, expect, it } from 'vitest';
import {
  commanderOptions, compileCard, createGame, viewFor,
  type DecisionAnswer, type GameConfig, type GameState, type ObjectId, type OracleCard, type PlayerId,
} from '@openmtg/engine';
import { compiledDefs } from '../../engine/test/fixtures';
import { act, put } from '../../engine/test/m3/scenario';
import { clone } from '../../engine/src/util/clone';
import { chooseAction } from '../src/index';

const card = (o: Partial<OracleCard> & { name: string }) => compileCard({ layout: 'normal', colors: [], oracle_text: '', ...o } as OracleCard);
const TITAN = card({ name: 'Test Titan', mana_cost: '{12}', type_line: 'Legendary Creature — Giant', power: '12', toughness: '12', oracle_text: 'Trample' });
const BRUTE = card({ name: 'Test Brute', mana_cost: '{12}', type_line: 'Legendary Creature — Giant', power: '12', toughness: '12' });
const DUELIST = card({ name: 'Test Duelist', mana_cost: '{6}', type_line: 'Legendary Creature — Human', power: '6', toughness: '6', oracle_text: 'Double strike' });
const CAPPED = card({ name: 'Test Capped', mana_cost: '{12}', type_line: 'Legendary Creature — Giant', power: '12', toughness: '12',
  oracle_text: "Trample\nThis creature can't be blocked by more than one creature." });
const WALL = card({ name: 'Test Wall', mana_cost: '{3}', type_line: 'Artifact Creature — Wall', power: '0', toughness: '10', oracle_text: 'Defender' });
const SOLDIER = card({ name: 'Test Soldier', mana_cost: '{1}', type_line: 'Artifact Creature — Soldier', power: '1', toughness: '1' });
const BEAR = card({ name: 'Test Bear', mana_cost: '{2}', type_line: 'Artifact Creature — Bear', power: '2', toughness: '2' });

/** A Commander game of `players` players at p1's first main phase; p1's commander `attacker` is on the battlefield with `already` damage dealt to p2. */
function game(players: number, attacker: string, already: number, p2Board: string[], p2Life = 40): { s: GameState; cmd: ObjectId } {
  const deck = Array<string>(40).fill('Wastes');
  const config: GameConfig = {
    seed: 'cmdr-block',
    players: Array.from({ length: players }, (_, i) => ({
      name: `P${i + 1}`, deck, stops: { fullControl: true }, commanders: [i === 0 ? attacker : 'Test Soldier'],
    })),
    defs: [...compiledDefs(['Wastes']), TITAN, BRUTE, DUELIST, CAPPED, WALL, SOLDIER, BEAR],
    options: { startingPlayer: 'p1', skipMulligans: true, commander: commanderOptions('commander'), ...(players > 2 ? { multiplayer: { variant: 'freeForAll', attack: 'multiple' } as const } : {}) },
  };
  let s = clone(createGame(config));
  for (const p of s.players.map((x) => x.id)) {
    for (const z of ['hand', 'library'] as const) {
      for (const id of s.zones[z][p]!) delete s.objects[id];
      s.zones[z][p] = [];
    }
    for (let i = 0; i < 20; i++) put(s, p, 'library', 'Wastes');
  }
  for (const name of p2Board) put(s, 'p2', 'battlefield', name);
  const cmd = s.zones.command.find((id) => s.objects[id]!.owner === 'p1')!;
  s.zones.command = s.zones.command.filter((x) => x !== cmd);
  s.zones.battlefield.push(cmd);
  s.objects[cmd] = { ...s.objects[cmd]!, zone: 'battlefield', controlledSinceTurn: 0 };
  const p2 = s.players.find((p) => p.id === 'p2')!;
  p2.life = p2Life;
  if (already > 0) p2.commanderDamage = { ...p2.commanderDamage, [s.objects[cmd]!.cardId!]: already };
  while (s.turn.step !== 'main1') s = act(s, { type: 'pass', player: s.pending!.player });
  return { s, cmd };
}

/** p1 attacks p2 with its commander; p2 (the bot) answers the block. */
function blocks(s: GameState, cmd: ObjectId): { blocker: ObjectId; attacker: ObjectId }[] {
  for (let i = 0; i < 10 && s.pending?.kind !== 'declareAttackers'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
  const d = s.pending!;
  if (d.kind !== 'declareAttackers') throw new Error(`expected the attack, got ${d.kind}`);
  s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [{ attacker: cmd, defender: 'p2' as PlayerId }] } });
  for (let i = 0; i < 40 && s.pending?.kind !== 'declareBlockers'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
  if (s.pending?.kind !== 'declareBlockers' || s.pending.player !== 'p2') throw new Error('no block decision for p2');
  const v = viewFor(s, 'p2');
  const a = chooseAction(v, v.pending!, 'seed');
  if (a.type !== 'answer') throw new Error(`expected an answer, got ${a.type}`);
  const ans: DecisionAnswer = a.answer;
  if (ans.kind !== 'declareBlockers') throw new Error('not a block');
  return ans.blocks;
}

const toughness = (s: GameState, bs: { blocker: ObjectId }[]): number =>
  bs.reduce((n, b) => n + (s.defs[s.objects[b.blocker]!.defId]!.name === 'Test Bear' ? 2 : 1), 0);

describe('the bot blocks a commander whose hit would reach 21 commander damage', () => {
  for (const players of [2, 4]) {
    it(`${players} players: a 12/12 trampling commander at 11 damage is blocked so that at most 9 tramples over`, () => {
      const { s, cmd } = game(players, 'Test Titan', 11, ['Test Soldier', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Bear']);
      const bs = blocks(s, cmd);
      expect(bs.every((b) => b.attacker === cmd)).toBe(true);
      expect(12 - toughness(s, bs)).toBeLessThan(10);
    });

    it(`${players} players: a 12/12 commander without trample at 11 damage is chump-blocked`, () => {
      const { s, cmd } = game(players, 'Test Brute', 11, ['Test Soldier']);
      expect(blocks(s, cmd)).toHaveLength(1);
    });
  }

  it('a 6/6 double-strike commander at 11 damage (12 in two hits) is chump-blocked', () => {
    const { s, cmd } = game(2, 'Test Duelist', 11, ['Test Soldier']);
    expect(blocks(s, cmd)).toHaveLength(1);
  });

  it('a trampling commander that only one creature can block, at 11 damage, is blocked by the 0/10 wall, not the 1/1', () => {
    const { s, cmd } = game(2, 'Test Capped', 11, ['Test Soldier', 'Test Wall']);
    const bs = blocks(s, cmd);
    expect(bs.map((b) => s.defs[s.objects[b.blocker]!.defId]!.name)).toEqual(['Test Wall']);
  });

  it('the same commander at no damage yet, at 40 life, is not chump-blocked', () => {
    const { s, cmd } = game(2, 'Test Brute', 0, ['Test Soldier']);
    expect(blocks(s, cmd)).toHaveLength(0);
  });

  it('when no block can keep it under 21, it still blocks for the least damage', () => {
    const { s, cmd } = game(2, 'Test Titan', 18, ['Test Soldier', 'Test Bear']);
    const bs = blocks(s, cmd);
    expect(bs.length).toBeGreaterThan(0);
    expect(bs.every((b) => b.attacker === cmd)).toBe(true);
  });
});
