/**
 * R1 (M6-7a), M6-7: attack and block requirements (CR 508.1d, 509.1c) and the legality of a whole declaration.
 *
 * CR 508.1d / 509.1c: a declaration that obeys every restriction (CR 508.1c, 509.1b: rules/combat-rules.ts) is legal only if the number of requirements it
 * obeys equals the maximum number that any declaration obeying every restriction could obey. Requirements that could be obeyed only by paying a cost do not
 * count (CR 508.1d, 509.1c-d). The engine models no cost to attack or block and only some restrictions, but manual cards impose both (Ghostly Prison,
 * Silent Arbiter, Ironclaw Orcs): while manual text that mentions attacking or blocking is in play (rules/requirements-manual.ts), or a requirement the
 * engine can't evaluate applies (it counts toward the maximum too), the maximum is not known and nothing is enforced (below).
 *
 * The maximum is found by an exact search (design m6 3.9, D13) over the creatures that matter, with a node budget. Greedy is wrong as soon as a restriction
 * ties creatures together (CR 509.1c example: a creature that "blocks if able" and a creature with no abilities facing a menace attacker must BOTH block).
 *   - Attacks: the restrictions of this build are all about one creature at a time (rules/combat-rules.ts#attackOptions; "can't attack alone" and "no more
 *     than N creatures can attack" have no model and stay manual), so a creature without a requirement never changes how many can be obeyed: the search
 *     runs over the creatures with requirements, each attacking something or not.
 *   - Blocks: a block of one pair is legal by itself or not (rules/combat-rules.ts#blockCandidates), and a set of blockers of one attacker is legal or not
 *     (menace, `hookpoints.blockSetValid`). The search runs over the creatures with a block requirement, the creatures that could block an attacker that
 *     must be blocked, and the creatures that could join a block those make (menace); every other creature does not block (an attacker no creature blocks
 *     is never illegal), so the maximum is exact.
 * Unchecked (manual text, a requirement it can't evaluate, or over budget): the decision still lists the requirements and, within budget, a declaration
 * that obeys the most of them as hints, plus `uncheckedNotes` saying why, before the choice; the declaration is accepted (never a wrong rejection) and the
 * caller logs a manual line and leaves a reminder chip (design m6 3.9, 9.1 #7: never a silent pass).
 *
 * `beBlocked` without `other` means "blocked by at least one creature if able" (Gaea's Protector, CR 509.1c). Lure's "All creatures able to block
 * enchanted creature do so." is NOT that shape: it is one `block` requirement per able creature with `other` naming the lured creature
 * (`feature:require.other.block`, M6-7).
 *
 * M6-7: the other-creature forms (`RestrictionDef.other`, statics/requirements.ts) carry the objects they name as `among`: what the creature must attack
 * (a planeswalker or a battle), the attacker it must block (Hunt Down, Lure, Prized Unicorn), the creatures that must block it (`beBlocked`, "must be
 * blocked by a Dalek if able": obeyed by one blocker among them). A requirement none of whose `among` the creature could be paired with is not listed and
 * not counted (CR 508.1d, 509.1c: only requirements that can be obeyed count). The search gives each creature ONE choice; a creature that can block more
 * than one attacker (`maxBlocks` > 1, CR 509.1a) among the creatures that matter is beyond it, so that declaration is not checked (an `unenforced` note,
 * never a wrong rejection and never a silent pass).
 *
 * The rejecting checks are pure: rules/combat-rules.ts#attackDenial/blocksDenial for the restrictions (CR 508.1c, 509.1b) and `requirementsDenial` here
 * for the requirements (CR 508.1d, 509.1c), on the plan of the same state (R1 INTERFACE CHANGE of design m6 3.9, which named only the first two).
 */
import type { CombatRequirement, DeclareAttackersDecision, DeclareBlockersDecision } from '../types/decisions';
import type { ObjectId, PlayerId } from '../types/ids';
import type { GameState } from '../types/state';
import { requirementHits, type RequirementHit } from '../statics/requirements';
import { attackTaxes, blockTaxes } from '../statics/combat-tax';
import { cantActAlone, cantActUnlessAlso, declarationLimits, onlyAttacksAlone, type DeclarationLimit } from '../statics/hooks';
import { holdStill } from '../statics/stable-scope';
import { charsOfObject } from './characteristics';
import { attackCandidates, attackersOf, blockCandidates } from './combat-rules';
import { deny, type Denial } from './denial';
import { gameOf, hookpoints } from './hookpoints';
import { manualCombatTexts, type ManualCombatText } from './requirements-manual';

export interface Attack {
  attacker: ObjectId;
  defender: PlayerId | ObjectId;
}
export interface Block {
  blocker: ObjectId;
  attacker: ObjectId;
}

/** Design m6 3.9: the node budget of the search. */
export const REQUIREMENT_SEARCH_BUDGET = 100_000;

/** A requirement the engine can't check (statics/requirements.ts `unenforced`): logged for the players, never enforced. */
export interface UnenforcedRequirement {
  sourceName: string;
  text: string;
  why: string;
}

/** What a declare decision carries about requirements, and what its answer is checked against. */
export interface DeclarationPlan<A> {
  /** The requirements that apply and could be obeyed by some declaration (CR 508.1d: "the maximum possible number"). */
  requirements: CombatRequirement[];
  /** How many of them a legal declaration obeys; null when the engine can't know (`unenforced`, `manual`, `overBudget`): nothing is enforced. */
  mustObey: number | null;
  /** A declaration that obeys the most requirements the engine sees without breaking a restriction it models (only a hint when `mustObey` is null); null over budget. */
  obeying: A[] | null;
  /** Requirements that apply but that the engine can't evaluate: they count toward the maximum (CR 508.1d), so none is enforced. */
  unenforced: UnenforcedRequirement[];
  /** Manual text that may restrict or put a cost on the declaration (CR 508.1d, 509.1c); looked for only when a requirement applies. */
  manual: ManualCombatText[];
  overBudget: boolean;
}

/** The plan from the requirements and what the search found (null: over budget). Enforced only when the engine sees everything that counts. */
function planOf<A>(requirements: CombatRequirement[], unenforced: UnenforcedRequirement[], manual: ManualCombatText[], found: { best: number; obeying: A[] } | null): DeclarationPlan<A> {
  const checked = found !== null && unenforced.length === 0 && manual.length === 0;
  return { requirements, mustObey: checked ? found.best : null, obeying: found ? found.obeying : null, unenforced, manual, overBudget: found === null };
}

// ---- The search -------------------------------------------------------------------------------------------------------------------------------------------

/** One requirement of a search problem: the variables it reads and whether an assignment of them obeys it. */
export interface SearchRequirement {
  vars: readonly number[];
  obeyed(a: readonly (string | null)[]): boolean;
}

/**
 * A maximization problem: each variable (a creature) takes one of its choices (what it attacks or blocks, `null` = nothing). `checkAfter(i, a)` is called
 * once variable `i` is set (variables 0..i are set) and returns false when a restriction decided by those variables is broken.
 */
export interface SearchProblem {
  choices: readonly (readonly (string | null)[])[];
  requirements: readonly SearchRequirement[];
  checkAfter?: (i: number, a: readonly (string | null)[]) => boolean;
  budget?: number;
}

export interface SearchResult {
  /** The maximum number of requirements obeyed by an assignment that passes every check. */
  best: number;
  witness: (string | null)[];
  nodes: number;
}

class OverBudget extends Error {}

/**
 * CR 508.1d, 509.1c: the maximum number of requirements obeyed by an assignment that breaks no restriction, by depth-first branch and bound (an exact
 * search: a branch is cut only when even obeying every undecided requirement could not beat the best found). Null when the budget runs out.
 */
export function maximize(p: SearchProblem): SearchResult | null {
  const n = p.choices.length;
  const budget = p.budget ?? REQUIREMENT_SEARCH_BUDGET;
  const total = p.requirements.length;
  // A requirement is decided once its last variable is set.
  const decidedAt: SearchRequirement[][] = Array.from({ length: n + 1 }, () => []);
  for (const r of p.requirements) decidedAt[r.vars.length === 0 ? 0 : Math.max(...r.vars) + 1]!.push(r);
  const a: (string | null)[] = new Array<string | null>(n).fill(null);
  let best = -1;
  let witness: (string | null)[] | null = null;
  let nodes = 0;
  const obeyedAt = (k: number): number => decidedAt[k]!.reduce((x, r) => x + (r.obeyed(a) ? 1 : 0), 0);
  const dfs = (i: number, obeyed: number, undecided: number): void => {
    if (obeyed + undecided <= best) return; // bound: this branch can't beat the best found
    if (i === n) {
      best = obeyed;
      witness = a.slice();
      return;
    }
    for (const c of p.choices[i]!) {
      if (++nodes > budget) throw new OverBudget();
      a[i] = c;
      if (p.checkAfter && !p.checkAfter(i, a)) continue;
      dfs(i + 1, obeyed + obeyedAt(i + 1), undecided - decidedAt[i + 1]!.length);
      if (best === total) return; // nothing can do better
    }
    a[i] = null;
  };
  try {
    dfs(0, obeyedAt(0), total - decidedAt[0]!.length);
  } catch (e) {
    if (e instanceof OverBudget) return null;
    throw e;
  }
  return witness ? { best, witness, nodes } : { best: 0, witness: new Array<string | null>(n).fill(null), nodes };
}

// ---- Requirements as decision data ---------------------------------------------------------------------------------------------------------------------

const PHRASE: Record<CombatRequirement['kind'], string> = { attack: 'attacks if able', block: 'blocks if able', beBlocked: 'must be blocked if able' };

function nameOf(s: GameState, id: ObjectId): string {
  const o = s.objects[id];
  return o ? charsOfObject(s, o).name || 'a face-down creature' : id;
}

/** The ability's text with its source's name for "~" (CR 201.5), or a description of a resolved effect. */
const textOf = (s: GameState, h: RequirementHit): string => (h.text ? h.text.replace(/~/g, h.sourceName) : `${nameOf(s, h.subject)} ${phraseOf(s, h)} (an effect of ${h.sourceName}).`);

/**
 * CR 508.1d: "attacks a player other than Alice if able": an attack requirement whose `among` is players only names the players in the game it leaves out (other
 * than the creature's controller); any other requirement reads as its kind does.
 */
function phraseOf(s: GameState, h: RequirementHit): string {
  if (h.action !== 'attack' || h.among === undefined || h.among.length === 0) return PHRASE[h.action];
  const list = (ns: string[], and: string): string => (ns.length === 1 ? ns[0]! : `${ns.slice(0, -1).join(', ')} ${and} ${ns[ns.length - 1]}`);
  // "attack Gideon Jura if able": a requirement to attack a planeswalker or battle names what must be attacked
  if (h.among.some((id) => !s.players.some((p) => p.id === id))) {
    return `attacks ${list(h.among.map((id) => s.players.find((p) => p.id === id)?.name ?? nameOf(s, id)), 'or')} if able`;
  }
  const controller = s.objects[h.subject]?.controller;
  const left = s.players.filter((p) => !p.hasLost && p.id !== controller && !h.among!.includes(p.id));
  if (left.length === 0) return PHRASE[h.action];
  // "attack you if able" (Taunt) names the players it may attack; "attack a player other than you" (Kardur) the fewer players it may not
  const allowed = s.players.filter((p) => h.among!.includes(p.id)).map((p) => p.name);
  if (allowed.length <= left.length) return `attacks ${list(allowed, 'or')} if able`;
  return `attacks a player other than ${list(left.map((p) => p.name), 'and')} if able`;
}

function toRequirement(s: GameState, h: RequirementHit): CombatRequirement {
  const kind = h.action;
  const text = textOf(s, h);
  return { id: `req:${kind}:${h.key}`, creature: h.subject, kind, ...(h.among ? { among: [...h.among] } : {}), ...(h.min !== undefined ? { min: h.min } : {}), ...(h.group ? { group: [...h.group] } : {}), ...(h.allIfAny ? { allIfAny: true as const } : {}), ...(h.exactly !== undefined ? { exactly: h.exactly } : {}), sourceName: h.sourceName, text };
}

function split(s: GameState, hits: RequirementHit[]): { enforced: RequirementHit[]; unenforced: UnenforcedRequirement[] } {
  const unenforced = hits.filter((h) => h.unenforced !== undefined).map((h) => ({ sourceName: h.sourceName, text: textOf(s, h), why: h.unenforced! }));
  return { enforced: hits.filter((h) => h.unenforced === undefined), unenforced };
}

/** Is the requirement obeyed by this declaration? `beBlocked`: by at least one blocker, one of `among` when set (CR 509.1c; Lure is not this shape). */
export function isObeyed(r: CombatRequirement, d: { attacks?: readonly Attack[]; blocks?: readonly Block[] }): boolean {
  const among = r.among;
  switch (r.kind) {
    // edh-d-75 (CR 508.1d; Seeker of Slaanesh): a group requirement is obeyed by any creature of the group
    // edh-d-88 (CR 508.1d; War's Toll): "if one of them attacks, all attack": obeyed when it attacks or none of the group does (the requirement does not apply)
    case 'attack': if (r.allIfAny && r.group) { const grp = r.group; const xs = d.attacks ?? []; return xs.some((x) => x.attacker === r.creature) || !xs.some((x) => grp.includes(x.attacker)); }
      return (d.attacks ?? []).some((x) => (r.group ? r.group.includes(x.attacker) : x.attacker === r.creature) && (!among || among.includes(x.defender)));
    case 'block': return (d.blocks ?? []).some((x) => x.blocker === r.creature && (!among || among.includes(x.attacker)));
    // edh-d-38 (CR 509.1c; Gorm the Great): "must be blocked by two or more creatures if able" is obeyed by that many blockers
    case 'beBlocked': {
      const n = (d.blocks ?? []).filter((x) => x.attacker === r.creature && (!among || among.includes(x.blocker))).length;
      return r.exactly !== undefined ? n === r.exactly : n >= (r.min ?? 1); // edh-d-75 (CR 509.1c; Nacatl War-Pride): exactly that many
    }
  }
}

// ---- Attacks (CR 508.1d) ------------------------------------------------------------------------------------------------------------------------------------

/** CR 508.1d: the attack requirements of the active player's creatures that can attack, and the maximum a legal declaration obeys. */
export function attackPlan(s: GameState, candidates: DeclareAttackersDecision['candidates']): DeclarationPlan<Attack> {
  return holdStill(s, () => attackPlanIn(s, candidates));
}

/**
 * CR 508.1d, 508.1h, 509.1c-d: a requirement that could be obeyed only by paying a cost does not count, so the search leaves out each attack or block that has
 * a cost (statics/combat-tax.ts). `known` is false when the cost of one of them can't be judged: the requirements are then not checked.
 */
function freePairs<P>(pairs: readonly P[], taxes: (p: P) => { cost: unknown }[]): { free: (p: P) => boolean; known: boolean } {
  const taxed = new Set<P>();
  let known = true;
  for (const p of pairs) {
    const t = taxes(p);
    if (t.length > 0) taxed.add(p);
    if (t.some((x) => x.cost === null)) known = false;
  }
  return { free: (p) => !taxed.has(p), known };
}

/**
 * The manual texts that still keep the requirements unchecked: a tax the search accounts for (`freePairs`), a declaration limit it obeys (`limitsKnown`) and
 * "can't attack (block) unless a creature with greater power also attacks (blocks)" (obeyed by the search as the declaration is judged) are not among them.
 */
const stillManual = (manual: ManualCombatText[], taxesKnown: boolean, limitsKnown: boolean): ManualCombatText[] =>
  manual.filter((m) => (m.tax !== true || !taxesKnown) && (m.limit !== true || !limitsKnown) && m.unlessAlso !== true && m.soloOnly !== true);

/**
 * CR 508.1c-d, 509.1b-c: the declaration limits ("No more than one creature can attack each combat", "No more than two creatures can attack you each combat",
 * "No more than one creature can block each combat") as restrictions of the search. Null when one of them can't be judged for a pair of this declaration
 * (then it stays manual and the requirements are not checked). `already` counts the blockers other defending players declared this combat (CR 509.1b).
 */
function searchLimits(limits: DeclarationLimit[], pairs: readonly { creature: ObjectId; defender: PlayerId | ObjectId | null }[], already: (l: DeclarationLimit) => number): { room: number; counts: (creature: ObjectId, defender: PlayerId | ObjectId | null) => boolean }[] | null {
  const out: { room: number; counts: (creature: ObjectId, defender: PlayerId | ObjectId | null) => boolean }[] = [];
  for (const l of limits) {
    const memo = new Map<string, boolean>();
    for (const p of pairs) {
      const c = l.counts(p.creature, p.defender);
      if (c === undefined) return null;
      memo.set(`${p.creature}>${p.defender}`, c);
    }
    out.push({ room: l.max - already(l), counts: (creature, defender) => memo.get(`${creature}>${defender}`) ?? false });
  }
  return out;
}

function attackPlanIn(s: GameState, candidates0: DeclareAttackersDecision['candidates']): DeclarationPlan<Attack> {
  const isPlayer = (d: PlayerId | ObjectId): boolean => s.players.some((p) => p.id === d);
  // CR 508.1d, 508.1h: only the attacks without a cost are what a requirement can be obeyed by (an attack that has a cost is still legal, but not required)
  const pairKey = (a: ObjectId, d: PlayerId | ObjectId): string => `${a}>${d}`;
  const keys = candidates0.flatMap((c) => c.defenders.map((d) => ({ k: pairKey(c.id, d), attacker: c.id, defender: d })));
  const taxes = freePairs(keys, (p) => attackTaxes(s, [{ attacker: p.attacker, defender: p.defender }]));
  const freeSet = new Set(keys.filter((p) => taxes.free(p)).map((p) => p.k));
  const candidates = candidates0.map((c) => ({ ...c, defenders: c.defenders.filter((d) => freeSet.has(pairKey(c.id, d))) }));
  const objectDefenders = [...new Set(candidates.flatMap((c) => c.defenders).filter((d) => !isPlayer(d)))]; // what `other` can name (M6-7)
  const { enforced, unenforced } = split(s, requirementHits(s, 'attack', candidates.map((c) => c.id), objectDefenders));
  // CR 508.1d: a requirement to attack one of `among` that this creature can't attack can't be obeyed: not counted
  const canObey = (h: RequirementHit): boolean => (h.group ?? [h.subject]).some((id) => candidates.find((c) => c.id === id)!.defenders.some((d) => !h.among || h.among.includes(d))); // (and a creature with no attack free of cost obeys nothing)
  const requirements = enforced.filter(canObey).map((h) => toRequirement(s, h));
  if (requirements.length === 0) return planOf<Attack>(requirements, unenforced, [], { best: 0, obeying: [] });
  // CR 508.1c-d: the limits on the number of attackers are restrictions the declaration obeys, so the search obeys them too (when it can judge them)
  const limitList = declarationLimits(s, 'attack');
  const limits = limitList.length === 0 ? [] : searchLimits(limitList, candidates0.flatMap((c) => c.defenders.map((d) => ({ creature: c.id, defender: d }))), () => 0);
  const manual = stillManual(manualCombatTexts(s, 'attack'), taxes.known, limits !== null);
  const required = [...new Set(requirements.flatMap((r) => r.group ?? [r.creature]))]; // edh-d-75: and every creature of a group requirement
  // CR 508.1c, 506.5 (Okk): a creature that "can't attack unless a creature with greater power also attacks" needs a partner, which may have no requirement; and with a
  // limit a creature outside the search must not be assumed to join an attack. Then every creature that can attack for free is in the search, trying "no attack" first.
  const needsPartner = new Set(candidates.filter((c) => cantActUnlessAlso(s, 'attack', c.id, []) !== null).map((c) => c.id));
  const widen = (limits !== null && limits.length > 0) || required.some((id) => needsPartner.has(id));
  // the possible partners of a required creature come first and try to attack first (a legal maximum is then found at once); the other extras try "no attack" first
  const partnerOf = (o: ObjectId): boolean => required.some((id) => id !== o && needsPartner.has(id) && cantActUnlessAlso(s, 'attack', id, [o], true) === null);
  const extras0 = widen ? candidates.filter((c) => !required.includes(c.id) && c.defenders.length > 0).map((c) => c.id) : [];
  const partners = new Set(extras0.filter(partnerOf));
  const extras = [...extras0.filter((id) => partners.has(id)), ...extras0.filter((id) => !partners.has(id))];
  const creatures = [...required, ...extras];
  const index = new Map(creatures.map((id, i) => [id, i]));
  // the defenders that differ for a limit (Crawlspace counts only the attacks on its controller)
  const distinct = (id: ObjectId, defenders: (PlayerId | ObjectId)[]): (PlayerId | ObjectId)[] => {
    if (!limits || limits.length === 0) return defenders.slice(0, 1);
    const seen = new Set<string>();
    return defenders.filter((d) => { const k = limits.map((l) => l.counts(id, d)).join(); if (seen.has(k)) return false; seen.add(k); return true; });
  };
  // Without `among` any defender obeys, so one choice stands for all of them (one per kind of defender a limit tells apart); with `among` every defender is a choice.
  // a creature that needs a partner and has none among the creatures that can attack for free never attacks (the search does not try it)
  const lonely = new Set([...needsPartner].filter((id) => !candidates.some((o) => o.id !== id && o.defenders.length > 0 && cantActUnlessAlso(s, 'attack', id, [o.id], true) === null)));
  const choices = creatures.map((id, i) => {
    const defenders = candidates.find((c) => c.id === id)!.defenders;
    if (lonely.has(id)) return [null];
    if (i >= required.length) return partners.has(id) ? [...distinct(id, defenders), null] : [null, ...distinct(id, defenders)];
    const anyAmong = requirements.some((r) => (r.group ? r.group.includes(id) : r.creature === id) && r.among);
    return [...(anyAmong ? defenders : distinct(id, defenders)), null];
  });
  // CR 508.1c, 506.5: "can't attack alone" is a restriction the declaration obeys: a lone attacker with it is legal only if a creature outside the search, free
  // of its own restrictions and costs, can attack with it (that creature is added to the example)
  const alone = new Set(creatures.filter((id) => cantActAlone(s, 'attack', id) !== null));
  const joiner = alone.size === 0 ? undefined : candidates.map((c) => ({ id: c.id, to: c.defenders.find((d) => attackTaxes(s, [{ attacker: c.id, defender: d }]).length === 0) }))
    .find((c) => !index.has(c.id) && c.to !== undefined && onlyAttacksAlone(s, c.id) === null && cantActUnlessAlso(s, 'attack', c.id, []) === null);
  const aloneOk = (a: readonly (string | null)[]): boolean => {
    if (alone.size === 0 || joiner) return true;
    const on = creatures.filter((_, i) => a[i] !== null);
    return on.length !== 1 || !alone.has(on[0]!);
  };
  // CR 508.1c: no limit counts more attackers than it allows (checked as each creature is decided)
  const limitsOk = (i: number, a: readonly (string | null)[]): boolean =>
    !limits || limits.every((l) => creatures.filter((id, j) => j <= i && a[j] !== null && l.counts(id, a[j]!)).length <= l.room);
  // CR 508.1c, 506.5: each attacker that needs a partner has one among the attackers
  const alsoMemo = new Map<string, boolean>();
  const alsoOk = (a: readonly (string | null)[]): boolean => {
    const on = creatures.filter((_, j) => a[j] !== null);
    return on.every((id) => {
      if (!needsPartner.has(id)) return true;
      const k = `${id}|${on.join(',')}`;
      let v = alsoMemo.get(k);
      if (v === undefined) alsoMemo.set(k, (v = cantActUnlessAlso(s, 'attack', id, on) === null));
      return v;
    });
  };
  // CR 508.1c, 506.5 (Errantry): a creature that "can only attack alone" attacks only as the one attacker (an attacker outside the search never joins the example)
  const solo = new Set(creatures.filter((id) => onlyAttacksAlone(s, id) !== null));
  const soloOk = (i: number, a: readonly (string | null)[]): boolean => {
    if (solo.size === 0) return true;
    const on = creatures.filter((_, j) => j <= i && a[j] !== null);
    return on.length <= 1 || !on.some((id) => solo.has(id));
  };
  const restricted = alone.size > 0 || widen || solo.size > 0;
  const result = maximize({
    choices,
    ...(restricted ? { checkAfter: (i: number, a: readonly (string | null)[]) => limitsOk(i, a) && soloOk(i, a) && (i < creatures.length - 1 || (aloneOk(a) && alsoOk(a))) } : {}),
    requirements: requirements.map((r) => {
      if (r.group && r.allIfAny) {
        // edh-d-88 (CR 508.1d; War's Toll): the creature attacks, or no creature of its group does (the condition is false, so it does not apply)
        const v = index.get(r.creature)!;
        const vs = r.group.map((id) => index.get(id)!);
        return { vars: vs, obeyed: (a) => a[v] !== null || vs.every((x) => a[x] === null) };
      }
      if (r.group) {
        // edh-d-75 (CR 508.1d): one requirement for the whole group, obeyed by any member that attacks (one of `among` when it has them)
        const vs = r.group.map((id) => index.get(id)!);
        return { vars: vs, obeyed: (a) => vs.some((v) => a[v] !== null && (!r.among || r.among.includes(a[v]!))) };
      }
      const v = index.get(r.creature)!;
      return { vars: [v], obeyed: (a) => a[v] !== null && (!r.among || r.among.includes(a[v]!)) };
    }),
  });
  if (!result) return planOf<Attack>(requirements, unenforced, manual, null);
  // edh-d-75: a smaller example (a group requirement is obeyed by one attacker, not by every creature the search tried first): an attacker the count does not need is left out
  const w = result.witness;
  const asAttacks = (a: readonly (string | null)[]): Attack[] => creatures.flatMap((id, i) => (a[i] === null ? [] : [{ attacker: id, defender: a[i]! }]));
  if (requirements.some((r) => r.group) || widen) {
    for (let i = creatures.length - 1; i >= 0; i--) {
      const was = w[i]!;
      if (was === null) continue;
      w[i] = null;
      if (requirements.filter((r) => isObeyed(r, { attacks: asAttacks(w) })).length < result.best || !aloneOk(w) || !alsoOk(w)) w[i] = was;
    }
  }
  const obeying = asAttacks(w);
  if (joiner && obeying.length === 1 && alone.has(obeying[0]!.attacker) && !solo.has(obeying[0]!.attacker)) obeying.push({ attacker: joiner.id, defender: joiner.to! });
  return planOf(requirements, unenforced, manual, { best: result.best, obeying });
}

// ---- Blocks (CR 509.1c) -------------------------------------------------------------------------------------------------------------------------------------

/** CR 509.1c: the block requirements that apply to this defending player's declaration, and the maximum a legal declaration obeys. */
export function blockPlan(s: GameState, attackers: readonly ObjectId[], candidates: DeclareBlockersDecision['candidates']): DeclarationPlan<Block> {
  return holdStill(s, () => blockPlanIn(s, attackers, candidates));
}

function blockPlanIn(s: GameState, attackers: readonly ObjectId[], candidates0: DeclareBlockersDecision['candidates']): DeclarationPlan<Block> {
  // CR 509.1c-d: only the blocks without a cost are what a requirement can be obeyed by (a block that has a cost is still legal, but not required)
  const pairs = candidates0.flatMap((c) => c.attackers.map((a) => ({ blocker: c.id, attacker: a })));
  const taxes = freePairs(pairs, (p) => blockTaxes(s, [p]));
  const freeOf = new Map<ObjectId, ObjectId[]>();
  for (const p of pairs) if (taxes.free(p)) freeOf.set(p.blocker, [...(freeOf.get(p.blocker) ?? []), p.attacker]);
  const candidates = candidates0.map((c) => ({ ...c, attackers: freeOf.get(c.id) ?? [] }));
  const blockable = attackers.filter((a) => candidates.some((c) => c.attackers.includes(a))); // CR 509.1c: only requirements that could be obeyed count
  const blockHits = split(s, requirementHits(s, 'block', candidates.map((c) => c.id), blockable));
  const beHits = split(s, requirementHits(s, 'beBlocked', blockable, candidates.map((c) => c.id)));
  // CR 509.1c: a requirement no pairing of this declaration could obey is not counted (M6-7: the attacker it must block, the creatures it must be blocked by)
  const canAttackers = (id: ObjectId): ObjectId[] => candidates.find((c) => c.id === id)?.attackers ?? [];
  const canObey = (h: RequirementHit): boolean =>
    h.action === 'block' ? canAttackers(h.subject).some((a) => !h.among || h.among.includes(a))
      : candidates.filter((c) => c.attackers.includes(h.subject) && (!h.among || h.among.includes(c.id))).length >= (h.exactly ?? h.min ?? 1); // edh-d-38: and enough creatures could block it (edh-d-75: exactly N: at least N could)
  const requirements = [...blockHits.enforced, ...beHits.enforced].filter(canObey).map((h) => toRequirement(s, h));
  const unenforced = [...blockHits.unenforced, ...beHits.unenforced];
  if (requirements.length === 0) return planOf<Block>(requirements, unenforced, [], { best: 0, obeying: [] });
  // CR 509.1b-c: the limits on the number of blockers are restrictions the declaration obeys, so the search obeys them too (when it can judge them); the creatures
  // other defending players already declared as blockers this combat count (as the declaration is judged, core/combat.ts)
  const blockingNow = (s.combat?.blockers ?? []).map((b) => b.id);
  const dp = candidates0[0] ? s.objects[candidates0[0].id]?.controller : undefined;
  const limitList = declarationLimits(s, 'block');
  const limits = limitList.length === 0 ? [] : searchLimits(limitList, [...candidates0.map((c) => c.id), ...blockingNow].map((creature) => ({ creature, defender: null })),
    (l) => blockingNow.filter((id) => l.counts(id, null) === true && (!l.perPlayer || s.objects[id]?.controller === dp)).length);
  const manual = stillManual(manualCombatTexts(s, 'block'), taxes.known, limits !== null);

  // The creatures that matter: those with a block requirement, those that could block an attacker that matters (an attacker that must be blocked, or one a
  // creature with a requirement could block: another blocker may be needed to make that block legal, CR 702.111b).
  const required = [...new Set(requirements.filter((r) => r.kind === 'block').map((r) => r.creature))];
  const mustBeBlocked = new Set(requirements.filter((r) => r.kind === 'beBlocked').map((r) => r.creature));
  const relevant = new Set<ObjectId>([...mustBeBlocked, ...required.flatMap((id) => candidates.find((c) => c.id === id)!.attackers)]);
  const helpers = candidates.filter((c) => !required.includes(c.id) && c.attackers.some((a) => relevant.has(a))).map((c) => c.id);
  // CR 509.1b, 506.5 (Okk): a creature that "can't block unless a creature with greater power also blocks" needs a partner, which may block any attacker; and with a
  // limit a creature outside the search must not be assumed to join a block. Then every other creature that can block for free is in the search, trying "no block" first.
  const needsPartner = new Set(candidates.filter((c) => cantActUnlessAlso(s, 'block', c.id, blockingNow) !== null).map((c) => c.id));
  const widen = (limits !== null && limits.length > 0) || [...required, ...helpers].some((id) => needsPartner.has(id));
  // the possible partners of a creature in the search come first and try to block first; the other extras try "no block" first
  const partnerOf = (o: ObjectId): boolean => [...required, ...helpers].some((id) => id !== o && needsPartner.has(id) && cantActUnlessAlso(s, 'block', id, [...blockingNow, o], true) === null);
  const extras0 = widen ? candidates.filter((c) => !required.includes(c.id) && !helpers.includes(c.id) && c.attackers.length > 0).map((c) => c.id) : [];
  const partners = new Set(extras0.filter(partnerOf));
  const extras = [...extras0.filter((id) => partners.has(id)), ...extras0.filter((id) => !partners.has(id))];
  // CR 509.1a, 509.1c (Blaze of Glory, Palace Guard): any required creature or helper that can block more than one attacker (`maxBlocks` > 1) gets one
  // choice (a slot) for each block it could make, at most one per attacker it could block; the slots of one creature never pick the same attacker.
  const slotsOf = (id: ObjectId): number => { const c = candidates.find((x) => x.id === id)!; return Math.max(1, Math.min(c.maxBlocks ?? 1, c.attackers.length)); };
  const helperSlotsOf = (id: ObjectId): number => { const c = candidates.find((x) => x.id === id)!; return Math.max(1, Math.min(c.maxBlocks ?? 1, c.attackers.filter((a) => relevant.has(a)).length)); };
  const reqVars = required.flatMap((id) => Array<ObjectId>(slotsOf(id)).fill(id));
  const helpVars = helpers.flatMap((id) => Array<ObjectId>(helperSlotsOf(id)).fill(id));
  const vars: ObjectId[] = [...reqVars, ...helpVars, ...extras];
  const nReq = reqVars.length;
  const nHelp = nReq + helpVars.length;
  const slotsIndex = (id: ObjectId): number[] => vars.map((v, j) => (v === id ? j : -1)).filter((j) => j >= 0);
  // a creature that needs a partner and has none among the creatures that can block for free (or already block) never blocks (the search does not try it)
  const lonely = new Set([...needsPartner].filter((id) => !candidates.some((o) => o.id !== id && o.attackers.length > 0 && cantActUnlessAlso(s, 'block', id, [...blockingNow, o.id], true) === null)));
  const choices = vars.map((id, i) => {
    const can = candidates.find((c) => c.id === id)!.attackers;
    if (lonely.has(id)) return [null];
    if (i < nReq) return [...can, null];
    if (i >= nHelp) return partners.has(id) ? [...can, null] : [null, ...can];
    const useful = can.filter((a) => relevant.has(a));
    return [...useful.filter((a) => mustBeBlocked.has(a)), ...useful.filter((a) => !mustBeBlocked.has(a)), null];
  });

  // CR 509.1b: the blockers of one attacker as a set (menace), checked once every creature that could block it is decided; memoized per set.
  const g = gameOf(s);
  const memo = new Map<string, boolean>();
  const setValid = (attacker: ObjectId, blockers: ObjectId[]): boolean => {
    if (blockers.length === 0) return true;
    const key = `${attacker}|${[...blockers].sort().join(',')}`;
    let v = memo.get(key);
    if (v === undefined) memo.set(key, (v = hookpoints.blockSetValid(g, attacker, blockers) === null));
    return v;
  };
  const lastVar = new Map<ObjectId, number>();
  vars.forEach((_, i) => {
    for (const c of choices[i]!) if (c !== null) lastVar.set(c, i);
  });
  const closingAt: ObjectId[][] = vars.map(() => []);
  for (const [a, i] of lastVar) closingAt[i]!.push(a);
  const blockersOf = (a: readonly (string | null)[], attacker: ObjectId, upTo: number): ObjectId[] => vars.filter((_, j) => j <= upTo && a[j] === attacker);
  // the slots of one creature are interchangeable: they take attackers in the order of `attackers`, nulls last (each set of blocks is searched once, not once per ordering), never the same attacker twice
  const rank = new Map(attackers.map((x, k) => [x, k]));
  const slotOrderOk = (i: number, a: readonly (string | null)[]): boolean => {
    if (i === 0 || vars[i - 1] !== vars[i]) return true;
    if (a[i] === null) return true;
    return a[i - 1] !== null && (rank.get(a[i]!) ?? 0) > (rank.get(a[i - 1]!) ?? 0);
  };
  // CR 509.1b, 506.5: "can't block alone" is a restriction the declaration obeys (judged here as the declare step judges it: with one defending player): a lone
  // blocker with it is legal only if a creature outside the search, free of its own restrictions and costs, can block with it (added to the example)
  const oneDefender = new Set((s.combat?.attackers ?? []).map((x) => x.defendingPlayer)).size <= 1;
  const alone = new Set(oneDefender ? vars.filter((id) => cantActAlone(s, 'block', id) !== null) : []);
  const inSearch = new Set(vars);
  const joiner = alone.size === 0 ? undefined : candidates.map((c) => ({ id: c.id, to: c.attackers.find((x) => setValid(x, [c.id]) && blockTaxes(s, [{ blocker: c.id, attacker: x }]).length === 0) }))
    .find((c) => !inSearch.has(c.id) && c.to !== undefined && cantActUnlessAlso(s, 'block', c.id, []) === null);
  const aloneOk = (a: readonly (string | null)[]): boolean => {
    if (alone.size === 0 || joiner) return true;
    const on = [...new Set(vars.filter((_, j) => a[j] !== null))];
    return on.length !== 1 || !alone.has(on[0]!);
  };
  // CR 509.1b: no limit counts more blockers than it allows (checked as each creature is decided; the slots of one creature are one blocker)
  const limitsOk = (i: number, a: readonly (string | null)[]): boolean =>
    !limits || limits.every((l) => new Set(vars.filter((id, j) => j <= i && a[j] !== null && l.counts(id, null))).size <= l.room);
  // CR 509.1b, 506.5: each blocker that needs a partner has one among the blockers (or the creatures already blocking this combat)
  const alsoMemo = new Map<string, boolean>();
  const alsoOk = (a: readonly (string | null)[]): boolean => {
    const on = [...new Set(vars.filter((_, j) => a[j] !== null))];
    return on.every((id) => {
      if (!needsPartner.has(id)) return true;
      const k = `${id}|${on.join(',')}`;
      let v = alsoMemo.get(k);
      if (v === undefined) alsoMemo.set(k, (v = cantActUnlessAlso(s, 'block', id, [...blockingNow, ...on]) === null));
      return v;
    });
  };
  const checkAfter = (i: number, a: readonly (string | null)[]): boolean => slotOrderOk(i, a) && closingAt[i]!.every((att) => setValid(att, blockersOf(a, att, i))) && limitsOk(i, a) && (i < vars.length - 1 || (aloneOk(a) && alsoOk(a)));

  const result = maximize({
    choices,
    requirements: requirements.map((r) => {
      if (r.kind === 'block') {
        const vs = slotsIndex(r.creature);
        return { vars: vs, obeyed: (a) => vs.some((v) => a[v] !== null && (!r.among || r.among.includes(a[v]!))) };
      }
      const vs = vars.map((_, j) => j).filter((j) => choices[j]!.includes(r.creature) && (!r.among || r.among.includes(vars[j]!)));
      return { vars: vs, obeyed: (a) => { const n = vs.filter((j) => a[j] === r.creature).length; return r.exactly !== undefined ? n === r.exactly : n >= (r.min ?? 1); } };
    }),
    checkAfter,
  });
  if (!result) return planOf<Block>(requirements, unenforced, manual, null);

  // A smaller example: a helper whose block is not needed (the count and every set stay legal without it) does not block.
  const w = result.witness;
  // a block requirement reads only its creature's blocks, a be-blocked one only its attacker's: dropping a slot counts again only the requirements of its
  // blocker and of the attacker it blocked, each from those blocks (not the whole declaration once per requirement and slot)
  const slotsOfBlocker = new Map<ObjectId, number[]>();
  vars.forEach((id, j) => { const l = slotsOfBlocker.get(id); if (l) l.push(j); else slotsOfBlocker.set(id, [j]); });
  const byCreature = new Map<ObjectId, number[]>();
  requirements.forEach((r, k) => { const l = byCreature.get(r.creature); if (l) l.push(k); else byCreature.set(r.creature, [k]); });
  const obeyedNow = (k: number): boolean => {
    const r = requirements[k]!;
    if (r.kind === 'block') return isObeyed(r, { blocks: (slotsOfBlocker.get(r.creature) ?? []).flatMap((j) => (w[j] === null ? [] : [{ blocker: vars[j]!, attacker: w[j]! }])) });
    if (r.kind === 'beBlocked') return isObeyed(r, { blocks: vars.flatMap((id, j) => (w[j] === r.creature ? [{ blocker: id, attacker: r.creature }] : [])) });
    return isObeyed(r, { blocks: toBlocks(vars, w) });
  };
  const obeyed = requirements.map((_, k) => obeyedNow(k));
  let count = obeyed.filter(Boolean).length;
  for (let i = vars.length - 1; i >= 0; i--) { // edh-j-34: also the slots of a required creature (a block neither the count nor a block set needs is left out)
    const was = w[i]!;
    if (was === null) continue;
    w[i] = null;
    const touched = [...new Set([...(byCreature.get(vars[i]!) ?? []), ...(byCreature.get(was) ?? []), ...requirements.flatMap((r, k) => (r.kind !== 'block' && r.kind !== 'beBlocked' ? [k] : []))])];
    const now = touched.map(obeyedNow);
    const after = count + touched.reduce((d, k, t) => d + (now[t] ? 1 : 0) - (obeyed[k] ? 1 : 0), 0);
    if (after < result.best || !setValid(was, blockersOf(w, was, vars.length - 1)) || !aloneOk(w) || !alsoOk(w)) { w[i] = was; continue; }
    touched.forEach((k, t) => { obeyed[k] = now[t]!; });
    count = after;
  }
  const obeying = toBlocks(vars, w);
  if (joiner && new Set(obeying.map((b) => b.blocker)).size === 1 && alone.has(obeying[0]!.blocker)) obeying.push({ blocker: joiner.id, attacker: joiner.to! });
  return planOf(requirements, unenforced, manual, { best: result.best, obeying });
}

const toBlocks = (vars: readonly ObjectId[], a: readonly (string | null)[]): Block[] => vars.flatMap((id, i) => (a[i] === null ? [] : [{ blocker: id, attacker: a[i]! }]));

/**
 * Design m6 3.9 contract: the requirements that apply to `player`'s declaration right now (CR 508.1d: the active player's creatures that can attack;
 * CR 509.1c: the defending player's creatures that can block and the attackers they could block), as the declare decision lists them.
 */
export function requirementsFor(s: GameState, kind: 'attack' | 'block', player: PlayerId): CombatRequirement[] {
  if (kind === 'attack') {
    const candidates = attackCandidates(s, player);
    return candidates.length === 0 ? [] : attackPlan(s, candidates).requirements;
  }
  const { candidates } = blockCandidates(s, player);
  return candidates.length === 0 ? [] : blockPlan(s, attackersOf(s, player), candidates).requirements;
}

/**
 * CR 508.1d, 509.1c: what the engine does not check in this plan, in words for the players: shown in the decision before the choice and logged (manual)
 * with a reminder chip after it. Empty when the requirements are enforced.
 */
export function uncheckedNotes(kind: 'attack' | 'block', plan: DeclarationPlan<Attack> | DeclarationPlan<Block>): { sourceName: string; text: string }[] {
  const rule = kind === 'attack' ? 'CR 508.1d' : 'CR 509.1c';
  const reqs = plan.requirements.map((r) => `"${r.text}"`).join('; ');
  const notes = plan.unenforced.map((u) => ({
    sourceName: u.sourceName,
    text: `"${u.text}" is not checked by the engine (${u.why}), so no requirement is checked for this declaration. Make sure it obeys as many requirements as possible (${rule}).`,
  }));
  if (plan.requirements.length === 0) return notes;
  for (const m of plan.manual) {
    // r5-static (CR 508.1c-d, 509.1b-d): a cost the engine charges, or a limit it enforces, is no manual text, but the search knows neither
    if (m.cost) {
      notes.push({
        sourceName: m.sourceName,
        text: `${m.sourceName}: "${m.text}" puts a cost or a limit on declarations, which the engine's count of requirements does not take into account (a requirement that could be obeyed only by paying a cost is not counted), so the requirements (${reqs}) are not checked. Obey as many of them as the rules allow (${rule}).`,
      });
      continue;
    }
    notes.push({
      sourceName: m.sourceName,
      text: `${m.sourceName}: "${m.text}" is not run by the engine and can change which declarations are legal, so the requirements (${reqs}) are not checked. Obey as many of them as the rules allow, counting restrictions and costs (${rule}).`,
    });
  }
  if (plan.overBudget) {
    const names = [...new Set(plan.requirements.map((r) => r.sourceName))].join(', ');
    notes.push({ sourceName: names, text: `There are too many ways to declare to check every requirement (${reqs}). Make sure the declaration obeys as many of them as possible (${rule}).` });
  }
  return notes;
}

// ---- Checking an answer ------------------------------------------------------------------------------------------------------------------------------------

/**
 * CR 508.1d, 509.1c: does the declaration (already known to obey every restriction) obey as many requirements as the plan's maximum? The denial names the
 * requirements the example obeys and the declaration does not.
 */
export function requirementsDenial(kind: 'attack' | 'block', plan: DeclarationPlan<Attack> | DeclarationPlan<Block>, decl: { attacks?: readonly Attack[]; blocks?: readonly Block[] }): Denial | null {
  if (plan.mustObey === null || plan.requirements.length === 0) return null;
  const obeyed = plan.requirements.filter((r) => isObeyed(r, decl));
  if (obeyed.length >= plan.mustObey) return null;
  const example = kind === 'attack' ? { attacks: plan.obeying as Attack[] } : { blocks: plan.obeying as Block[] };
  const missed = plan.requirements.filter((r) => isObeyed(r, example) && !isObeyed(r, decl)).map((r) => `"${r.text}" (${r.sourceName})`);
  const rule = kind === 'attack' ? 'CR 508.1d' : 'CR 509.1c';
  return deny(
    `This declaration obeys ${obeyed.length} of the requirements, but ${plan.mustObey} can be obeyed without breaking a restriction. Not obeyed: ${missed.join('; ')}.`,
    rule,
  );
}

/**
 * For clients and bots (pure, from the decision alone): the answer if it obeys as many requirements as the decision demands; otherwise, for attacks, the
 * answer plus the example's attacks of the creatures it left out (attack restrictions are per creature in this build), and for blocks the example itself.
 */
export function obeyRequirements(d: DeclareAttackersDecision, attacks: Attack[]): Attack[];
export function obeyRequirements(d: DeclareBlockersDecision, blocks: Block[]): Block[];
export function obeyRequirements(d: DeclareAttackersDecision | DeclareBlockersDecision, answer: Attack[] | Block[]): Attack[] | Block[] {
  const reqs = d.requirements ?? [];
  if (reqs.length === 0 || d.mustObey === undefined || !d.obeying) return answer;
  if (d.kind === 'declareAttackers') {
    const attacks = answer as Attack[];
    if (reqs.filter((r) => isObeyed(r, { attacks })).length >= d.mustObey) return attacks;
    // edh-d-88 (CR 508.1d; War's Toll): "if one attacks, all attack": the answer plus every creature of a group it already attacks with (first defender it may attack)
    const joined = [...attacks];
    for (const r of reqs) {
      if (!r.allIfAny || !r.group || joined.some((x) => x.attacker === r.creature) || !joined.some((x) => r.group!.includes(x.attacker))) continue;
      const to = d.candidates.find((c) => c.id === r.creature)?.defenders[0];
      if (to !== undefined) joined.push({ attacker: r.creature, defender: to });
    }
    // CR 508.1c: an answer grown from the example stays within each limit on the number of attackers
    const within = (xs: readonly Attack[]): boolean => (d.limits ?? []).every((l) => new Set(xs.filter((x) => l.pairs.some((p) => p.attacker === x.attacker && p.defender === x.defender)).map((x) => x.attacker)).size <= l.max);
    if (joined.length > attacks.length && within(joined) && reqs.filter((r) => isObeyed(r, { attacks: joined })).length >= d.mustObey) return joined;
    const merged = [...attacks.filter((x) => !d.obeying!.some((y) => y.attacker === x.attacker)), ...d.obeying];
    return within(merged) && reqs.filter((r) => isObeyed(r, { attacks: merged })).length >= d.mustObey ? merged : d.obeying;
  }
  const blocks = answer as Block[];
  return reqs.filter((r) => isObeyed(r, { blocks })).length >= d.mustObey ? blocks : d.obeying;
}
