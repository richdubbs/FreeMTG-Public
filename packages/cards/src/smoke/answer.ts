/**
 * The smoke test's decision policy: a deterministic answer to every decision kind (types/decisions.ts), always legal by construction where the decision
 * states its bounds. It is not a player: it takes the first options, says yes to "may" (so the optional branch runs), attacks with the card under test,
 * never blocks, pays automatically and cancels a payment it cannot make (CR 734.1).
 */
import { chooseObjectsLimitHolds, chooseObjectsTypesHold, obeyRequirements, type Action, type Decision, type DecisionAnswer, type ObjectId } from '@openmtg/engine';

export interface AnswerContext {
  /** The permanent under test: it attacks when it can (attack triggers, combat keywords). */
  attacker?: ObjectId;
  /** A card name for "choose a card name" decisions. */
  cardName: string;
  /** Who controls an object now: targets "for each player" must be controlled by different players. */
  controllerOf?: (id: ObjectId) => string | undefined;
  /** How many times each prompt was answered so far in this run: a "do it again?" question is answered yes a few times, then no. */
  repeat?: Map<string, number>;
}

/** Times the same prompt is answered with its repeating option before the policy stops repeating (bids, "may do this again", "Flip again"). */
const REPEATS = 2;
const again = (d: { prompt: string }, ctx: AnswerContext): boolean => {
  if (ctx.repeat === undefined) return true;
  const key = d.prompt.replace(/\d+/g, '#'); // a bidding prompt names the bid so far
  const n = (ctx.repeat.get(key) ?? 0) + 1;
  ctx.repeat.set(key, n);
  return n <= REPEATS;
};

/** A name that fits the kind of card a "choose a card name" decision asks for, from the generated board's filler cards (a name no card of the game has fits any kind but a land's). */
const nameForKind = (kind: string | undefined, fallback: string): string => {
  switch (kind) {
    case 'creature': case 'nonland': case 'nonartifactNonland': return 'Smoke Bear';
    case 'artifact': case 'noncreatureNonland': return 'Smoke Relic';
    case 'land': return 'Smoke Plains';
    case 'nonbasicLand': return 'Smoke Unknown Land';
    default: return fallback;
  }
};

const take = <T>(xs: readonly T[], min: number, max: number): T[] => xs.slice(0, Math.min(xs.length, Math.max(min, Math.min(1, max))));

export function answerFor(d: Exclude<Decision, { kind: 'priority' }>, ctx: AnswerContext): DecisionAnswer {
  switch (d.kind) {
    case 'playFirst': return { kind: 'playFirst', player: d.options[0]! };
    case 'mulligan': return { kind: 'mulligan', keep: true };
    case 'chooseObjects': {
      // FAST5 T66: a decision with a total limit ("total mana value 4 or less") takes the first options that keep it
      let ids = take(d.options, d.min, d.max);
      if (!chooseObjectsLimitHolds(d, ids)) { // a total that must be reached ("total power 12 or greater"): add options until it holds
        const grown = [...ids];
        for (const o of d.options) {
          if (grown.length >= d.max || chooseObjectsLimitHolds(d, grown)) break;
          if (!grown.includes(o)) grown.push(o);
        }
        if (chooseObjectsLimitHolds(d, grown)) ids = grown;
      }
      while (ids.length > 0 && !chooseObjectsLimitHolds(d, ids)) ids.pop();
      if (!chooseObjectsTypesHold(d, ids)) return { kind: 'chooseObjects', ids: d.min === 0 ? [] : ids }; // edh-d-85: none chosen keeps "N card types among them"
      return { kind: 'chooseObjects', ids };
    }
    // (CR 705.2; edh-next-129, Game of Chaos): "Flip again?" is answered no: the flip already ran its branch, and yes every time only ever reaches the
    // engine's flip cap (a hand-off to the players, which the smoke run counts as a full card prompting)
    case 'yesNo': return { kind: 'yesNo', yes: d.yesLabel !== 'Flip again' && again(d, ctx) };
    case 'chooseOption': {
      const usable = d.options.filter((o) => !o.disabled).map((o) => o.id);
      const want = Math.max(d.min, Math.min(1, d.max));
      if (d.noneOrAll === true) return { kind: 'chooseOption', ids: usable.length >= d.max ? usable.slice(0, d.max) : [] }; // CR 700.2: no option at all or exactly `max`
      if (d.allowRepeat && usable.length > 0 && usable.length < want) return { kind: 'chooseOption', ids: Array.from({ length: want }, () => usable[0]!) };
      return { kind: 'chooseOption', ids: usable.slice(0, want) };
    }
    case 'chooseNumber': return { kind: 'chooseNumber', n: Math.min(d.max, Math.max(d.min, again(d, ctx) ? 2 : d.min)) };
    case 'chooseColor': return { kind: 'chooseColor', color: d.options[0]! };
    case 'order': return { kind: 'order', ids: d.items.map((i) => i.id) };
    case 'chooseTargets': {
      const all = [...d.objects.map((id) => ({ kind: 'object' as const, id })), ...d.players.map((id) => ({ kind: 'player' as const, id }))];
      const chosen = take(all, d.min, d.max);
      // CR 601.2c: "one target for each player" asks for targets controlled by different players: fill the minimum from other controllers first
      if (ctx.controllerOf !== undefined && chosen.length > 1) {
        const owner = (t: (typeof all)[number]): string | undefined => (t.kind === 'player' ? t.id : ctx.controllerOf!(t.id));
        const picked: typeof all = [];
        for (const t of all) if (picked.length < chosen.length && !picked.some((p) => owner(p) === owner(t))) picked.push(t);
        for (const t of all) if (picked.length < chosen.length && !picked.includes(t)) picked.push(t);
        return { kind: 'chooseTargets', targets: picked };
      }
      return { kind: 'chooseTargets', targets: chosen };
    }
    case 'payCost': return { kind: 'payCost', auto: true };
    case 'declareAttackers': {
      const attacks = d.candidates
        .filter((c) => c.mustAttack || c.id === ctx.attacker)
        .filter((c) => c.defenders.length > 0)
        .map((c) => ({ attacker: c.id, defender: c.defenders[0]! }));
      // FAST5 T37 (CR 506.5): a creature that "can't attack alone" attacks only with a companion; with none it stays home
      const lone = attacks.length === 1 && d.candidates.find((c) => c.id === attacks[0]!.attacker)?.onlyWithOthers === true;
      const mate = lone ? d.candidates.find((c) => c.id !== attacks[0]!.attacker && c.defenders.length > 0) : undefined;
      const legal = !lone ? attacks : mate ? [...attacks, { attacker: mate.id, defender: mate.defenders[0]! }] : [];
      // edh-f-3 (CR 508.1c; Okk): a creature that "can't attack unless a creature with greater power also attacks" attacks with one of its partners, or stays home
      const partnered: typeof legal = [];
      for (const a of legal) {
        const c = d.candidates.find((x) => x.id === a.attacker);
        if (c?.onlyWith !== undefined && (c.onlyWithCount ?? 1) > 1) continue; // edh-h-3 (Orcish Conscripts): it needs several partners: it stays home
        if (c?.onlyWith === undefined || [...legal, ...partnered].some((x) => c.onlyWith!.includes(x.attacker))) { partnered.push(a); continue; }
        const p = d.candidates.find((x) => c.onlyWith!.includes(x.id) && x.defenders.length > 0 && x.onlyWith === undefined && x.onlyAlone !== true);
        if (p !== undefined) partnered.push(a, { attacker: p.id, defender: p.defenders[0]! });
      }
      return { kind: 'declareAttackers', attacks: obeyRequirements(d, partnered) }; // engine R1: CR 508.1d requirements are enforced
    }
    case 'declareBlockers': return { kind: 'declareBlockers', blocks: obeyRequirements(d, []) }; // engine R1: blocks only what CR 509.1c requires
    case 'assignDamage': {
      let left = d.amount;
      const amounts = d.recipients.map((r) => {
        const n = r.trampleTarget ? 0 : Math.min(left, r.lethal);
        left -= n;
        return { id: r.id, amount: n };
      });
      const sink = amounts.find((a) => d.recipients.find((r) => r.id === a.id)?.trampleTarget) ?? amounts[0];
      if (sink) sink.amount += left;
      return { kind: 'assignDamage', amounts };
    }
    case 'chooseReplacement': return { kind: 'chooseReplacement', id: d.options[0]!.id };
    case 'manualResolve': return { kind: 'manualResolve', ops: [] };
    case 'chooseDivision': {
      const n = d.targets.length;
      if (n === 0) return { kind: 'chooseDivision', amounts: [] };
      const amounts: number[] = d.targets.map(() => (d.total >= n ? 1 : 0));
      amounts[0]! += d.total - amounts.reduce((a, b) => a + b, 0);
      return { kind: 'chooseDivision', amounts };
    }
    case 'chooseName': return { kind: 'chooseName', name: d.options?.[0] ?? (d.what === 'cardName' ? nameForKind(d.cardKind, ctx.cardName) : d.what === 'creatureType' ? 'Human' : d.what === 'landType' ? 'Forest' : 'Creature') };
    case 'commanderZone': return { kind: 'commanderZone', command: true }; // M11-0: CR 903.9a-b
    case 'shortcut': return { kind: 'shortcut' }; // shortcuts (engine docs/design/shortcuts.md 3): CR 733.2b, let it run
    case 'drawOffer': return { kind: 'drawOffer', accept: false }; // CR 733.4: play on
  }
}

/** The action that answers (or, for a payment the auto-payer cannot make, cancels) the pending decision. */
export function respond(d: Exclude<Decision, { kind: 'priority' }>, ctx: AnswerContext): Action {
  if (d.kind === 'payCost' && !d.autoPayable && d.cancellable) return { type: 'cancel', player: d.player };
  return { type: 'answer', player: d.player, decisionId: d.id, answer: answerFor(d, ctx) };
}
