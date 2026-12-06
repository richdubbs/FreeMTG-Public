/**
 * edh-j-665: Myra the Magnificent's second ability played through the engine with synthetic cards compiled by the game's default compiler (invented names, the card's own wording).
 *
 *   CR 701.52a, 603.7, 611.2b, 707.12, 122.1   "{X}, {T}: Exile target instant or sorcery card with mana value X from your graveyard and choose an Attraction you control that doesn't have a
 *                                               midway counter on it. Put a midway counter on it. For as long as that Attraction is on the battlefield, whenever you visit it, copy the
 *                                               exiled card. You may cast the copy without paying its mana cost."
 * A build without an Attraction deck never visits an Attraction by itself (the verb `visit` is emitted by nothing yet), so the visits here are emitted as the engine will.
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, PlayerId } from '../../../src/index';
import { act as mact, answer as manswer, mpScenario, pass as mpass } from '../../m12/rules/helpers';
import { compileCardV2, type OracleCard } from '../../../src/index';
import { defaultCompileSources } from '../../../src/cards/compile';
import { defaultParseOptions } from '../../../src/parser/parse';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import { card } from '../cmd3/helpers';

/** The visit event is emitted by nothing in this build, so the shipped capability list does not offer it and Myra stays partial; these tests compile her as if the event existed (the emitter is the piece that is missing). */
const WITH_VISIT = new Set([...ENGINE_CAPABILITIES, 'feature:ev.action.visit']) as typeof ENGINE_CAPABILITIES;
const withVisit = (name: string, type: string, text: string, pt: [string, string]): CardDef => compileCardV2({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], power: pt[0], toughness: pt[1] } as OracleCard, defaultCompileSources({ parse: defaultParseOptions({ capabilities: WITH_VISIT }), caps: WITH_VISIT }));
import { activatedAbilities } from '../../../src/rules/abilities';
import { batchesOf, gameOf, settle, stackAbilities } from '../../m5/triggers/helpers';
import { collectDelayed } from '../../../src/triggers/delayed';
import { moveObject } from '../../../src/core/zones';
import { armDuration, endDurations } from '../../../src/core/durations';
import { type CardDef } from '../../../src/index';

const MYRA_TEXT = "{X}, {T}: Exile target instant or sorcery card with mana value X from your graveyard and choose an Attraction you control that doesn't have a midway counter on it. Put a midway counter on it. For as long as that Attraction is on the battlefield, whenever you visit it, copy the exiled card. You may cast the copy without paying its mana cost.";
const MYRA = withVisit('Test Myra', 'Legendary Creature — Human Performer', MYRA_TEXT, ['2', '2']);
const MYRA_SHIPPED = card('Test Myra', 'Legendary Creature — Human Performer', MYRA_TEXT, ['2', '2']);
const RIDE = card('Test Ride', 'Artifact — Attraction', '');
const BOLT = card('Test Spark', 'Instant', 'Test Spark deals 2 damage to any target.');
const noManual = (d: CardDef): string[] => d.faces.flatMap((f) => f.abilities.filter((a) => a.kind === 'manual').map((a) => a.text));
const bf = (s: GameState, defId: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && (p === undefined || s.objects[id]!.controller === p));

function run(s0: GameState, target: ObjectId): GameState {
  let s = s0;
  for (let i = 0; i < 100; i++) {
    const p = s.pending;
    if (p === null || p === undefined || s.result) break;
    let a: DecisionAnswer | undefined;
    if (p.kind === 'chooseNumber') a = { kind: 'chooseNumber', n: 0 } as DecisionAnswer;
    else if (p.kind === 'chooseTargets') a = { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] } as DecisionAnswer;
    else if (p.kind === 'payCost') a = { kind: 'payCost', auto: true };
    else if (p.kind === 'chooseObjects') a = { kind: 'chooseObjects', ids: [(p as unknown as { options: ObjectId[] }).options[0]!] };
    else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = mpass(s); continue; }
    else throw new Error(`unexpected ${p.kind}: ${p.prompt}`);
    s = manswer(s, a);
  }
  return s;
}

const game = (extra: string[] = []): GameState => mpScenario({
  defs: [MYRA, RIDE, BOLT],
  zones: { p1: { battlefield: ['Test Myra', 'Test Ride', ...extra], graveyard: ['Test Spark'] }, p2: { battlefield: ['Test Ride'] } },
});
const activate = (s: GameState): GameState => {
  const myra = bf(s, 'Test Myra', 'p1')[0]!;
  const spark = s.zones.graveyard.p1!.find((id) => s.objects[id]!.defId === 'Test Spark')!;
  return run(mact(s, { type: 'activate', player: 'p1', source: myra, ability: activatedAbilities(s, s.objects[myra]!).find((x) => x.key.includes('1') || true)!.key } as never), spark);
};
const visit = (s: GameState, actor: PlayerId, ride: ObjectId, afterLeave = false): number => {
  const g = gameOf(s);
  if (afterLeave) { for (const d of g.s.delayedTriggers) armDuration(g, d.id); moveObject(g, ride, 'graveyard', {}); endDurations(g); }
  g.emit({ type: 'actionPerformed', verb: 'visit', actor, objectId: ride } as never);
  return batchesOf(g).reduce((n, b) => n + collectDelayed(g, b).length, 0);
};

describe('CR 701.52a, 603.7, 611.2b, 707.12: Myra the Magnificent\'s visit copy', () => {
  it('a visit puts the delayed ability on the stack', () => {
    const s = activate(game());
    const g = gameOf(s);
    g.emit({ type: 'actionPerformed', verb: 'visit', actor: 'p1', objectId: bf(s, 'Test Ride', 'p1')[0]! } as never);
    const after = settle(g);
    const abilities = stackAbilities(after);
    expect(abilities).toHaveLength(1);
    expect(abilities[0]!.source).toBe('Test Myra');
    expect(abilities[0]!.controller).toBe('p1');
    let t: GameState = after;
    const seen: string[] = [];
    for (let i = 0; i < 40 && t.pending && !t.result; i++) {
      const p = t.pending;
      seen.push(p.kind);
      if (p.kind === 'priority') { if (t.zones.stack.length === 0) break; t = mpass(t); continue; }
      if (p.kind === 'yesNo') t = manswer(t, { kind: 'yesNo', yes: true });
      else if (p.kind === 'chooseTargets') t = manswer(t, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer);
      else if (p.kind === 'payCost') t = manswer(t, { kind: 'payCost', auto: true });
      else break;
    }
    expect(t.players.find((x) => x.id === 'p2')!.life).toBe(18); // the copy of the exiled spell was cast and dealt its 2 damage
    expect(seen).toContain('yesNo');
  });
  it('is automated once a visit can be emitted', () => expect(noManual(MYRA)).toEqual([]));
  it('negative: in the shipped build the visit sentence stays manual, because nothing emits a visit (no Attraction deck, no lit numbers in the card data)', () => {
    expect(MYRA_SHIPPED.automation.level).toBe('partial');
    expect(MYRA.automation.level).toBe('full');
  });
  it('exiles the spell, puts a midway counter on one of your Attractions and starts a delayed trigger for visits of that one', () => {
    const s = activate(game());
    expect(s.zones.exile.map((id) => s.objects[id]!.defId)).toContain('Test Spark');
    const mine = bf(s, 'Test Ride', 'p1')[0]!;
    expect(s.objects[mine]!.counters?.midway).toBe(1);
    expect(bf(s, 'Test Ride', 'p2').every((id) => s.objects[id]!.counters?.midway === undefined)).toBe(true);
    expect(s.delayedTriggers).toHaveLength(1);
  });
  it('a visit of the chosen Attraction by you triggers it', () => {
    const s = activate(game());
    expect(visit(s, 'p1', bf(s, 'Test Ride', 'p1')[0]!)).toBe(1);
  });
  it('negative: a visit of another Attraction (the opponent\'s) does not trigger it', () => {
    const s = activate(game());
    expect(visit(s, 'p1', bf(s, 'Test Ride', 'p2')[0]!)).toBe(0);
  });
  it('negative: a visit of the chosen Attraction by another player does not trigger it ("whenever you visit")', () => {
    const s = activate(game());
    expect(visit(s, 'p2', bf(s, 'Test Ride', 'p1')[0]!)).toBe(0);
  });
  it('negative: once the Attraction has left the battlefield the delayed trigger is over', () => {
    const s = activate(game());
    expect(visit(s, 'p1', bf(s, 'Test Ride', 'p1')[0]!, true)).toBe(0);
  });
  it('negative: with no Attraction without a midway counter the choice is empty and no delayed trigger is made', () => {
    const s0 = mpScenario({ defs: [MYRA, BOLT, RIDE], zones: { p1: { battlefield: ['Test Myra', { name: 'Test Ride', counters: { midway: 1 } }], graveyard: ['Test Spark'] } } });
    const s = activate(s0);
    expect(s.delayedTriggers).toHaveLength(0);
  });
});
