/**
 * Pure helpers for the combat prompts: default attack targets (CR 508.1b; M12-4b: none with several possible defenders in a multiplayer game, m12 design
 * D15), block toggling (CR 509.1a), damage division hints (CR 510.1c-d, 702.19b).
 */
import type { AssignDamageDecision, CombatRequirement, DeclareAttackersDecision, DeclareBlockersDecision, GameView } from '@openmtg/engine';
import { isPlayer } from './names';

/** What an attacker attacks unless the player picks something else: the first player it may attack, else the first planeswalker or battle. */
export function defaultDefender(view: GameView, defenders: readonly string[]): string | undefined {
  return defenders.find((id) => isPlayer(view, id)) ?? defenders[0];
}

/**
 * The attacks the prompt starts with: creatures that must attack (CR 508.1d) are already declared. M6-11 (M6-7): when the engine enforces the requirements
 * (`mustObey`), the declaration it found that obeys the most of them (`obeying`) is pre-selected, so a requirement to attack a particular player,
 * planeswalker or battle starts out obeyed; the player may still change it.
 */
export function initialAttacks(view: GameView, d: DeclareAttackersDecision): Record<string, string> {
  const out: Record<string, string> = {};
  if (d.mustObey !== undefined) for (const x of d.obeying ?? []) if (d.candidates.some((c) => c.id === x.attacker && c.defenders.includes(x.defender))) out[x.attacker] = x.defender;
  if (d.mustObey !== undefined && d.obeying) return out; // CR 508.1c-d: the engine's example obeys every restriction it checks and the most requirements
  for (const c of d.candidates) {
    const def = defaultDefender(view, c.defenders);
    // CR 508.1c: a creature that must attack is pre-selected only while the declaration stays within every limit on the number of attackers
    if (c.mustAttack && def !== undefined && out[c.id] === undefined && withinAttackLimits(d, { ...out, [c.id]: def })) out[c.id] = def;
  }
  return out;
}

/**
 * CR 508.1c: does this set of attacks (attacker -> what it attacks; null: not chosen yet) stay within each limit of the decision ("No more than two creatures can
 * attack you each combat")? An attacker without a target counts toward a limit if one of its pairs does (never more pre-selected than a limit allows).
 */
export function withinAttackLimits(d: DeclareAttackersDecision, attacks: Readonly<Record<string, string | null>>): boolean {
  return (d.limits ?? []).every((l) => Object.entries(attacks).filter(([a, to]) => l.pairs.some((p) => p.attacker === a && (to === null || p.defender === to))).length <= l.max);
}

/**
 * M12-4b (m12 design D15, 5.3 item 2): attacks in a multiplayer game. There is **no default target**: an attacker that may attack more than
 * one player, planeswalker or battle is declared without one (null: "needs a target") until the player picks it; an attacker with only one possible target
 * gets it. A two-player game never comes here (its prompt keeps `defaultDefender`, as before).
 */
export type MultiAttacks = Readonly<Record<string, string | null>>;

/** Is this a multiplayer game (CR 800.1: it began with more than two players; `options.multiplayer`, m12 design D1)? */
export function isMultiplayerView(view: GameView): boolean {
  return view.options.multiplayer !== undefined;
}

/** The target an attacker gets without asking: its only possible defender, else none (no default with several, D15). */
export function onlyTarget(defenders: readonly string[]): string | null {
  return defenders.length === 1 ? defenders[0]! : null;
}

/**
 * CR 508.1d: what a requirement on this creature tells it to attack ("attack Gideon Jura if able"): the defender the engine's obeying declaration gives it when
 * a requirement names that one, else the first one a requirement names; undefined when no attack requirement names what to attack. `single`: only a requirement
 * that names one defender (a multiplayer attack keeps no default target among several).
 */
export function requiredDefender(d: DeclareAttackersDecision, id: string, single = false): string | undefined {
  const c = d.candidates.find((k) => k.id === id);
  if (!c) return undefined;
  const obeying = d.obeying?.find((x) => x.attacker === id)?.defender;
  for (const r of d.requirements ?? []) {
    if (r.creature !== id || r.kind !== 'attack' || r.group !== undefined || !r.among || (single && r.among.length !== 1)) continue;
    if (obeying !== undefined && r.among.includes(obeying) && c.defenders.includes(obeying)) return obeying;
    const t = r.among.find((x) => c.defenders.includes(x));
    if (t !== undefined) return t;
  }
  return undefined;
}

/**
 * The attacks a multiplayer prompt starts with: creatures that must attack (CR 508.1d), and the attackers of the engine's obeying declaration when it
 * enforces the requirements (M6-11, CR 508.1d), are declared, each without a target unless it has only one: the player picks it (D15). The requirement
 * hint says which targets obey.
 */
export function initialMultiAttacks(d: DeclareAttackersDecision): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  if (d.mustObey !== undefined)
    for (const x of d.obeying ?? []) {
      const c = d.candidates.find((k) => k.id === x.attacker);
      if (c && c.defenders.includes(x.defender) && out[c.id] === undefined) out[c.id] = requiredDefender(d, c.id, true) ?? onlyTarget(c.defenders);
    }
  if (d.mustObey !== undefined && d.obeying) return out; // CR 508.1c-d: the engine's example is legal as it is
  // CR 508.1c: and the creatures that must attack, while the declaration stays within every limit on the number of attackers
  for (const c of d.candidates) if (c.mustAttack && c.defenders.length > 0 && out[c.id] === undefined && withinAttackLimits(d, { ...out, [c.id]: onlyTarget(c.defenders) })) out[c.id] = onlyTarget(c.defenders);
  return out;
}

/** Click on a creature: declare it as an attacker (without a target, unless it has only one), or take it back. */
export function toggleAttacker(attacks: MultiAttacks, d: DeclareAttackersDecision, id: string): Record<string, string | null> {
  if (attacks[id] !== undefined) {
    const { [id]: _gone, ...rest } = attacks;
    return rest;
  }
  const c = d.candidates.find((k) => k.id === id);
  return c && c.defenders.length > 0 ? { ...attacks, [id]: requiredDefender(d, id, true) ?? onlyTarget(c.defenders) } : { ...attacks };
}

/**
 * CR 508.1b, 724.1 (Master Warcraft): when the decision chooses only the group (`groupOnly`), an attacker left without a target is sent with its first possible
 * defender as a placeholder: its controller chooses what it attacks next.
 */
export function withPlaceholders(attacks: MultiAttacks, d: DeclareAttackersDecision): MultiAttacks {
  if (d.groupOnly !== true) return attacks;
  const out: Record<string, string | null> = { ...attacks };
  for (const c of d.candidates) if (out[c.id] === null && c.defenders.length > 0) out[c.id] = c.defenders[0]!;
  return out;
}

/** The attackers still without a target, in the decision's order. */
export function untargeted(attacks: MultiAttacks, d: DeclareAttackersDecision): string[] {
  return d.candidates.filter((c) => attacks[c.id] === null).map((c) => c.id);
}

/** What the attackers without a target can be aimed at (the board's clickable defenders): their possible defenders, once each. */
export function aimable(attacks: MultiAttacks, d: DeclareAttackersDecision): string[] {
  const out: string[] = [];
  for (const c of d.candidates) if (attacks[c.id] === null) for (const def of c.defenders) if (!out.includes(def)) out.push(def);
  return out;
}

/** Click on a player's life disc or name plate, a planeswalker or a battle: every attacker without a target that may attack it now attacks it. */
export function aimAt(attacks: MultiAttacks, d: DeclareAttackersDecision, target: string): Record<string, string | null> {
  const out = { ...attacks };
  for (const c of d.candidates) if (out[c.id] === null && c.defenders.includes(target)) out[c.id] = target;
  return out;
}

/** "All at Bianca": every creature that can attack that player attacks them (the others keep what they had). */
export function allAt(attacks: MultiAttacks, d: DeclareAttackersDecision, target: string): Record<string, string | null> {
  const out = { ...attacks };
  for (const c of d.candidates) if (c.defenders.includes(target)) out[c.id] = target;
  return out;
}

/** "Attack with all": every creature that can attack is declared; those already declared keep their target, the others get one only if they have one choice or a requirement names one (CR 508.1d). */
export function armAll(attacks: MultiAttacks, d: DeclareAttackersDecision): Record<string, string | null> {
  const out = { ...attacks };
  for (const c of d.candidates) if (out[c.id] === undefined && c.defenders.length > 0) out[c.id] = requiredDefender(d, c.id, true) ?? onlyTarget(c.defenders);
  return out;
}

/** The players every creature could be sent at together ("All at ..."): the opponents some candidate can attack, in the view's (turn) order. */
export function allAtPlayers(view: GameView, d: DeclareAttackersDecision): string[] {
  return view.players.filter((p) => d.candidates.some((c) => c.defenders.includes(p.id))).map((p) => p.id);
}

/**
 * The split a declaration makes, for its button: "Bianca (2), Carol (1)" (the count in parentheses: a name may end in a number, "Computer 3 (1)") (attackers per player; a planeswalker or a battle counts under its own name, after
 * the players), players in the view's (turn) order.
 */
export function attackSplit(view: GameView, attacks: MultiAttacks, name: (id: string) => string): string {
  const counts = new Map<string, number>();
  for (const t of Object.values(attacks)) if (t !== null) counts.set(t, (counts.get(t) ?? 0) + 1);
  const players = view.players.map((p) => p.id);
  const rank = (id: string) => {
    const i = players.indexOf(id);
    return i < 0 ? players.length : i;
  };
  return [...counts]
    .sort((a, b) => rank(a[0]) - rank(b[0]))
    .map(([t, n]) => `${name(t)} (${n})`)
    .join(', ');
}

export interface Block {
  blocker: string;
  attacker: string;
}

/** M6-11 (M6-7, CR 509.1c): the blocks the prompt starts with: the engine's obeying declaration when it enforces the requirements, otherwise none. */
export function initialBlocks(d: DeclareBlockersDecision): Block[] {
  if (d.mustObey === undefined || !d.obeying) return [];
  return d.obeying.filter((b) => d.candidates.some((c) => c.id === b.blocker && c.attackers.includes(b.attacker))).map((b) => ({ blocker: b.blocker, attacker: b.attacker }));
}

/**
 * Whether a declaration obeys one requirement (CR 508.1d, 509.1c), as the engine reads it (rules/requirements.ts): `attack` - the creature attacks (one of
 * `among`, when given); `block` - the creature blocks (one of `among`); `beBlocked` - the attacking creature is blocked by at least one creature (one of
 * `among`), or by `min` creatures (edh-d-38).
 */
/**
 * CR 508.1d, 509.1c: does this declaration obey fewer requirements than the engine asks for (`mustObey`)? The engine refuses such a declaration, so the
 * prompt does not offer it (its warning says why).
 */
export function obeysTooFew(d: DeclareAttackersDecision | DeclareBlockersDecision, decl: { attacks?: readonly { attacker: string; defender: string }[]; blocks?: readonly Block[] }): boolean {
  return d.mustObey !== undefined && (d.requirements ?? []).filter((r) => requirementObeyed(r, decl)).length < d.mustObey;
}

/**
 * CR 508.1d: is this creature really obliged to attack? A requirement on it counts only as far as the most requirements that can be obeyed without breaking a
 * restriction (Mogg Flunkies alone under Grand Melee: "can't attack alone" leaves 0 to obey). When the engine enforces the requirements, a creature that its
 * obeying declaration leaves at home is not marked "must attack".
 */
export function mustAttackNow(d: DeclareAttackersDecision, id: string): boolean {
  if (!d.candidates.some((c) => c.id === id && c.mustAttack === true)) return false;
  if (d.mustObey === undefined || d.obeying === undefined) return true;
  return d.obeying.some((x) => x.attacker === id);
}

/**
 * CR 509.1c: the same for a block requirement: "must block" (the creature blocks in the engine's obeying declaration) or "must be blocked" (an attacker
 * that declaration blocks); not when no legal declaration can obey it (a lone Mogg Flunkies under Grand Melee).
 */
export function requiredInBlocks(d: DeclareBlockersDecision, r: CombatRequirement): boolean {
  if (d.mustObey === undefined || d.obeying === undefined) return true;
  if (r.kind === 'block') return d.obeying.some((b) => b.blocker === r.creature);
  if (r.kind === 'beBlocked') return d.obeying.some((b) => b.attacker === r.creature);
  return true;
}

export function requirementObeyed(r: CombatRequirement, decl: { attacks?: readonly { attacker: string; defender: string }[]; blocks?: readonly Block[] }): boolean {
  const ok = (id: string) => !r.among || r.among.includes(id);
  switch (r.kind) {
    case 'attack':
      if (r.allIfAny && r.group) { const grp = r.group; return (decl.attacks ?? []).some((a) => a.attacker === r.creature) || !(decl.attacks ?? []).some((a) => grp.includes(a.attacker)); } // edh-d-88: War's Toll (it attacks, or none of its group does)
      return (decl.attacks ?? []).some((a) => (r.group ? r.group.includes(a.attacker) : a.attacker === r.creature) && ok(a.defender)); // edh-d-75: a group requirement is obeyed by any creature of the group
    case 'block':
      return (decl.blocks ?? []).some((b) => b.blocker === r.creature && ok(b.attacker));
    case 'beBlocked':
      { const n = (decl.blocks ?? []).filter((b) => b.attacker === r.creature && ok(b.blocker)).length; return r.exactly !== undefined ? n === r.exactly : n >= (r.min ?? 1); } // edh-d-38: "two or more"; edh-d-75: "exactly one"
    default:
      return false;
  }
}

/** Add or remove `blocker` blocking `attacker`; a creature that can block only one attacker moves its block instead of adding one (CR 509.1a). */
export function toggleBlock(blocks: readonly Block[], d: DeclareBlockersDecision, blocker: string, attacker: string): Block[] {
  if (blocks.some((b) => b.blocker === blocker && b.attacker === attacker)) return blocks.filter((b) => !(b.blocker === blocker && b.attacker === attacker));
  const max = d.candidates.find((c) => c.id === blocker)?.maxBlocks ?? 1;
  const mine = blocks.filter((b) => b.blocker === blocker);
  const rest = mine.length >= max ? blocks.filter((b) => b.blocker !== blocker || b !== mine[0]) : [...blocks];
  return [...rest, { blocker, attacker }];
}

/**
 * Every attacker the defending player could block, in a stable order (the decision's candidates first, then the rest of combat). Of the rest, only the
 * attackers attacking a player who blocks in this declaration (the one asked, or the controller of a creature offered as a blocker), or that player's
 * planeswalker or battle (CR 506.2, 509.1a): a creature attacking another player is not theirs to block.
 */
export function attackersOf(view: GameView, d: DeclareBlockersDecision): string[] {
  const out: string[] = [];
  for (const c of d.candidates) for (const a of c.attackers) if (!out.includes(a)) out.push(a);
  const defending = new Set<string>([d.player]);
  for (const c of d.candidates) {
    const who = view.objects[c.id]?.controller;
    if (who !== undefined) defending.add(who);
  }
  for (const a of view.combat?.attackers ?? []) if (!out.includes(a.id) && defending.has(a.defendingPlayer)) out.push(a.id);
  return out;
}

/** Attackers with menace (or similar) blocked by too few creatures: the engine will reject this declaration (CR 702.111b, 509.1b; also "three or more"). */
export function underBlocked(d: DeclareBlockersDecision, blocks: readonly Block[]): string[] {
  return d.needsMultiple.filter((a) => {
    const n = blocks.filter((b) => b.attacker === a).length;
    return n > 0 && n < (d.minBlockers?.find((x) => x.attacker === a)?.min ?? 2);
  });
}

/**
 * The starting division of combat damage: each recipient that is not the trample target gets its lethal damage in order (CR 510.1c), the rest goes to the
 * player or permanent the attacker attacks when it has trample (CR 702.19b), otherwise to the first recipient.
 */
export function defaultAssignment(d: AssignDamageDecision): Record<string, number> {
  return allocateInOrder(d, d.recipients.map((r) => r.id));
}

/**
 * Auto allocation in the player's order (the damage screen's First ... Last): each creature in `order` gets lethal damage while
 * any is left, the rest goes to what the creature attacks with trample (CR 702.19b), else to the first creature. Recipients missing from `order` come last.
 */
export function allocateInOrder(d: AssignDamageDecision, order: readonly string[]): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(d.recipients.map((r) => [r.id, 0]));
  const rank = (id: string) => {
    const i = order.indexOf(id);
    return i < 0 ? order.length : i;
  };
  const ranked = [...d.recipients].sort((a, b) => rank(a.id) - rank(b.id));
  let left = d.amount;
  for (const r of ranked) {
    if (r.trampleTarget) continue;
    const n = Math.min(left, r.lethal);
    out[r.id] = n;
    left -= n;
  }
  if (left > 0) {
    const sink = (d.canTrample ? ranked.find((r) => r.trampleTarget) : undefined) ?? ranked.find((r) => !r.trampleTarget) ?? ranked[0];
    if (sink) out[sink.id] = (out[sink.id] ?? 0) + left;
  }
  return out;
}

/**
 * Why an assignment is not acceptable yet (null when it is): the total must match (CR 510.1) and trample needs lethal damage first (CR 702.19b); with
 * trample over planeswalkers, the planeswalker attacked (`attacked`) is assigned damage only once every blocker has lethal damage (CR 702.19c).
 */
export function assignmentProblem(d: AssignDamageDecision, amounts: Readonly<Record<string, number>>, name: (id: string) => string = (id) => id): string | null {
  const values = d.recipients.map((r) => amounts[r.id] ?? 0);
  if (!values.every((n) => Number.isInteger(n) && n >= 0)) return 'Use whole numbers of 0 or more.';
  const total = values.reduce((a, b) => a + b, 0);
  if (total !== d.amount) return total < d.amount ? `${d.amount - total} damage left to assign.` : `${total - d.amount} damage too many.`;
  const target = d.recipients.find((r) => r.trampleTarget);
  if (target && (amounts[target.id] ?? 0) > 0) {
    const short = d.recipients.find((r) => !r.trampleTarget && r.attacked !== true && (amounts[r.id] ?? 0) < r.lethal);
    if (short) return 'With trample, every blocker needs lethal damage before any goes to what the creature attacks.';
    // CR 702.19c: trample over planeswalkers: the planeswalker attacked needs damage equal to its loyalty before any goes to its controller
    const walker = d.recipients.find((r) => r.attacked === true && (amounts[r.id] ?? 0) < r.lethal);
    if (walker) return `${name(walker.id)} needs damage equal to its loyalty (${walker.lethal}) before any goes to ${name(target.id)}.`;
  }
  const attacked = d.recipients.find((r) => r.attacked === true);
  if (d.canTrample && attacked && (amounts[attacked.id] ?? 0) > 0) {
    const short = d.recipients.find((r) => !r.trampleTarget && r.attacked !== true && (amounts[r.id] ?? 0) < r.lethal);
    if (short) return 'With trample, every blocker needs lethal damage before any goes to the planeswalker it attacks.';
  }
  return null;
}

/**
 * Why a declaration of these attackers breaks a restriction the decision carries (null when none does): every creature attacks when another player chose
 * them (`allAttack`, CR 508.1b), "can only attack alone" (`onlyAlone`, CR 506.5), "can't attack alone" (`onlyWithOthers`), and "can't attack unless
 * (at least `onlyWithCount` of) these creatures also attack" (`onlyWith`, CR 508.1c). `name` names a creature.
 */
export function attackProblem(d: DeclareAttackersDecision, attackers: readonly string[], name: (id: string) => string): string | null {
  if (d.allAttack === true) {
    const left = d.candidates.filter((c) => !attackers.includes(c.id));
    if (left.length > 0) return `Each of these creatures attacks (another player chose them): choose what ${left.map((c) => name(c.id)).join(', ')} attacks.`;
  }
  for (const c of d.candidates) {
    if (!attackers.includes(c.id)) continue;
    if (c.onlyAlone === true && attackers.length > 1) return `${name(c.id)} can only attack alone.`;
    // CR 506.5, 508.1c: a restriction, so no requirement makes a lone attack legal (the engine refuses it; no attack obeys the most that can be obeyed)
    if (c.onlyWithOthers === true && attackers.length === 1) return `${name(c.id)} can't attack alone.`;
    if (c.onlyWith !== undefined) {
      const need = c.onlyWithCount ?? 1;
      if (c.onlyWith.filter((id) => id !== c.id && attackers.includes(id)).length < need) {
        return c.onlyWith.length === 0 ? `${name(c.id)} can't attack now.` : `${name(c.id)} can attack only if ${need === 1 ? 'one' : need} of ${c.onlyWith.map(name).join(', ')} also attack${need === 1 ? 's' : ''}.`;
      }
    }
  }
  return null;
}

/**
 * The same for blockers: "can't block alone" (`onlyWithOthers`) and "can't block unless one of these creatures also blocks" (`onlyWith`, CR 509.1b). Only one
 * of `onlyWith` is asked for: the engine's `onlyWithCount` for blocks counts creatures other players already block with, which this declaration cannot see,
 * so asking for the whole count here could refuse an answer the engine accepts.
 */
export function blockProblem(d: DeclareBlockersDecision, blocks: readonly Block[], name: (id: string) => string): string | null {
  const blockers = [...new Set(blocks.map((b) => b.blocker))];
  for (const c of d.candidates) {
    if (!blockers.includes(c.id)) continue;
    // as for attacks: a restriction no block requirement overrides (CR 509.1b-c)
    if (c.onlyWithOthers === true && blockers.length === 1) return `${name(c.id)} can't block alone.`;
    if (c.onlyWith !== undefined && !c.onlyWith.some((id) => id !== c.id && blockers.includes(id))) {
      return c.onlyWith.length === 0 ? `${name(c.id)} can't block now.` : `${name(c.id)} can block only if one of ${c.onlyWith.map(name).join(', ')} also blocks.`;
    }
  }
  return null;
}

/** CR 601.2d: each target gets at least 1; the rest goes to the first target. */
export function defaultDivision(total: number, targets: number): number[] {
  if (targets === 0) return [];
  const out = Array<number>(targets).fill(1);
  out[0] = Math.max(1, total - (targets - 1));
  return out;
}

/** One declared creature's cost to attack or block (CR 508.1h, 509.1d): the engine's cost text (null: settled by hand) and the cards asking for it. */
export interface TaxLine {
  id: string;
  cost: string | null;
  sources: string[];
}

/** CR 508.1h: the costs of these attacks, one line per taxed attacker (empty when attacking this way is free). */
export function attackTaxLines(d: DeclareAttackersDecision, attacks: readonly { attacker: string; defender: string | null }[]): TaxLine[] {
  return attacks.flatMap((a) => {
    const t = d.candidates.find((c) => c.id === a.attacker)?.taxCosts?.find((x) => x.defender === a.defender);
    return t ? [{ id: a.attacker, cost: t.cost, sources: t.sources }] : [];
  });
}

/** CR 509.1d: the costs of these blockers, one line per taxed blocker (a creature blocking several attackers is taxed once). */
export function blockTaxLines(d: DeclareBlockersDecision, blockers: readonly string[]): TaxLine[] {
  return [...new Set(blockers)].flatMap((id) => {
    const t = d.candidates.find((c) => c.id === id)?.taxCost;
    return t ? [{ id, cost: t.cost, sources: t.sources }] : [];
  });
}

/**
 * The cost an undeclared attacker would have (CR 508.1h), for its chip: the cost when every taxed target asks the same and attacking any target costs it,
 * otherwise undefined (the line under the chips names it once a target is picked).
 */
export function attackTaxMark(d: DeclareAttackersDecision, id: string): string | undefined {
  const c = d.candidates.find((x) => x.id === id);
  const costs = [...new Set((c?.taxCosts ?? []).map((t) => t.cost ?? 'a cost'))];
  if (c === undefined || costs.length !== 1 || (c.taxCosts ?? []).length !== c.defenders.length) return undefined;
  return `costs ${costs[0]} to attack`;
}

/** CR 508.1h, 509.1d: the total of several costs, as one text: mana symbols added up ("{2}" and "{2}{W/P}" make "{4}{W/P}"), other costs listed. */
export function totalCost(costs: readonly string[]): string {
  const symbols = /^(\{[^}]+\})+$/;
  if (!costs.every((c) => symbols.test(c))) return costs.join(' + ');
  let generic = 0;
  const rest: string[] = [];
  for (const c of costs) {
    for (const m of c.match(/\{[^}]+\}/g) ?? []) {
      const n = /^\{(\d+)\}$/.exec(m);
      if (n) generic += Number(n[1]);
      else rest.push(m);
    }
  }
  return `${generic > 0 || rest.length === 0 ? `{${generic}}` : ''}${rest.join('')}`;
}

/** The line under the chips that says what the declaration costs and who asks (CR 508.1h, 509.1d), or null when it is free. */
export function taxSummary(lines: readonly TaxLine[], verb: 'attacking' | 'blocking', name: (id: string) => string): string | null {
  if (lines.length === 0) return null;
  const sources = [...new Set(lines.flatMap((l) => l.sources))].join(', ');
  const each = lines.map((l) => `${name(l.id)} ${l.cost ?? '(settled by hand)'}`).join(', ');
  const known = lines.flatMap((l) => (l.cost === null ? [] : [l.cost]));
  const total = known.length > 0 ? `Total ${totalCost(known)}, paid after you confirm (you may then declare again instead).` : 'The players settle it by hand.';
  return `${sources} ${sources.includes(',') ? 'put' : 'puts'} a cost on ${verb}: ${each}. ${total}`;
}

/** CR 508.1h: what attacking `defender` with `attacker` costs, for its entry in the attack menu (" (costs {2}: Propaganda)"); empty when it is free. */
export function defenderTaxNote(d: DeclareAttackersDecision, attacker: string, defender: string): string {
  const t = d.candidates.find((c) => c.id === attacker)?.taxCosts?.find((x) => x.defender === defender);
  return t ? ` (costs ${t.cost ?? 'a cost settled by hand'}: ${t.sources.join(', ')})` : '';
}

/**
 * CR 508.1h: which targets cost something to attack, before any attacker is aimed at them ("Attacking Player 3 costs {2} per creature (Propaganda)."), so
 * the player sees it while choosing whom to attack. Null when nothing is taxed, or when every creature's every target costs the same (each chip says it).
 */
export function taxedDefendersLine(d: DeclareAttackersDecision, name: (id: string) => string): string | null {
  if (d.candidates.every((c) => (c.taxCosts ?? []).length === 0 || attackTaxMark(d, c.id) !== undefined)) return null;
  const byDefender = new Map<string, { costs: Set<string>; sources: Set<string> }>();
  for (const c of d.candidates) {
    for (const t of c.taxCosts ?? []) {
      const e = byDefender.get(t.defender) ?? { costs: new Set<string>(), sources: new Set<string>() };
      e.costs.add(t.cost ?? 'a cost settled by hand');
      for (const s of t.sources) e.sources.add(s);
      byDefender.set(t.defender, e);
    }
  }
  const parts = [...byDefender].map(([def, e]) => `attacking ${name(def)} costs ${[...e.costs].join(' or ')} per creature (${[...e.sources].join(', ')})`);
  const text = parts.join('; ');
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}. Attacking anyone else is free.`;
}
