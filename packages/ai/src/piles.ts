/**
 * "Separate those cards into two piles; [a player] chooses one" (Fact or Fiction): the choices are made while the spell resolves (CR 608.2d), the separator
 * first (engine effects/handlers/cards-reveal.ts). The separator splits so that the chooser's best pile is as small as it can be; the chooser takes the
 * pile worth more (or less, when the chosen pile is lost: sacrificed, put into the graveyard), each read for the spell's controller and turned round when
 * the bot chooses as that controller's opponent (Intrude on the Mind, Death or Glory).
 */
import { faceChars, type Chars, type ChooseObjectsDecision, type ChooseOptionDecision, type EffectStep, type ObjectId, type PlayerRef } from '@openmtg/engine';
import { battlefield, controller, hand, stackTop, type Ctx } from './context';
import { colorsReachable, landColors } from './hand';
import { programOf } from './intent';
import { chosenTargets, stackAbility } from './source';
import { cardValue, value } from './value';

export const isPilesSeparation = (d: ChooseObjectsDecision): boolean =>
  ((d.rules ?? []).includes('CR 608.2d') || (d.rules ?? []).includes('CR 700.3a')) && /separate .*\b(two|\d+) (face-down )?piles/i.test(d.prompt);

/**
 * "Separate your permanents into N piles: choose the cards of pile i" (Bend or Break, Whims of the Fates; CR 700.3a, 700.3d): the separator's own
 * permanents, one pile chosen by an opponent or at random, never by the separator. The number of piles still to fill (this one and those after it).
 */
function pilesLeft(prompt: string): number | undefined {
  const m = /^Separate your (?:permanents|cards) into (\d+) piles: choose the cards of (?:pile (\d+)|the "[^"]*" pile)/.exec(prompt);
  if (m === null) return undefined;
  return Math.max(2, Number(m[1]) - (m[2] === undefined ? 1 : Number(m[2])) + 1);
}

export const isPileChoice = (d: ChooseOptionDecision): boolean =>
  d.options.length === 2 && (d.options.every((o) => /^pile[12]$/.test(o.id)) || (d.options.some((o) => o.id === 'down') && d.options.some((o) => o.id === 'up')));

/**
 * `chosenIsGood`: whether the chosen pile's fate is good for the bot. The later steps decide it for the player whose cards are separated ("put that pile
 * into your hand", "exile the pile ..."): a gain for that player is a loss for the bot when the cards are another player's (an opponent choosing for the
 * spell's controller: Intrude on the Mind, Death or Glory), and the bot's own creatures in Do or Die stay its own.
 */
interface PileStep { chooserIsMe: boolean | null; chosenIsGood: boolean; oneCard?: boolean; toMyHand?: boolean }

/** The `piles` step of the resolving spell or ability (on top of the stack, CR 608.2n), read for who chooses and what happens to the chosen pile. */
function pileStep(ctx: Ctx): PileStep {
  const top = stackTop(ctx);
  const program = top !== null ? programOf(stackAbility(ctx, top)) : undefined;
  if (top === null || !program) return { chooserIsMe: null, chosenIsGood: true };
  const steps = flatten(program.steps);
  const i = steps.findIndex((s) => s.op === 'piles');
  const st = steps[i];
  if (!st || st.op !== 'piles') return { chooserIsMe: null, chosenIsGood: true };
  const mine = controller(ctx, top) === ctx.me;
  const chooserIsMe = isMe(ctx, st.chooser, mine, top);
  // What the later steps do with the chosen pile: to a hand or the battlefield is a gain; anything else (graveyard, exile, sacrifice) a loss.
  let chosenIsGood = true;
  let oneCard = false;
  let toHand = false;
  const rest = steps.slice(i + 1);
  for (let j = 0; j < rest.length; j++) {
    const later = rest[j]!;
    if (!JSON.stringify(later).includes(`"name":"${st.chosen}"`)) continue;
    // "Put a card from the chosen pile into your hand" (Truth or Tale): one card of the pile is chosen, and what happens to that card decides
    const one = later.op === 'chooseObjects' && later.max === 1 && typeof later.as === 'string' ? later.as : undefined;
    const fate = one !== undefined ? rest.slice(j + 1).find((x) => JSON.stringify(x).includes(`"name":"${one}"`)) : later;
    oneCard = one !== undefined;
    chosenIsGood = fate?.op === 'move' && (fate.to.zone === 'hand' || fate.to.zone === 'battlefield');
    toHand = fate?.op === 'move' && fate.to.zone === 'hand';
    break;
  }
  const cardsMine = cardsAreMine(ctx, steps, st.cards, mine, top) ?? mine;
  return { chooserIsMe, chosenIsGood: cardsMine ? chosenIsGood : !chosenIsGood, oneCard, toMyHand: cardsMine && toHand && !oneCard };
}

/** Whether the separated cards are the bot's: "your graveyard", "the top five cards of your library", "creatures target player controls"; null when unread. */
function cardsAreMine(ctx: Ctx, steps: readonly EffectStep[], cards: unknown, controllerIsMe: boolean, top: ObjectId): boolean | null {
  const r = cards as { ref?: string; name?: string; filter?: { owner?: unknown; controller?: unknown } } | undefined;
  if (r?.ref === 'bound') {
    const from = steps.find((s) => (s as { as?: unknown }).as === r.name) as { what?: { ref?: string; player?: PlayerRef } } | undefined;
    return from?.what?.ref === 'topCards' && from.what.player ? isMe(ctx, from.what.player, controllerIsMe, top) : null;
  }
  if (r?.ref !== 'each' || !r.filter) return null;
  const whose = r.filter.owner ?? r.filter.controller;
  if (whose === 'you') return controllerIsMe;
  if (whose === 'opponent') return !controllerIsMe;
  return whose !== undefined && typeof whose === 'object' ? isMe(ctx, whose as PlayerRef, controllerIsMe, top) : null;
}

function flatten(steps: readonly EffectStep[]): EffectStep[] {
  return steps.flatMap((s) => {
    const nested = [s.op === 'if' ? [...s.then, ...(s.else ?? [])] : [], s.op === 'may' ? s.do : []].flat();
    return [s, ...flatten(nested)];
  });
}

function isMe(ctx: Ctx, ref: PlayerRef, controllerIsMe: boolean, top: ObjectId): boolean | null {
  switch (ref.ref) {
    case 'you': return controllerIsMe;
    case 'anOpponent': return !controllerIsMe;
    case 'each': return ref.who === 'player' ? null : !controllerIsMe;
    case 'target': {
      const t = chosenTargets(ctx, top, ref.id)[0];
      return t?.kind === 'player' ? t.id === ctx.me : null;
    }
    default: return null;
  }
}

/** The separator's answer: the cards of pile 1. Against another chooser, piles of value as equal as possible (largest first into the lightest pile). */
export function separatePiles(ctx: Ctx, options: readonly ObjectId[]): ObjectId[] {
  const left = ctx.decision.kind === 'chooseObjects' ? pilesLeft(ctx.decision.prompt) : undefined;
  if (left === undefined && pileStep(ctx).chooserIsMe === true) return [...options]; // the bot chooses too: everything in one pile, then it picks the pile it wants
  const sorted = [...options].map((id) => ({ id, v: ctx.chars(id) ? value(ctx, id) : 4 })).sort((a, b) => b.v - a.v);
  const piles: { ids: ObjectId[]; v: number }[] = Array.from({ length: left ?? 2 }, () => ({ ids: [], v: 0 }));
  for (const c of sorted) {
    const lighter = piles.reduce((a, b) => (b.v < a.v ? b : a));
    lighter.ids.push(c.id);
    lighter.v += c.v;
  }
  return piles[0]!.ids;
}

/** The chooser's answer: the pile worth more, read from the option labels ("Pile 1: Serra Angel, Lightning Bolt"; the engine names the cards in them). */
export function choosePile(ctx: Ctx, options: ChooseOptionDecision['options']): string {
  const { chosenIsGood: good, oneCard, toMyHand } = pileStep(ctx);
  // only one card of the chosen pile is taken: the pile is worth its best card (CR 608.2d); a pile put into the bot's own hand is worth what it needs
  const scored = options.map((o) => ({ id: o.id, v: oneCard ? Math.max(0, ...pileValues(ctx, o.label)) : toMyHand === true ? handWorth(ctx, o.label) : pileValue(ctx, o.label) }));
  scored.sort((a, b) => (good ? b.v - a.v : a.v - b.v));
  return scored[0]!.id;
}

/** The value of the cards a pile label names, matched against the game's card definitions (a name may itself contain ", "). */
export function pileValue(ctx: Ctx, label: string): number {
  return pileValues(ctx, label).reduce((n, v) => n + v, 0);
}

/**
 * What a pile put into the bot's hand is worth to it: a land is worth much while the bot has fewer than five (on the battlefield, in hand and in the pile
 * before it), little up to seven and almost nothing after; more when it makes a color a spell in hand or in the pile needs and no land of the bot makes
 * (CR 106.1, 305.6). A spell is worth its value, more when the lands could cast it soon.
 */
function handWorth(ctx: Ctx, label: string): number {
  const cards = pileChars(ctx, label);
  const held = [...battlefield(ctx, ctx.me, 'Land'), ...hand(ctx, ctx.me)].flatMap((id) => { const c = ctx.chars(id); return c ? [c] : []; });
  const isLand = (c: Chars): boolean => c.types.includes('Land');
  const made = new Set(held.filter(isLand).flatMap(landColors));
  const spells = [...held, ...cards].filter((c): c is Chars => c !== null && !isLand(c));
  let lands = held.filter(isLand).length;
  let v = 0;
  for (const c of cards) {
    if (c === null || !isLand(c)) continue;
    v += lands < 5 ? 8 : lands < 7 ? 1.5 : 0.3;
    const gives = landColors(c);
    if (spells.some((sp) => !colorsReachable(sp.manaCost ?? [], made) && colorsReachable(sp.manaCost ?? [], new Set([...made, ...gives])))) v += 5;
    for (const col of gives) made.add(col);
    lands++;
  }
  for (const c of cards) {
    if (c === null) { v += 3; continue; }
    if (isLand(c)) continue;
    v += cardValue(c) * 0.6 + (c.manaValue <= lands + 1 ? 3 : 0) - Math.max(0, c.manaValue - lands - 2);
  }
  return v;
}

/** The characteristics of each card a pile label names (front face), null for a name the bot can't place or a face-down card. */
function pileChars(ctx: Ctx, label: string): (Chars | null)[] {
  const hidden = /^Face-down pile: (\d+) cards?$/i.exec(label);
  if (hidden !== null) return Array<null>(Number(hidden[1])).fill(null);
  const text = label.replace(/^(Pile \d+|Face-up pile):\s*/i, '');
  if (/^no cards$/i.test(text)) return [];
  const defs = new Map(Object.values(ctx.view.defs).map((d) => [d.name, d]));
  const out: (Chars | null)[] = [];
  let pending: string[] = [];
  for (const part of text.split(', ')) {
    pending.push(part);
    const whole = defs.get(pending.join(', '));
    const alone = whole ? undefined : defs.get(part);
    if (whole) { out.push(faceChars(whole, 0)); pending = []; }
    else if (alone) { out.push(faceChars(alone, 0), ...(Array<null>(pending.length - 1).fill(null))); pending = []; }
  }
  return [...out, ...(Array<null>(pending.length).fill(null))];
}

/** The value of each card a pile label names (`pileValue`); a name the bot can't place, or a face-down card, is an average card. */
function pileValues(ctx: Ctx, label: string): number[] {
  // a face-down pile (CR 700.3): only the number of its cards is known, an average card each
  const hidden = /^Face-down pile: (\d+) cards?$/i.exec(label);
  if (hidden !== null) return Array(Number(hidden[1])).fill(3) as number[];
  const text = label.replace(/^(Pile \d+|Face-up pile):\s*/i, '');
  if (/^no cards$/i.test(text)) return [];
  const defs = new Map(Object.values(ctx.view.defs).map((d) => [d.name, d]));
  const out: number[] = [];
  let pending: string[] = [];
  for (const part of text.split(', ')) {
    pending.push(part);
    const whole = defs.get(pending.join(', '));
    const alone = whole ? undefined : defs.get(part);
    if (whole) { out.push(cardValue(faceChars(whole, 0))); pending = []; }
    else if (alone) { out.push(cardValue(faceChars(alone, 0)), ...(Array(pending.length - 1).fill(3) as number[])); pending = []; }
  }
  return [...out, ...(Array(pending.length).fill(3) as number[])]; // names the bot can't place: an average card each
}
