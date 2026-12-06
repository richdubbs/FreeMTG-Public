/**
 * edh-e-99 (Commander group E, top-30,000 leftovers): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names
 * and wordings, design 6.10), in four-player games. Each test is named after the rule it checks, with its negative case. CR cites from memory; the
 * Comprehensive Rules of 2026-09-25 text was fetched and grepped for them: see the round's record.
 *
 *   CR 305.1, 111.1, 608.2c, 107.1   "Choose target opponent. If they control fewer lands than you, create a number of tokens equal to the difference." (Waking the Trolls)
 *   CR 601.2i, 500.1, 603.2, 700.4   "Whenever an opponent casts a spell during your turn and when ~ dies, ..." (Voice of Resurgence)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, createGame, getChars, legalActions, type CardDef, type GameConfig, type GameState, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[]; loyalty?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}), ...(opts.loyalty ? { loyalty: opts.loyalty } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const obj = (id: string): TargetChoice => ({ kind: 'object', id }) as TargetChoice;

interface Script { yes?: boolean[]; targets?: TargetChoice[][]; objects?: (string[] | ((options: string[], s: GameState) => string[]))[]; options?: (string[] | ((p: { min: number; max: number; options: { id: string }[] }) => string[]))[]; order?: ((ids: string[], s: GameState) => string[])[]; numbers?: number[] }
/** Answer the decisions that come up until someone has priority. */
function drive(s0: GameState, script: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 200 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'chooseObjects') { const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: typeof pick === 'function' ? pick(p.options, s) : pick ?? p.options.slice(0, p.min) }); }
    else if (p.kind === 'order') { const f = script.order?.shift(); const ids = p.items.map((i) => i.id); s = answer(s, { kind: 'order', ids: f ? f(ids, s) : ids }); }
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] });
    else if (p.kind === 'chooseOption') { const o = script.options?.shift(); s = answer(s, { kind: 'chooseOption', ids: typeof o === 'function' ? o(p) : o ?? p.options.slice(0, p.min).map((x) => x.id) }); }
    else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: script.numbers?.shift() ?? p.min });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
/** Everyone passes until the stack is empty again, answering what comes up. */
function settle(s0: GameState, script: Script = {}): GameState {
  let s = drive(s0, script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 60; guard++) s = drive(act(s, { type: 'pass', player: s.pending.player }), script);
  return s;
}

const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const onBattlefield = (s: GameState, p: PlayerId, defId: string): number => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && s.objects[id]!.controller === p).length;

// ---- Waking the Trolls: "Choose target opponent. If they control fewer lands than you, create a number of 2/2 white Knight creature tokens equal to the difference." ----

const TROLLS = card('Test Sleeper Call', 'Sorcery', 'Choose target opponent. If they control fewer lands than you, create a number of 2/2 white Knight creature tokens equal to the difference.');
const LAND = card('Test Plain Ground', 'Land', '');
const lands = (n: number): string[] => Array(n).fill('Test Plain Ground') as string[];

describe('CR 305.1, 111.1, 608.2c, 107.1 (Waking the Trolls): tokens equal to how many more lands you control than the chosen opponent', () => {
  const play = (mine: number, theirs: number, others = 0, choose: 'p2' | 'p3' = 'p2'): GameState => {
    const s0 = mpScenario({
      defs: [TROLLS, LAND],
      zones: { p1: { hand: ['Test Sleeper Call'], battlefield: lands(mine) }, p2: { battlefield: lands(theirs) }, p3: { battlefield: lands(others) } },
    });
    return settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Sleeper Call', 'hand', 'p1') }), { targets: [[{ kind: 'player', id: choose } as TargetChoice]] });
  };
  const knights = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && s.objects[id]!.defId.startsWith('token:')).length;
  it('is automated', () => expect(full(TROLLS)).toBe(true));
  it('with five lands against the chosen opponent\'s two, you create three tokens', () => expect(knights(play(5, 2))).toBe(3));
  it('negative: equal lands create none', () => expect(knights(play(4, 4))).toBe(0));
  it('negative: more lands for the chosen opponent create none (never a negative number, never tokens for them)', () => {
    const s = play(2, 6);
    expect(knights(s)).toBe(0);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.defId.startsWith('token:')).length).toBe(0);
  });
  it('multiplayer: only the chosen opponent counts (p3 has fewer lands, p2 more: choosing p2 creates none, choosing p3 creates the difference with p3)', () => {
    expect(knights(play(4, 6, 1, 'p2'))).toBe(0);
    expect(knights(play(4, 6, 1, 'p3'))).toBe(3);
  });
});

// ---- Voice of Resurgence: "Whenever an opponent casts a spell during your turn and when ~ dies, you gain 2 life." ----

const VOICE_A = card('Test Echo Warden', 'Creature — Spirit', 'Whenever an opponent casts a spell during your turn and when ~ dies, you gain 2 life.', { pt: ['1', '1'] });
const VOICE_B = card('Test Echo Keeper', 'Creature — Spirit', 'Whenever an opponent casts a spell during your turn and when ~ dies, you gain 2 life.', { pt: ['1', '1'] });
const PING = card('Test Quick Gain', 'Instant', 'You gain 1 life.');
const SLAY = card('Test Quick Slay', 'Instant', 'Destroy target creature.');

describe('CR 601.2i, 500.1, 603.2, 700.4 (Voice of Resurgence): the cast event is gated by your turn, the death event is not', () => {
  const setup = (): GameState => mpScenario({
    defs: [VOICE_A, VOICE_B, PING, SLAY],
    zones: { p1: { battlefield: ['Test Echo Warden'], hand: ['Test Quick Gain'] }, p2: { battlefield: ['Test Echo Keeper'], hand: ['Test Quick Gain', 'Test Quick Slay'] } },
  });
  it('is automated', () => { expect(full(VOICE_A)).toBe(true); });
  it('an opponent casting a spell during your turn triggers it: p2 casts on p1\'s turn, p1 gains 2 (and p2\'s own creature, whose turn it is not, does not trigger for p1\'s spell)', () => {
    const s0 = setup();
    // p1 casts Test Quick Gain and holds priority; p2 responds with its own Test Quick Gain
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Quick Gain', 'hand', 'p1') });
    s = drive(s);
    s = act(s, { type: 'pass', player: 'p1' });
    s = drive(s);
    expect(s.pending?.kind === 'priority' && s.pending.player).toBe('p2');
    s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Quick Gain', 'hand', 'p2') });
    s = settle(s, {});
    // p1: +1 (its spell) +2 (the trigger); p2: +1 (its spell) and nothing from Test Echo Keeper (p1's spell was cast on p1's turn, not p2's)
    expect(lifeOf(s, 'p1')).toBe(20 + 1 + 2);
    expect(lifeOf(s, 'p2')).toBe(20 + 1);
  });
  it('negative: casting a spell yourself during your own turn does not trigger it', () => {
    const s0 = setup();
    const s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Quick Gain', 'hand', 'p1') }), {});
    expect(lifeOf(s, 'p1')).toBe(20 + 1);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('its death triggers on any turn: p1 destroys p2\'s creature on p1\'s own turn, so p2 (whose turn it is not) gains 2', () => {
    const s0 = mpScenario({
      defs: [VOICE_A, VOICE_B, SLAY],
      zones: { p1: { battlefield: ['Test Echo Warden'], hand: ['Test Quick Slay'] }, p2: { battlefield: ['Test Echo Keeper'] } },
    });
    const victim = s0.zones.battlefield.find((id) => s0.objects[id]!.defId === 'Test Echo Keeper')!;
    const s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Quick Slay', 'hand', 'p1') }), { targets: [[obj(victim)]] });
    expect(s.zones.battlefield.includes(victim)).toBe(false);
    expect(lifeOf(s, 'p2')).toBe(20 + 2);
    expect(lifeOf(s, 'p1')).toBe(20 + 0);
    void onBattlefield;
  });
});
