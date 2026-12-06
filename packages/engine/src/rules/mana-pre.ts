/**
 * Mana abilities the automatic payer can't plan as units (CR 601.2g, 605.3a): a cost beyond {T}, {Q} and "Sacrifice ~" that no converter plan covers ("Put a
 * -0/-1 counter on ~", "Tap an untapped creature you control"), an instruction beside adding mana ("Each opponent gains 1 life"), a card in a hand or a
 * graveyard ("Exile this card from your hand: Add {R}"). A player may activate any of them while paying, so a payment counts them: each is activated on a copy
 * of the game, exactly as the engine activates it by hand (its costs, its choices, the triggered mana abilities it triggers), and the payment is checked
 * again against the mana that copy holds. `preActivation` finds a short sequence of such activations after which the payment can be made; the automatic
 * payment activates the same sequence for real (rules/pay.ts#payMana), so what is offered is what is paid.
 *
 * Every activation runs on a private clone (util/clone.ts#cloneState); nothing here changes the state it is given. Results are memoized per state
 * (rules/mana-probe.ts#memoFor).
 */
import type { ObjectId, PlayerId } from '../types/ids';
import { COLORS, type ManaType } from '../types/mana';
import type { GameState } from '../types/state';
import type { Decision, DecisionAnswer } from '../types/decisions';
import { Game } from '../core/game';
import { NeedDecision } from '../core/errors';
import { cloneState } from '../util/clone';
import { activatedAbilities, activatesFrom } from './abilities';
import { charsOfObject } from './characteristics';
import { activateManaAbility, manaAbilityDenial, readsCostPaid, restrictionOf, unitOptions } from './mana';
import { extraManaModes, manaSources, spendAllows, type SpendContext } from './sources';
import { inProbe, memoFor, onCopy, setCopyMemo } from './mana-probe';

/** One mana ability to activate, with the type asked for it (undefined: the ability decides, or makes one type only). */
export interface PreStep {
  objectId: ObjectId;
  key: string;
  color?: ManaType;
  /** The objects chosen for the ability's own cost parts on the copy, in the order asked: the payment chooses the same (rules/pay.ts#choosePicks). */
  picks?: ObjectId[][];
  /** The X announced for the ability's cost on the copy ("Remove X storage counters", "Tap X untapped tokens"): the payment announces the same. */
  x?: number;
  /** The types of mana chosen for it on the copy, in the order asked: the payment chooses the same. */
  colors?: ManaType[];
  /** A plain source activated before an ability that reads the unspent mana (`poolFirst`): no choice, no question; activated together on one copy. */
  plain?: true;
}

interface Candidate {
  objectId: ObjectId;
  key: string;
  colors: (ManaType | undefined)[];
  /** Activated first, each when it can be: the plain mana sources, before an ability whose mana is an amount of the unspent mana (`poolFirst`). */
  before?: PreStep[];
}

/** At most this many abilities are tried, and at most this many are activated before one payment. */
const MAX_CANDIDATES = 24;
const MAX_STEPS = 24;
/** Decisions answered inside one activation before it is given up. */
const MAX_ANSWERS = 6;

/** While `preActivation` searches: it does not search again from inside its own checks. */
let searching = 0;

/** True while `preActivation` searches. */
export const inPreSearch = (): boolean => searching > 0;

/** An answer the copy gives a decision asked while the ability is activated, or null (the activation is given up). */
function autoAnswer(s: GameState, player: PlayerId, d: Decision, color: ManaType | undefined, avoid: ReadonlySet<ObjectId>): DecisionAnswer | null {
  switch (d.kind) {
    case 'chooseColor': return { kind: 'chooseColor', color: color !== undefined && d.options.includes(color) ? color : d.options[0]! };
    case 'chooseNumber': return { kind: 'chooseNumber', n: d.max };
    case 'chooseOption': return d.options.some((o) => !o.disabled) ? { kind: 'chooseOption', ids: d.options.filter((o) => !o.disabled).slice(0, Math.max(1, d.min)).map((o) => o.id) } : null;
    case 'payCost': return { kind: 'payCost', auto: true };
    case 'chooseObjects': {
      if (d.limit !== undefined || d.typesAtLeast !== undefined || d.options.length < d.min) return null;
      // objects that make no mana are used first, so the payment keeps as much mana as it can; the object paid for and those the other parts use last
      const sources = new Set(manaSources(s, player).map((x) => x.objectId));
      const rank = (id: ObjectId): number => (avoid.has(id) ? 2 : sources.has(id) ? 1 : 0);
      const ordered = [...d.options].sort((a, b) => rank(a) - rank(b));
      return { kind: 'chooseObjects', ids: ordered.slice(0, d.min) };
    }
    default: return null;
  }
}

/** Activate one mana ability on a copy of `s`; the copy afterwards, or null when it can't be activated now. */
function activateOnCopy(s: GameState, player: PlayerId, step: PreStep, avoid: ReadonlySet<ObjectId>): Activated | null {
  const answers: DecisionAnswer[] = [];
  for (let i = 0; i <= MAX_ANSWERS; i++) {
    const g = new Game(cloneState(s), answers);
    const asked: { d: Decision | null } = { d: null };
    const done = onCopy(() => {
      try {
        activateManaAbility(g, player, step.objectId, step.key, step.color !== undefined ? { color: step.color } : {});
        return true;
      } catch (e) {
        if (e instanceof NeedDecision) asked.d = e.decision;
        return false;
      }
    });
    if (done) {
      const x = answers.find((a) => a.kind === 'chooseNumber');
      const colors = answers.flatMap((a) => (a.kind === 'chooseColor' ? [a.color as ManaType] : []));
      return { s: g.s, picks: answers.flatMap((a) => (a.kind === 'chooseObjects' ? [a.ids] : [])), ...(x?.kind === 'chooseNumber' ? { x: x.n } : {}), ...(colors.length > 0 ? { colors } : {}) };
    }
    if (asked.d === null) return null;
    const a = autoAnswer(s, player, asked.d, step.color, avoid);
    if (a === null) return null;
    answers.push(a);
  }
  return null;
}

type Activated = { s: GameState; picks: ObjectId[][]; x?: number; colors?: ManaType[] };

/**
 * The plain sources of `steps` (`poolFirst`: no choice, no question) activated in order on ONE copy of `s`, each that can be (one that can't is left out);
 * the copy afterwards and the steps activated, or null when one of them asked a question (then each is activated on its own copy, `activateMemo`).
 */
function plainChain(s: GameState, player: PlayerId, steps: readonly PreStep[], local: Map<string, unknown>): { s: GameState; done: PreStep[] } | null {
  const key = `chain|${player}|${steps.map((x) => `${x.objectId}:${x.key}`).join(',')}`;
  const memo = memoFor(s, local)!;
  if (memo.has(key)) return memo.get(key) as { s: GameState; done: PreStep[] } | null;
  const g = new Game(cloneState(s), []);
  const done: PreStep[] = [];
  const ok = onCopy(() => {
    for (const step of steps) {
      if (manaAbilityDenialFor(g.s, player, step) !== null) continue;
      try {
        activateManaAbility(g, player, step.objectId, step.key, {});
        done.push(step);
      } catch (e) {
        if (e instanceof NeedDecision) return false;
        throw e;
      }
    }
    return true;
  });
  const out = ok ? { s: g.s, done } : null;
  if (out) setCopyMemo(out.s, new Map());
  memo.set(key, out);
  return out;
}

/** Why the step's ability can't be activated now, or null. */
function manaAbilityDenialFor(s: GameState, player: PlayerId, step: PreStep): unknown {
  const o = s.objects[step.objectId];
  const info = o ? activatedAbilities(s, o).find((a) => a.key === step.key) : undefined;
  return !o || !info ? 'gone' : manaAbilityDenial(s, player, o, info);
}

function activateMemo(s: GameState, player: PlayerId, step: PreStep, avoid: ReadonlySet<ObjectId>, local: Map<string, unknown>): Activated | null {
  const key = `pre|${player}|${step.objectId}|${step.key}|${step.color ?? ''}|${[...avoid].sort().join(',')}`;
  const memo = memoFor(s, local)!;
  if (memo.has(key)) return memo.get(key) as Activated | null;
  const out = activateOnCopy(s, player, step, avoid);
  if (out) {
    // what the triggered mana abilities add (`probeActivation`) is read again only when a permanent entered or left: an activation that only paid its cost
    // (a card exiled from a hand, a counter, life) and added mana changes none of it
    const inherited = new Map<string, unknown>();
    const same = out.s.zones.battlefield.length === s.zones.battlefield.length && out.s.zones.battlefield.every((id, i) => id === s.zones.battlefield[i]);
    if (same) for (const [k, v] of memo) if (k.startsWith('probe|') || k === 'triggeredManaPossible') inherited.set(k, v);
    setCopyMemo(out.s, inherited);
  }
  memo.set(key, out);
  return out;
}

/**
 * The mana abilities of `player` the planner does not plan as units, usable now: abilities of permanents with a cost or an instruction the planner leaves to
 * the player (rules/sources.ts#extraManaModes `byHand`), and abilities of cards in the player's hand and graveyard that work there (the Spirit Guides). Not
 * those of `avoid` (the spell or ability being paid for, and the permanents another part of the cost uses).
 */
function candidates(s: GameState, player: PlayerId, avoid: ReadonlySet<ObjectId>, spend?: SpendContext, own?: ObjectId): Candidate[] {
  const out: Candidate[] = [];
  const after: Candidate[] = []; // the same abilities after the plain sources (`Candidate.before`): tried last, never in place of another candidate
  const colorsOf = (types: readonly ManaType[]): (ManaType | undefined)[] => (types.length > 1 ? [...types] : [undefined]);
  for (const b of extraManaModes(s, player, undefined, spend).byHand) {
    // "Activate only as a sorcery" never pays a cost: the spell or ability being paid for is on the stack (CR 601.2a, 602.5d)
    if ((avoid.has(b.objectId) && b.objectId !== own) || b.info.def.sorcerySpeed === true) continue;
    // an ability whose mana is known only once its cost is paid (Food Chain: "Add X mana of any one color, where X is 1 plus the exiled creature's mana
    // value", CR 106.1b) makes nothing known here: each color is tried
    const unknown = b.produces.length === 0 && readsCostPaid(b.info.def);
    out.push({ objectId: b.objectId, key: b.key, colors: unknown ? [...COLORS] : colorsOf(b.produces) });
    // CR 601.2g, 605.3a: mana abilities may be activated in any order while paying; an ability whose mana is an amount of the unspent mana ("Double the amount of
    // each type of unspent mana you have", Doubling Cube) makes the most after every other source has added its mana: tried that way too
    if (JSON.stringify(b.info.def.effect).includes('"unspentMana"')) {
      const before = poolFirst(s, player, avoid, b.objectId, spend);
      if (before.length > 0) after.push({ objectId: b.objectId, key: b.key, colors: unknown ? [...COLORS] : colorsOf(b.produces), before });
    }
  }
  for (const a of outsideManaAbilities(s, player, spend)) {
    if (avoid.has(a.objectId)) continue;
    out.push({ objectId: a.objectId, key: a.key, colors: colorsOf(a.produces) });
  }
  return [...out.slice(0, MAX_CANDIDATES), ...after.slice(0, Math.max(0, MAX_CANDIDATES - out.length))];
}

/**
 * The plain mana sources of `player` to activate before an ability that reads the unspent mana (`candidates`): one activation of each permanent planned as a source
 * (rules/sources.ts#manaSources) whose first mode adds mana of known types only, with no spending restriction, sacrifice or damage to its controller. Not those
 * of `avoid`, nor the ability's own source.
 */
function poolFirst(s: GameState, player: PlayerId, avoid: ReadonlySet<ObjectId>, self: ObjectId, spend?: SpendContext): PreStep[] {
  const out: PreStep[] = [];
  for (const src of manaSources(s, player, undefined, spend)) {
    const m = src.modes[0];
    if (avoid.has(src.objectId) || src.objectId === self || src.tapPain !== undefined || m === undefined) continue;
    if (m.sacrifices || m.pain === true || m.restriction !== undefined || m.oneType === true || !m.units.every((u) => u.length === 1)) continue;
    out.push({ objectId: src.objectId, key: m.key });
  }
  return out;
}

/**
 * The mana abilities of cards in `player`'s hand and graveyard that work there and can be activated now (CR 113.6m, 605.1a: "Exile this card from your hand:
 * Add {R}"), with the types they may add.
 */
export function outsideManaAbilities(s: GameState, player: PlayerId, spend?: SpendContext): { objectId: ObjectId; key: string; text: string; name: string; produces: ManaType[] }[] {
  const out: { objectId: ObjectId; key: string; text: string; name: string; produces: ManaType[] }[] = [];
  const allows = spendAllows(s, player, spend);
  for (const zone of ['hand', 'graveyard'] as const) {
    for (const id of s.zones[zone][player] ?? []) {
      const o = s.objects[id];
      if (!o || (allows.sourceOk && !allows.sourceOk(id))) continue; // a payment that takes mana only from some sources (CR 609.4)
      for (const info of activatedAbilities(s, o)) {
        if (!info.def.isMana || info.def.sorcerySpeed === true || info.def.instantSpeed === true || !activatesFrom(info.def, zone)) continue;
        if (manaAbilityDenial(s, player, o, info)) continue;
        const restriction = restrictionOf(info);
        if (restriction && !allows(restriction, id)) continue; // CR 106.6
        out.push({ objectId: id, key: info.key, text: info.def.text, name: charsOfObject(s, o).name, produces: [...new Set(unitOptions(info).flat())] });
      }
    }
  }
  return out;
}

/**
 * A sequence of mana abilities (`candidates`) whose activation, in order, lets `ok` pass on the state it leaves, or null. `ok(s)` is not true already (the
 * caller checked). Greedy: each round activates the first candidate that makes `ok` pass, or else one that can still be activated at all, asked for a color of
 * `want` (the colors the payment asks for) not asked for yet when it can be, and the sequence found is then shortened (a step whose removal keeps `ok` passing is left out), so no mana ability is activated that the payment does not need.
 * `own`: the permanent whose ability is being paid for. It stays in `avoid` (its cost parts take it last), but its own mana abilities are candidates (CR 601.2g,
 * 602.2b: Urza, Lord High Artificer's "Tap an untapped artifact you control: Add {U}" pays for its {5}); `ok` checks that it is still there and untapped when
 * the ability being paid for taps it.
 */
export function preActivation(s: GameState, player: PlayerId, avoid: ReadonlySet<ObjectId>, ok: (s: GameState) => boolean, spend?: SpendContext, want?: readonly ManaType[], own?: ObjectId): PreStep[] | null {
  if (searching > 0 || inProbe()) return null;
  const cands = candidates(s, player, avoid, spend, own);
  if (cands.length === 0) return null;
  const local = new Map<string, unknown>();
  searching++;
  try {
    const seq: PreStep[] = [];
    let cur = s;
    // the colors the payment asks for that no step has been asked for yet: when no single activation is enough, the next one is asked for such a color
    // (two Aether Hubs make {B} and {G} for {2}{B}{G}, not {W} twice)
    const left = [...(want ?? [])];
    const rank = (color: ManaType | undefined): number => (color === undefined ? 1 : left.includes(color) ? 0 : 2);
    // an ability may be activated again while it can be (Urza's "Tap an untapped artifact you control", an Altar): each round tries every one
    for (let round = 0; round < MAX_STEPS; round++) {
      let fallback: { step: PreStep; pre: PreStep[]; next: GameState } | null = null;
      for (let i = 0; i < cands.length; i++) {
        const c = cands[i]!;
        // the plain sources activated first (`Candidate.before`), each that can be: tried once, on the first round, as a way to pay at once (never a fallback
        // to build on: each later round would activate every source again)
        if (c.before !== undefined && round > 0) continue;
        let from = cur;
        let pre: PreStep[] = [];
        if (c.before !== undefined) {
          const chained = plainChain(cur, player, c.before, local);
          if (chained) ({ s: from, done: pre } = chained);
          else {
            for (const b of c.before) {
              const n = activateMemo(from, player, b, avoid, local);
              if (n) { from = n.s; pre.push(b); }
            }
          }
          if (pre.length === 0) continue;
          pre = pre.map((b) => ({ ...b, plain: true as const }));
        }
        for (const color of c.colors) {
          const step: PreStep = { objectId: c.objectId, key: c.key, ...(color !== undefined ? { color } : {}) };
          const next = activateMemo(from, player, step, avoid, local);
          if (!next) continue;
          if (ok(next.s)) return withPicks(s, player, shorten(s, player, [...seq, ...pre, step], ok, avoid, local), avoid, local);
          if (c.before === undefined && (fallback === null || rank(color) < rank(fallback.step.color))) fallback = { step, pre, next: next.s };
        }
      }
      if (!fallback) return null;
      seq.push(...fallback.pre, fallback.step);
      const used = fallback.step.color !== undefined ? left.indexOf(fallback.step.color) : -1;
      if (used >= 0) left.splice(used, 1);
      cur = fallback.next;
    }
    return null;
  } finally {
    searching--;
  }
}

/** The state after the steps, or null when one of them can't be activated. */
function runSteps(s: GameState, player: PlayerId, steps: readonly PreStep[], avoid: ReadonlySet<ObjectId>, local: Map<string, unknown>): GameState | null {
  let cur: GameState | null = s;
  // a run of plain sources (`PreStep.plain`) at the start is activated on one copy
  const lead = steps.findIndex((x) => x.plain !== true);
  const plain = lead < 0 ? steps : steps.slice(0, lead);
  if (plain.length > 1) {
    const chained = plainChain(s, player, plain, local);
    if (chained && chained.done.length === plain.length) {
      cur = chained.s;
      steps = steps.slice(plain.length);
    }
  }
  for (const step of steps) {
    cur = activateMemo(cur, player, step, avoid, local)?.s ?? null;
    if (!cur) return null;
  }
  return cur;
}

/** The steps with the objects their cost parts chose on the copies. */
function withPicks(s: GameState, player: PlayerId, steps: readonly PreStep[], avoid: ReadonlySet<ObjectId>, local: Map<string, unknown>): PreStep[] {
  const out: PreStep[] = [];
  let cur = s;
  for (const step of steps) {
    const a = activateMemo(cur, player, step, avoid, local)!;
    out.push(a.picks.length > 0 || a.x !== undefined || a.colors !== undefined ? { ...step, ...(a.picks.length > 0 ? { picks: a.picks } : {}), ...(a.x !== undefined ? { x: a.x } : {}), ...(a.colors !== undefined ? { colors: a.colors } : {}) } : step);
    cur = a.s;
  }
  return out;
}

function shorten(s: GameState, player: PlayerId, seq: PreStep[], ok: (s: GameState) => boolean, avoid: ReadonlySet<ObjectId>, local: Map<string, unknown>): PreStep[] {
  let out = seq;
  // a block of plain sources (`PreStep.plain`) only adds mana: the fewest of them, kept in order, that still let `ok` pass are found by halving (each try
  // activates the ability after them again); the other steps are then left out one by one, as below
  const first = out.findIndex((x) => x.plain === true);
  if (first >= 0) {
    let end = first;
    while (end < out.length && out[end]!.plain === true) end++;
    const keep = (k: number): PreStep[] => [...out.slice(0, first + k), ...out.slice(end)];
    let lo = 0; // `keep(lo)` may fail
    let hi = end - first; // `keep(hi)` passes
    const passes = (k: number): boolean => { const st = runSteps(s, player, keep(k), avoid, local); return st !== null && ok(st); };
    if (passes(0)) hi = 0;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (passes(mid)) hi = mid;
      else lo = mid;
    }
    out = keep(hi);
  }
  for (let i = 0; i < out.length && out.length > 1; i++) {
    if (out[i]!.plain === true) continue;
    const without = [...out.slice(0, i), ...out.slice(i + 1)];
    const end = runSteps(s, player, without, avoid, local);
    if (end && ok(end)) {
      out = without;
      i--;
    }
  }
  return out;
}

/**
 * CR 605.3a, 118.3: the names of the permanents that activating `steps` in order would sacrifice (one per permanent): the Food of Gilded Goose's "{T},
 * Sacrifice a Food: Add one mana of any color.", as well as a source that sacrifices itself. For the payment prompt, which says so before Auto pay is chosen.
 */
export function preSacrificed(s: GameState, player: PlayerId, steps: readonly PreStep[], avoid: ReadonlySet<ObjectId>): string[] {
  const after = runSteps(s, player, steps, avoid, new Map());
  if (after === null) return [];
  const left = new Set(after.zones.battlefield);
  const g = new Game(s, []);
  return s.zones.battlefield.filter((id) => !left.has(id)).map((id) => g.nameOf(id));
}
