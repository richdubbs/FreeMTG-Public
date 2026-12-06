/**
 * A by-hand step (manualResolve) the bot controls: the parts it can read for sure are carried out, choosing the least bad legal option (CR 608.2c: the
 * instructions of a resolving spell or ability are followed as far as possible). Only a text made wholly of the bot's own mandatory losses is read:
 * "Discard a card", "Discard two cards", "Discard your hand", "Sacrifice a creature, an artifact, and a land", "You lose 2 life", joined by "and" or
 * ", then". Anything else (a choice, a condition, another player, a number the bot can't read) leaves the whole step undone with a note, as before:
 * a guess could cheat.
 */
import { manualSacrificeDenial, type ManualOp, type ManualResolveDecision, type ObjectId } from '@openmtg/engine';
import { battlefield, hand, isType, type Ctx } from './context';
import { cardsToShed } from './hand';
import { value } from './value';

type Part =
  | { kind: 'discard'; count: number | 'hand' }
  | { kind: 'sacrifice'; items: { type: string; count: number }[] }
  | { kind: 'lose'; amount: number };

const NUMBERS: Readonly<Record<string, number>> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const num = (w: string): number | undefined => (/^\d+$/.test(w) ? Number(w) : NUMBERS[w]);

/** The permanent kinds a sacrifice item may name, with the engine's card type they stand for (undefined: any permanent). */
const KINDS: Readonly<Record<string, string | undefined>> = {
  creature: 'Creature', artifact: 'Artifact', land: 'Land', enchantment: 'Enchantment', planeswalker: 'Planeswalker', battle: 'Battle', permanent: undefined,
};

function sacrificeItem(text: string): { type: string; count: number } | null {
  const m = /^(\w+) (\w+?)s?$/.exec(text);
  if (!m) return null;
  const count = num(m[1]!);
  if (count === undefined || !(m[2]! in KINDS)) return null;
  if ((m[1] === 'a' || m[1] === 'an') && text.endsWith('s')) return null;
  return { type: m[2]!, count };
}

function part(clause: string): Part | null {
  const c = clause.replace(/^you /, '');
  if (c === 'discard your hand') return { kind: 'discard', count: 'hand' };
  let m = /^discard (\w+) cards?$/.exec(c);
  if (m) {
    const n = num(m[1]!);
    return n === undefined ? null : { kind: 'discard', count: n };
  }
  m = /^lose (\w+) life$/.exec(c);
  if (m) {
    const n = num(m[1]!);
    return n === undefined || m[1] === 'a' || m[1] === 'an' ? null : { kind: 'lose', amount: n };
  }
  m = /^sacrifice (.+)$/.exec(c);
  if (m) {
    const items = m[1]!.split(/,\s*(?:and\s+)?|\s+and\s+/).map((t) => sacrificeItem(t.trim()));
    return items.length > 0 && items.every((i) => i !== null) ? { kind: 'sacrifice', items: items as { type: string; count: number }[] } : null;
  }
  return null;
}

/** The parts of the whole text, in order, or null when any sentence is not one of the readable shapes (fail closed). */
export function byHandParts(text: string): Part[] | null {
  const sentences = text.split(/(?<=\.)\s+|\r?\n/).map((t) => t.trim()).filter((t) => t !== '');
  if (sentences.length === 0) return null;
  const out: Part[] = [];
  for (const sentence of sentences) {
    if (!sentence.endsWith('.')) return null;
    const body = sentence.slice(0, -1).toLowerCase();
    for (const clause of body.split(/,? and (?=(?:you )?(?:discard|sacrifice|lose)\b)|, then /)) {
      const p = part(clause.trim());
      if (!p) return null;
      out.push(p);
    }
  }
  return out;
}

/**
 * The sacrifices (CR 701.21a: only the bot's own permanents), a different permanent for each one asked (an artifact creature is the creature or the
 * artifact, not both): as many as can be made (CR 609.3), and among those the set of least total value. Each kind's six cheapest are tried.
 */
function sacrifices(ctx: Ctx, items: { type: string; count: number }[], used: Set<ObjectId>): ObjectId[] {
  const worth = new Map<ObjectId, number>();
  const of = (type: string): ObjectId[] => {
    const t = KINDS[type];
    const ids = battlefield(ctx, ctx.me).filter((id) => !used.has(id) && (t === undefined || isType(ctx, id, t)) && manualSacrificeDenial(ctx.state, ctx.me, id) === null);
    for (const id of ids) if (!worth.has(id)) worth.set(id, value(ctx, id));
    return ids.sort((a, b) => worth.get(a)! - worth.get(b)!).slice(0, 6 + items.reduce((n, i) => n + i.count, 0));
  };
  const slots = items.flatMap((it) => Array.from({ length: it.count }, () => of(it.type)));
  let best: { ids: ObjectId[]; cost: number } = { ids: [], cost: 0 };
  let tries = 0;
  const walk = (i: number, ids: ObjectId[], cost: number): void => {
    if (++tries > 20000) return;
    if (i === slots.length) {
      if (ids.length > best.ids.length || (ids.length === best.ids.length && cost < best.cost)) best = { ids: [...ids], cost };
      return;
    }
    const free = slots[i]!.filter((id) => !ids.includes(id));
    for (const id of free) walk(i + 1, [...ids, id], cost + worth.get(id)!);
    if (free.length === 0) walk(i + 1, ids, cost);
  };
  walk(0, [], 0);
  for (const id of best.ids) used.add(id);
  return best.ids;
}

/** The adjustments that carry out the step, or null when the bot can't read it for sure (then nothing is done, as before). */
export function byHandOps(ctx: Ctx, d: ManualResolveDecision): ManualOp[] | null {
  // a step the engine already did part of (`done`): what is left can't be told apart from the text for sure
  if (d.player !== ctx.me || (d.step ?? 0) > 0 || (d.done ?? []).length > 0) return null;
  const parts = byHandParts(d.text);
  if (!parts) return null;
  const ops: ManualOp[] = [];
  const discarded = new Set<ObjectId>();
  const sacrificed = new Set<ObjectId>();
  for (const p of parts) {
    if (p.kind === 'discard') {
      const cards = hand(ctx, ctx.me).filter((id) => !discarded.has(id));
      const chosen = p.count === 'hand' ? cards : cardsToShed(ctx, cards, Math.min(p.count, cards.length), true);
      for (const id of chosen) {
        discarded.add(id);
        ops.push({ op: 'discard', object: id });
      }
    } else if (p.kind === 'sacrifice') {
      for (const id of sacrifices(ctx, p.items, sacrificed)) ops.push({ op: 'sacrifice', object: id });
    } else if (p.amount > 0) ops.push({ op: 'life', player: ctx.me, delta: -p.amount });
  }
  return ops;
}
