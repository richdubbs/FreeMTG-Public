/**
 * The `instead` and `skip` replacement bodies (CR 614.6, 614.10; m6 design 3.1, 3.2). Owner: M6-1 (new file of W1).
 *
 *   instead  "If [event] would happen, [do this] instead" (CR 614.1a, 614.6): the original event never happens; the `do` steps run in an interpreter context
 *            whose source is the replacement's source (or its last known information, CR 113.7a), whose controller ("you", CR 109.5) is the effect's
 *            controller, and whose `event` roles are the proposed event's (subject, source, recipient, player), with `{q:'eventAmount'}` the event's amount
 *            (CR 614.11a-b). The events those steps propose start from this proposal's set of used effects (CR 614.5, m6 design 3.1.5: effects/propose.ts
 *            applies the body inside the chain).
 *   insteadThen  merge wave 8 (audit D4): "instead A, then [the replaced event]" (CR 614.1a, 614.6): A, then the same event, unchanged (CR 614.5).
 *   skip     "Skip [step/phase/turn/that draw]" (CR 614.10): the proposal returns null and the turn structure goes on with what follows (core/turn-skip.ts);
 *            "the next" waits for the first occurrence that is not skipped (CR 614.10a) because each occurrence is proposed.
 */
import type { Game } from '../core/game';
import type { ReplacementBody } from '../types/ability';
import type { EventContext, GameObject } from '../types/state';
import type { ExecCtx, Proposed } from './api';
import { makeCtx, recheckAll, slotFor } from './ctx';
import { IllegalAction } from '../core/errors';
import { announcer } from '../triggers/wiring';
import { uncancellable } from '../triggers/stack';
import { runNested, semOfNested } from './nested';
import { evalCond } from './eval';
import { cardLine, seenPublicly, seersOf } from '../core/view';
import type { BodyKinds } from './registries';
import type { Candidate } from './replacements';
import { keywordReminder, sentencesOf, withName } from './wording';
import { tokenKindName } from '../util/token-names';

/** "That much" of the event being replaced (CR 614.11a): damage, life, counters, tokens; one card for a draw. */
export function eventAmount(e: Proposed): number | undefined {
  switch (e.ev) {
    case 'damage': case 'life': case 'payLife': return e.amount; // std-library-4: the life paid
    case 'counters': case 'createToken': case 'mill': case 'drawMany': case 'scry': return e.count; // r4-repl: drawMany; p2-replace-events-3: scry
    case 'connive': return e.n;
    case 'draw': return 1;
    default: return undefined;
  }
}

/** The interpreter context the steps of a replacement run in (m6 design 3.2): the effect's source and controller, the replaced event's roles and amount. */
export function replacementCtx(g: Game, e: Proposed, c: Candidate): ExecCtx {
  const src: GameObject | undefined = g.s.objects[c.source.id] ?? g.s.lki[c.source.id]?.object;
  // a shield whose source is unknown (no object, no last known information) still has a controller: its steps read no "this object"
  const stand = src ?? ({ id: c.source.id, zone: c.source.zone, controller: c.controller, owner: c.controller, timestamp: 0 } as unknown as GameObject);
  const cx = makeCtx(g, stand, { targets: [], steps: [] });
  cx.source = { id: c.source.id, zone: c.source.zone };
  cx.controller = c.controller;
  const sem = semOfNested(g, e);
  const amount = eventAmount(e);
  const event: EventContext = { ev: sem.ev, roles: sem.roles, before: {}, ...(amount !== undefined ? { amount } : {}), ...(e.ev === 'createToken' ? { token: e.token } : {}) };
  cx.event = event;
  return cx;
}

/** A step or phase in words: "draw", "declare attackers", "beginning of combat". */
const periodWords = (name: string): string => name.replace(/[0-9]+$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();

const describeEvent = (g: Game, e: Proposed): string => {
  switch (e.ev) {
    case 'draw': return `${g.player(e.player).name} would draw a card`;
    case 'damage': return 'damage would be dealt';
    case 'life': return `${g.player(e.player).name} would ${e.change === 'gain' ? 'gain' : 'lose'} ${e.amount} life`;
    case 'zoneChange': return e.to === 'battlefield' ? `${g.nameOf(e.object.id)} would enter the battlefield` : `${g.nameOf(e.object.id)} would be put into ${e.to === 'exile' ? 'exile' : `a ${e.to}`}`;
    case 'destroy': return `${g.nameOf(e.object.id)} would be destroyed`;
    case 'createToken': {
      const name = g.s.defs[e.token]?.name;
      return name === undefined ? 'tokens would be created' : `${e.count} ${tokenKindName(name)} token${e.count === 1 ? '' : 's'} would be created`;
    }
    case 'counters': return 'counters would be put or removed';
    case 'connive': return `${g.nameOf(e.object.id)} would connive`;
    case 'mill': return `${g.player(e.player).name} would mill ${e.count} card${e.count === 1 ? '' : 's'}`;
    case 'drawMany': return `${g.player(e.player).name} would draw ${e.count} card${e.count === 1 ? '' : 's'}`; // r4-repl
    case 'assemble': return `${g.nameOf(e.object.id)} would assemble a Contraption`; // edh-j-742
    case 'explore': return `${g.nameOf(e.object.id)} would explore`; // r4-repl
    case 'learn': return `${g.player(e.player).name} would learn`; // edh-j-503
    case 'planeswalk': return `${g.player(e.player).name} would planeswalk`; // edh-m-8
    case 'proliferate': return `${g.player(e.player).name} would proliferate`; // p2-replace-events-2
    case 'search': return `${g.player(e.player).name} would search a ${e.zone}`; // edh-zones-14
    case 'scry': return `${g.player(e.player).name} would scry ${e.count}`; // p2-replace-events-3
    case 'payLife': return `${g.player(e.player).name} would pay ${e.amount} life`; // std-library-4
    case 'step': return `${g.player(e.whose).name} would begin their ${periodWords(e.step)} step`;
    case 'phase': return `${g.player(e.whose).name} would begin their ${periodWords(e.phase)} phase`;
    case 'turn': return `${g.player(e.whose).name} would begin a turn`;
    case 'loseGame': return `${g.player(e.player).name} would lose the game`;
    default: return 'it would happen';
  }
};

/**
 * edh-fix-1 (CR 614.6, 110.5b, 122.6; Chatterfang ruling 2021-06-18, Divine Visitation, Worldwalker Helm ruling 2024-04-12): "anything else specified in the effect creating the token
 * (such as tapped, attacking, 'that token gains haste' ...) applies" to the tokens a replacement makes instead of, or in addition to, the creation it replaces: they enter
 * tapped (CR 110.5b) and with the counters the creating instruction gave (never attached to the original's object). Through the entering facts of the createToken
 * handler (effects/handlers/tokens-create.ts), never a write to the token.
 */
export function carryEnterFacts(cx: ExecCtx, e: Proposed): void {
  if (e.ev !== 'createToken' || e.enter === undefined) return;
  if (e.enter.tapped === true) cx.insteadTapped = true;
  if (e.enter.counters !== undefined && e.enter.counters.length > 0) cx.insteadCounters = e.enter.counters.map((c) => ({ kind: c.kind, count: c.count }));
}

/**
 * What happens instead, in the replacement's own words: the clause after its "would ..." condition ("that player loses that much life instead", "draw two cards instead",
 * "instead exile that card and create a 2/2 black Zombie creature token"); "something else happens instead" when the text has no such clause.
 */
function insteadWords(c: Candidate, b?: Extract<ReplacementBody, { b: 'instead' }>): string {
  const own = (c.text ?? '').replace(/\([^()]*\)/g, '').replace(/\s+/g, ' ').trim();
  const text = keywordReminder(own, c.sourceName) ?? own; // a keyword's line ("Dredge 4") in its reminder text
  for (const sentence of sentencesOf(text)) {
    if (!/\binstead\b/i.test(sentence)) continue;
    const would = sentence.search(/\bwould\b/i);
    const comma = would < 0 ? -1 : sentence.indexOf(', ', would);
    if (comma < 0) continue;
    const clause = withName(sentence.slice(comma + 2).replace(/[.!]$/, ''), c.sourceName);
    if (/\binstead\b/i.test(clause)) return clause.replace(/^you may /i, ''); // an optional effect was applied: what it did, not the choice
  }
  // CR 702.88a (Rebound: "exile it as it resolves"): a text with no "instead" clause whose first step moves the object itself to a zone names that move
  const first = b?.do[0] as { op?: string; what?: { ref?: string }; to?: { zone?: string } } | undefined;
  if (first?.op === 'move' && first.what?.ref === 'self' && first.to?.zone !== undefined) {
    const where = first.to.zone === 'exile' ? 'exiled' : `put into ${first.to.zone === 'hand' ? "its owner's hand" : `its owner's ${first.to.zone}`}`;
    return `${c.sourceName} is ${where} instead${/exile it as it resolves/i.test(c.text ?? '') ? ' (rebound)' : ''}`;
  }
  return 'something else happens instead';
}

/** The verb after a player's name ("draw" -> "draws", "have" -> "has"); a modal stays as it is. */
function thirdPerson(verb: string): string {
  const v = verb.toLowerCase();
  if (['may', 'can', "can't", 'cannot', 'must', 'would', 'could', 'should', 'might', 'will', "won't"].includes(v)) return verb;
  if (v === 'have') return 'has';
  if (v === 'are') return 'is';
  if (v === "don't") return "doesn't";
  if (v === 'do') return 'does';
  if (/(s|sh|ch|x|z|o)$/.test(v)) return `${verb}es`;
  if (/[^aeiou]y$/.test(v)) return `${verb.slice(0, -1)}ies`;
  return `${verb}s`;
}

/** Words before which a "you" is the subject of what follows ("instead that player skips that draw and you draw a card"). */
const SUBJECT_BEFORE: ReadonlySet<string> = new Set(['', 'and', 'then', 'instead', 'if', 'that', 'or', 'unless', 'as', 'when', 'where']);

/**
 * CR 109.5, 614.6: the replacement's words with its players named, so every reader knows who is meant: "you" (the effect's controller) and "your" by name,
 * "that player" by the player of the replaced event ("Notion Thief: Alice would draw a card; instead Alice skips that draw and Bob draws a card.").
 */
function playersNamed(g: Game, clause: string, e: Proposed, c: Candidate): string {
  const you = g.s.players.find((p) => p.id === c.controller)?.name;
  const them = 'player' in e && typeof e.player === 'string' ? g.s.players.find((p) => p.id === e.player)?.name : undefined;
  let out = them !== undefined ? clause.replace(/\bthat player\b/g, them) : clause;
  if (you === undefined) return out;
  out = out.replace(/\byour\b/g, `${you}'s`);
  return out.replace(/(^|\S+\s+)you\b(\s+([a-z']+))?/g, (_m, before: string, rest: string | undefined, verb: string | undefined) => {
    const prev = before.trim().replace(/,$/, '').toLowerCase();
    const subject = SUBJECT_BEFORE.has(prev) || before.trim().endsWith(',');
    return `${before}${you}${rest === undefined ? '' : subject && verb !== undefined ? ` ${thirdPerson(verb)}` : rest}`;
  });
}

/** CR 614.6: the original event never happens; the steps happen instead. */
export function applyInstead(g: Game, e: Proposed, b: Extract<ReplacementBody, { b: 'instead' }>, c: Candidate): Proposed | null {
  // CR 614.10: a step, phase or turn replaced with nothing else is skipped
  const skipped = e.ev === 'step' ? `their ${periodWords(e.step)} step` : e.ev === 'phase' ? `their ${periodWords(e.phase)} phase` : e.ev === 'turn' ? 'that turn' : undefined;
  if (skipped !== undefined && 'whose' in e) g.log(`${c.sourceName}: ${g.player(e.whose).name} skips ${skipped} instead.`, { rules: ['CR 614.1a', 'CR 614.10'], level: 'action' });
  else g.log(`${c.sourceName}: ${describeEvent(g, e)}; ${playersNamed(g, insteadWords(c, b), e, c)}.`, { rules: ['CR 614.1a', 'CR 614.6'], level: 'action' });
  const cx = replacementCtx(g, e, c);
  carryEnterFacts(cx, e); // edh-fix-1
  chooseOwnTargets(g, cx, b, c);
  runNested(cx, b.do);
  return null;
}

/**
 * edhj343 (CR 614.1a, 115.1, 601.2c; Words of War): the targets of the instructions of an `instead` body (`targets`) are chosen, by the effect's controller, as the
 * replacement applies, with the announcement functions a triggered ability uses (the source is the replacement's source; a target must be legal for it, so hexproof and
 * protection hold). No legal choice leaves the spec without targets: the steps that name it do nothing, and the event is still replaced.
 */
function chooseOwnTargets(g: Game, cx: ExecCtx, b: Extract<ReplacementBody, { b: 'instead' }>, c: Candidate): void {
  if (b.targets === undefined || b.targets.length === 0) return;
  const program = { targets: b.targets, steps: b.do };
  cx.program = program;
  for (const spec of b.targets) cx.targets.set(spec.id, []);
  try {
    const picked = announcer().chooseTargets(uncancellable(g), c.controller, [program], c.source.id, c.source.id, `${c.sourceName}'s replacement effect`, { s: g.s, player: c.controller, sourceId: c.source.id, costsPaid: {}, x: 0 }).targets;
    b.targets.forEach((spec, i) => cx.targets.set(spec.id, (picked[i] ?? []).map((choice) => slotFor(g, choice))));
  } catch (err) {
    if (!(err instanceof IllegalAction)) throw err;
  }
  recheckAll(cx);
}

/**
 * Merge wave 8 (audit D4; CR 614.1a, 614.5, 614.6): "instead A, then [the replaced event]": A happens first, then the replaced event itself, unchanged (its object,
 * amount and cause): the event returned is the modified event, which this effect has already applied to (effects/propose.ts keeps it in the used set).
 */
export function applyInsteadThen(g: Game, e: Proposed, b: Extract<ReplacementBody, { b: 'insteadThen' }>, c: Candidate): Proposed | null {
  // "If you do, put it onto the battlefield. If you don't, ...": the event goes on only if the condition holds after the steps
  const then = b.if !== undefined ? 'and whether it does depends on that' : 'then it does';
  g.log(`${c.sourceName}: ${describeEvent(g, e)}; something else happens first, ${then}.`, { rules: ['CR 614.1a', 'CR 614.6'], level: 'action' });
  const cx = replacementCtx(g, e, c);
  runNested(cx, b.do);
  // p2-replace-events-1 (CR 614.1a, 614.6): "If you do, put this land onto the battlefield. If you don't, put it into its owner's graveyard." the same event goes on
  // only if the condition holds after the steps; otherwise the same zone change goes elsewhere (its cause kept: the land played is still played, CR 305.1)
  if (b.if !== undefined && !evalCond(cx, b.if)) {
    if (b.otherwise === undefined || e.ev !== 'zoneChange') return null;
    // the same zone change, to a zone that is not the battlefield or a library (no entering facts, no position: effects/bodies/m5.ts#applyDestination for those)
    const to = b.otherwise.zone;
    if (to === 'battlefield' || to === 'library') return null;
    // CR 400.2: a card going to a hand is named only to the players who can see it where it is now
    const named = `${g.nameOf(e.object.id)} is put into ${to === 'exile' ? 'exile' : `its owner's ${to}`} instead (${c.sourceName}).`;
    const was = g.s.objects[e.object.id];
    const line = to === 'hand' && was !== undefined ? cardLine(g.s, seersOf(g.s, was), named, `A card is put into ${g.player(was.owner).name}'s hand instead (${c.sourceName}).`, seenPublicly(g.s, was)) : { text: named };
    g.log(line.text, { ...(line.privateText ? { privateText: line.privateText } : {}), rules: ['CR 614.1a', 'CR 614.6'], level: 'action' });
    return { ...e, to, destination: e.destination.cause !== undefined ? { cause: e.destination.cause } : {} };
  }
  return e;
}

/** The events a `skip` replaces (CR 614.10): a step, a phase, a turn, a draw ("skips that draw"). */
const SKIPPABLE: ReadonlySet<Proposed['ev']> = new Set<Proposed['ev']>(['step', 'phase', 'turn', 'draw']);

export const INSTEAD_BODY_KINDS: Pick<BodyKinds, 'instead' | 'insteadThen' | 'skip'> = {
  instead: {
    capabilities: ['instead', 'instead.targets' /* edhj343 */],
    fits: (_g, _e, b) => Array.isArray(b.do) && (b.targets === undefined || announcer().unsupportedForms({ targets: b.targets, steps: b.do }).length === 0),
    apply: (g, e, b, c) => applyInstead(g, e, b, c),
  },
  insteadThen: {
    capabilities: ['insteadThen', 'insteadThen.if' /* p2-replace-events-1: CR 614.1a, 614.6 */], // merge wave 8 (audit D4)
    fits: (_g, e, b) => Array.isArray(b.do) && (b.otherwise === undefined || (b.if !== undefined && e.ev === 'zoneChange' && b.otherwise.zone !== 'battlefield' && b.otherwise.zone !== 'library')),
    apply: (g, e, b, c) => applyInsteadThen(g, e, b, c),
  },
  skip: {
    capabilities: ['skip'],
    fits: (_g, e) => SKIPPABLE.has(e.ev),
    apply: (g, e, _b, c) => {
      const what = e.ev === 'step' ? `the ${periodWords(e.step)} step` : e.ev === 'phase' ? `the ${periodWords(e.phase)} phase` : e.ev === 'turn' ? (e.extra ? 'an extra turn' : 'a turn') : 'that draw';
      const whose = e.ev === 'draw' ? e.player : e.ev === 'step' || e.ev === 'phase' || e.ev === 'turn' ? e.whose : null;
      g.log(`${whose ? g.player(whose).name : 'A player'} skips ${what} (${c.sourceName}).`, { rules: ['CR 614.10'], level: 'action' });
      return null;
    },
  },
};
