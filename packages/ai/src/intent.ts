/**
 * What a spell or ability does, read from its ability model (types/ability.ts): which targets it hurts or helps, how much damage it deals, whether it draws,
 * makes tokens or sweeps the board. Card behavior is data, so one reader serves every card; text the engine does not understand (`manual` nodes) is
 * reported as such and the bot does not play it for its effect (a manual effect would only be resolved by hand, design section 10).
 */
import type { AbilityDef, Condition, EffectProgram, EffectStep, Modification, ObjectFilter, ObjRef, PlayerRef, Quantity, Ref, StaticEffect, TargetSpec } from '@openmtg/engine';
import { cantRegenerateIn } from './regen';

export type Polarity = 'harm' | 'help';
export type UseKind =
  | 'removeCounters'
  | 'prevent'
  | 'damage' | 'destroy' | 'exile' | 'bounce' | 'counter' | 'debuff' | 'restrict' | 'steal' | 'tap' | 'discard' | 'loseLife' | 'loseGame' | 'mill' | 'sacrifice'
  | 'pump' | 'grant' | 'untap' | 'return' | 'reanimate' | 'draw' | 'gainLife' | 'counters' | 'attach' | 'fight' | 'exchangeLife' | 'exchangeControl' | 'copySpell' | 'copyToken' | 'other';

export interface TargetUse {
  spec: TargetSpec;
  polarity: Polarity;
  kind: UseKind;
  /** Damage dealt to the target (`damage`), the toughness change (`pump` / `debuff`), or the cards the target player draws (`draw`). */
  amount: number;
  power: number;
  /** The use is inside "you may" (CR 608.2d, 603.5): the bot can still decline it on resolution. */
  optional?: boolean;
  /** What the target player sacrifices ("target player sacrifices a creature", CR 701.21a). */
  filter?: ObjectFilter;
  /** Keywords a `pump` or `grant` gives the target (`keywordsOf`): "hexproof", "indestructible", "protection:color:B", ... */
  keywords?: string[];
  /** Poison counters the target player gets (CR 122.1f, 704.5c): harm, whatever else the effect does for that player (Caress of Phyrexia). */
  poison?: number;
  /** The kind of counter a `removeCounters` use takes off ('any': every kind); `amount` is how many (99: all of them). */
  counterKind?: string;
  /** The target card is cast as the effect resolves ("you may cast that card", CR 608.2g, 601.2): good for the bot whoever owns it; 'paid' when its mana cost
   * is paid then (CR 601.2f-h), so only a card the bot can pay for is worth it. */
  cast?: 'paid' | 'free';
  /** The target card is put onto the battlefield under the bot's control ("under your control", CR 110.2a): good for the bot whoever owns it. */
  yours?: true;
  /** "Each creature you control deals 1 damage to that creature" (`perSource`, CR 120.3): `amount` is dealt once by each object this names. */
  perSource?: ObjRef;
  /** The other creature of a `fight` (CR 701.14a) aimed at this target: the target spec of the bot's own creature, or 'self' for the source itself. */
  fightWith?: string;
  /** What the same effect gives that creature before the fight ("gets +2/+2 ... Then it fights", Savage Swipe). */
  fightBoost?: FightBoost;
  /** With `fightWith`: a one-sided "bite" ("target creature you control deals damage equal to its power to ...", CR 120.3), not a fight. */
  bite?: true;
  /** The effect says its destruction or damage can't be regenerated (CR 701.19c: Terminate, Incinerate): a regeneration shield does not save the target. */
  cantRegen?: true;
  /** This target is the bot's creature of a fight or bite aimed at another target, with what the same effect gives it first. */
  fighter?: FightBoost & { bite?: true };
  /** The damage is dealt by the spell or ability's own source ("~ deals 1 damage"): its deathtouch makes any amount lethal (CR 702.2b). */
  bySelf?: true;
  /** +1/+1 counters this effect puts on the target (CR 122.1a). */
  plusCounters?: number;
  /** A pump guarded by "if its power is N" (FightBoost.ifPower). */
  ifPower?: number;
  /** A destruction guarded by "if it has mana value 2 or less" (Fatal Push, CR 608.2c): it happens only to a target that matches. */
  onlyIf?: ObjectFilter;
  /** "Destroy target permanent. Its controller creates a 3/3 green Beast creature token." (Beast Within, CR 111.2): the value of what the target's
   * controller gets back. */
  gives?: number;
  /** "If that creature dies this way, its controller creates two tokens that are copies of that creature" (Saw in Half, CR 707.2, 111.2): how many token
   * copies of the target its controller gets back. */
  copiesBack?: number;
  /** "Its controller may search their library for a basic land card, put it onto the battlefield" (Assassin's Trophy, Ghost Quarter): a land this
   * destroys is replaced at once. */
  landBack?: true;
  /** "deals damage equal to its power" where "it" is another target of the same effect (Felling Blow, Lie in Wait; CR 120.3, 208.3): that target's id. */
  amountOf?: string;
  /**
   * A `mill` counted from the target player's library: `half` "half their library, rounded down / up" (Traumatize) instead of `amount`; `refill` the
   * cards of their hand put into their library afterwards ("exile all cards from target player's library, then that player shuffles their hand into
   * their library", Jace, the Mind Sculptor); `all` every card of it.
   */
  mill?: MillOf;
  /** A `tap` whose target also doesn't untap during its controller's next untap step (Frost Breath, CR 502.3): it stays tapped, already tapped or not. */
  holds?: true;
  /** "You may tap or untap target permanent" (Pestermite, Deceiver Exarch's copies): a `tap` whose "otherwise" may untap the same target instead. */
  orUntap?: true;
  /** What a harmful restriction keeps the target from doing ("can't block this turn": block; CR 509.1a). */
  stops?: string[];
  /** A `steal` until end of turn (Threaten, Act of Treason; CR 611.2a, 514.2): the creature is worth what it does this turn. */
  brief?: true;
}

/** A boost to the bot's fighter before the fight; `ifPower` when the effect gives it only to a creature with that power (Savage Swipe, CR 608.2c). */
export interface FightBoost { power: number; toughness: number; ifPower?: number }

/** How many cards a mill (or "exile all cards from ... library") takes from a library (TargetUse.mill, Summary.oppMills). */
export interface MillOf { half?: 'down' | 'up'; all?: true; refill?: 'hand' }

/** An untargeted mill of each opponent ("each opponent mills eight cards", Maddening Cacophony); `kicked` when it happens only if the spell was kicked (or only if not). */
export interface OppMill extends MillOf { n: number; kicked?: boolean }

/** "Creatures you control get +3/+3 and gain trample" (CR 611.2c): a boost to every creature its filter matches, read from the controller's side. */
export interface MassBoost { filter: ObjectFilter; power: number; toughness: number; keywords: string[]; /** "until end of turn" (CR 611.2a, 514.2) */ thisTurn?: boolean }

/**
 * A step that hits every object its filter matches ("destroy all lands", "exile all permanents", "deals 2 damage to each creature"): what it does to
 * each one, and, for a step inside a branch the controller chooses ("Destroy all lands or all creatures", CR 608.2d), which choice it belongs to.
 */
export interface Sweep {
  filter: ObjectFilter;
  /**
   * `destroy` (indestructible survives, CR 702.12b), `damage` (the creatures it kills, CR 704.5g), `shrink` ("-N/-N": toughness N or less dies,
   * indestructible or not, CR 704.5f), `remove` (exile, bounce, sacrifice).
   */
  kind: 'destroy' | 'damage' | 'shrink' | 'remove';
  damage: number;
  /** `<link>=<option>` of the chosen-option branch it is in. */
  choice?: string;
  /** "They can't be regenerated" (Wrath of God, CR 701.19c). */
  cantRegen?: true;
  /** Inside the bot's own "you may", or its "when you do" (CR 603.5, 603.12): the bot can decline it. */
  optional?: true;
}

/** "Each player sacrifices a creature", "you discard your hand", "each opponent discards a card" (CR 701.21a, 701.9a): who loses what. */
export interface Loss {
  kind: 'sacrifice' | 'discard';
  who: 'you' | 'each' | 'opponents';
  /** How many; Infinity for "all" and "your hand". */
  count: number;
  filter?: ObjectFilter;
  /** Inside the bot's own "you may" (CR 603.5): the bot can decline it, so it is not a loss it has to take. */
  optional?: true;
  /** "Each player ... sacrifices the rest" (Balance, CR 701.21a): each player keeps this many and loses the others; 'fewest' is the least any player has. */
  keep?: number | 'fewest';
}

export interface Summary {
  uses: TargetUse[];
  /** Every untargeted mass step, with its filter (counted by `massNet`, own.ts). */
  sweeps: Sweep[];
  /** Untargeted sacrifices and discards of the controller or of every player (counted by `massNet`, own.ts). */
  losses: Loss[];
  /** Cards the controller draws ("draw two cards"). */
  draws: number;
  /** Cards the controller draws because every player draws ("each player draws a card"): no gain, but it empties the library just the same. */
  eachDraws: number;
  /** Cards the controller draws only if it says yes to a "you may" (CR 608.2d): part of `draws` / `eachDraws`. */
  mayDraws: number;
  tokens: number;
  tokenPower: number;
  lifeGain: number;
  /** Damage or life loss dealt to opponents without targeting ("each opponent"). */
  oppDamage: number;
  /** "Destroy all creatures", "deals N damage to each creature": `sweepDamage` is Infinity for destroy. */
  sweepDamage: number;
  addsMana: boolean;
  /**
   * Some of it is text the engine does not understand: a `manual` step, or a condition or number the controller is asked for (`{cond:'ask'}`,
   * `{q:'ask'}`, CR 608.2c). The bot answers such questions "no" and 0 (answers.ts), so the parts that depend on them are not counted.
   */
  manual: boolean;
  /** Mana the target's controller can pay to stop a counter ("unless its controller pays {3}"). */
  unlessPay?: number;
  /** Steps that do something the bot does not model (still automated). */
  other: number;
  /** How many of the `other` steps are "your opponents can't cast spells this turn" (Silence, CR 101.2, 514.2): untargeted, ending with the turn. */
  oppCastLocks?: number;
  /** The part of `oppDamage` that is life loss, not damage (CR 119.3: no prevention stops it). */
  oppLoss?: number;
  /** Poison counters each opponent gets ("each opponent gets a poison counter", CR 122.1f, 704.5c). */
  oppPoison?: number;
  /** "~ gets +1/+0 until end of turn" (firebreathing, CR 611.2): what the source itself gets. */
  selfPump?: { power: number; toughness: number };
  /** Untargeted boosts and keywords for a group (Overrun, Heroic Intervention). */
  massBoosts?: MassBoost[];
  /** How many of the `other` steps are `selfPump` boosts or "until end of turn" `massBoosts`: they last until end of turn and do nothing outside combat (CR 611.2). */
  boosts?: number;
  /** How many of the `other` steps are a bare choice ("Choose a color", CR 105.4): it does nothing by itself, only the steps that use it do. */
  choices?: number;
  /** "Your life total becomes N", "each player's life total becomes the number of creatures they control" (CR 119.5): whose, and the number. */
  lifeSets: { who: 'you' | 'each'; value: Quantity }[];
  /** Cards the controller mills itself ("mill three cards", "each player mills two cards"; CR 701.17a). */
  selfMill?: number;
  /** The most cards from the top of the controller's own library it reveals or looks at ("Reveal the top five cards of your library", Fact or Fiction):
   * cards that may all leave the library (CR 401.2), read as a draw would be when the library runs low (CR 121.4). */
  selfTop?: number;
  /** Untargeted mills of every opponent ("each opponent mills eight cards"). */
  oppMills?: OppMill[];
  /** Damage the effect deals to each player, the bot too ("... and each player", Earthquake, Flame Rift); `x`: the amount is the spell's X. */
  eachPlayerDamage?: { amount: number; x: boolean };
  /** A coin flip whose loss does something to the bot's side ("If you lose the flip, ...", CR 705.2). */
  flipLoss?: true;
  /** The life a lost coin flip makes the bot lose ("If you lose the flip, this artifact deals 5 damage to you", Bottle of Suleiman). */
  flipLossLife?: number;
}

const empty = (): Summary => ({
  uses: [], sweeps: [], losses: [], draws: 0, eachDraws: 0, mayDraws: 0, tokens: 0, tokenPower: 0, lifeGain: 0, oppDamage: 0, sweepDamage: 0, addsMana: false, manual: false, other: 0, lifeSets: [],
});

/** A reader of quantities the summary is made for (a spell on the stack: "the sacrificed creature's power"), set while `summarizeWith` runs. */
let reader: ((q: Quantity) => number | undefined) | undefined;

/**
 * How the bot counts the objects a `count` quantity names in the game it is deciding for ("the number of Swamps you control"): `seat(you)` gives the
 * counter for one player's "you" (undefined: the bot's own seat); set for the length of one decision (`withCounts`). Unset, or a set it can't count: 1.
 */
type Counter = (of: ObjRef) => number | undefined;
let seat: ((you: string | undefined) => Counter) | undefined;
let counter: Counter | undefined;

export function withCounts<T>(seatOf: (you: string | undefined) => Counter, run: () => T, energyOf?: (you: string | undefined) => number, holdsOf?: (you: string | undefined) => Holds): T {
  const before = [seat, counter, energySeat, energy, holdsSeat, holds] as const;
  seat = seatOf;
  counter = seatOf(undefined);
  energySeat = energyOf;
  energy = energyOf?.(undefined);
  holdsSeat = holdsOf;
  holds = holdsOf?.(undefined);
  try { return run(); } finally { [seat, counter, energySeat, energy, holdsSeat, holds] = before; }
}

/** Whether an "if" condition of the program holds now for the player "you" names (conditions.ts#holdsNow); unset or undefined: can't tell. */
type Holds = (c: Condition) => boolean | undefined;
let holdsSeat: ((you: string | undefined) => Holds) | undefined;
let holds: Holds | undefined;

/** The energy counters (CR 107.14, 122.1) of the player "you" names in the summary being made (`withCounts`); unset: none known. */
let energySeat: ((you: string | undefined) => number) | undefined;
let energy: number | undefined;
/**
 * While `summarize` runs: the energy "you" gets in the steps walked so far, and what each "you may pay any amount of {E}" step is read as paying (all the
 * energy then had, CR 107.14, 118.12), so that "that much damage" (`resultCount` of that step) is a number the bot can weigh (Harnessed Lightning).
 */
let paidAny: { gained: number; paid: Map<string, number> } | undefined;
/** The names (`as`) of the controller's own "you may" steps walked so far: "If you do, discard two cards" after one is part of that choice (CR 603.5). */
let mayDone: Set<string> | undefined;

/** Counts read for another player's object ("the number of Swamps you control" of an opponent's Tendrils of Corruption): "you" is that player. */
export function countedAs<T>(you: string | null | undefined, run: () => T): T {
  if (seat === undefined || you == null) return run();
  const before = [counter, energy, holds] as const;
  counter = seat(you);
  energy = energySeat?.(you);
  holds = holdsSeat?.(you);
  try { return run(); } finally { [counter, energy, holds] = before; }
}

/**
 * A number for a quantity: plain numbers, X (as announced, 0 when unknown), a number asked by hand as 0 (the bot's answer), a count of objects as the
 * game shows it (`withCounts`), anything else counts as 1.
 */
export function qty(q: Quantity | 'hand' | 'all' | 'any' | undefined, x = 0): number {
  if (q === undefined) return 1;
  if (typeof q === 'number') return q;
  if (reader !== undefined && typeof q === 'object') { const n = reader(q); if (n !== undefined) return n; }
  if (q === 'any') return 99;
  if (typeof q === 'string') return 7;
  if (q.q === 'X') return x;
  if (q.q === 'ask') return 0;
  if (q.q === 'math' && q.op === '+') return q.args.reduce<number>((n, a) => n + qty(a, x), 0);
  if (q.q === 'math' && q.op === '*') return q.args.reduce<number>((n, a) => n * qty(a, x), 1); // "-X/-X": -1 times X
  // "twice X damage instead if X is 6 or more" (Shatterskull Smashing): X + (2X - X) * min(1, X / 6 rounded down), as the engine counts it (CR 107.1a)
  if (q.q === 'math' && q.op === '-') return q.args.slice(1).reduce<number>((n, a) => n - qty(a, x), qty(q.args[0], x));
  if (q.q === 'math' && (q.op === 'min' || q.op === 'max') && q.args.length > 0) return (q.op === 'min' ? Math.min : Math.max)(...q.args.map((a) => qty(a, x)));
  if (q.q === 'math' && (q.op === 'floorDiv' || q.op === 'ceilDiv') && q.args.length === 2) {
    const d = qty(q.args[1], x);
    if (d !== 0) return q.op === 'floorDiv' ? Math.floor(qty(q.args[0], x) / d) : Math.ceil(qty(q.args[0], x) / d);
  }
  if (q.q === 'count') return counter?.(q.of) ?? 1;
  // "the greatest power among creatures you control" with no such creature is 0 (CR 107.1, 208.1): an X/X token of it dies at once (CR 704.5f)
  if (q.q === 'stat' && (q as { agg?: string }).agg === 'max' && (q as { of?: ObjRef }).of !== undefined && counter?.((q as { of: ObjRef }).of) === 0) return 0;
  if (q.q === 'resultCount' && q.which === undefined) { const n = paidAny?.paid.get(q.step); if (n !== undefined) return n; }
  return 1;
}

const targetId = (r: Ref | ObjRef | PlayerRef | null | undefined): string | null => (r && typeof r === 'object' && r.ref === 'target' ? r.id : null);
const isYou = (r: PlayerRef | undefined): boolean => r?.ref === 'you';
const isOpponents = (r: Ref | undefined): boolean => !!r && ((r.ref === 'each' && 'who' in r && (r.who === 'opponent' || r.who === 'otherPlayer')) || r.ref === 'anOpponent');

/** `summarize` with the quantities `read` can count (a spell on the stack, CR 608.2h); any other quantity is read as `qty` reads it. */
export function summarizeWith(program: EffectProgram | undefined, x: number, read: (q: Quantity) => number | undefined): Summary {
  const before = reader;
  reader = read;
  try { return summarize(program, x); } finally { reader = before; }
}

/** Summarize an effect program (its targets, modes are summarized separately by `modePrograms`). */
export function summarize(program: EffectProgram | undefined, x = 0): Summary {
  const out = empty();
  if (!program) return out;
  // "up to X targets" (Crackle with Power, CR 107.3a, 601.2c): the number of targets at this X
  const atX = (t: TargetSpec): TargetSpec => {
    const n = (q: TargetSpec['min'] | TargetSpec['max']): typeof q => (typeof q === 'object' && JSON.stringify(q).includes('"q":"X"') ? qty(q, x) : q);
    return JSON.stringify([t.min, t.max]).includes('"q":"X"') ? { ...t, min: n(t.min) as TargetSpec['min'], max: n(t.max) as TargetSpec['max'] } : t;
  };
  const specs = new Map(program.targets.map((t) => [t.id, atX(t)]));
  const use = (id: string | null, polarity: Polarity, kind: UseKind, amount = 0, power = 0): TargetUse | null => {
    const spec = id ? specs.get(id) : undefined;
    if (!spec) return null;
    const prior = out.uses.find((u) => u.spec.id === spec.id);
    if (prior) {
      if (prior.kind === kind) { prior.amount += amount; prior.power += power; }
      // "Untap target creature and gain control of it" (Threaten, CR 701.26b, 613.1b): the control change decides whose creature it is aimed at, not the untap before it
      else if (kind === 'steal') { prior.polarity = 'harm'; prior.kind = 'steal'; prior.amount = amount; prior.power = power; }
      return prior;
    }
    const u: TargetUse = { spec, polarity, kind, amount, power };
    out.uses.push(u);
    return u;
  };
  const beforePaid = paidAny;
  paidAny = { gained: 0, paid: new Map() };
  const beforeMay = mayDone;
  mayDone = new Set();
  const beforeMayNames = mayNames;
  mayNames = undefined;
  try { walk(program.steps, out, use, x); } finally { paidAny = beforePaid; mayDone = beforeMay; mayNames = beforeMayNames; }
  blink(program.steps, out);
  if (cantRegenerateIn(program)) for (const u of out.uses) if (u.polarity === 'harm') u.cantRegen = true;
  if (cantRegenerateIn(program)) for (const w of out.sweeps) w.cantRegen = true;
  // Counters removed from a target of the bot's own ("target permanent you control") help it
  for (const u of out.uses) if (u.kind === 'removeCounters' && u.spec.filter?.controller === 'you') u.polarity = 'help';
  // A target the steps use in a way the reader does not model: its filter says whose it is ("target creature you control" helps, anything else hurts).
  for (const raw of program.targets) {
    const spec = specs.get(raw.id)!;
    if (out.uses.some((u) => u.spec.id === spec.id)) continue;
    // a target player who only searches their own library ("target player may search their library for a card named ...", partner with, CR 702.124j)
    if (spec.kind === 'player' && onlySearches(program.steps, spec.id)) { out.uses.push({ spec, polarity: 'help', kind: 'other', amount: 0, power: 0 }); continue; }
    const mine = spec.filter?.controller === 'you' || spec.players?.who === 'you';
    // its own permanents that only phase out (Clever Concealment, CR 702.26a): no gain on their own; they are gone through the bot's own attack and the
    // opponents' turns, so the spell is no use outside a save from what threatens them
    const phased = mine ? onlyPhasesOut(program.steps, spec.id) : 0;
    if (phased > 0) { out.other = Math.max(0, out.other - phased); continue; }
    // a target whose creature types only are changed ("gains all creature types", "loses all creature types": Amoeboid Changeling, CR 205.3m, 613.1d):
    // no harm or help of its own, so the ability is not worth tapping a creature for by itself
    const retyped = onlyRetypes(program.steps, spec.id);
    if (retyped > 0) { out.other = Math.max(0, out.other - retyped); continue; }
    out.uses.push({ spec, polarity: mine ? 'help' : 'harm', kind: 'other', amount: 0, power: 0 });
  }
  // "Target creature you control gets +2/+2 ... Then it fights" (CR 608.2c): the pump is there when the fight happens and a +1/+1 counter is there when
  // "that creature deals damage equal to its power" (Domri's Ambush). Linked once every target has a use: the creature of a plain bite (Rabid Bite) has
  // only the fallback use above
  for (const u of out.uses) {
    const mine = u.fightWith !== undefined ? out.uses.find((w) => w.spec.id === u.fightWith) : undefined;
    if (!mine) continue;
    const boost: FightBoost | undefined = mine.kind === 'pump' ? { power: mine.power, toughness: mine.amount, ...(mine.ifPower !== undefined ? { ifPower: mine.ifPower } : {}) }
      : mine.plusCounters ? { power: mine.plusCounters, toughness: mine.plusCounters } : undefined;
    if (boost) u.fightBoost = boost;
    mine.fighter = { ...(boost ?? { power: 0, toughness: 0 }), ...(u.bite ? { bite: true as const } : {}) };
  }
  return out;
}

/** How many steps phase this target out when the steps do nothing else with it (CR 702.26a); 0 otherwise. */
/** The number of effects on the target `id` when every step that names it only changes its creature types (layer 4 subtypes, CR 613.1d), else 0. */
function onlyRetypes(steps: readonly unknown[], id: string): number {
  const names = (st: unknown): boolean => JSON.stringify(st).includes(`"id":"${id}"`);
  type Eff = { s?: string; affects?: { ref?: string; id?: string }; mods?: readonly Record<string, unknown>[] };
  const retypes = (e: Eff): boolean => e.s === 'continuous' && e.affects?.ref === 'target' && e.affects.id === id && (e.mods ?? []).length > 0
    && (e.mods ?? []).every((m) => m['layer'] === 4 && Object.keys(m).every((k) => k === 'layer' || k === 'subtypes'));
  const effects = (st: unknown): readonly Eff[] => ((st as { op?: string }).op === 'effect' ? ((st as { effects?: readonly Eff[] }).effects ?? []) : []);
  const only = (st: unknown): boolean => effects(st).length > 0 && effects(st).every(retypes);
  return steps.every((st) => only(st) || !names(st)) ? steps.reduce<number>((n, st) => n + (only(st) ? effects(st).length : 0), 0) : 0;
}

function onlyPhasesOut(steps: readonly unknown[], id: string): number {
  const names = (st: unknown): boolean => JSON.stringify(st).includes(`"id":"${id}"`);
  const phases = (st: unknown): boolean => (st as { op?: string }).op === 'phaseOut' && (st as { what?: { ref?: string; id?: string } }).what?.ref === 'target' && (st as { what?: { id?: string } }).what?.id === id;
  return steps.every((st) => phases(st) || !names(st)) ? steps.filter(phases).length : 0;
}

/**
 * "Exile target creature you control, then return it to the battlefield" (Ephemerate, Cloudshift, Restoration Angel's "you may"): the creature comes
 * back as a new object that no spell or ability on the stack targets (CR 400.7, 608.2b) and its "enters" abilities trigger again (CR 603.6a), read as
 * the pseudo-keyword `blink` (targets.ts#blinkScore, #saveGain). `blink:owner` when it returns under its owner's control (Flicker of Fate, Ephemerate):
 * a creature the bot stole goes back, one stolen from the bot comes home (CR 110.2). Any target's filter: an opponent's token exiled is gone (CR 111.7).
 * `blink:delayed` when it comes back only at the beginning of the next end step (Flickerwisp, CR 603.7a): it is away until then.
 */
function blink(steps: readonly EffectStep[], out: Summary): void {
  steps.forEach((st, i) => {
    if (st.op === 'may') { blink((st as { do?: EffectStep[] }).do ?? [], out); return; }
    if (st.op !== 'move' || st.to.zone !== 'exile' || st.until !== undefined || !('as' in st) || typeof st.as !== 'string') return;
    const id = targetId(st.what);
    const u = id ? out.uses.find((x) => x.spec.id === id && x.kind === 'exile') : undefined;
    if (!u) return;
    const returns = (b: EffectStep): boolean => b.op === 'move' && b.to.zone === 'battlefield' && b.until === undefined
      && (b.what as { ref?: string; name?: string }).ref === 'bound' && (b.what as { name?: string }).name === st.as;
    let back = steps.slice(i + 1).find(returns);
    // "Return that card to the battlefield ... at the beginning of the next end step" (Flickerwisp): a delayed return (CR 603.7a), gone until then
    let delayed = false;
    if (!back) {
      const later = steps.slice(i + 1).find((b) => b.op === 'delay' && (b as { when?: { at?: string; step?: string } }).when?.at === 'step'
        && (b as { when?: { step?: string } }).when?.step === 'end' && ((b as { do?: EffectStep[] }).do ?? []).some(returns));
      back = later ? ((later as { do?: EffectStep[] }).do ?? []).find(returns) : undefined;
      delayed = back !== undefined;
    }
    if (!back || back.op !== 'move') return;
    const to = (back.to as { controller?: unknown }).controller;
    u.polarity = 'help';
    u.kind = 'grant';
    u.keywords = (to as { ref?: string } | undefined)?.ref === 'you' ? ['blink'] : ['blink', 'blink:owner'];
    if (delayed) u.keywords.push('blink:delayed');
  });
}

/** Every step that names the target `id` is that player's own search of their library, or the "may" and shuffle around it. */
function onlySearches(steps: readonly EffectStep[], id: string): boolean {
  let searched = false;
  const names = (x: unknown): boolean => JSON.stringify(x ?? null).includes(`"id":"${id}"`);
  const ok = (list: readonly EffectStep[]): boolean => list.every((st) => {
    const o = st as unknown as Record<string, unknown>;
    if (!names(o)) return true;
    const own = (o['who'] as { ref?: string; id?: string } | undefined)?.ref === 'target' && (o['who'] as { id?: string }).id === id;
    if (st.op === 'search' && own && o['owner'] === undefined && o['zone'] === 'library') { searched = true; return true; }
    if (st.op === 'shuffle' && own) return true;
    if (st.op === 'may' && own && o['otherwise'] === undefined) return ok(st.do);
    return false;
  });
  return ok(steps) && searched;
}

type Use = (id: string | null, polarity: Polarity, kind: UseKind, amount?: number, power?: number) => TargetUse | null;

/** The chosen-option branch being walked (`Sweep.choice`). */
let branch: string | undefined;
/** While a kicked / unkicked branch is walked (CR 702.33d): which one (`OppMill.kicked`). */
let kicked: boolean | undefined;
/** The names (`as`) of the bot's own "you may" steps seen so far, so a "when you do" after one reads as a choice too (CR 603.12). */
let mayNames: Set<string> | undefined;
/** The names a "for each opponent" binds while its steps are walked. */
const oppBound = new Set<string>();
/** Bound names that stand for the objects of one target ("destroy up to three target ... For each permanent put into a graveyard this way", Terastodon). */
const boundTarget = new Map<string, string>();

/** "Half their library, rounded down / up" (CR 701.17a, 107.1a), counted from the library of the player milled; anything else is a number. */
function millOf(count: Quantity, who: PlayerRef): MillOf {
  if (typeof count !== 'object' || count.q !== 'math' || (count.op !== 'floorDiv' && count.op !== 'ceilDiv')) return {};
  const [size, two] = count.args as unknown as [{ q?: string; zone?: string; of?: { ref?: string; id?: string; name?: string } }, unknown];
  if (two !== 2 || size?.q !== 'zoneSize' || size.zone !== 'library') return {};
  const same = JSON.stringify(size.of) === JSON.stringify(who);
  return same ? { half: count.op === 'floorDiv' ? 'down' : 'up' } : {};
}

/** The target id of "target player's library" in an `each` filter (`{zone:'library', owner:{ref:'target'}}`), or undefined. */
function libraryOwner(filter: ObjectFilter | undefined): string | undefined {
  const owner = (filter as { owner?: unknown } | undefined)?.owner as { ref?: string; id?: string } | undefined;
  return owner?.ref === 'target' && typeof owner.id === 'string' ? owner.id : undefined;
}

/** "You may pay any amount of {E}" (CR 107.14, 118.12): the controller pays one energy any number of times, nothing else. */
export function anyEnergy(st: EffectStep): boolean {
  if (st.op !== 'pay' || st.anyAmount !== true || st.who.ref !== 'you' || st.cost.mana !== undefined) return false;
  const parts = st.cost.other ?? [];
  return parts.length === 1 && parts[0]!.kind === 'payEnergy' && parts[0]!.amount === 1;
}

function walk(steps: readonly EffectStep[], out: Summary, use: Use, x: number): void {
  for (const st of steps) step(st, out, use, x);
}

/** The keys of a step that hold nested steps: a question inside them belongs to the nested step. */
const NESTED = new Set(['then', 'else', 'do', 'otherwise']);

/** Whether a node of the ability model contains a question the controller answers by hand (`{cond:'ask'}`, `{q:'ask'}`, CR 608.2c). */
export function asksByHand(node: unknown, skip: ReadonlySet<string> = NESTED): boolean {
  if (Array.isArray(node)) return node.some((n) => asksByHand(n, skip));
  if (!node || typeof node !== 'object') return false;
  const o = node as Record<string, unknown>;
  if (o['cond'] === 'ask' || o['q'] === 'ask') return true;
  return Object.entries(o).some(([k, v]) => !skip.has(k) && asksByHand(v, skip));
}

function step(st: EffectStep, out: Summary, use: Use, x: number): void {
  const bound = st as { as?: unknown; what?: Ref; over?: { ref?: string; name?: string } };
  if (typeof bound.as === 'string') {
    const t = targetId(bound.what) ?? (st.op === 'forEach' && bound.over?.ref === 'bound' ? boundTarget.get(bound.over.name ?? '') : undefined);
    if (t) boundTarget.set(bound.as, t); else boundTarget.delete(bound.as);
  }
  // A condition or number asked by hand (CR 608.2c): the bot answers "no" and 0, so only what happens then is counted.
  if (st.op === 'if' && asksByHand(st.cond)) { out.manual = true; walk(st.else ?? [], out, use, x); return; }
  if (asksByHand(st)) out.manual = true;
  switch (st.op) {
    case 'if': {
      // a branch of an option the controller chooses (CR 608.2d): its sweeps are alternatives, counted by the option that is best (own.ts)
      const c = st.cond as { cond?: string; link?: string; equals?: unknown };
      if (c.cond === 'chosen' && typeof c.link === 'string') {
        const before = branch;
        branch = `${c.link}=${String(c.equals)}`;
        try { walk(st.then, out, use, x); } finally { branch = before; }
        return;
      }
      // "If this spell was kicked, instead each opponent mills half their library" (CR 702.33d): the mills of both branches, each marked with when it happens
      if ((c as { cond?: string; kicked?: unknown }).cond === 'wasCast' && (c as { kicked?: unknown }).kicked === true && kicked === undefined && st.else !== undefined) {
        kicked = true;
        try { walk(st.then, out, use, x); } finally { kicked = undefined; }
        const alt = empty();
        kicked = false;
        try { walk(st.else, alt, () => null, x); } finally { kicked = undefined; }
        if (alt.oppMills) (out.oppMills ??= []).push(...alt.oppMills);
        return;
      }
      // "You may draw two cards. If you do, discard two cards" (Champion of Wits): the losses come only with the controller's own choice
      const did = st.cond as { cond?: string; step?: string };
      if (did.cond === 'did' && typeof did.step === 'string' && mayDone?.has(did.step)) {
        const before = out.losses.length;
        walk(st.then, out, use, x);
        for (const l of out.losses.slice(before)) if (l.who === 'you') l.optional = true;
        return;
      }
      // metalcraft, threshold, delirium, morbid, revolt (CR 207.2c): the branch that will happen when the bot can read the condition now
      if (holds?.(st.cond as Condition) === false) { walk(st.else ?? [], out, use, x); return; }
      // "If X is 6 or more, ... instead" (Shatterskull Smashing): a comparison of X with a number is known once X is (CR 107.3, 608.2c)
      const xc = st.cond as { cond?: string; left?: { q?: string }; op?: string; right?: unknown };
      if (xc.cond === 'compare' && xc.left?.q === 'X' && typeof xc.right === 'number') {
        const r = xc.right;
        const holds = xc.op === '>=' ? x >= r : xc.op === '>' ? x > r : xc.op === '<=' ? x <= r : xc.op === '<' ? x < r : xc.op === '=' || xc.op === '==' ? x === r : undefined;
        if (holds === false) { walk((st as { else?: EffectStep[] }).else ?? [], out, use, x); return; }
      }
      walk(st.then, out, use, x); return; // the usual branch; "instead" alternatives are not counted twice
    }
    case 'may': {
      const before = { uses: out.uses.length, draws: out.draws + out.eachDraws, losses: out.losses.length, sweeps: out.sweeps.length };
      walk(st.do, out, use, x);
      for (const u of out.uses.slice(before.uses)) u.optional = true;
      const alt = (st as { otherwise?: EffectStep[] }).otherwise?.[0] as { op?: string; do?: { op?: string; what?: unknown }[] } | undefined;
      const tapped = st.do.length === 1 && st.do[0]!.op === 'tap' ? targetId((st.do[0] as { what: unknown }).what as never) : null;
      if (tapped !== null && alt?.op === 'may' && alt.do?.length === 1 && alt.do[0]!.op === 'untap' && targetId(alt.do[0]!.what as never) === tapped) {
        for (const u of out.uses.slice(before.uses)) if (u.kind === 'tap') u.orUntap = true;
      }
      if (isYou(st.who)) for (const l of out.losses.slice(before.losses)) if (l.who === 'you') l.optional = true;
      if (isYou(st.who)) for (const w of out.sweeps.slice(before.sweeps)) w.optional = true;
      const named = (st as { as?: string }).as;
      if (isYou(st.who) && named !== undefined) (mayNames ??= new Set()).add(named);
      out.mayDraws += out.draws + out.eachDraws - before.draws;
      if (isYou(st.who) && typeof (st as { as?: unknown }).as === 'string') mayDone?.add((st as { as: string }).as);
      return;
    }
    case 'pay': {
      if (paidAny !== undefined && st.as !== undefined && anyEnergy(st)) paidAny.paid.set(st.as, (energy ?? 0) + paidAny.gained);
      // "Counter target spell unless its controller pays {3}" (CR 118.12a): remember the price, the target's controller may just pay it.
      if ((st.else ?? []).some((e) => e.op === 'counter')) out.unlessPay = (st.cost.mana ?? []).reduce((n, m) => n + (m.kind === 'generic' ? m.amount : m.kind === 'variable' ? x : 1), 0); // Syncopate's {X}: the X it is cast for
      walk([...(st.then ?? []), ...(st.else ?? [])], out, use, x);
      return;
    }
    case 'forEach': {
      // "each player's life total becomes ..." (CR 119.5): one set for every player, read for each of them (score.ts)
      const only = st.do.length === 1 ? st.do[0] : undefined;
      const over = (st as { over?: { ref?: string; who?: string } }).over;
      if (only?.op === 'setLife' && over?.ref === 'each' && over.who === 'player' && only.who.ref === 'bound' && (only.who as { name?: string }).name === st.as) {
        out.lifeSets.push({ who: 'each', value: only.value });
        return;
      }
      const opp = over !== undefined && isOpponents(over as Ref) && typeof st.as === 'string' ? st.as : undefined;
      if (opp !== undefined) oppBound.add(opp);
      // "each player shuffles their hand and graveyard into their library, then draws seven cards" (Timetwister): every hand is given up, as a discard
      if (over?.ref === 'each' && over.who === 'player' && st.do.some((d) => d.op === 'move' && d.to.zone === 'library' && handsOf(d.what, st.as))) {
        out.losses.push({ kind: 'discard', who: 'each', count: Infinity });
      }
      try { walk(st.do, out, use, x); } finally { if (opp !== undefined) oppBound.delete(opp); }
      return;
    }
    // the bot searching another player's cards ("Search target player's graveyard, hand, and library for ... and exile them", Lost Legacy): that player loses them
    case 'search': {
      const owner = (st as { owner?: PlayerRef }).owner;
      if (isYou(st.who) && owner !== undefined && use(targetId(owner), 'harm', 'discard', 1)) return;
      // "Its controller may search their library for a basic land card, put it onto the battlefield" (Assassin's Trophy, Path to Exile): a land back for them
      const of = (st.who as { ref?: string; object?: Ref }).ref === 'controllerOf' ? targetId((st.who as { object?: Ref }).object) : null;
      const prior = of !== null && (st.filter as ObjectFilter | undefined)?.types?.includes('Land') ? out.uses.find((u) => u.spec.id === of && u.polarity === 'harm') : undefined;
      if (prior) { prior.gives = (prior.gives ?? 0) + 2; prior.landBack = true; return; }
      out.other++;
      return;
    }
    case 'setLife': if (isYou(st.who)) out.lifeSets.push({ who: 'you', value: st.value }); else out.other++; return;
    case 'reflexive': {
      // "Then you may discard two cards. When you do, ~ deals X damage to each creature" (Ill-Timed Explosion, CR 603.12): its sweeps are the bot's choice
      const did = (st as { when?: { did?: string } }).when?.did;
      const before = out.sweeps.length;
      walk(st.do, out, use, x);
      if (did !== undefined && mayNames?.has(did)) for (const w of out.sweeps.slice(before)) w.optional = true;
      return;
    }
    case 'repeat': case 'delay': walk(st.do, out, use, x); return;
    case 'manual': out.manual = true; return;
    case 'damage': {
      const n = qty(st.amount, x);
      // "Choose any target, then choose another target for each time this spell was kicked. ~ deals X damage to each of them" (Comet Storm): each
      // target of the union is dealt the damage
      if (st.to.ref === 'union') {
        const ids = (st.to as { of: readonly Ref[] }).of.map((r) => targetId(r));
        if (ids.length > 0 && ids.every((i) => i !== null)) { for (const i of ids) walk([{ ...st, to: { ref: 'target', id: i! } } as EffectStep], out, use, x); return; }
      }
      // "... and each player" (CR 120.3): every player is dealt it, the bot too
      for (const r of [{ to: st.to, amount: st.amount }, ...((st as { also?: readonly { to: Ref; amount: Quantity }[] }).also ?? [])]) {
        const each = r.to as { ref?: string; who?: string };
        if (each.ref !== 'each' || each.who !== 'player') continue;
        const a = qty(r.amount, x);
        if (a > (out.eachPlayerDamage?.amount ?? 0)) out.eachPlayerDamage = { amount: a, x: typeof r.amount === 'object' && (r.amount as { q?: string }).q === 'X' };
      }
      // "1 damage to target player and 1 damage to target creature that player controls" (Searing Blaze, Arc Lightning's split): each other target
      // named in `also` is dealt its own damage
      const also = (st as { also?: readonly { to: Ref; amount: Quantity }[] }).also ?? [];
      const aimed = also.filter((r) => targetId(r.to) !== null && targetId(r.to) !== targetId(st.to));
      if (aimed.length > 0) {
        walk([{ ...st, also: also.filter((r) => !aimed.includes(r)) } as EffectStep], out, use, x);
        for (const r of aimed) walk([{ ...st, to: r.to, amount: r.amount, also: undefined } as EffectStep], out, use, x);
        return;
      }
      const hit = use(targetId(st.to), 'harm', 'damage', n);
      if (hit) {
        if (st.perSource === true && st.source) hit.perSource = st.source as ObjRef;
        if (hit.kind === 'damage' && (st.source as { ref?: string } | undefined)?.ref === 'self') hit.bySelf = true;
        // "deals damage equal to its power" from the bot's own target creature or the source (CR 120.3): read like a fight that only one side deals
        const a = st.amount as { q?: string; stat?: string; of?: { ref?: string; id?: string } };
        const by = a.q === 'stat' && a.stat === 'power' ? (a.of?.ref === 'target' ? a.of.id : a.of?.ref === 'self' ? 'self' : undefined) : undefined;
        if (hit.kind === 'damage' && by !== undefined && by !== hit.spec.id) { hit.fightWith = by; hit.bite = true; }
        const p = st.amount as { q?: string; stat?: string; of?: Ref } | number;
        const of = typeof p === 'object' && p.q === 'stat' && p.stat === 'power' ? targetId(p.of ?? null) : null;
        if (of !== null && of !== hit.spec.id) hit.amountOf = of;
        return;
      }
      if (isOpponents(st.to)) { out.oppDamage += n; return; }
      if (st.to.ref === 'each' && 'filter' in st.to) { out.sweepDamage = Math.max(out.sweepDamage, n); sweep(out, st.to.filter, 'damage', n); return; }
      // "each creature and each planeswalker": a sweep of each part
      const parts = st.to.ref === 'union' ? (st.to as { of: readonly Ref[] }).of : [];
      if (parts.length > 0 && parts.every((r) => r.ref === 'each' && 'filter' in r)) {
        for (const r of parts) if (r.ref === 'each' && 'filter' in r) { if (mayHitCreatures(r.filter)) out.sweepDamage = Math.max(out.sweepDamage, n); sweep(out, r.filter, 'damage', n); }
        return;
      }
      out.other++;
      return;
    }
    case 'destroy': case 'sacrifice': {
      // "destroy target land you control and target land you don't control" (Boom): each target of the union is destroyed
      if (st.what.ref === 'union') {
        const ids = (st.what as { of: readonly Ref[] }).of.map((r) => targetId(r));
        if (ids.length > 0 && ids.every((i) => i !== null)) { for (const i of ids) walk([{ ...st, what: { ref: 'target', id: i! } } as EffectStep], out, use, x); return; }
      }
      const u = use(targetId(st.what), 'harm', st.op === 'destroy' ? 'destroy' : 'sacrifice');
      if (u) {
        // "Destroy target creature if it has mana value 2 or less" (Fatal Push): nothing happens to a target that does not match
        const g = (st as { guard?: { cond?: string; object?: { ref?: string; id?: string }; filter?: ObjectFilter } }).guard;
        if (g?.cond === 'matches' && g.object?.ref === 'target' && g.object.id === u.spec.id && g.filter && u.onlyIf === undefined) u.onlyIf = g.filter; // the first branch read (the bigger one when the condition can't be told) stays
        return;
      }
      // "destroy all artifacts" is no creature sweep (`sweepDamage`), the sweep itself is counted by what its filter hits
      if (st.what.ref === 'each') { if (mayHitCreatures(st.what.filter)) out.sweepDamage = Infinity; sweep(out, st.what.filter, st.op === 'destroy' ? 'destroy' : 'remove', Infinity); return; }
      out.other++;
      return;
    }
    case 'move': {
      const zone = st.to.zone;
      // "return up to one target instant card and up to one target sorcery card" (Pull from the Deep): each target of the union moves
      if (st.what.ref === 'union') {
        const ids = (st.what as { of: readonly Ref[] }).of.map((r) => targetId(r));
        if (ids.length > 0 && ids.every((i) => i !== null)) { for (const i of ids) walk([{ ...st, what: { ref: 'target', id: i! } } as EffectStep], out, use, x); return; }
      }
      const id = targetId(st.what);
      if (id) {
        if (zone === 'battlefield') use(id, 'help', 'reanimate');
        else if (zone === 'hand') use(id, 'harm', 'bounce'); // corrected below for graveyard targets
        else use(id, 'harm', zone === 'exile' ? 'exile' : 'destroy');
        fixGraveyardTarget(out, id, zone);
        const u = out.uses.find((x) => x.spec.id === id);
        // "exile target spell. It becomes plotted." (Aven Interrupter): the spell leaves the stack unresolved, as a counter does (CR 701.6a, 702.170d)
        if (u && u.kind === 'exile' && u.spec.kind === 'spell') u.kind = 'counter';
        if (u && u.kind === 'reanimate' && st.to.zone === 'battlefield' && st.to.controller !== 'owner' && isYou(st.to.controller)) u.yours = true;
        return;
      }
      // "exile all cards from target player's library" (CR 406.3), "then that player shuffles their hand into their library": a mill of every card,
      // refilled by that hand (Jace, the Mind Sculptor)
      const lib = st.what.ref === 'each' ? libraryOwner(st.what.filter) : undefined;
      if (lib !== undefined && st.what.ref === 'each' && st.what.filter?.zone === 'library' && zone !== 'library') {
        const u = use(lib, 'harm', 'mill', 0);
        if (u) { u.mill = { ...u.mill, all: true }; return; }
      }
      if (lib !== undefined && st.what.ref === 'each' && st.what.filter?.zone === 'hand' && zone === 'library') {
        const u = out.uses.find((x) => x.spec.id === lib && x.kind === 'mill');
        if (u) { u.mill = { ...u.mill, refill: 'hand' }; return; }
      }
      // "exile target player's graveyard" (Bojuka Bog, Tormod's Crypt): a harm to that player, weighed by what is in it (targets.ts#harmToPlayer)
      if (st.what.ref === 'each' && zone !== 'battlefield' && zone !== 'hand' && use(graveyardOwner(st.what.filter), 'harm', 'exile')) return;
      // "exile all permanents", "return all creatures to their owners' hands": a sweep of the battlefield; a move from another zone is not one
      if (st.what.ref === 'each' && zone !== 'battlefield' && onBattlefield(st.what.filter)) { if (mayHitCreatures(st.what.filter)) out.sweepDamage = Infinity; sweep(out, st.what.filter, 'remove', Infinity); return; }
      out.other++;
      return;
    }
    case 'counter': if (!use(targetId(st.what), 'harm', 'counter')) out.other++; return;
    case 'removeCounters': {
      const u = use(targetId(st.from), 'harm', 'removeCounters', st.count === 'all' ? 99 : qty(st.count, x));
      if (u) u.counterKind = st.kind; else out.other++;
      return;
    }
    // "move all counters from target creature onto another target creature" (CR 122.5): a +1/+1 counter is taken from the first (harm) and given to the
    // second (help); a -1/-1 counter the other way
    case 'moveCounters': {
      const good = st.kind !== '-1/-1';
      const from = use(targetId(st.from), good ? 'harm' : 'help', 'removeCounters', st.count === 'all' ? 99 : qty(st.count, x));
      if (from) from.counterKind = st.kind;
      const onto = use(targetId(st.to), good ? 'help' : 'harm', 'counters', st.count === 'all' ? 1 : qty(st.count, x));
      if (!from || !onto) out.other++;
      return;
    }
    case 'tap': if (!use(targetId(st.what), 'harm', 'tap')) out.other++; return;
    case 'untap': if (!use(targetId(st.what), 'help', 'untap')) out.other++; return;
    case 'effect': {
      for (const e of st.effects) staticUse(e, out, use, x, st.duration.d === 'endOfTurn');
      // "If its power is 2, it gets +2/+2" (Savage Swipe): the pump only for a creature with that power
      const g = (st as { guard?: { cond?: string; op?: string; right?: unknown; left?: { q?: string; stat?: string; of?: { ref?: string; id?: string } } } }).guard;
      if (g?.cond === 'compare' && g.op === '==' && typeof g.right === 'number' && g.left?.q === 'stat' && g.left.stat === 'power' && g.left.of?.ref === 'target') {
        const u = out.uses.find((w) => w.spec.id === g.left!.of!.id && w.kind === 'pump');
        if (u) u.ifPower = g.right;
      }
      return;
    }
    case 'putCounters': {
      if (st.kind === 'energy' && st.on.ref === 'you' && paidAny !== undefined) { paidAny.gained += qty(st.count, x); } // "you get {E}{E}{E}" (CR 107.14)
      // poison counters on a player (CR 122.1f): ten lose the game (CR 704.5c), so the target is harmed whatever else the effect gives them
      if (st.kind === 'poison') {
        const n = qty(st.count, x);
        const u = use(targetId(st.on), 'harm', 'other');
        if (u) { u.polarity = 'harm'; u.poison = (u.poison ?? 0) + n; } else if (isOpponents(st.on as Ref)) out.oppPoison = (out.oppPoison ?? 0) + n; else out.other++;
        return;
      }
      const harmful = st.kind === '-1/-1';
      // "Put a +1/+1 counter on each creature target player controls": the target player is helped (or harmed) as their creatures are
      const owner = (st.on as { ref?: string; filter?: { controller?: unknown } }).filter?.controller;
      if ((st.on as { ref?: string }).ref === 'each' && owner !== undefined && typeof owner === 'object') {
        use(targetId(owner as Ref), harmful ? 'harm' : 'help', 'other');
        out.other++;
        return;
      }
      const u = use(targetId(st.on), harmful ? 'harm' : 'help', 'counters', qty(st.count, x));
      if (!u) out.other++;
      else if (st.kind === '+1/+1') u.plusCounters = (u.plusCounters ?? 0) + qty(st.count, x);
      return;
    }
    // "exchange life totals with target player" (CR 701.12): worth what the bot's life goes up by, read when the target is scored (targets.ts)
    case 'exchange': {
      const e = st as unknown as { what?: string; a?: PlayerRef; b?: PlayerRef };
      const other = e.what === 'life' ? (isYou(e.a) ? e.b : isYou(e.b) ? e.a : undefined) : undefined;
      if (other) { if (!use(targetId(other), 'harm', 'exchangeLife')) out.other++; return; }
      // "exchange control of target creature you control and target creature an opponent controls" (CR 701.12b): the bot gives its least valuable and
      // takes their best; whether the trade is worth it is weighed when it is made (answers.ts mayDo)
      const ta = e.what === 'control' ? targetId(e.a as unknown as Ref) : null;
      const tb = e.what === 'control' ? targetId(e.b as unknown as Ref) : null;
      if (ta === null || tb === null || !use(ta, 'harm', 'exchangeControl') || !use(tb, 'harm', 'exchangeControl')) out.other++;
      return;
    }
    case 'gainLife': if (!use(targetId(st.who), 'help', 'gainLife', qty(st.amount, x))) { if (isYou(st.who)) out.lifeGain += qty(st.amount, x); else out.other++; } return;
    // "Target player loses the game" (Door to Nothingness, CR 104.3e)
    case 'loseGame': if (!use(targetId(st.who as Ref), 'harm', 'loseGame')) out.other++; return;
    case 'loseLife': if (!use(targetId(st.who), 'harm', 'loseLife', qty(st.amount, x))) { if (isOpponents(st.who)) { out.oppDamage += qty(st.amount, x); out.oppLoss = (out.oppLoss ?? 0) + qty(st.amount, x); } else out.other++; } return;
    case 'draw': {
      const n = qty(st.count, x);
      if (use(targetId(st.who), 'help', 'draw', n)) return;
      if (n <= 0) return; // "each player draws X cards" with X = 0 draws nothing (CR 107.3, 121.1)
      if (isYou(st.who)) out.draws += n;
      else {
        if (st.who.ref === 'each' && st.who.who === 'player') out.eachDraws += n;
        out.other++;
      }
      return;
    }
    case 'discard': {
      if (use(targetId(st.who), 'harm', 'discard', st.count === 'hand' ? 99 : qty(st.count, x))) return;
      const who = lossWho(st.who as Ref);
      if (who) out.losses.push({ kind: 'discard', who, count: st.count === 'hand' ? Infinity : qty(st.count, x) });
      else out.other++;
      return;
    }
    case 'balance': {
      // Balance (CR 701.21a, 701.9a): every player keeps as many lands, creatures and cards in hand as the player with the fewest, or `keep` of them
      const keep = st.keep ?? 'fewest';
      for (const part of st.parts) {
        const filter: ObjectFilter | undefined = part === 'lands' ? { types: ['Land'] } : part === 'creatures' ? { types: ['Creature'] } : undefined;
        out.losses.push({ kind: part === 'cards' ? 'discard' : 'sacrifice', who: 'each', count: Infinity, keep, ...(filter ? { filter } : {}) });
      }
      return;
    }
    case 'mill': {
      const of = millOf(st.count, st.who);
      const n = of.half ? 0 : qty(st.count, x);
      const u = use(targetId(st.who), 'harm', 'mill', n);
      if (u) { if (of.half) u.mill = { ...u.mill, half: of.half }; return; }
      out.other++;
      const each = st.who.ref === 'each' && 'who' in st.who && st.who.who === 'player';
      if (isYou(st.who) || each) out.selfMill = (out.selfMill ?? 0) + (of.half ? 0 : n);
      const opps = isOpponents(st.who) || each || (st.who.ref === 'bound' && oppBound.has((st.who as { name?: string }).name ?? ''));
      if (opps) (out.oppMills ??= []).push({ n, ...of, ...(kicked !== undefined ? { kicked } : {}) });
      return;
    }
    case 'createToken': {
      const n = qty(st.count, x);
      // tokens a target player creates ("target opponent creates two 3/3 ... tokens", Hunted Horror) are a gift to that player
      if (isYou(st.who) && st.token.toughness !== undefined && qty(st.token.toughness, x) <= 0 && typeof st.token.toughness === 'object') return; // a 0-toughness token is put into the graveyard at once (CR 704.5f)
      if (isYou(st.who)) { out.tokens += n; out.tokenPower += n * qty(st.token.power ?? 0, x); return; }
      // "its controller creates a 3/3 Beast token" after removing a target (Beast Within, Rapid Hybridization): a gift to whoever loses the target
      const object = st.who.ref === 'controllerOf' ? (st.who as { object?: ObjRef }).object : undefined;
      const of = targetId(object) ?? (object?.ref === 'bound' ? boundTarget.get((object as { name?: string }).name ?? '') ?? null : null);
      const hit = of !== null ? out.uses.find((u) => u.spec.id === of && u.polarity === 'harm') : undefined;
      if (hit) {
        const t = st.token as { power?: Quantity; toughness?: Quantity; types?: readonly string[] };
        hit.gives = (hit.gives ?? 0) + n * (t.types?.includes('Creature') ? 0.5 + 1.5 * qty(t.power ?? 0, x) + qty(t.toughness ?? 0, x) : 1);
        return;
      }
      if (!use(targetId(st.who), 'help', 'other')) out.other++;
      return;
    }
    case 'attach': if (!use(targetId(st.to), 'help', 'attach')) out.other++; return;
    case 'fight': {
      use(targetId(st.a), 'help', 'fight');
      const b = use(targetId(st.b), 'harm', 'fight');
      const a = targetId(st.a) ?? ((st.a as { ref?: string }).ref === 'self' ? 'self' : null);
      if (b?.kind === 'fight' && a !== null && st.pairs === undefined && st.by === undefined) b.fightWith = a;
      return;
    }
    case 'addMana': out.addsMana = true; return;
    // "separate all creatures target player controls into two piles ... the pile of that player's choice" (Do or Die, Liliana of the Veil; CR 608.2d): that
    // player loses one pile of their own permanents, the one they choose, read as a sacrifice among the permanents the piles are made of (none: nothing lost)
    case 'piles': {
      const cards = st.cards as { ref?: string; filter?: ObjectFilter };
      const who = cards.ref === 'each' ? targetId(cards.filter?.controller as Ref | undefined) : null;
      if (who !== null && targetId(st.chooser) === who) {
        const { controller: _, ...filter } = cards.filter!;
        const u = use(who, 'harm', 'sacrifice');
        if (u) { u.filter = filter; return; }
      }
      out.other++;
      return;
    }
    case 'sacrificeChoice': {
      const u = use(targetId(st.who), 'harm', 'sacrifice');
      // the pile of Liliana of the Veil's piles step: the filter read there (below) stays
      if (u) { if ((st.filter?.is as { ref?: string } | undefined)?.ref !== 'bound') u.filter = st.filter; return; }
      const who = lossWho(st.who as Ref);
      if (who) out.losses.push({ kind: 'sacrifice', who, count: (st as { mode?: string }).mode === 'all' ? Infinity : qty(st.count, x), filter: st.filter });
      else out.other++;
      return;
    }
    // "target player takes an extra turn after this one" (CR 500.7): a gain for that player
    case 'extraTurn': if (!use(targetId(st.who), 'help', 'other')) out.other++; return;
    // "You get an emblem with "Creatures you control get +2/+2 ..."" (CR 114.1, 114.4): the emblem's unconditional "each" statics are read as lasting effects
    case 'createEmblem': {
      out.other++;
      if (!isYou(st.who)) return;
      for (const a of st.abilities) if (a.kind === 'static' && a.condition === undefined) for (const e of a.effects) if ((e as { affects?: ObjRef }).affects?.ref === 'each') staticUse(e, out, use, x);
      return;
    }
    // "you may cast target ... card in your graveyard" (Conduit of Worlds; CR 608.2g, 601.2): the card is put to use, as a card returned to the battlefield is
    case 'cast': {
      const id = st.copyIn === undefined && st.namedCard === undefined && st.faceDown === undefined ? targetId(st.what) : undefined;
      const u = id ? use(id, 'help', 'reanimate') : undefined;
      if (!u) { out.other++; return; }
      u.cast = st.free === true || st.anyManaType === true ? 'free' : 'paid';
      return;
    }
    case 'reveal': case 'look': {
      const top = (st as { what?: { ref?: string; player?: PlayerRef; count?: Quantity }; at?: { ref?: string; player?: PlayerRef; count?: Quantity } });
      const from = top.what ?? top.at;
      if (from?.ref === 'topCards' && from.count !== undefined && isYou(from.player)) out.selfTop = Math.max(out.selfTop ?? 0, qty(from.count, x));
      return;
    }
    case 'let': case 'shuffle': return;
    // "Copy target instant or sorcery spell" (Twincast, Reverberate; CR 707.10): a copy the controller gets, weighed by what it does (targets.ts#copyGain)
    case 'copy': {
      const c = st as unknown as { what?: Ref; result?: string; who?: PlayerRef };
      if (c.result === 'spell' && isYou(c.who) && c.what && use(targetId(c.what), 'help', 'copySpell')) return;
      // "Create a token that's a copy of target creature" (Rite of Replication, CR 707.2, 111.10): a creature for the bot, whoever controls the original
      if (c.result === 'token' && isYou(c.who) && c.what && use(targetId(c.what), 'help', 'copyToken', Math.max(1, qty((st as { count?: Quantity }).count ?? 1, x)))) return;
      // "its controller creates two tokens that are copies of that creature" after removing it (Saw in Half): copies of the target for whoever loses it
      const owner = c.result === 'token' && c.who?.ref === 'controllerOf' ? (c.who as { object?: ObjRef }).object : undefined;
      const lost = owner !== undefined ? targetId(owner) : null;
      const hit = lost ? out.uses.find((u) => u.spec.id === lost && u.polarity === 'harm') : undefined;
      if (hit) { hit.copiesBack = (hit.copiesBack ?? 0) + Math.max(1, qty((st as { count?: Quantity }).count ?? 1, x)); return; }
      out.other++;
      return;
    }
    // "target player exiles a card from their graveyard" (Relic of Progenitus): that player chooses, so loses the least of their cards; the move of the chosen
    // cards follows
    case 'chooseObjects': {
      const from = st.from as { ref?: string; filter?: ObjectFilter };
      const id = from.ref === 'each' ? graveyardOwner(from.filter) : null;
      if (id && targetId(st.who) === id && use(id, 'harm', 'exile', Math.max(1, qty(st.max as Quantity, x)))) return;
      out.other++;
      return;
    }
    case 'chooseValue': out.other++; out.choices = (out.choices ?? 0) + 1; return;
    // a coin flip (CR 705.2): what a lost flip does to the bot ("If you lose the flip, sacrifice this creature", Frenetic Efreet) makes it no idle use
    case 'flipCoin': {
      if ((st.onLose ?? []).length > 0) out.flipLoss = true;
      // the life a lost flip costs the bot; with doubling stakes the opponent decides after a loss and may flip again (Game of Chaos): two losses in a row
      let lost = 0;
      for (const l of st.onLose ?? []) if ((l.op === 'loseLife' && isYou(l.who)) || (l.op === 'damage' && isYou(l.to as PlayerRef))) lost += qty(l.amount, x);
      if (lost > 0) out.flipLossLife = (out.flipLossLife ?? 0) + (st.stakes?.doubleLife === true && !isYou(st.stakes.loseDecides ?? { ref: 'you' }) ? lost * 3 : lost);
      out.other++;
      return;
    }
    default: out.other++;
  }
}

function sweep(out: Summary, filter: ObjectFilter | undefined, kind: Sweep['kind'], damage: number): void {
  if (!onBattlefield(filter)) return;
  out.sweeps.push({ filter: filter ?? {}, kind, damage, ...(branch !== undefined ? { choice: branch } : {}) });
}

/**
 * A filter of a creature sweep: no card type named, or Creature among them, and Creature not excluded. "All artifacts" is not one (its artifact creatures
 * are counted by the sweep's own filter, own.ts#sweepsNet).
 */
function mayHitCreatures(f: ObjectFilter | undefined): boolean {
  if (f?.notTypes?.includes('Creature')) return false;
  return f?.types === undefined || f.types.length === 0 || f.types.includes('Creature');
}

/** A filter of objects on the battlefield (no zone means the battlefield, CR 109.2). */
function onBattlefield(f: ObjectFilter | undefined): boolean {
  const z = f?.zone;
  return z === undefined || z === 'battlefield' || (Array.isArray(z) && z.includes('battlefield'));
}

/** Who an untargeted sacrifice or discard hits: the controller, every player, or the opponents; undefined for anyone else. */
/** "Each card in the hand of the player being walked over" (`as`): the reference to a whole hand that a `forEach` over the players moves. */
function handsOf(r: ObjRef, as: string | undefined): boolean {
  if (r.ref !== 'each' || !('filter' in r) || !r.filter) return false;
  const f = r.filter as { zone?: string | readonly string[]; owner?: { ref?: string; name?: string } };
  const zones = typeof f.zone === 'string' ? [f.zone] : f.zone ?? [];
  return zones.includes('hand') && f.owner?.ref === 'bound' && f.owner.name === as && Object.keys(f).every((k) => k === 'zone' || k === 'owner');
}

function lossWho(r: Ref | undefined): Loss['who'] | undefined {
  if (!r) return undefined;
  if (r.ref === 'you') return 'you';
  if (r.ref === 'each' && 'who' in r && r.who === 'player') return 'each';
  if (isOpponents(r)) return 'opponents';
  return undefined;
}

/** The target player whose graveyard a filter names ("target player's graveyard": zone graveyard, owner that target), else null. */
function graveyardOwner(f: ObjectFilter | undefined): string | null {
  const owner = f?.owner as { ref?: string; id?: string } | string | undefined;
  return f?.zone === 'graveyard' && typeof owner === 'object' && owner.ref === 'target' && owner.id ? owner.id : null;
}

/** "Return target creature card from your graveyard to your hand": a target in a graveyard is a card the bot wants back. */
function fixGraveyardTarget(out: Summary, id: string, zone: string): void {
  const u = out.uses.find((x) => x.spec.id === id);
  if (!u) return;
  const z = u.spec.filter?.zone;
  const fromGraveyard = z === 'graveyard' || (Array.isArray(z) && z.includes('graveyard'));
  if (fromGraveyard && (zone === 'hand' || zone === 'battlefield')) { u.polarity = 'help'; u.kind = zone === 'hand' ? 'return' : 'reanimate'; }
  // a card of the bot's own graveyard put back into its library ("on top of your library", Treason of Isengard): a card it draws again, not a loss
  if (fromGraveyard && zone === 'library' && u.spec.filter?.owner === 'you') { u.polarity = 'help'; u.kind = 'return'; }
}

function staticUse(e: StaticEffect, out: Summary, use: Use, x: number, thisTurn = false): void {
  if (e.s === 'continuous') {
    const { power, toughness, grants, steals } = modsOf(e.mods, x);
    const id = targetId(e.affects as Ref);
    if (id) {
      let u: TargetUse | null = null;
      if (steals) { const st = use(id, 'harm', 'steal'); if (st && thisTurn) st.brief = true; }
      else if (power + toughness < 0) use(id, 'harm', 'debuff', toughness, power);
      else if (power + toughness > 0) u = use(id, 'help', 'pump', toughness, power);
      else if (grants) u = use(id, 'help', 'grant');
      else out.other++;
      if (u && grants) u.keywords = [...new Set([...(u.keywords ?? []), ...keywordsOf(e.mods)])];
      return;
    }
    // "~ gets +1/+0 until end of turn" (CR 611.2): still counted as before, and kept for the combat reader
    if ((e.affects as ObjRef).ref === 'self' && power + toughness > 0) {
      out.selfPump = { power: (out.selfPump?.power ?? 0) + power, toughness: (out.selfPump?.toughness ?? 0) + toughness };
      out.boosts = (out.boosts ?? 0) + 1;
      out.other++;
      return;
    }
    if ((e.affects as ObjRef).ref === 'each' && !steals && toughness >= 0 && (power + toughness > 0 || grants)) {
      (out.massBoosts ??= []).push({ filter: (e.affects as { filter?: ObjectFilter }).filter ?? {}, power, toughness, keywords: keywordsOf(e.mods), ...(thisTurn ? { thisTurn: true } : {}) });
      out.other++;
      if (thisTurn) out.boosts = (out.boosts ?? 0) + 1;
      return;
    }
    if ((e.affects as ObjRef).ref === 'each') {
      // "target opponent gains control of all other permanents you control" (CR 108.4, 613.1b): they are gone from their controller
      const toOther = e.mods.some((m) => m.layer === 2 && (m as { controller?: { ref?: string } }).controller?.ref !== 'you');
      if (steals && toOther) { sweep(out, (e.affects as { filter?: ObjectFilter }).filter, 'remove', 0); return; }
      if (toughness < 0) { out.sweepDamage = Math.max(out.sweepDamage, -toughness); sweep(out, (e.affects as { filter?: ObjectFilter }).filter, 'shrink', -toughness); }
      else out.other++;
      return;
    }
    out.other++;
    return;
  }
  if (e.s === 'restrict') {
    if (thisTurn && e.mode === 'cant' && e.action === 'cast' && (e.subject as { ref?: string; who?: string }).ref === 'each' && (e.subject as { who?: string }).who === 'opponent' && !('when' in e && e.when)) out.oppCastLocks = (out.oppCastLocks ?? 0) + 1;
    // "Target creature can't be the target of spells or abilities your opponents control this turn" (Vines of Vastwood) is what hexproof says (CR 702.11b)
    const by = (e as { other?: Record<string, unknown> }).other;
    if (e.mode === 'cant' && e.action === 'beTargeted' && by !== undefined && Object.keys(by).length === 1 && by['controller'] === 'opponent' && !('when' in e && e.when) && !('max' in e && e.max !== undefined)) {
      const g = use(targetId(e.subject), 'help', 'grant');
      if (g) { g.keywords = [...new Set([...(g.keywords ?? []), 'hexproof'])]; return; }
    }
    const u = use(targetId(e.subject), restrictPolarity(e.mode, e.action), 'restrict');
    if (!u) out.other++;
    else if (u.kind === 'tap' && e.action === 'untapDuringUntapStep') u.holds = true;
    else if (u.kind === 'restrict' && u.polarity === 'harm' && e.mode === 'cant') u.stops = [...new Set([...(u.stops ?? []), e.action])];
    return;
  }
  // "Prevent the next 3 damage that would be dealt to any target this turn" (CR 615.7): a shield on the target
  if (e.s === 'replace' && e.replaces.ev === 'damage' && e.body.b === 'prevent' && typeof e.body.amount === 'number') {
    const r = (e.replaces as { recipient?: { object?: { is?: Ref }; player?: Ref } }).recipient;
    const id = targetId(r?.object?.is) ?? targetId(r?.player);
    if (id !== null && use(id, 'help', 'prevent', e.body.amount)) return;
  }
  out.other++;
}

/** The keywords a set of modifications adds (CR 613.1f), protection with its quality ("protection:color:B"). */
export function keywordsOf(mods: readonly Modification[]): string[] {
  const out: string[] = [];
  for (const m of mods) {
    if (m.layer !== 6) continue;
    for (const a of (m.add ?? []) as { kind?: string; keyword?: string; quality?: string }[]) {
      if (a.kind !== 'keyword' || a.keyword === undefined) continue;
      out.push(a.keyword === 'protection' && typeof a.quality === 'string' ? `protection:${a.quality}` : a.keyword);
    }
  }
  return out;
}

/** "Can't attack or block" hurts (CR 508.1c, 509.1b); "can't be blocked" (CR 509.1b), "can't be the target of ..." (the `be...` actions) protect. */
function restrictPolarity(mode: string, action: string): Polarity {
  if (mode === 'cant' && action.startsWith('be')) return 'help';
  return 'harm';
}

export function modsOf(mods: readonly Modification[], x = 0): { power: number; toughness: number; grants: boolean; steals: boolean } {
  let power = 0, toughness = 0, grants = false, steals = false;
  for (const m of mods) {
    if (m.layer === '7c' || m.layer === '7b') { power += qty(m.power ?? 0, x); toughness += qty(m.toughness ?? 0, x); }
    if (m.layer === 6 && m.add?.length) grants = true;
    if (m.layer === 2) steals = true;
  }
  return { power, toughness, grants, steals };
}

/** An Aura's effect on the permanent it enchants (CR 303.4): help (+N/+N, keywords) or harm (can't attack or block, -N/-N, control change). */
export function auraPolarity(abilities: readonly AbilityDef[]): { polarity: Polarity; power: number; toughness: number; stops: string[]; stopsAbilities: boolean; shrinks?: true; becomes?: { power: number; toughness: number }; keepsMana?: true } | null {
  let power = 0, toughness = 0, harm = 0, help = 0, stopsAbilities = false, keepsMana = false;
  let becomes: { power: number; toughness: number } | undefined;
  const stops: string[] = []; // what the harmful restrictions keep the enchanted creature from doing ("can't attack or block": attack, block)
  for (const a of abilities) {
    if (a.kind !== 'static') continue;
    for (const e of a.effects) {
      if (e.s === 'continuous' && (e.affects as ObjRef).ref === 'attachedTo' && e.mods.some((m) => m.layer === 6 && (m as { removeAll?: boolean }).removeAll === true)) {
        // "loses all abilities and is a 3/3 Elk" (Kenrith's Transformation, Darksteel Mutation; CR 613.1f, 613.4b): what it was is gone, a plain creature
        // of the set size is left, so it is harm whatever keyword it is given with it
        const base = e.mods.find((m) => m.layer === '7b');
        becomes = { power: qty(base?.power ?? 0), toughness: qty(base?.toughness ?? 0) };
        harm += 5;
      } else if (e.s === 'continuous' && (e.affects as ObjRef).ref === 'attachedTo') {
        const m = modsOf(e.mods);
        power += m.power; toughness += m.toughness;
        if (m.steals) harm += 10;
        if (m.grants) help += 1;
      } else if (e.s === 'restrict' && e.subject.ref === 'attachedTo') {
        if (restrictPolarity(e.mode, e.action) === 'harm') { harm += 5; stops.push(e.action); } else help += 1;
        if (e.mode === 'cant' && e.action === 'activate') stopsAbilities = true; // Arrest (CR 602.5)
        if (e.mode === 'cant' && e.action === 'activate' && (e as { exceptMana?: boolean }).exceptMana) keepsMana = true; // Bound in Gold
      } else if (e.s === 'replace' && preventsDamageBy(e, 'attachedTo')) {
        harm += 5; stops.push('damage'); // "Prevent all damage that would be dealt by enchanted creature" (Muzzle; CR 615.1)
      }
    }
  }
  // "+3/-3" (Boon of Emrakul): the toughness it takes can kill the creature (CR 704.5f, 704.5g); it is no bonus on the bot's own
  if (toughness < 0 && power + toughness >= 0 && help === 0) harm += power + toughness + 1;
  const score = help + power + toughness - harm;
  if (score === 0 && harm === 0 && help === 0) return null;
  return { polarity: score >= 0 ? 'help' : 'harm', power, toughness, stops, stopsAbilities, ...(toughness < 0 && stops.length === 0 ? { shrinks: true as const } : {}), ...(becomes ? { becomes } : {}), ...(keepsMana ? { keepsMana: true as const } : {}) };
}

/**
 * An Aura whose trigger adds mana whenever the land it enchants is tapped for mana ("Whenever enchanted land is tapped for mana, its controller adds an
 * additional {G}", Wild Growth; Utopia Sprawl, Overgrowth, Fertile Ground; CR 303.4, 605.1b): the units of mana each tap adds. Null for other Auras.
 */
export function manaAura(abilities: readonly AbilityDef[]): { units: string[][] } | null {
  const enchant = abilities.find((a) => a.kind === 'keyword' && a.keyword === 'enchant');
  const filter = enchant && enchant.kind === 'keyword' ? enchant.filter : undefined;
  if (!filter || (filter as { zone?: unknown }).zone !== undefined) return null;
  const units: string[][] = [];
  for (const a of abilities) {
    if (a.kind !== 'triggered' || !a.trigger.on.some((e) => { const r = e as { ev?: string; manaAbility?: boolean; source?: { attachedToSource?: boolean } }; return r.ev === 'activate' && r.manaAbility === true && r.source?.attachedToSource === true; })) continue;
    for (const st of a.effect?.steps ?? []) {
      if (st.op !== 'addMana') return null;
      const r = st as { units?: string[][]; dynamic?: { count?: unknown } };
      if (r.units) units.push(...r.units.map((u) => [...u]));
      else if (typeof r.dynamic?.count === 'number') for (let i = 0; i < r.dynamic.count; i++) units.push(['W', 'U', 'B', 'R', 'G']);
      else return null;
    }
  }
  return units.length > 0 ? { units } : null;
}

/** A replacement that prevents all damage dealt by the object `ref` names (CR 615.1). */
function preventsDamageBy(e: StaticEffect, ref: string): boolean {
  const r = e as { replaces?: { ev?: string; source?: { is?: { ref?: string } } }; body?: { b?: string; amount?: unknown } };
  return r.replaces?.ev === 'damage' && r.replaces.source?.is?.ref === ref && r.body?.b === 'prevent' && r.body.amount === 'all';
}

/**
 * An Aura that enchants a creature card in a graveyard and, when it enters, puts that card onto the battlefield under its controller's control (Animate Dead,
 * Dance of the Dead; CR 303.4, 303.4a, 110.2a): casting it is a reanimation of the card it targets, whoever owns that card.
 */
export function reanimatingAura(abilities: readonly AbilityDef[]): boolean {
  const enchant = abilities.find((a) => a.kind === 'keyword' && a.keyword === 'enchant');
  const z = enchant && enchant.kind === 'keyword' ? enchant.filter?.zone : undefined;
  if (z !== 'graveyard' && !(Array.isArray(z) && z.includes('graveyard'))) return false;
  return abilities.some((a) => a.kind === 'triggered' && (a.effect?.steps ?? []).some((st) => st.op === 'move' && st.to.zone === 'battlefield' && st.to.controller !== 'owner' && isYou(st.to.controller)));
}

/** The programs a spell or ability can run: its main program and each of its modes (CR 700.2). */
export function modePrograms(p: EffectProgram | undefined): EffectProgram[] {
  return p?.modes ? p.modes.options.map((o) => sharedSteps(p, o.program)) : [];
}

/**
 * A mode that only names a target the main steps act on ("Choose up to two. Return those cards from your graveyard to your hand. • Target artifact
 * card.", Call Damage Control; CR 700.2): the mode runs those steps on its own target.
 */
function sharedSteps(p: EffectProgram, mode: EffectProgram): EffectProgram {
  if (mode.steps.length > 0 || mode.targets.length === 0 || p.steps.length === 0) return mode;
  const named = JSON.stringify(p.steps);
  return mode.targets.every((t) => named.includes(`"id":"${t.id}"`)) ? { ...mode, steps: p.steps } : mode;
}

/** The effect program of an ability definition, if it has one. */
export function programOf(a: AbilityDef | undefined): EffectProgram | undefined {
  if (!a) return undefined;
  if (a.kind === 'spell' || a.kind === 'activated' || a.kind === 'triggered' || a.kind === 'chapter') return a.effect;
  if (a.kind === 'manual') return a.effect;
  return undefined;
}

/** Whether a summary is worth paying for: something the reader understood and that is not only manual text. */
export function usefulSummary(s: Summary): boolean {
  return s.uses.length > 0 || s.draws > 0 || s.tokens > 0 || s.lifeGain > 0 || s.oppDamage > 0 || s.sweepDamage > 0 || s.other > 0 || s.addsMana || s.losses.length > 0 || s.lifeSets.length > 0 || s.sweeps.length > 0;
}

/** Cards the controller itself draws (CR 121.1): its own draws and its share of "each player draws". */
export const ownDraws = (s: Summary): number => s.draws + s.eachDraws;

/** Every card the effect can make the bot draw, counting a targeted draw ("target player draws X cards") as aimed at the bot. */
export const possibleDraws = (s: Summary): number => ownDraws(s) + s.uses.reduce((n, u) => n + (u.kind === 'draw' ? u.amount : 0), 0);
