import fs from 'node:fs';
import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, legalActions, type Action, type CardDef, type Decision, type DecisionAnswer, type GameState, type OracleCard, type PlayerId } from '../../src/index';
import { find, mpScenario } from '../m12/rules/helpers';

// Cards not in the fixture are compiled from their index line; Platinum Angel is written out (CR 104.3, 104.4b need a player who can't lose)
const WANT = new Set(['Marauding Blight-Priest', 'Exquisite Blood', 'Healing Salve', 'Stuffy Doll', 'Pariah', 'Mikaeus, the Unhallowed', 'Solemnity', 'Viscera Seer']);
const indexed: CardDef[] = fs.readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n')
  .filter((l) => l !== '' && [...WANT].some((w) => l.includes(`"name":"${w}"`))).map((l) => JSON.parse(l) as OracleCard).filter((c) => WANT.has(c.name)).map((c) => compileCard(c));
const angel = compileCard({ layout: 'normal', name: 'Platinum Angel', mana_cost: '{7}', type_line: 'Artifact Creature — Angel', power: '4', toughness: '4', colors: [], oracle_text: "Flying\nYou can't lose the game and your opponents can't win the game." } as OracleCard);
const defs = [...indexed, angel];

const LOOP = 'the game is in a loop of mandatory actions that no player can stop';
const AGREED = 'the players agreed that the game is in a loop that no player will stop';

function go(s: GameState, a: Action): GameState {
  const r = applyAction(s, a);
  if (r.error) throw new Error(`${a.type}: ${r.error.message}`);
  return r.state;
}

/** Answer a decision that is not priority: costs paid automatically, options and targets by the given picks or the first. */
function answerOf(d: Exclude<Decision, { kind: 'priority' }>, pick: { option?: RegExp; target?: PlayerId } = {}): DecisionAnswer {
  switch (d.kind) {
    case 'payCost': return { kind: 'payCost', auto: true };
    case 'chooseOption': return { kind: 'chooseOption', ids: [(d.options.find((o) => pick.option?.test(o.label) === true) ?? d.options[0]!).id] };
    case 'chooseTargets': return pick.target !== undefined ? { kind: 'chooseTargets', targets: [{ kind: 'player', id: pick.target }] } : { kind: 'chooseTargets', targets: d.objects.slice(0, d.min).map((id) => ({ kind: 'object', id })) };
    case 'chooseObjects': return { kind: 'chooseObjects', ids: d.options.slice(0, Math.max(d.min, 1)) };
    case 'order': return { kind: 'order', ids: d.items.map((i) => i.id) };
    default: throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
  }
}

/** Answer every decision until a priority decision (or the end), with the picks. */
function settle(s: GameState, pick: { option?: RegExp; target?: PlayerId } = {}): GameState {
  for (let i = 0; i < 50 && s.pending !== null && s.pending.kind !== 'priority'; i++) s = go(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer: answerOf(s.pending, pick) });
  return s;
}

const cast = (s: GameState, p: PlayerId, name: string, pick: { option?: RegExp; target?: PlayerId } = {}): GameState => settle(go(s, { type: 'cast', player: p, card: find(s, name, 'hand', p) }), pick);

/**
 * C5-93: Alice has Marauding Blight-Priest and Exquisite Blood; Bob has Platinum Angel. Alice's Healing Salve on herself starts the loop: every life gain
 * drains Bob, every loss gains Alice life, and each trigger gives priority to both players, who both can act (a Healing Salve and an untapped Plains each).
 */
function bloodLoop(): GameState {
  let s = mpScenario({ players: 2, cards: ['Plains', 'Swamp'], defs, autoPass: ['p1', 'p2'], options: { multiplayer: undefined },
    zones: { p1: { battlefield: ['Marauding Blight-Priest', 'Exquisite Blood', 'Plains', 'Plains'], hand: ['Healing Salve', 'Healing Salve'] }, p2: { battlefield: ['Platinum Angel', 'Plains'], hand: ['Healing Salve'] } } });
  s = cast(s, 'p1', 'Healing Salve', { option: /gains 3 life/, target: 'p1' });
  expect(s.pending).toMatchObject({ kind: 'priority', player: 'p2' }); // Alice was passed for right after her own spell (CR 117.3c)
  return s;
}

describe('C5-93: "Resolve all" lasts across a loop of triggers, and a loop every player lets run is a draw (CR 104.4b, 733.4)', () => {
  it('both players on Resolve all: a draw within a few asks, in seconds, though Bob holds an instant and a land', () => {
    let s = bloodLoop();
    const t0 = performance.now();
    let asks = 0;
    for (let i = 0; i < 600 && s.result === null && s.pending?.kind === 'priority'; i++) {
      asks++;
      s = go(s, { type: 'pass', player: s.pending.player, resolveAll: true });
    }
    expect(s.result).toMatchObject({ winner: null, reason: LOOP });
    expect(s.log.some((l) => l.text.includes(LOOP) && (l.rules ?? []).includes('CR 104.4b'))).toBe(true);
    expect(asks).toBeLessThanOrEqual(4); // each player pressed Resolve all once: nobody was asked again between two triggers
    expect(performance.now() - t0).toBeLessThan(15_000);
  }, 120_000);

  it('Resolve all no longer ends between two triggers: after both pressed it, the next trigger asks nobody (the stack is empty for a moment between them)', () => {
    let s = bloodLoop();
    s = go(s, { type: 'pass', player: 'p2' }); // the Salve resolves: the first Priest trigger
    expect(s.zones.stack).toHaveLength(1);
    s = go(s, { type: 'pass', player: s.pending!.player, resolveAll: true });
    const other = s.pending!.player;
    const lifeBefore = s.players[1]!.life;
    s = go(s, { type: 'pass', player: other, resolveAll: true });
    // the game ran many rounds of the loop on its own (Bob lost far more than one life), then made it a draw
    expect(s.players[1]!.life).toBeLessThan(lifeBefore - 10);
    expect(s.result?.winner).toBeNull();
  }, 120_000);

  it('only Alice on Resolve all: Bob, who could act, is asked at every trigger and the game is never a draw by itself', () => {
    let s = bloodLoop();
    let bobAsked = 0;
    for (let i = 0; i < 300 && s.result === null && s.pending?.kind === 'priority'; i++) {
      if (s.pending.player === 'p2') bobAsked++;
      s = go(s, { type: 'pass', player: s.pending.player, resolveAll: s.pending.player === 'p1' ? true : undefined });
    }
    expect(s.result).toBeNull();
    expect(bobAsked).toBeGreaterThan(200);
  }, 120_000);

  it('Resolve all still ends when the stack is empty and nothing triggered: the next priority with an empty stack asks the player again', () => {
    let s = mpScenario({ players: 2, cards: ['Plains', 'Swamp'], defs, autoPass: ['p1', 'p2'], options: { multiplayer: undefined },
      zones: { p1: { battlefield: ['Plains', 'Plains'], hand: ['Healing Salve', 'Healing Salve'] }, p2: { battlefield: ['Plains'], hand: ['Healing Salve'] } } });
    s = cast(s, 'p1', 'Healing Salve', { option: /gains 3 life/, target: 'p1' });
    s = go(s, { type: 'pass', player: 'p2', resolveAll: true });
    expect(s.zones.stack).toHaveLength(0);
    expect(s.priority.resolveAll).toBeUndefined();
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p1' });
  });
});

describe('a draw by loop the players agree on (CR 733.4, 104.4b): proposeDraw and the drawOffer decision', () => {
  it('Bob proposes a draw in the Blood loop and Alice accepts: the game is a draw', () => {
    let s = bloodLoop();
    s = go(s, { type: 'proposeDraw', player: 'p2' });
    expect(s.pending).toMatchObject({ kind: 'drawOffer', player: 'p1', proposer: 'p2' });
    expect(s.pending?.rules).toContain('CR 733.4');
    s = go(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'drawOffer', accept: true } });
    expect(s.result).toEqual({ winner: null, reason: AGREED });
    expect(s.pending).toBeNull();
  });

  it('a declined proposal changes nothing but the log: the proposer has priority again, and may not propose again this turn', () => {
    let s = bloodLoop();
    const before = s;
    s = go(s, { type: 'proposeDraw', player: 'p2' });
    s = go(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'drawOffer', accept: false } });
    expect(s.result).toBeNull();
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p2' });
    expect(s.zones.stack).toEqual(before.zones.stack);
    expect(s.players.map((p) => p.life)).toEqual(before.players.map((p) => p.life));
    expect(s.log.some((l) => l.text === 'Alice declines the draw.')).toBe(true);
    const again = applyAction(s, { type: 'proposeDraw', player: 'p2' });
    expect(again.error?.message).toBe('You already proposed a draw this turn.');
    // Alice may still propose one herself
    s = go(s, { type: 'pass', player: 'p2' });
    while (s.pending?.kind === 'priority' && s.pending.player !== 'p1') s = go(s, { type: 'pass', player: s.pending.player });
    s = go(s, { type: 'proposeDraw', player: 'p1' });
    expect(s.pending).toMatchObject({ kind: 'drawOffer', player: 'p2', proposer: 'p1' });
  });

  it('the offer says whether the game was already in this position at an earlier priority of the loop (repeated)', () => {
    const first = go(bloodLoop(), { type: 'proposeDraw', player: 'p2' });
    expect(first.pending).toMatchObject({ kind: 'drawOffer', repeated: false });
    let s = bloodLoop();
    for (let i = 0; i < 6; i++) s = go(s, { type: 'pass', player: s.pending!.player });
    s = go(s, { type: 'proposeDraw', player: s.pending!.player });
    expect(s.pending).toMatchObject({ kind: 'drawOffer', repeated: true });
  });

  it('no draw can be agreed while a player controls another (CR 724.5): the proposal is refused', () => {
    const s = bloodLoop();
    s.playerControl = [{ id: 'pc1', controller: 'p2', player: 'p1', during: 'turn', timestamp: 1, active: true, sourceName: 'Mindslaver' }];
    expect(applyAction(s, { type: 'proposeDraw', player: 'p2' }).error?.message).toBe('No draw can be agreed while a player controls another player.');
  });

  it('only the player with priority proposes; the answer must be a yes or no', () => {
    let s = bloodLoop();
    expect(applyAction(s, { type: 'proposeDraw', player: 'p1' }).error?.message).toMatch(/has priority/);
    s = go(s, { type: 'proposeDraw', player: 'p2' });
    expect(applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'drawOffer' } as never }).error?.message).toMatch(/accept the draw/);
  });

  it('in a four-player game every other player must accept, in turn order; the first decline ends it', () => {
    let s = mpScenario({ players: 4, cards: ['Plains', 'Healing Salve'], defs, zones: { p1: { battlefield: ['Plains'], hand: ['Healing Salve'] } } });
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p1' });
    s = go(s, { type: 'proposeDraw', player: 'p1' });
    const asked: string[] = [];
    for (const accept of [true, false]) {
      asked.push(s.pending!.player);
      s = go(s, { type: 'answer', player: s.pending!.player, decisionId: s.pending!.id, answer: { kind: 'drawOffer', accept } });
    }
    expect(asked).toEqual(['p2', 'p3']);
    expect(s.result).toBeNull();
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p1' });
    let t = mpScenario({ players: 4, cards: ['Plains', 'Healing Salve'], defs, zones: { p1: { battlefield: ['Plains'], hand: ['Healing Salve'] } } });
    t = go(t, { type: 'proposeDraw', player: 'p1' });
    while (t.pending?.kind === 'drawOffer') t = go(t, { type: 'answer', player: t.pending.player, decisionId: t.pending.id, answer: { kind: 'drawOffer', accept: true } });
    expect(t.result).toEqual({ winner: null, reason: AGREED });
  });
});

describe('CI05-3: Pariah on a Stuffy Doll whose chosen player is Pariah\'s controller (CR 104.4b, 733.4)', () => {
  function dollLoop(): GameState {
    let s = mpScenario({ players: 2, cards: ['Plains', 'Mountain', 'Lightning Bolt'], defs, autoPass: ['p1', 'p2'], options: { multiplayer: undefined },
      zones: { p1: { battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Mountain'], hand: ['Stuffy Doll', 'Pariah', 'Lightning Bolt'] },
        p2: { battlefield: ['Mountain'], hand: ['Lightning Bolt'] } } });
    s = cast(s, 'p1', 'Stuffy Doll', { option: /Alice/ });
    while (s.zones.stack.length > 0 && s.pending?.kind === 'priority') s = settle(go(s, { type: 'pass', player: s.pending.player }), { option: /Alice/ });
    s = cast(s, 'p1', 'Pariah');
    while (s.zones.stack.length > 0 && s.pending?.kind === 'priority') s = settle(go(s, { type: 'pass', player: s.pending.player }));
    const doll = find(s, 'Stuffy Doll', 'battlefield', 'p1');
    s.objects[doll]!.controlledSinceTurn = 0; // as if it came in on an earlier turn (CR 302.6: no summoning sickness for its {T} ability)
    expect(s.objects[find(s, 'Pariah', 'battlefield', 'p1')]!.attachedTo).toBe(doll);
    const tap = legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.action.type === 'activate' && a.action.source === doll && !a.isMana)!;
    s = settle(go(s, tap.action));
    return s;
  }

  it('both players on Resolve all: the Doll loop is a draw, though both hold a Bolt and a Mountain', () => {
    let s = dollLoop();
    let asks = 0;
    for (let i = 0; i < 600 && s.result === null && s.pending?.kind === 'priority'; i++) {
      asks++;
      s = go(s, { type: 'pass', player: s.pending.player, resolveAll: true });
    }
    expect(s.result).toMatchObject({ winner: null, reason: LOOP });
    expect(asks).toBeLessThanOrEqual(4);
  }, 120_000);
});

describe('CI29-3: two Mikaeus under Solemnity, the legend rule asked every round (CR 704.5j, 104.4b, 733.4)', () => {
  it('a player proposes a draw at a priority in the loop and the other accepts: the game is a draw', () => {
    let s = mpScenario({ players: 2, cards: ['Swamp'], defs, autoPass: ['p1', 'p2'], options: { multiplayer: undefined },
      zones: { p1: { battlefield: ['Solemnity', 'Viscera Seer', 'Mikaeus, the Unhallowed', 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp'], hand: ['Mikaeus, the Unhallowed'] }, p2: {} } });
    s = cast(s, 'p1', 'Mikaeus, the Unhallowed');
    let legend = 0;
    for (let i = 0; i < 40 && s.result === null && s.pending !== null; i++) {
      const d = s.pending;
      if (d.kind === 'priority') {
        if (legend >= 3 && s.zones.stack.length > 0) break;
        s = go(s, { type: 'pass', player: d.player });
        continue;
      }
      if (/[Ll]egend rule/.test(d.prompt)) legend++;
      s = go(s, { type: 'answer', player: d.player, decisionId: d.id, answer: answerOf(d) });
    }
    expect(legend).toBeGreaterThanOrEqual(3); // the loop: every return of a Mikaeus asks the legend rule again
    expect(s.pending?.kind).toBe('priority');
    const proposer = s.pending!.player;
    s = go(s, { type: 'proposeDraw', player: proposer });
    s = go(s, { type: 'answer', player: s.pending!.player, decisionId: s.pending!.id, answer: { kind: 'drawOffer', accept: true } });
    expect(s.result).toEqual({ winner: null, reason: AGREED });
  });
});
