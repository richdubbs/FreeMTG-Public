/**
 * Commander round edh-j-164: Don't Blink played through the engine with synthetic cards (invented names, design 6.10). Cites from memory, unverified.
 *   CR 702.62a, 601.2i, 113.6k, 701.16a  "When you cast this spell from anywhere other than exile, exile it with three time counters on it. It gains suspend. Then investigate." (Rory Williams)
 *   CR 614.1a, 614.6, 701.24a, 400.3, 611.2a  "Until end of turn, if one or more creatures would enter from exile or after being cast from exile, their owners shuffle them into their libraries instead."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find, findAll, pass, scenario } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; colors?: string[]; loyalty?: string } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}), ...(o.loyalty ? { loyalty: o.loyalty } : {}),
  } as OracleCard);
}
/** Nothing of the card is left manual. */
const noManual = (d: CardDef): boolean => !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const chars = (s: GameState, id: ObjectId) => getChars(s, id);

/** Answer the decisions that come up until priority (payments automatic; other choices the first allowed, or `yes`). */
function drive(s0: GameState, o: { targets?: ObjectId[]; yes?: boolean; x?: number; players?: PlayerId[] } = {}): GameState {
  let s = s0;
  const targets = [...(o.targets ?? [])];
  for (let guard = 0; guard < 60 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') {
      // (the targets are chosen one requirement at a time)
      const d = p as unknown as { players: PlayerId[]; objects: ObjectId[]; min: number };
      const pl = (o.players ?? []).find((x) => d.players.includes(x));
      const ob = targets.find((x) => d.objects.includes(x));
      if (pl !== undefined) { (o.players ?? []).splice((o.players ?? []).indexOf(pl), 1); s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: pl }] }); }
      else if (ob !== undefined) { targets.splice(targets.indexOf(ob), 1); s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: ob }] }); }
      else s = answer(s, { kind: 'chooseTargets', targets: d.min === 0 ? [] : d.players.length > 0 ? [{ kind: 'player', id: d.players[0]! }] : [{ kind: 'object', id: d.objects[0]! }] });
    }
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((x) => x.id) });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.max) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: o.x ?? p.min });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: o.yes ?? true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'assignDamage') s = answer(s, { kind: 'assignDamage', amounts: p.recipients.map((r, i) => ({ id: r.id, amount: i === 0 ? p.amount : 0 })) });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
function resolveAll(s0: GameState, o: Parameters<typeof drive>[1] = {}): GameState {
  let s = drive(s0, o);
  for (let i = 0; i < 24 && s.zones.stack.length > 0; i++) s = drive(pass(s), o);
  return s;
}
const hand = (s: GameState, p: PlayerId): number => s.zones.hand[p]!.length;
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const lib = (s: GameState, p: PlayerId): number => s.zones.library[p]!.length;
const gy = (s: GameState, p: PlayerId): number => s.zones.graveyard[p]!.length;
const byName = (s: GameState, name: string, p?: PlayerId): ObjectId[] => (p ? findAll(s, name, 'battlefield', p) : s.zones.battlefield.filter((id) => chars(s, id).name === name));
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;



const BEAR = card('Test Plain Bear', 'Creature — Bear', '', { pt: ['2', '2'], colors: ['G'] });
const cast = (s: GameState, name: string, from: 'hand' | 'graveyard' | 'exile' = 'hand', p: PlayerId = 'p1'): GameState => act(s, { type: 'cast', player: p, card: find(s, name, from, p) });
const inZone = (s: GameState, name: string, z: 'battlefield' | 'exile' | 'graveyard' | 'hand' | 'library', p: PlayerId): number => (z === 'battlefield' ? s.zones.battlefield.filter((id) => chars(s, id).name === name && s.objects[id]!.owner === p) : findAll(s, name, z, p)).length;

const BLINK = card('Test Blink', 'Instant', 'Until end of turn, if one or more creatures would enter from exile or after being cast from exile, their owners shuffle them into their libraries instead.');
const FLICKER = card('Test Flicker', 'Sorcery', 'Return target creature card in exile to the battlefield under your control.');
const RAISE = card('Test Raise', 'Sorcery', 'Return target creature card from your graveyard to the battlefield.');
const PERMIT = card('Test Permit', 'Sorcery', 'Exile the top card of your library. You may cast it this turn.');
describe("CR 614.1a, 614.6, 701.24a: Don't Blink", () => {
  it('is fully automated', () => { expect(noManual(BLINK) && BLINK.automation.level === 'full').toBe(true); });
  const flicker = (blink: boolean, owner: PlayerId): GameState => {
    let s = scenario([], { defs: [BLINK, FLICKER, BEAR], p1: { hand: [...(blink ? ['Test Blink'] : []), 'Test Flicker'] }, ...(owner === 'p1' ? { p1x: 0 } : {}), [owner]: { ...(owner === 'p1' ? { hand: [...(blink ? ['Test Blink'] : []), 'Test Flicker'] } : {}), exile: ['Test Plain Bear'] } } as never);
    if (blink) s = resolveAll(cast(s, 'Test Blink'));
    const target = findAll(s, 'Test Plain Bear', 'exile', owner)[0]!;
    return resolveAll(cast(s, 'Test Flicker'), { targets: [target] });
  };
  it('a creature returned from exile is shuffled into its owner\'s library instead of entering', () => {
    const s = flicker(true, 'p1');
    expect(inZone(s, 'Test Plain Bear', 'battlefield', 'p1')).toBe(0);
    expect(inZone(s, 'Test Plain Bear', 'library', 'p1')).toBe(1);
  });
  it('negative: without the effect the creature enters', () => {
    expect(inZone(flicker(false, 'p1'), 'Test Plain Bear', 'battlefield', 'p1')).toBe(1);
  });
  it('the OWNER\'s library, not the controller\'s: an opponent\'s creature goes to the opponent\'s library', () => {
    const s = flicker(true, 'p2');
    expect(inZone(s, 'Test Plain Bear', 'library', 'p2')).toBe(1);
    expect(inZone(s, 'Test Plain Bear', 'library', 'p1')).toBe(0);
  });
  it('negative: a creature returned from a graveyard still enters', () => {
    let s = scenario([], { defs: [BLINK, RAISE, BEAR], p1: { hand: ['Test Blink', 'Test Raise'], graveyard: ['Test Plain Bear'] } });
    s = resolveAll(cast(s, 'Test Blink'));
    s = resolveAll(cast(s, 'Test Raise'), { targets: [findAll(s, 'Test Plain Bear', 'graveyard', 'p1')[0]!] });
    expect(inZone(s, 'Test Plain Bear', 'battlefield', 'p1')).toBe(1);
  });
  it('negative: a creature cast from hand still enters', () => {
    let s = scenario([], { defs: [BLINK, BEAR], p1: { hand: ['Test Blink', 'Test Plain Bear'] } });
    s = resolveAll(cast(s, 'Test Blink'));
    s = resolveAll(cast(s, 'Test Plain Bear'));
    expect(inZone(s, 'Test Plain Bear', 'battlefield', 'p1')).toBe(1);
  });
  const impulse = (blink: boolean): GameState => {
    let s = scenario([], { defs: [BLINK, PERMIT, BEAR], p1: { hand: [...(blink ? ['Test Blink'] : []), 'Test Permit'], library: ['Test Plain Bear'] } });
    if (blink) s = resolveAll(cast(s, 'Test Blink'));
    s = resolveAll(cast(s, 'Test Permit'));
    return resolveAll(cast(s, 'Test Plain Bear', 'exile'));
  };
  it('a creature spell cast from exile is shuffled into its owner\'s library as it would enter', () => {
    const s = impulse(true);
    expect(inZone(s, 'Test Plain Bear', 'battlefield', 'p1')).toBe(0);
    expect(inZone(s, 'Test Plain Bear', 'library', 'p1')).toBe(1);
  });
  it('negative: a creature spell cast from exile without the effect enters', () => {
    expect(inZone(impulse(false), 'Test Plain Bear', 'battlefield', 'p1')).toBe(1);
  });
});

const TIMER = card('Test Timer', 'Creature — Human', 'First strike\nWhen you cast this spell from anywhere other than exile, exile it with three time counters on it. It gains suspend. Then investigate.', { pt: ['2', '2'], cost: '{0}' });
describe('CR 702.62a, 601.2i: "When you cast this spell from anywhere other than exile, exile it with three time counters on it. It gains suspend. Then investigate."', () => {
  it('is fully automated', () => { expect(noManual(TIMER) && TIMER.automation.level === 'full').toBe(true); });
  it('cast from hand: the spell is exiled with three time counters and suspend, the controller investigates, and nothing enters', () => {
    const s = resolveAll(cast(scenario([], { defs: [TIMER], p1: { hand: ['Test Timer'] } }), 'Test Timer'));
    const ex = findAll(s, 'Test Timer', 'exile', 'p1');
    expect(ex.length).toBe(1);
    expect(s.zones.stack.length).toBe(0);
    expect(inZone(s, 'Test Timer', 'battlefield', 'p1')).toBe(0);
    const o = s.objects[ex[0]!]! as unknown as { counters?: Record<string, number> };
    expect(o.counters?.['time']).toBe(3);
    expect(JSON.stringify(getChars(s, ex[0]!).abilities ?? [])).toContain('suspend');
    expect(s.zones.battlefield.filter((id) => /Clue/.test(chars(s, id).name)).length).toBe(1);
  });
  it('negative: cast from exile (the trigger is off): it resolves and enters, no clue', () => {
    let s = scenario([], { defs: [PERMIT, TIMER], p1: { hand: ['Test Permit'], library: ['Test Timer'] } });
    s = resolveAll(cast(s, 'Test Permit'));
    s = resolveAll(cast(s, 'Test Timer', 'exile'));
    expect(inZone(s, 'Test Timer', 'battlefield', 'p1')).toBe(1);
    expect(s.zones.battlefield.filter((id) => /Clue/.test(chars(s, id).name)).length).toBe(0);
  });
});
