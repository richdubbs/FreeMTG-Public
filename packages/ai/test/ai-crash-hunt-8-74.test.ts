/**
 * Freezes and crashes found in computer-vs-computer games: the computer's scoring must never ask about the same card inside its own answer forever.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';
import { makeCtx } from '../src/context';
import { painPlan } from '../src/life';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as string[]) ?? []) names.add(x);
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
const bot = (s: S): S => { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); };
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const zone = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)?.zone;

describe('computer-vs-computer freezes and crashes (8-74)', () => {
  it('Dark Ritual and Mind Stone in hand with one Swamp: the computer decides (no endless scoring) and casts both', () => {
    let s = sc({ p1: { battlefield: ['Forest'] }, p2: { hand: ['Dark Ritual', 'Mind Stone'], library: Array(10).fill('Divination') as string[], battlefield: ['Swamp'] } });
    s = run(s, 2);
    expect(zone(s, 'Mind Stone')).toBe('battlefield');
  });
  it('a land that makes one of two colors, tapped only for generic mana in a payment the computer picks itself, names its color (Stormcarved Coast)', () => {
    let s = sc({ p1: { battlefield: ['Forest'] }, p2: { hand: ['Grizzly Bears'], library: Array(10).fill('Divination') as string[], battlefield: ['Forest', 'Stormcarved Coast', 'Island'] } });
    while (!(s.turn.number === 2 && s.turn.step === 'main1' && s.pending.player === 'p2' && s.pending.kind === 'priority')) s = step(s, { type: 'pass', player: s.pending.player });
    const island = s.zones.battlefield.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Island')!;
    const coast = s.zones.battlefield.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Stormcarved Coast')!;
    const v = viewFor(s, 'p2');
    // the Island kept for a later blue card: the {1} of Grizzly Bears comes from Stormcarved Coast ("{T}: Add {U} or {R}."), whose mana must be named (CR 106.1b)
    const plan = painPlan(makeCtx(v, v.pending!, 'seed'), [{ kind: 'colored', color: 'G' }, { kind: 'generic', amount: 1 }], 0, new Set([island]));
    const fromCoast = plan.activations.find((a) => a.objectId === coast);
    expect(fromCoast?.color).toBeDefined();
    s = step(s, { type: 'cast', player: 'p2', card: s.zones.hand.p2![0]! });
    s = ans(s, { kind: 'payCost', auto: false, activations: plan.activations });
    expect(s.zones.stack.length).toBe(1);
  });
  it('Slaughter the Strong: the computer keeps its best creatures whose total power is 4 or less, never a set the rule refuses', () => {
    let s = sc({ p1: { hand: ['Slaughter the Strong'], battlefield: ['Plains', 'Plains', 'Plains'] },
      p2: { battlefield: ['Hill Giant', 'Grizzly Bears', 'Grizzly Bears', 'Ornithopter'], library: Array(10).fill('Plains') as string[] } });
    s = step(s, { type: 'cast', player: 'p1', card: s.zones.hand.p1![0]! });
    if (s.pending.kind === 'payCost') s = ans(s, { kind: 'payCost', auto: true });
    for (let i = 0; i < 20 && zone(s, 'Slaughter the Strong') === 'stack'; i++) s = s.pending.player === 'p2' ? bot(s) : step(s, { type: 'pass', player: 'p1' });
    const kept = s.zones.battlefield.map((id) => s.defs[s.objects[id]!.defId]!.name).filter((n) => n !== 'Plains').sort();
    expect(kept).toEqual(['Grizzly Bears', 'Grizzly Bears', 'Ornithopter']);
  });
  it('Insatiable Avarice (spree) with three Swamps: the computer chooses only modes its mana pays for', () => {
    let s = sc({ p1: { battlefield: ['Forest'] }, p2: { hand: ['Insatiable Avarice'], library: Array(10).fill('Swamp') as string[], battlefield: ['Swamp', 'Swamp', 'Swamp'] } });
    while (!(s.turn.number === 2 && s.turn.step === 'main1' && s.pending.player === 'p2' && s.pending.kind === 'priority')) s = step(s, { type: 'pass', player: s.pending.player });
    const card = s.zones.hand.p2!.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Insatiable Avarice')!;
    s = step(s, { type: 'cast', player: 'p2', card });
    expect(s.pending.kind).toBe('chooseOption');
    s = bot(s); // the engine refuses a set of modes that costs more than the bot can pay (CR 700.2h)
    expect(s.pending.kind).not.toBe('chooseOption');
  });
  it('Basalt Monolith: the computer does not pay its own three mana to untap it again and again (an endless loop)', () => {
    let s = sc({ p1: { battlefield: ['Forest'] }, p2: { battlefield: ['Basalt Monolith', 'Swamp'], library: Array(10).fill('Swamp') as string[] } });
    let activations = 0;
    for (let i = 0; i < 300 && s.turn.number === 1; i++) {
      if (s.pending.player === 'p2') {
        const v = viewFor(s, 'p2');
        const a = chooseAction(v, v.pending!, 'seed');
        if (a.type === 'activate' && s.defs[s.objects[a.source]!.defId]!.name === 'Basalt Monolith') activations++;
        s = step(s, a);
      } else s = step(s, { type: 'pass', player: 'p1' });
    }
    expect(s.turn.number).toBe(2);
    expect(activations).toBe(0);
  });
  it('improvise: the computer taps Ornithopter, not the artifact land it needs for blue (Reverse Engineer with Razortide Bridge)', () => {
    let s = sc({ p1: { battlefield: ['Forest'] }, p2: { hand: ['Reverse Engineer'], library: Array(10).fill('Island') as string[], battlefield: ['Razortide Bridge', 'Island', 'Mountain', 'Mountain', 'Ornithopter'] } });
    while (!(s.turn.number === 2 && s.turn.step === 'main1' && s.pending.player === 'p2' && s.pending.kind === 'priority')) s = step(s, { type: 'pass', player: s.pending.player });
    const card = s.zones.hand.p2!.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Reverse Engineer')!;
    s = step(s, { type: 'cast', player: 'p2', card });
    for (let i = 0; i < 5 && s.pending.player === 'p2' && s.pending.kind !== 'priority'; i++) s = bot(s); // the engine refuses a choice that leaves {U}{U} unpaid
    expect(zone(s, 'Reverse Engineer')).toBe('stack');
    const tapped = s.zones.battlefield.filter((id) => s.objects[id]!.tapped).map((id) => s.defs[s.objects[id]!.defId]!.name).sort();
    expect(tapped).toEqual(['Island', 'Mountain', 'Mountain', 'Ornithopter', 'Razortide Bridge']);
  });
  it('Collective Effort (escalate: tap an untapped creature) with one creature: the computer chooses no more modes than it can tap creatures for', () => {
    let s = sc({ p1: { battlefield: ['Craw Wurm', 'Glorious Anthem', 'Forest'] },
      p2: { hand: ['Collective Effort'], library: Array(10).fill('Plains') as string[], battlefield: ['Plains', 'Plains', 'Plains', 'Grizzly Bears'] } });
    while (!(s.turn.number === 2 && s.turn.step === 'main1' && s.pending.player === 'p2' && s.pending.kind === 'priority')) {
      s = s.pending.kind === 'declareAttackers' ? ans(s, { kind: 'declareAttackers', attacks: [] }) : step(s, { type: 'pass', player: s.pending.player });
    }
    const card = s.zones.hand.p2!.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Collective Effort')!;
    s = step(s, { type: 'cast', player: 'p2', card });
    expect(s.pending.kind).toBe('chooseOption');
    s = bot(s); // the engine refuses modes whose escalate taps more creatures than the bot has (CR 702.120a)
    expect(s.pending.kind).not.toBe('chooseOption');
  });
  it('convoke with a Signet among the mana sources: the computer taps enough creatures to pay Hour of Reckoning', () => {
    let s = sc({ p1: { battlefield: ['Forest'] },
      p2: { hand: ['Hour of Reckoning'], library: Array(10).fill('Plains') as string[], battlefield: ['Plains', 'Plains', 'Mountain', 'Boros Signet', 'Mind Stone', 'Raging Goblin', 'Raging Goblin', 'Raging Goblin'] } });
    while (!(s.turn.number === 2 && s.turn.step === 'main1' && s.pending.player === 'p2' && s.pending.kind === 'priority')) {
      s = s.pending.kind === 'declareAttackers' ? ans(s, { kind: 'declareAttackers', attacks: [] }) : step(s, { type: 'pass', player: s.pending.player });
    }
    const card = s.zones.hand.p2!.find((id) => s.defs[s.objects[id]!.defId]!.name === 'Hour of Reckoning')!;
    s = step(s, { type: 'cast', player: 'p2', card });
    for (let i = 0; i < 5 && s.pending.player === 'p2' && s.pending.kind !== 'priority'; i++) s = bot(s); // the engine refuses a choice that leaves the cost unpaid
    expect(zone(s, 'Hour of Reckoning')).toBe('stack');
  });
  it("Jötun Grunt's cumulative upkeep: the computer puts two cards from one graveyard on the bottom, never one from each of two", () => {
    // in a four-player game the question offered two opponents' graveyards and the bot's own; here: one card in the opponent's, two in its own
    const s = sc({ p1: { battlefield: ['Forest'], graveyard: ['Serra Angel'] }, p2: { battlefield: ['Jötun Grunt', 'Plains'], graveyard: ['Shock', 'Opt'], library: Array(10).fill('Plains') as string[] } });
    const options = [...s.zones.graveyard.p1!, ...s.zones.graveyard.p2!];
    s.pending = { kind: 'chooseObjects', player: 'p2', id: 'grunt', prompt: "Put from a single graveyard on the bottom of their owner's library 2 to pay for Jötun Grunt's effect.",
      options, min: 2, max: 2, rules: ['CR 404.1', 'CR 401.4', 'CR 118.3'] } as unknown as S['pending'];
    const v = viewFor(s, 'p2');
    const a = chooseAction(v, v.pending!, 'seed') as { answer: { ids: string[] } };
    expect(new Set(a.answer.ids.map((id) => s.objects[id]!.owner))).toEqual(new Set(['p2']));
    expect(a.answer.ids.length).toBe(2);
  });
});
