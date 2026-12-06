/**
 * Doublers and other boosters: a permanent whose static ability makes more of what the bot's other cards do. Token doublers (Parallel Lives, Anointed
 * Procession: a replacement of creating tokens, CR 614.1a, 111.1), +1/+1 counter boosters (Hardened Scales, Corpsejack Menace, Doubling Season: a
 * replacement of putting counters, CR 614.1a, 122.6) and extra enter triggers (Panharmonicon, CR 603.2d). Such a permanent goes down before the play in
 * hand it boosts, when the mana pays for both, so the boost is not wasted. A booster that works for every player (Primal Vigor) is cast only when the
 * bot's side gains more from it than the opponents' side.
 */
import type { AbilityDef, Chars, ObjectId } from '@openmtg/engine';
import { hand, type Ctx } from './context';
import { manaUnits, payableThen } from './mana';
import { isMain, type Window } from './windows';

export type Boost = 'tokens' | 'counters' | 'enters';

interface Boosts { kinds: Set<Boost>; symmetric: boolean }

type Rec = Record<string, unknown>;

/** What a permanent's static abilities boost, and whether every boost also applies to the other players (Primal Vigor). */
export function boostsOf(abilities: readonly AbilityDef[]): Boosts {
  const kinds = new Set<Boost>();
  let mine = 0;
  let any = 0;
  for (const a of abilities) {
    if (a.kind !== 'static') continue;
    for (const e of ((a as unknown as { effects?: readonly Rec[] }).effects ?? [])) {
      const r = e['replaces'] as Rec | undefined;
      const body = e['body'] as Rec | undefined;
      const count = body?.['count'] as { mul?: number; add?: number } | undefined;
      if (e['s'] === 'replace' && r && body?.['b'] === 'modify' && count && ((count.mul ?? 1) > 1 || (count.add ?? 0) > 0)) {
        if (r['ev'] === 'createToken') { kinds.add('tokens'); if (r['player'] === 'you') mine++; else any++; }
        if (r['ev'] === 'counters' && r['change'] === 'put' && (r['kind'] === undefined || r['kind'] === '+1/+1')) {
          kinds.add('counters');
          if ((r['on'] as Rec | undefined)?.['controller'] === 'you') mine++; else any++;
        }
      }
      const cause = e['cause'] as Rec | undefined;
      if (e['s'] === 'triggerMod' && (e['additional'] as number) > 0 && cause?.['ev'] === 'zoneChange' && cause['to'] === 'battlefield') {
        kinds.add('enters');
        if ((e['abilitiesOf'] as Rec | undefined)?.['controller'] === 'you') mine++; else any++;
      }
    }
  }
  return { kinds, symmetric: any > 0 && mine === 0 };
}

function walk(x: unknown, hit: (r: Rec) => boolean): boolean {
  if (Array.isArray(x)) return x.some((y) => walk(y, hit));
  if (x === null || typeof x !== 'object') return false;
  const r = x as Rec;
  return hit(r) || Object.values(r).some((v) => walk(v, hit));
}

const makesTokens = (x: unknown): boolean => walk(x, (r) => r['op'] === 'createToken' && ((r['who'] as Rec | undefined)?.['ref'] ?? 'you') === 'you');
const putsCounters = (x: unknown): boolean => walk(x, (r) => r['op'] === 'putCounters' && r['kind'] === '+1/+1');
const entersSelf = (a: AbilityDef): boolean => a.kind === 'triggered'
  && a.trigger.on.some((e) => { const r = e as unknown as Rec; return r['ev'] === 'zoneChange' && r['to'] === 'battlefield' && (r['subject'] as Rec | undefined)?.['self'] === true; });

/**
 * Whether casting this card now gives a booster of `kind` something to do: a spell that creates tokens or puts +1/+1 counters, or a permanent whose own
 * "when ~ enters" trigger does (for `enters`: any enter trigger of an artifact or creature).
 */
export function fedNow(c: Chars, abilities: readonly AbilityDef[], kind: Boost): boolean {
  if (kind === 'enters') return (c.types.includes('Creature') || c.types.includes('Artifact')) && abilities.some(entersSelf);
  const test = kind === 'tokens' ? makesTokens : putsCounters;
  return abilities.some((a) => (a.kind === 'spell' || entersSelf(a)) && test((a as { effect?: unknown }).effect));
}

/** Whether a permanent on the battlefield keeps feeding a booster of `kind` (a trigger or ability that creates tokens or puts +1/+1 counters). */
function feedsLater(abilities: readonly AbilityDef[], kind: Boost): boolean {
  if (kind === 'enters') return false;
  const test = kind === 'tokens' ? makesTokens : putsCounters;
  return abilities.some((a) => (a.kind === 'triggered' || a.kind === 'activated') && test((a as { effect?: unknown }).effect));
}

function abilitiesOf(ctx: Ctx, id: ObjectId): readonly AbilityDef[] {
  const o = ctx.view.objects[id];
  return ctx.view.defs[o?.defId ?? '']?.faces[0]?.abilities ?? [];
}

/**
 * The plays in hand a booster would make bigger if it went down first, and that the mana still pays for once it is cast (CR 601.2g-h): each with its
 * score at the moment. Empty outside the bot's main phase.
 */
let scoring = false;
export function boostedPlays(ctx: Ctx, id: ObjectId | null, c: Chars, abilities: readonly AbilityDef[], w: Window, scoreCast: (h: ObjectId) => number): number[] {
  if (!isMain(w) || scoring) return [];
  scoring = true; // a booster in hand weighed for another booster is not weighed for its own boosts again
  try { return boosted(ctx, id, c, abilities, scoreCast); } finally { scoring = false; }
}

function boosted(ctx: Ctx, id: ObjectId | null, c: Chars, abilities: readonly AbilityDef[], scoreCast: (h: ObjectId) => number): number[] {
  const { kinds } = boostsOf(abilities);
  if (kinds.size === 0) return [];
  const units = manaUnits(ctx);
  const out: number[] = [];
  for (const h of hand(ctx, ctx.me)) {
    if (h === id) continue;
    const o = ctx.chars(h);
    if (!o || o.types.includes('Land') || !o.manaCost) continue;
    if (![...kinds].some((k) => fedNow(o, abilitiesOf(ctx, h), k))) continue;
    if (!payableThen(units, c.manaCost ?? [], [], o.manaCost)) continue;
    const score = scoreCast(h);
    if (score > 0) out.push(score);
  }
  return out;
}

/**
 * A booster that works for every player (Primal Vigor) where the opponents have at least as much for it to boost as the bot: its permanents that keep
 * making tokens or +1/+1 counters, against the bot's such permanents and the cards in its hand that do. Then the bot keeps it in hand.
 */
export function helpsOpponentsMore(ctx: Ctx, abilities: readonly AbilityDef[]): boolean {
  const { kinds, symmetric } = boostsOf(abilities);
  if (!symmetric) return false;
  let mine = 0;
  let theirs = 0;
  for (const id of ctx.view.zones.battlefield) {
    const ab = abilitiesOf(ctx, id);
    if (![...kinds].some((k) => feedsLater(ab, k))) continue;
    if (ctx.view.objects[id]?.controller === ctx.me) mine++; else theirs++;
  }
  for (const h of hand(ctx, ctx.me)) {
    const o = ctx.chars(h);
    const ab = abilitiesOf(ctx, h);
    if (o && [...kinds].some((k) => fedNow(o, ab, k) || feedsLater(ab, k))) mine++;
  }
  return theirs >= mine;
}

/**
 * Extra damage the bot's permanents add to a source of these colors it controls when it damages an opponent or their permanent ("it deals that much
 * damage plus 2 instead", Torbran, Thane of Red Fell; a replacement, CR 614.1a, 120.3). 0 when nothing adds any.
 */
export function damageBonus(ctx: Ctx, colors: readonly string[] | undefined): number {
  if (!colors || colors.length === 0) return 0;
  let n = 0;
  for (const id of ctx.view.zones.battlefield) {
    if (ctx.view.objects[id]?.controller !== ctx.me) continue;
    for (const a of abilitiesOf(ctx, id)) {
      if (a.kind !== 'static') continue;
      for (const e of ((a as unknown as { effects?: readonly Rec[] }).effects ?? [])) {
        const r = e['replaces'] as Rec | undefined;
        const body = e['body'] as Rec | undefined;
        const add = (body?.['amount'] as { add?: number } | undefined)?.add ?? 0;
        if (e['s'] !== 'replace' || r?.['ev'] !== 'damage' || body?.['b'] !== 'modify' || add <= 0 || r['combat'] !== undefined) continue;
        const src = r['source'] as { controller?: string; colors?: string[] } | undefined;
        const to = r['recipient'] as { player?: string } | undefined;
        if (src?.controller !== 'you' || to?.player !== 'opponent') continue;
        if (src.colors && !src.colors.some((x) => colors.includes(x))) continue;
        n += add;
      }
    }
  }
  return n;
}

/**
 * Damage a spell loses on its way to each recipient ("If a spell would deal damage to a permanent or player, it deals that much damage minus 1 to that
 * permanent or player instead", Benevolent Unicorn; a replacement, CR 614.1a, 616.1): of every permanent on the battlefield, whoever controls it. Only
 * reductions that name no recipient are counted. 0 when nothing reduces spell damage.
 */
export function spellDamageLoss(ctx: Ctx): number {
  let n = 0;
  for (const id of ctx.view.zones.battlefield) {
    for (const a of abilitiesOf(ctx, id)) {
      if (a.kind !== 'static') continue;
      for (const e of ((a as unknown as { effects?: readonly Rec[] }).effects ?? [])) {
        const r = e['replaces'] as Rec | undefined;
        const body = e['body'] as Rec | undefined;
        if (e['s'] !== 'replace' || r?.['ev'] !== 'damage' || body?.['b'] !== 'modify' || r['recipient'] !== undefined || r['combat'] !== undefined) continue;
        if ((r['source'] as { stackKind?: string } | undefined)?.stackKind !== 'spell') continue;
        const add = (body['amount'] as { add?: unknown } | undefined)?.add;
        const minus = typeof add === 'number' ? -add
          : (add as { q?: string; op?: string; args?: unknown[] } | undefined)?.q === 'math' && (add as { op?: string }).op === '-' && (add as { args: unknown[] }).args[0] === 0
            && typeof (add as { args: unknown[] }).args[1] === 'number' ? (add as { args: number[] }).args[1]! : 0;
        if (minus > 0) n += minus;
      }
    }
  }
  return n;
}

/** The source being weighed is a spell (the card being cast, or a spell on the stack), not an ability of a permanent (CR 113.3, 120.3). */
export function spellSource(ctx: Ctx, sourceId: ObjectId | null): boolean {
  if (sourceId === null) return true;
  const o = ctx.view.objects[sourceId];
  return o?.zone === 'hand' || (o?.zone === 'stack' && o.stack?.kind === 'spell');
}
