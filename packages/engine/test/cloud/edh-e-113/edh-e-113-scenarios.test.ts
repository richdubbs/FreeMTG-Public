/**
 * Commander round edh-e-113: the round's readings played through the engine with synthetic cards (invented names and wordings, design 6.10), compiled by the game's default
 * compiler, each with its negative case. CR cites are from the Comprehensive Rules of 2026-09-25 where marked, from memory (unverified) otherwise.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type Color, type GameState, type ObjectId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find, life, pass, scenario } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; cost?: string; colors?: Color[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const automated = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const chars = (s: GameState, id: ObjectId) => getChars(s, id);
const timeOn = (s: GameState, id: ObjectId): number => Number((s.objects[id] as unknown as { counters?: Record<string, number> }).counters?.['time'] ?? 0);
const exileId = (s: GameState, name: string): ObjectId => s.zones.exile.find((x) => chars(s, x).name === name)!;
/** Decline every optional decision until a player has priority (the suspend cast is optional). */
function declineAll(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; guard < 40 && s.pending && s.pending.kind !== 'priority'; guard++) {
    if (s.pending.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (s.pending.kind === 'order') s = answer(s, { kind: 'order', ids: (s.pending as unknown as { items: { id: string }[] }).items.map((i) => i.id) } as never);
    else throw new Error(`unexpected decision ${JSON.stringify(s.pending)}`);
  }
  return s;
}

/** Play on to the draw step of turn `n`: pass priority, answer the trigger order as offered, decline optional choices, declare no attackers or blockers. */
function advanceDeclining(s0: GameState, n: number): GameState {
  let s = s0;
  for (let guard = 0; guard < 600 && !(s.turn.number === n && s.turn.step === 'draw'); guard++) {
    const k = s.pending?.kind;
    if (k === 'priority') s = pass(s);
    else if (k === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (k === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else s = declineAll(s);
  }
  return s;
}

describe('CR 122.1, 702.62a, 603.2: "when the last time counter is removed from this card while it\'s exiled" (Riftmarked Knight, Veiling Oddity)', () => {
  const RUNNER = card('Test Runner', 'Creature — Wizard', "Suspend 2--{U}\nWhen the last time counter is removed from this card while it's exiled, you gain 3 life.", { pt: ['2', '2'], cost: '{3}{U}', colors: ['U'] });
  const defs = [RUNNER];
  it('is automated', () => expect(automated(RUNNER)).toBe(true));
  it('the removal that leaves none triggers it (the second upkeep of 2 counters): 3 life; the first removal (2 to 1) does not', () => {
    const s0 = scenario(['Island'], { p1: { exile: [{ name: 'Test Runner', counters: { time: 2 } }] }, defs });
    const s1 = advanceDeclining(s0, 3); // the first upkeep: 2 -> 1
    expect(timeOn(s1, exileId(s1, 'Test Runner'))).toBe(1);
    expect(life(s1, 'p1')).toBe(life(s0, 'p1'));
    const s2 = advanceDeclining(s1, 5); // the next upkeep of its owner: 1 -> 0, the last
    expect(life(s2, 'p1')).toBe(life(s0, 'p1') + 3);
  });
  it('NEGATIVE: the card in the owner\'s hand with time counters is not exiled: nothing is removed, no life', () => {
    const s0 = scenario(['Island'], { p1: { hand: [{ name: 'Test Runner', counters: { time: 1 } }] }, defs });
    const s = advanceDeclining(s0, 3);
    expect(life(s, 'p1')).toBe(life(s0, 'p1'));
  });
});

describe('CR 614.1a, 122.1, 613.1f: "exile that card with a blood counter on it instead" and "as long as an exiled creature card with a blood counter on it has flying, ~ has flying" (Rayami, First of the Fallen)', () => {
  const RAYAMI = card('Test Rayami', 'Legendary Creature — Vampire', 'If a nontoken creature would die, exile that card with a blood counter on it instead.\nAs long as an exiled creature card with a blood counter on it has flying, Test Rayami has flying. The same is true for first strike, double strike, deathtouch, haste, hexproof, indestructible, lifelink, menace, protection, reach, trample, and vigilance.', { pt: ['2', '2'], cost: '{1}{B}', colors: ['B'] });
  const FLYER = card('Test Flyer', 'Creature — Bird', 'Flying', { pt: ['1', '1'], cost: '{1}{W}', colors: ['W'] });
  const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'], cost: '{1}{G}', colors: ['G'] });
  const KILL = card('Test Kill', 'Instant', 'Destroy target creature.', { cost: '{0}' });
  const TOKENS = card('Test Tokens', 'Instant', 'Create a 1/1 white Spirit creature token.', { cost: '{0}' });
  const defs = [RAYAMI, FLYER, BEAR, KILL, TOKENS];
  const counterOf = (s: GameState, id: ObjectId, kind: string): number => Number((s.objects[id] as unknown as { counters?: Record<string, number> }).counters?.[kind] ?? 0);
  const hasKw = (s: GameState, id: ObjectId, kw: string): boolean => chars(s, id).abilities.some((a) => a.def.kind === 'keyword' && a.def.keyword === kw);
  const rayamiId = (s: GameState): ObjectId => find(s, 'Test Rayami', 'battlefield', 'p1');
  it('is automated', () => expect(automated(RAYAMI)).toBe(true));
  it('has flying while an exiled creature card with a blood counter has it (and not first strike, which that card lacks)', () => {
    const s = scenario(['Island'], { p1: { battlefield: ['Test Rayami'], exile: [{ name: 'Test Flyer', counters: { blood: 1 } }] }, defs });
    expect(hasKw(s, rayamiId(s), 'flying')).toBe(true);
    expect(hasKw(s, rayamiId(s), 'first strike')).toBe(false);
  });
  it('NEGATIVE: an exiled creature card with flying but no blood counter gives nothing', () => {
    const s = scenario(['Island'], { p1: { battlefield: ['Test Rayami'], exile: ['Test Flyer'] }, defs });
    expect(hasKw(s, rayamiId(s), 'flying')).toBe(false);
  });
  it('NEGATIVE: a creature with flying and a blood counter in a graveyard or on the battlefield is not an exiled card: nothing', () => {
    const s = scenario(['Island'], { p1: { battlefield: ['Test Rayami', { name: 'Test Flyer', counters: { blood: 1 } }], graveyard: [{ name: 'Test Flyer', counters: { blood: 1 } }] }, defs });
    expect(hasKw(s, rayamiId(s), 'flying')).toBe(false);
  });
  it('a nontoken creature that would die (an opponent\'s too) is exiled with a blood counter instead', () => {
    const s0 = scenario(['Island'], { p1: { battlefield: ['Test Rayami'], hand: ['Test Kill'] }, p2: { battlefield: ['Test Flyer'] }, defs });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Kill', 'hand', 'p1') });
    for (let g = 0; g < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); g++) {
      if (s.pending?.kind === 'priority') s = pass(s);
      else if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: (s.pending as unknown as { objects: ObjectId[] }).objects.find((o) => chars(s, o).name === 'Test Flyer')! }] });
      else if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected decision ${JSON.stringify(s.pending)}`);
    }
    const flyer = s.zones.exile.find((x) => chars(s, x).name === 'Test Flyer')!;
    expect(flyer).toBeDefined();
    expect(counterOf(s, flyer, 'blood')).toBe(1);
    expect(hasKw(s, rayamiId(s), 'flying')).toBe(true); // and the exiled card now gives flying to Test Rayami
  });
  it('NEGATIVE: a token that would die is not a nontoken creature: it goes to the graveyard (and ceases to exist), nothing is exiled', () => {
    const s0 = scenario(['Island'], { p1: { battlefield: ['Test Rayami'], hand: ['Test Tokens', 'Test Kill'] }, defs });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Tokens', 'hand', 'p1') });
    for (let g = 0; g < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); g++) s = s.pending?.kind === 'priority' ? pass(s) : answer(s, { kind: 'payCost', auto: true });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Kill', 'hand', 'p1') });
    for (let g = 0; g < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); g++) {
      if (s.pending?.kind === 'priority') s = pass(s);
      else if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: (s.pending as unknown as { objects: ObjectId[] }).objects.find((o) => s.objects[o]!.kind === 'token')! }] });
      else s = answer(s, { kind: 'payCost', auto: true });
    }
    expect(s.zones.battlefield.some((o) => s.objects[o]!.kind === 'token')).toBe(false); // the token did die
    expect(s.zones.exile.length).toBe(0);
  });
});

describe('CR 310.1, 310.9, 310.12, 122.1: "choose target battle. If an opponent protects it, remove a defense counter from it. Otherwise, put a defense counter on it." (Portent Tracker, Etched Host Doombringer)', () => {
  const SHIFT = card('Test Shift', 'Instant', 'Choose target battle. If an opponent protects it, remove three defense counters from it. Otherwise, put three defense counters on it.', { cost: '{0}' });
  const SIEGE = 'Invasion of Ergamon // Truga Cliffcharger';
  const defs = [SHIFT];
  const defense = (s: GameState, id: ObjectId): number => Number((s.objects[id] as unknown as { counters?: Record<string, number> }).counters?.['defense'] ?? 0);
  const play = (s0: GameState, battle: ObjectId): GameState => {
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Shift', 'hand', 'p1') });
    for (let g = 0; g < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); g++) {
      if (s.pending?.kind === 'priority') s = pass(s);
      else if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: battle }] });
      else s = answer(s, { kind: 'payCost', auto: true });
    }
    return s;
  };
  it('is automated', () => expect(automated(SHIFT)).toBe(true));
  it('a battle an opponent protects (your Siege, protected by the opponent) loses three defense counters', () => {
    const s0 = scenario([SIEGE], { p1: { battlefield: [{ name: SIEGE, counters: { defense: 5 } }], hand: ['Test Shift'] }, defs });
    const battle = find(s0, SIEGE, 'battlefield', 'p1');
    const s = play(s0, battle);
    expect(defense(s, battle)).toBe(2);
  });
  it('NEGATIVE: a battle you protect (the opponent\'s Siege) gains three defense counters instead', () => {
    const s0 = scenario([SIEGE], { p1: { hand: ['Test Shift'] }, p2: { battlefield: [{ name: SIEGE, counters: { defense: 4 } }] }, defs });
    const battle = find(s0, SIEGE, 'battlefield', 'p2');
    const s = play(s0, battle);
    expect(defense(s, battle)).toBe(7);
  });
});

describe('CR 615.1, 609.7a, 611.2a, 105.4, 607.2a: "prevent all damage that would be dealt this turn by a source of your choice that shares a color with the exiled card" (Mourner\'s Shield)', () => {
  const SHIELD = card('Test Shield', 'Artifact', "When this artifact enters, you may exile target card from a graveyard.\n{0}: Prevent all damage that would be dealt this turn by a source of your choice that shares a color with the exiled card.", { cost: '{0}' });
  const RZAP = card('Test Red Zapper', 'Creature — Goblin', '{0}: This creature deals 1 damage to any target.', { pt: ['1', '1'], colors: ['R'] });
  const GZAP = card('Test Green Zapper', 'Creature — Elf', '{0}: This creature deals 1 damage to any target.', { pt: ['1', '1'], colors: ['G'] });
  const RCARD = card('Test Red Card', 'Creature — Goblin', '', { pt: ['2', '2'], colors: ['R'] });
  const defs = [SHIELD, RZAP, GZAP, RCARD];
  const names = (s: GameState, ids: ObjectId[]): string[] => ids.map((id) => chars(s, id).name).sort();
  const bf = (s: GameState, name: string): ObjectId => s.zones.battlefield.find((id) => chars(s, id).name === name)!;
  /** Drive decisions with the given answers until priority; payments automatic. */
  const drive = (s0: GameState, o: { targets?: (ObjectId | string)[]; pick?: ObjectId[]; yes?: boolean } = {}): GameState => {
    let s = s0;
    const targets = [...(o.targets ?? [])];
    for (let g = 0; g < 60 && s.pending && s.pending.kind !== 'priority'; g++) {
      const p = s.pending as unknown as { kind: string; options?: ObjectId[]; max?: number };
      if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'chooseTargets') { const id = targets.shift()!; s = answer(s, { kind: 'chooseTargets', targets: [id.startsWith('p') && !id.startsWith('o') ? { kind: 'player' as const, id } : { kind: 'object' as const, id }] } as never); }
      else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (o.pick ?? p.options!).filter((id) => p.options!.includes(id)).slice(0, p.max) });
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: o.yes ?? true });
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    return s;
  };
  const resolveAll = (s0: GameState, o: Parameters<typeof drive>[1] = {}): GameState => { let s = drive(s0, o); for (let i = 0; i < 24 && s.zones.stack.length > 0; i++) s = drive(pass(s), o); return s; };
  /** Pass priority until the activated ability resolves into its choice (or is gone). */
  const untilChoice = (s0: GameState): GameState => { let s = s0; for (let i = 0; i < 6 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; i++) s = pass(s); return s; };
  const game = (): GameState => mpScenario({ players: 3, defs, zones: { p1: { hand: ['Test Shield'], battlefield: [{ name: 'Test Red Zapper', since: -1 }, { name: 'Test Red Zapper', since: -1 }, { name: 'Test Green Zapper', since: -1 }] }, p2: { graveyard: ['Test Red Card'] } } });
  const withShield = (): GameState => {
    const s0 = game();
    const card = Object.keys(s0.objects).find((id) => s0.objects[id]!.zone === 'graveyard' && s0.defs[s0.objects[id]!.defId]?.name === 'Test Red Card')!;
    return resolveAll(drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Shield', 'hand', 'p1') } as never), { targets: [card] }), { targets: [card] });
  };
  it('is automated', () => expect(automated(SHIELD)).toBe(true));
  it('prevents all damage the chosen red source (it shares red with the exiled red card) would deal this turn; another source still deals its damage', () => {
    const s0 = withShield();
    expect(s0.zones.exile.some((id) => chars(s0, id).name === 'Test Red Card')).toBe(true);
    const rz = bf(s0, 'Test Red Zapper');
    const gz = bf(s0, 'Test Green Zapper');
    let s = resolveAll(drive(act(s0, { type: 'activate', player: 'p1', source: bf(s0, 'Test Shield'), ability: 'p:0:1' } as never), { pick: [rz] }));
    s = resolveAll(drive(act(s, { type: 'activate', player: 'p1', source: rz, ability: 'p:0:0' } as never), { targets: ['p2'] }));
    expect(life(s, 'p2')).toBe(20); // prevented
    s = resolveAll(drive(act(s, { type: 'activate', player: 'p1', source: gz, ability: 'p:0:0' } as never), { targets: ['p2'] }));
    expect(life(s, 'p2')).toBe(19); // the green source was not the chosen one
  });
  it('NEGATIVE: a green source cannot be chosen (it shares no color with the red exiled card): only the red sources are offered', () => {
    const s0 = withShield();
    const s = untilChoice(act(s0, { type: 'activate', player: 'p1', source: bf(s0, 'Test Shield'), ability: 'p:0:1' } as never));
    const p = s.pending as unknown as { kind: string; options: ObjectId[] };
    expect(p.kind).toBe('chooseObjects');
    expect(names(s, p.options)).not.toContain('Test Green Zapper');
    expect(names(s, p.options)).toContain('Test Red Zapper');
  });
  it('NEGATIVE: with nothing exiled (the optional exile declined) no source shares a color with the exiled card: nothing can be chosen', () => {
    const s0 = game();
    const card0 = Object.keys(s0.objects).find((id) => s0.objects[id]!.zone === 'graveyard' && s0.defs[s0.objects[id]!.defId]?.name === 'Test Red Card')!;
    const s1 = resolveAll(drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Shield', 'hand', 'p1') } as never), { targets: [card0], yes: false }), { targets: [card0], yes: false });
    expect(s1.zones.exile.some((id) => chars(s1, id).name === 'Test Red Card')).toBe(false);
    const s = untilChoice(act(s1, { type: 'activate', player: 'p1', source: bf(s1, 'Test Shield'), ability: 'p:0:1' } as never));
    const p = s.pending as unknown as { kind: string; options?: ObjectId[] } | null;
    expect(p?.kind === 'chooseObjects' ? p.options!.length : 0).toBe(0);
    expect(s.zones.stack.length).toBe(0); // the ability resolved with no source to choose
  });
});
