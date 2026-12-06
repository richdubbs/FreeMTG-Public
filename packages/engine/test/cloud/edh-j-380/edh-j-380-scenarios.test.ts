/**
 * Commander round edh-j-380: the engine behavior of the round, played through the engine with synthetic cards (design 6.10).
 *
 *   CR 701.55a, 608.2d, 119.1, 102.3   "choose an opponent with the most life among your opponents. That player faces a villainous choice" (The Master, Gallifrey's End); the options of a
 *                           villainous choice run to the end of the sentence (Damocles Base)
 *   CR 115.1, 601.2c, 603.3d, 608.2b, 119.1, 120.3   "that player chooses target player who has more life than they do and is their opponent. The first player may have ~ deal N damage to the
 *                           second player." (Oath of Mages): the player of the upkeep chooses the target, the comparison is of life totals, the damage comes from the enchantment
 * CR cites not checked against the Comprehensive Rules text: the record lists them as unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find, life, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, cost = '{0}', colors: string[] = [], extra: Partial<OracleCard> = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, keywords: [], ...extra } as OracleCard);
}
const zoneOf = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)?.zone;
const count = (s: GameState, zone: 'hand' | 'battlefield' | 'graveyard' | 'library', p: string, pred: (name: string) => boolean = () => true): number => {
  const ids: string[] = zone === 'battlefield' ? s.zones.battlefield.filter((id) => s.objects[id]!.controller === p) : (s.zones[zone] as Record<string, string[]>)[p] ?? [];
  return ids.filter((id: string) => pred(s.defs[s.objects[id]!.defId]!.name)).length;
};

/** The first legal target (or none when none is required). */
function chooseFirst(d: { objects: string[]; players: string[]; min: number }): { kind: 'object'; id: string }[] | { kind: 'player'; id: string }[] {
  if (d.min === 0) return [];
  return d.objects.length > 0 ? [{ kind: 'object', id: d.objects[0]! }] : [{ kind: 'player', id: d.players[0]! }];
}

/** Answer every decision until the stack is empty and nothing but priority is pending (yes to every yes/no, the first option of a choice). */
function settle(s0: GameState, yes = true): GameState {
  let s = s0;
  for (let guard = 0; guard < 120 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
    const d = s.pending!;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: /^Clash:/.test((d as unknown as { prompt: string }).prompt) ? false : yes });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d as unknown as { options: string[]; max: number }).options.slice(0, (d as unknown as { max: number }).max) });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: chooseFirst(d as unknown as { objects: string[]; players: string[]; min: number }) });
    else if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else throw new Error(`unexpected decision ${d.kind} ${JSON.stringify(d).slice(0, 300)}`);
  }
  return s;
}

/** Pass priority (answering the other decisions as `settle` does) until it is `step` of `player`'s turn, with the stack empty. `stopAtUpkeepTrigger`: stop when the stack has something at that step. */
function advanceTo(s0: GameState, player: string, step: string, yes = true): GameState {
  let s = s0;
  for (let guard = 0; guard < 400; guard++) {
    if (s.turn.activePlayer === player && s.turn.step === step && s.zones.stack.length === 0 && s.pending?.kind === 'priority') return s;
    const d = s.pending!;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: /^Clash:/.test((d as unknown as { prompt: string }).prompt) ? false : yes });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d as unknown as { options: string[]; max: number }).options.slice(0, (d as unknown as { max: number }).max) });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: chooseFirst(d as unknown as { objects: string[]; players: string[]; min: number }) });
    else if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else throw new Error(`unexpected decision ${d.kind} ${JSON.stringify(d).slice(0, 300)}`);
  }
  throw new Error(`never reached ${step} of ${player}: ${s.turn.activePlayer} ${s.turn.step}`);
}

/** Pass priority (answering as `advanceTo` does) until a player is asked for a target; returns that state, or null when the game reached `step` of `player` without any. */
function untilTargetAsked(s0: GameState, player: string, step: string): GameState | null {
  let s = s0;
  for (let guard = 0; guard < 400; guard++) {
    if (s.pending?.kind === 'chooseTargets') return s;
    if (s.turn.activePlayer === player && s.turn.step === step && s.zones.stack.length === 0 && s.pending?.kind === 'priority') return null;
    const d = s.pending!;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d as unknown as { options: string[]; max: number }).options.slice(0, (d as unknown as { max: number }).max) });
    else if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  throw new Error('no end');
}


describe('CR 119.1, 120.3, 608.2d: "...The first player may have ~ deal 1 damage to the second player." (eff.t8.damage.mayHave; Oath of Mages)', () => {
  const OATH = card('Test Spark Oath', 'Enchantment', "At the beginning of each player's upkeep, that player chooses target player who has more life than they do and is their opponent. The first player may have ~ deal 1 damage to the second player.", '{0}');
  const defs = [OATH];
  const world = (mineLife: number, theirLife: number): GameState => {
    const s = scenario([], { p1: { battlefield: ['Test Spark Oath'], library: ['Plains', 'Plains'] }, p2: { library: ['Plains', 'Plains', 'Plains'] }, defs });
    s.players.find((p) => p.id === 'p2')!.life = mineLife; // the player whose upkeep it is
    s.players.find((p) => p.id === 'p1')!.life = theirLife;
    return s;
  };
  it('is parsed and automated', () => {
    expect(OATH.automation.level).toBe('full');
  });
  it('the player of the upkeep is asked for the target; the chosen player has more life, so the enchantment deals 1 damage to them when the first player says yes', () => {
    const asked = untilTargetAsked(world(10, 20), 'p2', 'draw')!;
    expect(asked.pending!.player).toBe('p2');
    expect((asked.pending as unknown as { players: string[] }).players).toEqual(['p1']);
    const s = advanceTo(world(10, 20), 'p2', 'draw');
    expect(life(s, 'p1')).toBe(19);
    expect(life(s, 'p2')).toBe(10);
  });
  it('the first player may decline: no damage (a "may", CR 608.2d)', () => {
    const s = advanceTo(world(10, 20), 'p2', 'draw', false);
    expect(life(s, 'p1')).toBe(20);
  });
  it('the Oath\'s controller is a first player too, in their own upkeep, when an opponent has more life', () => {
    const w = world(20, 10); // p2 has 20, p1 has 10
    const s = advanceTo(w, 'p1', 'draw');
    expect(life(s, 'p2')).toBe(19);
    expect(life(s, 'p1')).toBe(10);
  });
  it('equal life totals: no legal target, the ability does not go on the stack, no damage (the negative case)', () => {
    expect(untilTargetAsked(world(15, 15), 'p2', 'draw')).toBeNull();
    expect(life(advanceTo(world(15, 15), 'p2', 'draw'), 'p1')).toBe(15);
  });
  it('the player of the upkeep has more life than the other: no target either (the player must have MORE life than the chooser)', () => {
    expect(untilTargetAsked(world(20, 10), 'p2', 'draw')).toBeNull();
    expect(life(advanceTo(world(20, 10), 'p2', 'draw'), 'p1')).toBe(10);
  });
  it('the damage is dealt by the enchantment and goes to the second player, not to the first (CR 120.3)', () => {
    const s = advanceTo(world(5, 6), 'p2', 'draw');
    expect(life(s, 'p1')).toBe(5);
    expect(life(s, 'p2')).toBe(5);
  });
});

describe('CR 701.55a, 608.2d, 119.1, 102.3: "...choose an opponent with the most life among your opponents. That player faces a villainous choice -- They lose 4 life, or you create a token that\'s a copy of that card." (eff.edhj380.choose.opponentMostLife; The Master, Gallifrey\'s End)', () => {
  const MASTER = card('Test Dark Maker', 'Creature — Rogue', "Whenever a nontoken artifact creature you control dies, you may exile it. If you do, choose an opponent with the most life among your opponents. That player faces a villainous choice -- They lose 4 life, or you create a token that's a copy of that card.", '{0}', [], { power: '1', toughness: '1' });
  const BOT = card('Test Gear Bot', 'Artifact Creature — Robot', '', '{0}', [], { power: '2', toughness: '2' });
  const BEAR = card('Test Plain Bear', 'Creature — Bear', '', '{0}', [], { power: '2', toughness: '2' });
  const KILL = card('Test Quick Death', 'Instant', 'Destroy target creature.', '{0}');
  const defs = [MASTER, BOT, BEAR, KILL];
  const botCount = (s: GameState, zone: 'battlefield' | 'graveyard', p: string): number => count(s, zone, p, (n) => n === 'Test Gear Bot');
  const play = (victim: string, yesExile: boolean, villainYes: boolean): GameState => {
    const s0 = scenario([], { p1: { battlefield: ['Test Dark Maker', victim], hand: ['Test Quick Death'] }, p2: { library: ['Plains'] }, defs });
    const target = find(s0, victim, 'battlefield', 'p1');
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Quick Death', 'hand', 'p1') });
    for (let guard = 0; guard < 60 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: d.player === 'p1' ? yesExile : villainYes });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d as unknown as { options: string[]; max: number }).options.slice(0, (d as unknown as { max: number }).max) });
      else throw new Error(`unexpected decision ${d.kind} ${JSON.stringify(d).slice(0, 300)}`);
    }
    return s;
  };
  it('is parsed and automated', () => {
    expect(MASTER.automation.level).toBe('full');
  });
  it('the opponent takes the loss: the artifact creature is exiled, they lose 4 life and no token is made', () => {
    const s = play('Test Gear Bot', true, true);
    expect(life(s, 'p2')).toBe(16);
    expect(zoneOf(s, 'Test Gear Bot')).toBe('exile');
    expect(botCount(s, 'battlefield', 'p1')).toBe(0);
  });
  it('the opponent refuses: you create a token that is a copy of the exiled card and they lose no life', () => {
    const s = play('Test Gear Bot', true, false);
    expect(life(s, 'p2')).toBe(20);
    expect(botCount(s, 'battlefield', 'p1')).toBe(1);
    expect(Object.values(s.objects).find((o) => o.zone === 'battlefield' && s.defs[o.defId]?.name === 'Test Gear Bot')?.kind).toBe('token');
  });
  it('"you may exile it" declined: the card stays in the graveyard and nobody is asked or hurt (the negative case)', () => {
    const s = play('Test Gear Bot', false, true);
    expect(life(s, 'p2')).toBe(20);
    expect(botCount(s, 'graveyard', 'p1')).toBe(1);
  });
  it('a creature that is not an artifact creature does not trigger it (the negative case)', () => {
    const s = play('Test Plain Bear', true, true);
    expect(life(s, 'p2')).toBe(20);
    expect(count(s, 'graveyard', 'p1', (n) => n === 'Test Plain Bear')).toBe(1);
  });
});

describe('CR 701.55a, 608.2c: both options of a villainous choice run to the end of the sentence (Damocles Base: "or they lose 2 life and you draw two cards")', () => {
  const SWORD = card('Test Sword Base', 'Artifact — Vehicle', "Whenever ~ deals combat damage to a player, that player faces a villainous choice -- They sacrifice a nontoken creature of their choice, or they lose 2 life and you draw two cards.", '{0}');
  it('is parsed and automated, the draw being part of the second option', () => {
    expect(SWORD.automation.level).toBe('full');
    const ability = SWORD.faces[0]!.abilities.find((a) => a.kind === 'triggered')!;
    const steps = (ability as unknown as { effect: { steps: { op: string; villainous?: boolean; otherwise?: { op: string }[] }[] } }).effect.steps;
    expect(steps.length).toBe(1);
    expect(steps[0]!.villainous).toBe(true);
    expect(steps[0]!.otherwise!.map((x) => x.op)).toEqual(['loseLife', 'draw']);
  });
  it('a villainous choice followed by a sentence of its own keeps that sentence apart', () => {
    const OTHER = card('Test Two Sentences', 'Instant', 'Target opponent faces a villainous choice -- They lose 2 life, or you draw a card. You gain 1 life.', '{0}');
    expect(OTHER.automation.level).toBe('full');
    const steps = (OTHER.faces[0]!.abilities[0] as unknown as { effect: { steps: { op: string; otherwise?: { op: string }[] }[] } }).effect.steps;
    expect(steps.map((x) => x.op)).toEqual(['may', 'gainLife']);
    expect(steps[0]!.otherwise!.map((x) => x.op)).toEqual(['draw']);
  });
});
