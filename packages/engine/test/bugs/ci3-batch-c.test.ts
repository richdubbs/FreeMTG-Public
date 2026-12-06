/**
 * Trigger order and copy questions: the same "this permanent" ability on two permanents is ordered by its controller (CR 603.3b).
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { compileCard, getChars, type CardDef, type GameState } from '../../src/index';
import { castAuto, find, legal, scenario } from '../m3/scenario';
import { act, answer } from '../m12/rules/helpers';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));

/** Passes priority until `stop` holds, recording each order question's labels. */
function until(s: GameState, stop: (s: GameState) => boolean, orders: string[][]): GameState {
  for (let i = 0; i < 300 && !stop(s); i++) {
    const d = s.pending as any;
    if (d?.kind === 'order') { orders.push(d.items.map((x: any) => x.label)); s = answer(s, { kind: 'order', ids: d.items.map((x: any) => x.id) }); continue; }
    if (d?.kind === 'declareAttackers') { s = answer(s, { kind: 'declareAttackers', attacks: [] }); continue; }
    if (d?.kind !== 'priority') throw new Error(`unexpected ${d?.kind}`);
    s = act(s, { type: 'pass', player: d.player });
  }
  return s;
}

describe('CR 603.3b: the same "this permanent" ability on two permanents', () => {
  it('two Ball Lightnings at the end step: their controller orders the two sacrifice triggers', () => {
    const orders: string[][] = [];
    let s = scenario(['Mountain'], { defs: [indexCard('Ball Lightning')], p1: { battlefield: ['Ball Lightning', 'Ball Lightning'] } });
    s = until(s, (x) => x.turn.step === 'end' && x.zones.stack.length === 2, orders);
    expect(orders).toHaveLength(1);
    expect(orders[0]).toHaveLength(2);
  }, 60_000);
  it('two Phyrexian Arenas (an ability that reads only "you") are still not asked', () => {
    const orders: string[][] = [];
    let s = scenario(['Mountain'], { defs: [indexCard('Phyrexian Arena')], p1: { battlefield: ['Phyrexian Arena', 'Phyrexian Arena'] } });
    s = until(s, (x) => x.turn.number === 3 && x.turn.step === 'upkeep' && x.zones.stack.length === 2, orders);
    expect(orders).toHaveLength(0);
  }, 60_000);
});

describe('CR 603.3b: the same ability of two sources that gives one result in either order is not asked about', () => {
  it('two Monastery Swiftspears and a Lightning Bolt: two prowess triggers, no order question', () => {
    const orders: string[][] = [];
    let s = scenario(['Mountain', 'Lightning Bolt'], { defs: [indexCard('Monastery Swiftspear')], p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain', 'Monastery Swiftspear', 'Monastery Swiftspear'] } });
    s = castAuto(s, 'Lightning Bolt', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as any] });
    s = until(s, (x) => x.zones.stack.length === 3, orders);
    expect(orders).toHaveLength(0);
  }, 60_000);
});

describe('CR 614.12, 616.1f, 707.5: Copy Artifact copying a Sculpting Steel', () => {
  /** Casts Copy Artifact, picks Sculpting Steel, then answers the copied Sculpting Steel's own question with `second` (a name or none). */
  function copyArtifact(second: string | null): { s: GameState; prompts: string[]; logs: string[]; steel: string } {
    let s = scenario(['Island', 'Sol Ring', 'Copy Artifact'], { defs: [indexCard('Sculpting Steel')], p1: { hand: ['Copy Artifact'], battlefield: ['Island', 'Island', 'Sculpting Steel', 'Sol Ring'] } });
    const steel = find(s, 'Sculpting Steel', 'battlefield', 'p1');
    const from = s.log.length;
    s = castAuto(s, 'Copy Artifact');
    const prompts: string[] = [];
    for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) {
      const d = s.pending as any;
      if (d?.kind === 'chooseObjects') {
        prompts.push(d.prompt);
        const pick = prompts.length === 1 ? [steel] : second === null ? [] : [d.options.find((id: string) => s.objects[id] !== undefined && s.defs[s.objects[id]!.defId]?.name === second)];
        s = answer(s, { kind: 'chooseObjects', ids: pick });
        continue;
      }
      s = act(s, { type: 'pass', player: d.player });
    }
    return { s, prompts, steel, logs: s.log.slice(from).map((l: any) => l.text ?? l.message ?? JSON.stringify(l)) };
  }
  it('the second question names the copied Sculpting Steel as its source and says a new choice replaces the first copy', () => {
    const { prompts } = copyArtifact(null);
    expect(prompts).toHaveLength(2);
    expect(prompts[1]).not.toBe(prompts[0]);
    expect(prompts[1]).toContain('(Sculpting Steel)');
    expect(prompts[1]).toContain('A new choice replaces the copy of Sculpting Steel');
    expect(prompts[0]).not.toContain('replaces');
  }, 60_000);
  it('declining the second question: Copy Artifact stays a Sculpting Steel that is also an enchantment, and the log does not say it entered as itself', () => {
    const { s, logs, steel } = copyArtifact(null);
    const copy = s.zones.battlefield.find((id) => id !== steel && getChars(s, id).name === 'Sculpting Steel')!;
    expect(getChars(s, copy).types).toEqual(expect.arrayContaining(['Artifact', 'Enchantment']));
    expect(logs.some((l) => /enters as itself/.test(l))).toBe(false);
  }, 60_000);
  it('picking Sol Ring in the second question: the later copy effect replaces the first one, exception included (CR 616.1f, 613.2a, 707.9e)', () => {
    const { s, logs, steel } = copyArtifact('Sol Ring');
    const rings = s.zones.battlefield.filter((id) => getChars(s, id).name === 'Sol Ring');
    expect(rings).toHaveLength(2);
    expect(s.zones.battlefield.filter((id) => id !== steel && getChars(s, id).name === 'Sculpting Steel')).toHaveLength(0);
    expect(logs.filter((l) => /enters as a copy of|enters as itself|stays a copy/.test(l))).toEqual(['Copy Artifact enters as a copy of Sol Ring.']);
  }, 60_000);
});

describe('Kiki-Jiki copies read apart (CR 603.3b, 704.5j)', () => {
  /** Drives every pending decision: chooseObjects by `pick`, orders recorded and kept, targets by `target`, priority passed. */
  function run(s: GameState, stop: (s: GameState) => boolean, o: { pick?: (d: any) => string[]; target?: (d: any) => string; orders?: string[][] } = {}): GameState {
    for (let i = 0; i < 300 && !stop(s); i++) {
      const d = s.pending as any;
      if (d?.kind === 'chooseObjects') { s = answer(s, { kind: 'chooseObjects', ids: o.pick!(d) }); continue; }
      if (d?.kind === 'chooseTargets') { s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: o.target!(d) }] }); continue; }
      if (d?.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
      if (d?.kind === 'order') { o.orders?.push(d.items.map((x: any) => x.label)); s = answer(s, { kind: 'order', ids: d.items.map((x: any) => x.id) }); continue; }
      if (d?.kind === 'declareAttackers') { s = answer(s, { kind: 'declareAttackers', attacks: [] }); continue; }
      if (d?.kind !== 'priority') throw new Error(`unexpected ${d?.kind}`);
      s = act(s, { type: 'pass', player: d.player });
    }
    return s;
  }
  it('the legend rule log says which Kiki-Jiki was kept and which one was put into the graveyard', () => {
    let s = scenario(['Island', 'Phantasmal Image'], { defs: [indexCard('Kiki-Jiki, Mirror Breaker')], p1: { hand: ['Phantasmal Image'], battlefield: ['Island', 'Island', 'Kiki-Jiki, Mirror Breaker'] } });
    const kiki = find(s, 'Kiki-Jiki, Mirror Breaker', 'battlefield', 'p1');
    const from = s.log.length;
    s = castAuto(s, 'Phantasmal Image');
    let legend = 0;
    s = run(s, (x) => x.zones.stack.length === 0 && x.pending?.kind === 'priority', {
      pick: (d) => (/Legend rule/.test(d.prompt) ? (legend++, d.options.filter((id: string) => id !== kiki)) : [kiki]),
    });
    expect(legend).toBe(1);
    const logs = s.log.slice(from).map((l: any) => l.text ?? l.message ?? JSON.stringify(l));
    expect(logs).toContain('Alice keeps Kiki-Jiki, Mirror Breaker (card: Phantasmal Image) (legend rule).');
    expect(logs).toContain("Kiki-Jiki, Mirror Breaker is put into its owner's graveyard (legend rule).");
  }, 60_000);
  it('the end-step sacrifice triggers of two Kiki-Jiki tokens say which source and which token they are about', () => {
    let s = scenario(['Mountain', 'Spark Double', 'Island'], { defs: [indexCard('Kiki-Jiki, Mirror Breaker')], p1: { hand: ['Spark Double'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Kiki-Jiki, Mirror Breaker'] } });
    const kiki = find(s, 'Kiki-Jiki, Mirror Breaker', 'battlefield', 'p1');
    s = castAuto(s, 'Spark Double');
    s = run(s, (x) => x.zones.stack.length === 0 && x.pending?.kind === 'priority', { pick: () => [kiki] });
    const spark = s.zones.battlefield.find((id) => id !== kiki && getChars(s, id).name === 'Kiki-Jiki, Mirror Breaker')!;
    expect(spark).toBeDefined();
    const activate = (x: GameState, source: string, target: string): GameState => {
      const t = act(x, legal(x, 'p1', 'activate').find((a) => a.object === source && !a.isMana)!.action);
      return run(t, (y) => y.zones.stack.length === 0 && y.pending?.kind === 'priority', { target: () => target });
    };
    s = activate(s, kiki, spark);
    const token = s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token')!;
    s = activate(s, token, token);
    const orders: string[][] = [];
    s = run(s, (x) => x.turn.step === 'end' && x.zones.stack.length === 2, { orders });
    expect(orders).toHaveLength(1);
    const o = orders[0]!;
    expect(new Set(o).size).toBe(2);
    expect(o.some((l) => l.startsWith('Kiki-Jiki, Mirror Breaker: '))).toBe(true);
    expect(o.some((l) => l.startsWith('Kiki-Jiki, Mirror Breaker (token copy): '))).toBe(true);
    for (const l of o) expect(l).toMatch(/\(for Kiki-Jiki, Mirror Breaker #\d+ \(token copy\)\)/);
  }, 60_000);
});

describe('CR 702.78b: each conspire instance is paid apart and triggers on its own payment', () => {
  /** Burn Trail at Bob under Wort, the Raidmother with four Raging Goblins; `pays` answers the conspire questions in order. Returns Bob's life and the questions. */
  function burnTrail(pays: boolean[]): { life: number; asked: string[] } {
    let s = scenario(['Mountain'], { defs: [indexCard('Burn Trail'), indexCard('Wort, the Raidmother'), indexCard('Raging Goblin')], p1: { hand: ['Burn Trail'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Wort, the Raidmother', 'Raging Goblin', 'Raging Goblin', 'Raging Goblin', 'Raging Goblin'] } });
    const asked: string[] = [];
    let yes = 0;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Burn Trail', 'hand', 'p1') });
    for (let i = 0; i < 200 && !(s.zones.stack.length === 0 && s.pending?.kind === 'priority'); i++) {
      const d = s.pending as any;
      if (d.kind === 'yesNo' || d.kind === 'chooseOption' || d.kind === 'additionalCosts') asked.push(`${d.kind}: ${d.prompt}`);
      if (d.kind === 'yesNo') { s = answer(s, { kind: 'yesNo', yes: pays[yes++] === true }); continue; }
      if (d.kind === 'chooseTargets') { s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }); continue; }
      if (d.kind === 'chooseObjects') { s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.min) }); continue; }
      if (d.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
      if (d.kind === 'order') { s = answer(s, { kind: 'order', ids: d.items.map((x: any) => x.id) }); continue; }
      if (d.kind !== 'priority') throw new Error(`unexpected ${d.kind}: ${JSON.stringify(d).slice(0, 300)}`);
      s = act(s, { type: 'pass', player: d.player });
    }
    return { life: s.players.find((p) => p.id === 'p2')!.life, asked };
  }
  it('Burn Trail under Wort, one conspire paid: one copy (Bob 20 -> 14)', () => {
    const r = burnTrail([true, false]);
    expect(r.life).toBe(14);
  }, 60_000);
  it('both conspire instances are offered, and paying both makes two copies (Bob 20 -> 11)', () => {
    const r = burnTrail([true, true]);
    expect(r.asked.filter((q) => /conspire/i.test(q))).toHaveLength(2);
    expect(r.life).toBe(11);
  }, 60_000);
});
