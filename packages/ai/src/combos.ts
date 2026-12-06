/**
 * Two-card loops read ahead: permanents of one player that together repeat an action without end (CR 732.1a, 732.2), so the player can win at once
 * (endless hasty tokens, life drained without end, damage without end) or make mana without end. Read from the ability model only, never by card name:
 *
 * - a life cycle: triggered abilities whose life gain or loss each triggers the other (Sanguine Bond and Exquisite Blood);
 * - an untap cycle: a "{T}: create a token that's a copy of" ability whose copied creature untaps the tapped source as it enters (Kiki-Jiki, Mirror
 *   Breaker with Pestermite, Deceiver Exarch or Zealous Conscripts; Splinter Twin on Deceiver Exarch or Pestermite);
 * - a counter cost made good again: a "remove a +1/+1 counter from this: it deals damage" ability with lifelink and a "whenever you gain life, put a +1/+1
 *   counter on" trigger (Walking Ballista with Heliod, Sun-Crowned), or a "put a -1/-1 counter on this: untap this" ability on a mana creature with a
 *   replacement that puts one fewer such counter (Devoted Druid with Vizier of Remedies, CR 614.1a).
 *
 * The bot also assembles and runs its own loops: its tutors take the missing piece (`missingLoopPiece`), and it runs the untap cycle (`loopActivation`) and
 * the Heliod and Walking Ballista cycle (`loopLifelinkActivation`, `counterLoopPing`).
 *
 * Loops that need mana or a third card each time round (Thopter Foundry with Sword of the Meek, Isochron Scepter with Dramatic Reversal) are not read.
 */
import type { AbilityDef, ObjectId, PlayerId } from '@openmtg/engine';
import { canTapToAttack, controller, creatures, hand, isMyTurn, life, pt, step, type Ctx } from './context';
import { programOf } from './intent';
import { matches } from './targets';

type Node = { [k: string]: unknown };
const obj = (x: unknown): Node | undefined => (x !== null && typeof x === 'object' ? (x as Node) : undefined);
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const isYou = (r: unknown): boolean => r === 'you' || obj(r)?.ref === 'you';

/** One ability and the permanent (or entering spell) that has it; `extra` are other objects the ability needs (the Aura that grants it). */
interface Held { holder: ObjectId; def: AbilityDef; extra: ObjectId[] }

/** Every step of a program, inside "may", "if" and modes. */
function stepsOf(p: unknown): Node[] {
  const prog = obj(p);
  if (!prog) return [];
  const out: Node[] = [];
  const walk = (steps: unknown): void => {
    for (const st of arr(steps)) {
      const s = obj(st);
      if (!s) continue;
      out.push(s);
      walk(s.do); walk(s.otherwise); walk(s.then); walk(s.else);
    }
  };
  walk(prog.steps);
  for (const m of arr(obj(prog.modes)?.options)) walk(obj(obj(m)?.program)?.steps);
  return out;
}
/** The target specs of a program, its modes' included. */
function specsOf(p: unknown): Node[] {
  const prog = obj(p);
  if (!prog) return [];
  return [...arr(prog.targets), ...arr(obj(prog.modes)?.options).flatMap((m) => arr(obj(obj(m)?.program)?.targets))].map(obj).filter((x): x is Node => !!x);
}

/** The abilities an Aura or Equipment grants to what it is attached to (CR 613.1f: "enchanted creature has ..."). */
function granted(ctx: Ctx, id: ObjectId): AbilityDef[] {
  const out: AbilityDef[] = [];
  for (const { def } of ctx.chars(id)?.abilities ?? []) {
    if (def.kind !== 'static') continue;
    for (const e of def.effects) {
      const x = obj(e);
      if (x?.s !== 'continuous' || obj(x.affects)?.ref !== 'attachedTo') continue;
      for (const m of arr(x.mods)) for (const a of arr(obj(m)?.add)) if (obj(a)?.kind === 'activated' || obj(a)?.kind === 'triggered') out.push(a as AbilityDef);
    }
  }
  return out;
}

/** The abilities of `you`'s permanents, with the spell `entering` as if it had resolved (a permanent spell, or an Aura on the object it targets). */
function held(ctx: Ctx, you: PlayerId, entering?: ObjectId): Held[] {
  const out: Held[] = [];
  const ids = ctx.view.zones.battlefield.filter((id) => controller(ctx, id) === you);
  for (const id of ids) for (const { def } of ctx.chars(id)?.abilities ?? []) out.push({ holder: id, def, extra: [] });
  // an Aura or Equipment that grants an ability belongs to the loop of what it is attached to
  for (const id of ctx.view.zones.battlefield) {
    const to = ctx.view.objects[id]?.attachedTo;
    if (typeof to !== 'string' || !ids.includes(to as ObjectId) || granted(ctx, id).length === 0) continue;
    for (const h of out) if (h.holder === to && granted(ctx, id).some((g) => g.text === h.def.text)) h.extra.push(id);
  }
  if (entering !== undefined) {
    const c = ctx.chars(entering);
    const o = ctx.view.objects[entering];
    if (c && o?.stack?.kind === 'spell') {
      if (c.subtypes.includes('Aura')) {
        const t = o.stack.targets.flat().find((x) => x.kind === 'object');
        if (t && t.kind === 'object' && controller(ctx, t.id) === you) for (const def of granted(ctx, entering)) out.push({ holder: t.id, def, extra: [entering] });
      } else if (!c.types.every((t) => t === 'Instant' || t === 'Sorcery' || t === 'Kindred')) {
        for (const { def } of c.abilities) out.push({ holder: entering, def, extra: [] });
      }
    }
  }
  return out;
}

const noMana = (def: AbilityDef): boolean => def.kind === 'activated' && arr(obj(def.cost)?.mana).length === 0;
const unlimited = (def: AbilityDef): boolean => (def as { limit?: unknown }).limit === undefined;
const hasLifelink = (ctx: Ctx, id: ObjectId): boolean => (ctx.chars(id)?.abilities ?? []).some(({ def }) => def.kind === 'keyword' && (def as { keyword?: string }).keyword === 'lifelink');
const grantsLifelink = (def: AbilityDef): boolean => JSON.stringify(programOf(def) ?? (def.kind === 'static' ? def.effects : [])).includes('"keyword":"lifelink"');
const entersTrigger = (def: AbilityDef): boolean => def.kind === 'triggered'
  && arr(obj(def.trigger)?.on).some((e) => obj(e)?.ev === 'zoneChange' && obj(obj(e)?.subject)?.self === true && obj(e)?.to === 'battlefield');

/** Life events a trigger waits for and a program makes, as "gain:you" or "loss:opponent", read for the ability's controller. */
function lifeTriggers(def: AbilityDef): string[] {
  if (def.kind !== 'triggered' || !unlimited(def)) return [];
  return arr(obj(def.trigger)?.on).flatMap((e) => {
    const x = obj(e);
    if (x?.ev !== 'life' || (x.change !== 'gain' && x.change !== 'loss')) return [];
    const who = x.player === 'you' || x.player === 'opponent' ? [x.player] : ['you', 'opponent'];
    return who.map((w) => `${x.change}:${w}`);
  });
}
function lifeMade(def: AbilityDef): string[] {
  const prog = programOf(def);
  const specs = specsOf(prog);
  const rel = (who: unknown): string | undefined => {
    if (isYou(who)) return 'you';
    const w = obj(who);
    if (w?.ref === 'target') return obj(specs.find((s) => s.id === w.id)?.players)?.who === 'opponent' ? 'opponent' : undefined;
    if (w?.ref === 'each' && obj(w.players)?.who === 'opponent') return 'opponent';
    return undefined;
  };
  return stepsOf(prog).flatMap((s) => {
    const r = rel(s.who);
    return r === undefined ? [] : s.op === 'gainLife' ? [`gain:${r}`] : s.op === 'loseLife' ? [`loss:${r}`] : [];
  });
}

/** Whether `untapper`'s "enters" ability can untap `source` (a target permanent it may choose, CR 115.1). */
function untapsOnEnter(ctx: Ctx, you: PlayerId, untapper: Held[], source: ObjectId): boolean {
  const as = { ...ctx, me: you };
  return untapper.some(({ def }) => {
    if (!entersTrigger(def)) return false;
    const prog = programOf(def);
    const specs = specsOf(prog);
    return stepsOf(prog).some((s) => s.op === 'untap' && obj(s.what)?.ref === 'target'
      && matches(as, source, obj(specs.find((t) => t.id === obj(s.what)?.id)?.filter) as never));
  });
}

/**
 * `you`'s cards outside the battlefield (in hand, or shown by a search of the library) read as if they were permanents `you` controls: a permanent card
 * brings its own abilities, an Aura card the abilities it would grant to each of `you`'s creatures (Splinter Twin).
 */
function asIfInPlay(ctx: Ctx, you: PlayerId, cards: readonly ObjectId[]): { ctx: Ctx; held: Held[] } {
  const set = new Set(cards);
  const chars = (id: ObjectId): ReturnType<Ctx['chars']> => {
    const c = ctx.chars(id);
    return c && set.has(id) ? { ...c, controller: you } : c;
  };
  const as: Ctx = { ...ctx, chars };
  const out: Held[] = [];
  const mine = ctx.view.zones.battlefield.filter((id) => controller(ctx, id) === you && ctx.chars(id)?.types.includes('Creature'));
  for (const id of cards) {
    const c = ctx.chars(id);
    if (!c || c.types.every((t) => t === 'Instant' || t === 'Sorcery' || t === 'Kindred' || t === 'Land')) continue;
    if (c.subtypes.includes('Aura')) { for (const to of mine) for (const def of granted(ctx, id)) out.push({ holder: to, def, extra: [id] }); continue; }
    for (const { def } of c.abilities) out.push({ holder: id, def, extra: [] });
  }
  return { ctx: as, held: out };
}

/** The loops `you`'s permanents make, each as the objects in it; `cards` are cards read as if they were on the battlefield too (`asIfInPlay`). */
function loopsOf(ctx0: Ctx, you: PlayerId, entering?: ObjectId, cards: readonly ObjectId[] = []): ObjectId[][] {
  const more = cards.length > 0 ? asIfInPlay(ctx0, you, cards) : undefined;
  const ctx = more?.ctx ?? ctx0;
  const hs = [...held(ctx, you, entering), ...(more?.held ?? [])];
  const loops: ObjectId[][] = [];
  const of = (id: ObjectId): Held[] => hs.filter((h) => h.holder === id);
  const holders = [...new Set(hs.map((h) => h.holder))];
  const as = { ...ctx, me: you };
  // a life cycle: A's life event triggers B and B's triggers A (two different objects)
  for (const a of hs) for (const b of hs) {
    if (a.holder === b.holder) continue;
    const ta = lifeTriggers(a.def);
    const tb = lifeTriggers(b.def);
    if (lifeMade(a.def).some((e) => tb.includes(e)) && lifeMade(b.def).some((e) => ta.includes(e))) loops.push([a.holder, b.holder, ...a.extra, ...b.extra]);
  }
  for (const h of hs) {
    const def = h.def;
    if (def.kind !== 'activated' || !unlimited(def)) continue;
    const cost = obj(def.cost) ?? {};
    const prog = programOf(def);
    const steps = stepsOf(prog);
    const specs = specsOf(prog);
    // an untap cycle: "{T}: create a token that's a copy of <creature>", whose copy untaps the source as it enters
    if (cost.tap === true && arr(cost.other).length === 0) {
      for (const s of steps) {
        if (s.op !== 'copy' || s.result !== 'token') continue;
        const w = obj(s.what);
        const copied = w?.ref === 'self' ? [h.holder]
          : w?.ref === 'target' ? holders.filter((id) => ctx.chars(id)?.types.includes('Creature') && matches(as, id, obj(specs.find((t) => t.id === w.id)?.filter) as never)) : [];
        for (const c of copied) if (untapsOnEnter(ctx, you, of(c), h.holder)) loops.push([...new Set([h.holder, c, ...h.extra])]);
      }
    }
    if (!noMana(def) || cost.tap === true) continue;
    const other = arr(cost.other).map(obj);
    if (other.length !== 1 || other[0]?.self !== true) continue;
    const k = other[0].counter;
    // "Remove a +1/+1 counter from this: it deals damage", with lifelink, and "whenever you gain life, put a +1/+1 counter on" it
    if (other[0].kind === 'removeCounters' && steps.some((s) => s.op === 'damage' && obj(s.source)?.ref === 'self')) {
      const linker = hasLifelink(ctx, h.holder) ? h.holder : hs.find((g) => g.holder !== h.holder && grantsLifelink(g.def))?.holder;
      if (linker === undefined) continue;
      for (const g of hs) {
        if (g.def.kind !== 'triggered' || !lifeTriggers(g.def).includes('gain:you')) continue;
        const gp = programOf(g.def);
        const gs = specsOf(gp);
        const feeds = stepsOf(gp).some((s) => s.op === 'putCounters' && s.kind === k
          && (obj(s.on)?.ref === 'target' ? matches(as, h.holder, obj(gs.find((t) => t.id === obj(s.on)?.id)?.filter) as never) : obj(s.on)?.ref === 'self' && g.holder === h.holder));
        if (feeds) loops.push([...new Set([h.holder, g.holder, linker, ...h.extra, ...g.extra])]);
      }
    }
    // "Put a -1/-1 counter on this: untap this" on a mana creature, with a replacement that puts one fewer such counter (CR 614.1a)
    if (other[0].kind === 'putCounters' && steps.some((s) => s.op === 'untap' && obj(s.what)?.ref === 'self')
      && of(h.holder).some((x) => (x.def as { isMana?: boolean }).isMana === true && obj(x.def.kind === 'activated' ? x.def.cost : undefined)?.tap === true)) {
      for (const g of hs) {
        if (g.def.kind !== 'static') continue;
        const fewer = g.def.effects.some((e) => {
          const x = obj(e);
          const r = obj(x?.replaces);
          const add = obj(obj(obj(x?.body)?.count)?.add);
          const less = typeof obj(obj(x?.body)?.count)?.add === 'number' ? (obj(obj(x?.body))!.count as { add: number }).add < 0
            : add?.q === 'math' && add.op === '-' && arr(add.args)[0] === 0 && typeof arr(add.args)[1] === 'number' && (arr(add.args)[1] as number) >= 1;
          return x?.s === 'replace' && r?.ev === 'counters' && r.change === 'put' && r.kind === k && obj(x.body)?.b === 'modify' && less && matches(as, h.holder, obj(r.on) as never);
        });
        if (fewer) loops.push([...new Set([h.holder, g.holder, ...h.extra])]);
      }
    }
  }
  return loops;
}

const cache = new WeakMap<object, Map<PlayerId, Set<ObjectId>>>();

/** Whether the permanent `id` is part of a loop its controller can start now (removing it breaks the loop). */
export function loopPiece(ctx: Ctx, id: ObjectId): boolean {
  const you = controller(ctx, id);
  if (you == null) return false;
  let m = cache.get(ctx.view);
  if (!m) { m = new Map(); cache.set(ctx.view, m); }
  let pieces = m.get(you);
  if (!pieces) {
    try { pieces = new Set(loopsOf(ctx, you).flat()); } catch { pieces = new Set(); }
    m.set(you, pieces);
  }
  return pieces.has(id);
}

/** Whether the spell `id` on the stack would complete a loop for its controller as it resolves (the second card of the pair). */
export function stackCompletesLoop(ctx: Ctx, id: ObjectId): boolean {
  const you = controller(ctx, id) ?? ctx.view.objects[id]?.controller;
  if (you == null || ctx.view.objects[id]?.stack?.kind !== 'spell') return false;
  try { return loopsOf(ctx, you, id).some((l) => l.includes(id)); } catch { return false; }
}

/**
 * Whether the bot's untap loop still has to run: in its precombat main phase, while the creatures that can attack this turn have less power than twice
 * the opponents' life. Each pass of Kiki-Jiki, Mirror Breaker with Pestermite (or Splinter Twin on Deceiver Exarch) makes one more hasty copy (CR 702.10b);
 * the bound makes the loop end.
 */
function loopShort(ctx: Ctx): boolean {
  if (!isMyTurn(ctx) || step(ctx) !== 'main1') return false;
  const power = creatures(ctx, ctx.me).filter((c) => canTapToAttack(ctx, c)).reduce((n, c) => n + Math.max(0, pt(ctx, c).power), 0);
  const lives = ctx.opps.reduce((n, o) => n + Math.max(0, life(ctx, o)), 0);
  return power < 2 * lives;
}

/** Untapping the bot's own tapped `id` restarts its live untap loop, which still has to run (`loopShort`). */
export function loopUntap(ctx: Ctx, id: ObjectId): boolean {
  return controller(ctx, id) === ctx.me && ctx.view.objects[id]?.tapped === true && loopPiece(ctx, id) && loopShort(ctx);
}

/** `def` of the bot's `source` is the "{T}: create a token that's a copy of" ability of its live untap loop, which still has to run (`loopShort`). */
export function loopActivation(ctx: Ctx, source: ObjectId, def: AbilityDef): boolean {
  if (def.kind !== 'activated' || obj(def.cost)?.tap !== true || controller(ctx, source) !== ctx.me || !loopPiece(ctx, source)) return false;
  return stepsOf(programOf(def)).some((s) => s.op === 'copy' && s.result === 'token') && loopShort(ctx);
}

/**
 * Whether the bot's own card `id` (in its library, as a search shows it, or in its hand) is the missing piece of a loop with the bot's permanents and the
 * cards in its hand: Pestermite with Kiki-Jiki, Mirror Breaker in play or in hand, Walking Ballista with Heliod, Sun-Crowned. A loop the bot already holds
 * without it needs no other piece.
 */
export function missingLoopPiece(ctx: Ctx, id: ObjectId): boolean {
  if (ctx.view.objects[id]?.zone === 'battlefield') return false;
  const inHand = hand(ctx, ctx.me).filter((x) => x !== id);
  try {
    if (loopsOf(ctx, ctx.me, undefined, inHand).length > 0) return false;
    return loopsOf(ctx, ctx.me, undefined, [...inHand, id]).some((l) => l.includes(id));
  } catch { return false; }
}

/** The "remove a +1/+1 counter from this: it deals damage" ability among `id`'s abilities (Walking Ballista), with the counter kind it removes. */
function counterDamage(ctx: Ctx, id: ObjectId): { def: AbilityDef; kind: unknown } | undefined {
  for (const { def } of ctx.chars(id)?.abilities ?? []) {
    if (def.kind !== 'activated' || !unlimited(def) || !noMana(def) || obj(def.cost)?.tap === true) continue;
    const other = arr(obj(def.cost)?.other).map(obj);
    if (other.length !== 1 || other[0]?.self !== true || other[0].kind !== 'removeCounters') continue;
    if (stepsOf(programOf(def)).some((s) => s.op === 'damage' && obj(s.source)?.ref === 'self')) return { def, kind: other[0].counter };
  }
  return undefined;
}

/** How many times the bot activated `source`'s abilities this turn (CR 602.2). */
function activations(ctx: Ctx, source: ObjectId): number {
  return ctx.state.turnActivations?.[`activated:${source}`] ?? 0;
}

/**
 * The bot's own `id` is the damage piece of its live counter loop (Walking Ballista with Heliod, Sun-Crowned): a "remove a +1/+1 counter: it deals
 * damage" permanent that stays alive after one counter is removed (with one counter it would die as a 0/0 before the counter comes back, CR 704.5f, 603.3),
 * while an opponent still has life to lose. The loop is bounded by the number of passes a turn, so it ends even against an opponent who can't lose.
 */
function counterLoopDamager(ctx: Ctx, id: ObjectId): boolean {
  if (controller(ctx, id) !== ctx.me || ctx.view.objects[id]?.zone !== 'battlefield' || !counterDamage(ctx, id) || !loopPiece(ctx, id)) return false;
  return pt(ctx, id).toughness > 1 && ctx.opps.some((o) => life(ctx, o) > 0) && activations(ctx, id) < LOOP_PASSES;
}
const LOOP_PASSES = 100;

/** Giving `id` lifelink starts the bot's counter loop: its damage piece, which has no lifelink yet (Heliod, Sun-Crowned's "{1}{W}: Another target creature gains lifelink"). */
export function loopLifelinkTarget(ctx: Ctx, id: ObjectId): boolean {
  return counterLoopDamager(ctx, id) && !hasLifelink(ctx, id);
}

/** `def` of the bot's `source` gives lifelink to a target, and the damage piece of the bot's counter loop is one it may target: the loop's first step. */
export function loopLifelinkActivation(ctx: Ctx, def: AbilityDef): boolean {
  if (def.kind !== 'activated' || !grantsLifelink(def)) return false;
  const filter = specsOf(programOf(def))[0]?.filter;
  return ctx.view.zones.battlefield.some((id) => loopLifelinkTarget(ctx, id) && matches(ctx, id, obj(filter) as never));
}

/** `def` of the bot's `source` is the damage ability of its running counter loop: the source has lifelink, so each point of damage puts its counter back. */
export function counterLoopPing(ctx: Ctx, source: ObjectId, def: AbilityDef): boolean {
  return counterDamage(ctx, source)?.def.text === def.text && counterLoopDamager(ctx, source) && hasLifelink(ctx, source);
}

/**
 * `def` of the bot's `source` is the damage ability of its counter loop, which has run its bounded number of passes this turn (`LOOP_PASSES`): the loop
 * stops, also against an opponent who can't lose the game (Platinum Angel), where each pass would otherwise be scored again without end (CR 732.1a).
 */
export function counterLoopSpent(ctx: Ctx, source: ObjectId, def: AbilityDef): boolean {
  return counterDamage(ctx, source)?.def.text === def.text && hasLifelink(ctx, source) && activations(ctx, source) >= LOOP_PASSES && loopPiece(ctx, source);
}

const cmpHolds = (f: unknown, n: number): boolean => {
  const x = obj(f);
  if (!x) return true;
  const v = x.value;
  if (typeof v !== 'number') return false;
  return x.op === '==' ? n === v : x.op === '<=' ? n <= v : x.op === '>=' ? n >= v : x.op === '<' ? n < v : x.op === '>' ? n > v : false;
};

/**
 * The bot's permanent `id` comes straight back from its graveyard when the creature token `def` makes enters: a trigger that works from the graveyard
 * (CR 113.6k) on "a 1/1 creature you control enters" and returns this card to the battlefield. Sword of the Meek sacrificed to Thopter Foundry gives up
 * nothing: the Thopter brings it back (and the Sword is attached to it).
 */
export function returnsWithToken(ctx: Ctx, id: ObjectId, def: AbilityDef): boolean {
  if (controller(ctx, id) !== ctx.me) return false;
  const tokens = stepsOf(programOf(def)).filter((s) => s.op === 'createToken').map((s) => obj(s.token)).filter((t): t is Node => !!t && arr(t.types).includes('Creature'));
  if (tokens.length === 0) return false;
  return (ctx.chars(id)?.abilities ?? []).some(({ def: t }) => {
    if (t.kind !== 'triggered' || !arr((t as { zone?: unknown }).zone).includes('graveyard')) return false;
    const back = stepsOf(programOf(t)).some((s) => s.op === 'move' && obj(s.what)?.ref === 'self' && obj(s.to)?.zone === 'battlefield');
    return back && arr(obj(t.trigger)?.on).some((e) => {
      const x = obj(e);
      const sub = obj(x?.subject);
      if (x?.ev !== 'zoneChange' || x.to !== 'battlefield' || !sub || sub.controller !== 'you') return false;
      return tokens.some((tk) => (!sub.types || arr(sub.types).every((ty) => arr(tk.types).includes(ty)))
        && cmpHolds(sub.power, Number(tk.power)) && cmpHolds(sub.toughness, Number(tk.toughness)));
    });
  });
}

/** Among `options` of a sacrifice that pays for the bot's activation on top of the stack, the permanents its token brings straight back (`returnsWithToken`). */
export function paidBackByToken(ctx: Ctx, options: readonly ObjectId[]): ObjectId[] {
  const top = ctx.view.zones.stack[ctx.view.zones.stack.length - 1];
  const st = top === undefined ? undefined : obj(ctx.view.objects[top]?.stack);
  if (!st || st.kind !== 'activated' || typeof st.sourceId !== 'string' || ctx.view.objects[top!]?.controller !== ctx.me) return [];
  const defs = (ctx.chars(st.sourceId as ObjectId)?.abilities ?? []).map((a) => a.def).filter((d) => d.kind === 'activated');
  return options.filter((id) => defs.some((d) => returnsWithToken(ctx, id, d)));
}

/** Whether the program untaps its target `specId` ("Untap that permanent", Zealous Conscripts), outside any "may". */
export function untapsTargetOf(p: unknown, specId: string): boolean {
  return arr(obj(p)?.steps).some((st) => { const s = obj(st); return s?.op === 'untap' && obj(s.what)?.ref === 'target' && obj(s.what)?.id === specId; });
}
