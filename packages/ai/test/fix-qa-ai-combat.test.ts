/**
 * The bot in combat:
 *  - a trampler is blocked by enough creatures that what tramples over is not lethal (CR 702.19b, 510.1c-d);
 *  - fliers the opponent can't block attack when their damage is lethal (CR 509.1a, 702.9b, 704.5a);
 *  - a vigilant attacker is never kept home for defense (CR 702.20b), and an unstoppable crack-back keeps nothing home;
 *  - one Fog a turn: a second one prevents nothing more (CR 615.1, 615.3).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, createGame, viewFor, type DecisionAnswer, type GameState, type OracleCard } from '@openmtg/engine';
import { compiledDefs } from '../../engine/test/fixtures';
import { act, findAll, put, scenario } from '../../engine/test/m3/scenario';
import { clone } from '../../engine/src/util/clone';
import { AI_STOPS, chooseAction } from '../src/index';

const card = (o: Partial<OracleCard> & { name: string }) => compileCard({ layout: 'normal', colors: [], oracle_text: '', ...o } as OracleCard);
const SOLDIER = card({ name: 'Test Soldier', mana_cost: '{W}', type_line: 'Creature — Soldier', colors: ['W'], power: '1', toughness: '1' });
const SENGIR = card({ name: 'Sengir Vampire', mana_cost: '{3}{B}{B}', type_line: 'Creature — Vampire', colors: ['B'], power: '4', toughness: '4',
  oracle_text: 'Flying\nWhenever a creature dealt damage by Sengir Vampire this turn dies, put a +1/+1 counter on Sengir Vampire.' });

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
  const ids = attackers.flatMap((n) => findAll(s, n, 'battlefield', 'p1'));
  s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: ids.map((id) => ({ attacker: id, defender: 'p2' })) } });
  for (let i = 0; i < 20 && s.pending?.kind !== 'declareBlockers'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
  if (s.pending?.kind !== 'declareBlockers') throw new Error('no block decision');
  return s;
}

/** p1 (the bot) at its declare-attackers decision. */
function attackAnswer(s: GameState): { attacker: string; defender: string }[] {
  s = act(s, { type: 'pass', player: 'p1' });
  if (s.pending?.kind !== 'declareAttackers') throw new Error(`expected the attack, got ${s.pending?.kind}`);
  const a = botAnswer(s, 'p1');
  if (a.kind !== 'declareAttackers') throw new Error('not an attack');
  return a.attacks;
}

describe('trample damage that gets past a chump block is still answered', () => {
  it('at 2 life it blocks a 6/6 trampler with enough creatures that less than 2 tramples over', () => {
    let s = scenario(['Colossal Dreadmaw', 'Grizzly Bears'], {
      defs: [SOLDIER], stops: AI_STOPS,
      p1: { battlefield: ['Colossal Dreadmaw'] },
      p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Test Soldier', 'Test Soldier'] },
    });
    s.players.find((p) => p.id === 'p2')!.life = 2;
    s = toBlocks(s, ['Colossal Dreadmaw']);
    const a = botAnswer(s, 'p2');
    if (a.kind !== 'declareBlockers') throw new Error('not a block');
    const toughness = a.blocks.reduce((n, b) => n + (s.defs[s.objects[b.blocker]!.defId]!.name === 'Grizzly Bears' ? 2 : 1), 0);
    expect(toughness).toBeGreaterThanOrEqual(5);
  });
});

describe('fliers attack past ground creatures that cannot block them', () => {
  it('two Sengir Vampires at 1 life attack an opponent at 7 with three Craw Wurms', () => {
    const s = scenario(['Craw Wurm'], {
      defs: [SENGIR], stops: AI_STOPS, life: 7,
      p1: { battlefield: ['Sengir Vampire', 'Sengir Vampire'] },
      p2: { battlefield: ['Craw Wurm', 'Craw Wurm', 'Craw Wurm'] },
    });
    s.players.find((p) => p.id === 'p1')!.life = 1;
    expect(attackAnswer(s)).toHaveLength(2);
  });
});

describe('a vigilant attacker costs no defense', () => {
  it('a Serra Angel at 8 life attacks into a lethal ground crack-back it could not stop', () => {
    const s = scenario(['Serra Angel', 'Craw Wurm'], {
      stops: AI_STOPS,
      p1: { battlefield: ['Serra Angel'] },
      p2: { battlefield: ['Craw Wurm', 'Craw Wurm', 'Craw Wurm'] },
    });
    s.players.find((p) => p.id === 'p1')!.life = 8;
    expect(attackAnswer(s)).toHaveLength(1);
  });
});

const bot = (s: GameState, p: 'p1' | 'p2'): GameState => { const v = viewFor(s, p); return act(s, chooseAction(v, v.pending!, 'seed')); };

/** p1 (scripted) attacks p2 with every creature and never blocks or casts; p2 is the bot. Plays until p1's first turn is over. */
function p1AttacksAll(s: GameState): GameState {
  s = act(s, { type: 'pass', player: 'p1' });
  const d = s.pending!;
  if (d.kind !== 'declareAttackers') throw new Error(`expected the attack, got ${d.kind}`);
  s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: d.candidates.map((c) => ({ attacker: c.id, defender: 'p2' })) } });
  for (let i = 0; i < 60 && !s.result && s.turn.number === 1; i++) {
    const p = s.pending!;
    s = p.player === 'p2' ? bot(s, 'p2') : p.kind === 'priority' ? act(s, { type: 'pass', player: 'p1' }) : bot(s, 'p1');
  }
  return s;
}

describe('one Fog is enough', () => {
  it('at 6 life against a Craw Wurm it casts one of its two Fogs', () => {
    const s = p1AttacksAll(scenario(['Craw Wurm', 'Forest', 'Fog'], { life: 6, stops: AI_STOPS, p1: { battlefield: ['Craw Wurm'] }, p2: { battlefield: ['Forest', 'Forest'], hand: ['Fog', 'Fog'] } }));
    expect(s.result ?? null).toBeNull();
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(6);
    expect(findAll(s, 'Fog', 'hand', 'p2')).toHaveLength(1);
  });
});

const BALLISTA = card({ name: 'Walking Ballista', mana_cost: '{X}{X}', type_line: 'Artifact Creature — Construct', power: '0', toughness: '0',
  oracle_text: 'Walking Ballista enters with X +1/+1 counters on it.\n{4}: Put a +1/+1 counter on Walking Ballista.\nRemove a +1/+1 counter from Walking Ballista: It deals 1 damage to any target.' });

/** p1 (the bot) plays its main phase and combat of turn 1; p2 only passes and blocks nothing. */
function p1Turn(s: GameState): GameState {
  for (let i = 0; i < 80 && !s.result && s.turn.number === 1; i++) {
    const p = s.pending!;
    if (p.player === 'p1') s = bot(s, 'p1');
    else if (p.kind === 'declareBlockers') s = act(s, { type: 'answer', player: 'p2', decisionId: p.id, answer: { kind: 'declareBlockers', blocks: [] } });
    else s = act(s, { type: 'pass', player: p.player });
  }
  return s;
}

describe('counters shot one at a time add up to lethal', () => {
  it('a Walking Ballista with 8 counters shoots an opponent at 3 life', () => {
    let s = scenario(['Gray Ogre'], {
      defs: [BALLISTA], stops: AI_STOPS,
      p1: { battlefield: [{ name: 'Walking Ballista', counters: { '+1/+1': 8 } }] },
      p2: { battlefield: ['Gray Ogre', 'Gray Ogre', 'Gray Ogre', 'Gray Ogre', 'Gray Ogre'] },
    });
    s.players.find((p) => p.id === 'p2')!.life = 3;
    const v = viewFor(s, 'p1');
    expect(chooseAction(v, v.pending!, 'seed')).toMatchObject({ type: 'activate', source: findAll(s, 'Walking Ballista', 'battlefield', 'p1')[0] });
    s = p1Turn(s);
    expect((s.result as { winner?: string } | null)?.winner).toBe('p1');
    expect(s.objects[findAll(s, 'Walking Ballista', 'battlefield', 'p1')[0]!]!.counters['+1/+1']).toBe(5);
  });
});

describe('a doomed Walking Ballista shoots first', () => {
  it('in response to a Lightning Bolt on it, it removes its counter to deal 1 damage', () => {
    let s = scenario(['Lightning Bolt', 'Mountain', 'Gray Ogre'], {
      defs: [BALLISTA], stops: AI_STOPS,
      p1: { battlefield: ['Mountain'], hand: ['Lightning Bolt'] },
      p2: { battlefield: [{ name: 'Walking Ballista', counters: { '+1/+1': 2 } }] },
    });
    const ballista = findAll(s, 'Walking Ballista', 'battlefield', 'p2')[0]!;
    const bolt = findAll(s, 'Lightning Bolt', 'hand', 'p1')[0]!;
    s = act(s, { type: 'cast', player: 'p1', card: bolt } as never);
    for (let i = 0; i < 10 && s.pending?.player === 'p1' && s.pending.kind !== 'priority'; i++) {
      const d = s.pending;
      if (d.kind === 'chooseTargets') s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseTargets', targets: [{ kind: 'object', id: ballista }] } } as never);
      else s = bot(s, 'p1');
    }
    for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = s.pending!.player === 'p2' ? bot(s, 'p2') : act(s, { type: 'pass', player: 'p1' });
    expect(s.objects[ballista]?.zone === 'battlefield').toBe(false);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(18);
  });
});

describe('a creature whose arrival kills a blocker comes before combat', () => {
  it('Flametongue Kavu is cast in the first main phase to kill the Craw Wurm that stops its Hill Giant', () => {
    const s = scenario(['Flametongue Kavu', 'Hill Giant', 'Mountain', 'Craw Wurm'], {
      stops: AI_STOPS,
      p1: { battlefield: ['Hill Giant', 'Mountain', 'Mountain', 'Mountain', 'Mountain'], hand: ['Flametongue Kavu'] },
      p2: { battlefield: ['Craw Wurm'] },
    });
    const v = viewFor(s, 'p1');
    expect(chooseAction(v, v.pending!, 'seed')).toMatchObject({ type: 'cast', card: findAll(s, 'Flametongue Kavu', 'hand', 'p1')[0] });
  });

  it('it is still held for after combat when nothing it kills could block', () => {
    const s = scenario(['Flametongue Kavu', 'Hill Giant', 'Mountain', 'Grizzly Bears'], {
      defs: [SENGIR], stops: AI_STOPS,
      p1: { battlefield: ['Sengir Vampire', 'Mountain', 'Mountain', 'Mountain', 'Mountain'], hand: ['Flametongue Kavu'] },
      p2: { battlefield: ['Grizzly Bears'] },
    });
    const v = viewFor(s, 'p1');
    expect(chooseAction(v, v.pending!, 'seed')).toMatchObject({ type: 'pass' });
  });
});

describe('counter mana at low life', () => {
  it('at 1 life it keeps Counterspell open instead of casting Air Elemental, against one card in hand', () => {
    const s = scenario(['Counterspell', 'Air Elemental', 'Island', 'Lightning Bolt'], {
      stops: AI_STOPS,
      p1: { battlefield: ['Island', 'Island', 'Island', 'Island', 'Island', 'Island'], hand: ['Counterspell', 'Air Elemental'] },
      p2: { hand: ['Lightning Bolt'] },
    });
    s.players.find((p) => p.id === 'p1')!.life = 1;
    const v = viewFor(s, 'p1');
    expect(chooseAction(v, v.pending!, 'seed')).toMatchObject({ type: 'pass' });
  });

  it('at 20 life with no board it still casts the Air Elemental', () => {
    const s = scenario(['Counterspell', 'Air Elemental', 'Island', 'Lightning Bolt'], {
      stops: AI_STOPS,
      p1: { battlefield: ['Island', 'Island', 'Island', 'Island', 'Island', 'Island'], hand: ['Counterspell', 'Air Elemental'] },
      p2: { hand: ['Lightning Bolt'] },
    });
    const v = viewFor(s, 'p1');
    expect(chooseAction(v, v.pending!, 'seed')).toMatchObject({ type: 'cast' });
  });
});

describe('a pump in response counts the pump already on the stack', () => {
  it('its Giant Growth on a blocker that dies anyway to the pumped Craw Wurm is kept', () => {
    let s = scenario(['Craw Wurm', 'Grizzly Bears', 'Giant Growth', 'Forest'], {
      stops: AI_STOPS,
      p1: { battlefield: ['Craw Wurm', 'Forest'], hand: ['Giant Growth'] },
      p2: { battlefield: ['Grizzly Bears', 'Forest'], hand: ['Giant Growth'] },
    });
    s = toBlocks(s, ['Craw Wurm']);
    const wurm = findAll(s, 'Craw Wurm', 'battlefield', 'p1')[0]!;
    const bears = findAll(s, 'Grizzly Bears', 'battlefield', 'p2')[0]!;
    s = act(s, { type: 'answer', player: 'p2', decisionId: s.pending!.id, answer: { kind: 'declareBlockers', blocks: [{ blocker: bears, attacker: wurm }] } });
    for (let i = 0; i < 10 && !(s.pending?.player === 'p1' && s.pending.kind === 'priority'); i++) s = act(s, { type: 'pass', player: s.pending!.player });
    const growth = findAll(s, 'Giant Growth', 'hand', 'p1')[0]!;
    s = act(s, { type: 'cast', player: 'p1', card: growth } as never);
    for (let i = 0; i < 10 && s.pending?.kind !== 'priority'; i++) {
      const d = s.pending!;
      if (d.kind === 'chooseTargets') s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseTargets', targets: [{ kind: 'object', id: wurm }] } } as never);
      else s = bot(s, 'p1');
    }
    if (s.pending!.player === 'p1') s = act(s, { type: 'pass', player: 'p1' });
    expect(s.pending).toMatchObject({ player: 'p2', kind: 'priority' });
    const v = viewFor(s, 'p2');
    expect(chooseAction(v, v.pending!, 'seed')).toMatchObject({ type: 'pass' });
  });
});

const WALL_OF_WOOD = card({ name: 'Wall of Wood', mana_cost: '{G}', type_line: 'Creature — Wall', colors: ['G'], power: '0', toughness: '3', oracle_text: 'Defender' });

describe('a wall that does nothing is not worth a Lightning Bolt', () => {
  it('with no creature of its own the bot keeps Lightning Bolt rather than kill a Wall of Wood', () => {
    let s = scenario(['Lightning Bolt', 'Mountain'], {
      defs: [WALL_OF_WOOD], stops: AI_STOPS,
      p1: { battlefield: ['Mountain'], hand: ['Lightning Bolt'] },
      p2: { battlefield: ['Wall of Wood'] },
    });
    s = p1Turn(s);
    expect(findAll(s, 'Lightning Bolt', 'hand', 'p1')).toHaveLength(1);
    expect(findAll(s, 'Wall of Wood', 'battlefield', 'p2')).toHaveLength(1);
  });
});

describe('four players: the attack goes for the monarch', () => {
  it('a Serra Angel attacks the monarch, who can\'t block it, not the opponent with the lowest life', () => {
    const deck = Array<string>(40).fill('Plains');
    let s = clone(createGame({
      seed: 'qa-monarch',
      players: ['Alice', 'Bob', 'Carol', 'Dan'].map((name) => ({ name, deck, stops: { fullControl: true } })),
      defs: compiledDefs(['Plains', 'Serra Angel', 'Grizzly Bears']),
      options: { startingPlayer: 'p1', skipMulligans: true, multiplayer: { variant: 'freeForAll', attack: 'multiple' } },
    }));
    for (const p of s.players) {
      for (const z of ['hand', 'library'] as const) { for (const id of s.zones[z][p.id]!) delete s.objects[id]; s.zones[z][p.id] = []; }
      for (let i = 0; i < 20; i++) put(s, p.id, 'library', 'Plains');
    }
    put(s, 'p1', 'battlefield', 'Serra Angel');
    put(s, 'p3', 'battlefield', 'Grizzly Bears');
    s.players.find((p) => p.id === 'p2')!.life = 12;
    s.designations.monarch = 'p3';
    while (s.turn.step !== 'main1') s = act(s, { type: 'pass', player: s.pending!.player });
    for (let i = 0; i < 40 && s.pending!.kind !== 'declareAttackers'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
    const a = botAnswer(s, 'p1');
    if (a.kind !== 'declareAttackers') throw new Error('not an attack');
    expect(a.attacks).toEqual([{ attacker: findAll(s, 'Serra Angel', 'battlefield', 'p1')[0], defender: 'p3' }]);
  });
});

describe('low-life counter mana gives way to a needed blocker', () => {
  it('at 4 life facing two Gray Ogres it casts the Air Elemental rather than hold Counterspell', () => {
    const s = scenario(['Counterspell', 'Air Elemental', 'Island', 'Gray Ogre'], {
      stops: AI_STOPS,
      p1: { battlefield: ['Island', 'Island', 'Island', 'Island', 'Island'], hand: ['Counterspell', 'Air Elemental'] },
      p2: { battlefield: ['Gray Ogre', 'Gray Ogre'] },
    });
    s.players.find((p) => p.id === 'p1')!.life = 4;
    const v = viewFor(s, 'p1');
    expect(chooseAction(v, v.pending!, 'seed')).toMatchObject({ type: 'cast' });
  });
});

describe('the most damage blockers can stop is a matching, not a greedy pick', () => {
  it('a flier, a reach blocker and ground creatures: an attack that is not lethal stays an ordinary attack', async () => {
    const { attackIsLethal } = await import('../src/attack');
    const { makeCtx } = await import('../src/context');
    const REACHER = card({ name: 'Test Reacher', mana_cost: '{G}', type_line: 'Creature — Spider', colors: ['G'], power: '1', toughness: '7', oracle_text: 'Reach' });
    const FLIER = card({ name: 'Test Flier', mana_cost: '{W}', type_line: 'Creature — Bird', colors: ['W'], power: '5', toughness: '1', oracle_text: 'Flying' });
    const BIG = card({ name: 'Test Big', mana_cost: '{G}', type_line: 'Creature — Beast', colors: ['G'], power: '6', toughness: '1' });
    const MID = card({ name: 'Test Mid', mana_cost: '{G}', type_line: 'Creature — Beast', colors: ['G'], power: '5', toughness: '1' });
    // the reach blocker is listed first: a greedy pick puts it on the 6-power ground attacker and lets the flier through
    const s = scenario(['Grizzly Bears'], {
      defs: [REACHER, FLIER, BIG, MID], stops: AI_STOPS, life: 10,
      p1: { battlefield: ['Test Big', 'Test Flier', 'Test Mid'] },
      p2: { battlefield: ['Test Reacher', 'Grizzly Bears', 'Grizzly Bears'] },
    });
    const ids = ['Test Big', 'Test Flier', 'Test Mid'].flatMap((n) => findAll(s, n, 'battlefield', 'p1'));
    const ctx = makeCtx(viewFor(s, 'p1'), s.pending!, 'x');
    expect(attackIsLethal(ctx, ids)).toBe(false);
  });
});
