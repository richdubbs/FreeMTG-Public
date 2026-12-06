/**
 * A warning before the player's own action makes them lose: a spell or ability that has them draw more cards than their library holds (CR 121.4, 704.5b), or
 * whose life payment and life loss together take them to 0 life or less (CR 119.4, 119.3, 704.5a). Only fixed numbers the card states are read: the
 * spell's own top-level steps for "you" ("Draw two cards.", "You draw two cards and lose 2 life."), a "Pay N life" cost (an activated ability's, an
 * additional cost or the alternative way chosen to cast it). A choice made later (X, a target player) is not guessed. No warning when a permanent the
 * player controls says "you can't lose the game" (CR 104.3, Platinum Angel), nor, for the draw, when a draw from an empty library wins instead
 * (CR 614.1a; Laboratory Maniac, Jace, Wielder of Mysteries).
 */
import { findAbility, type Action, type GameView, type PlayerId } from '@openmtg/engine';
import { stateOfView } from '../board/model';

type Json = Record<string, unknown>;
const isObj = (x: unknown): x is Json => typeof x === 'object' && x !== null && !Array.isArray(x);
const isYou = (who: unknown): boolean => isObj(who) && who.ref === 'you' && Object.keys(who).length === 1;
const fixed = (n: unknown): number | null => (typeof n === 'number' && Number.isFinite(n) ? n : null);

/** The cards drawn, life lost and life gained by "you" in an effect's top-level steps (only fixed numbers; nested and conditional steps are not read). */
function stepsFor(effect: unknown): { draw: number; lose: number; gains: boolean } {
  const out = { draw: 0, lose: 0, gains: false };
  const steps = isObj(effect) && Array.isArray(effect.steps) ? effect.steps : [];
  for (const st of steps) {
    if (!isObj(st) || !isYou(st.who)) continue;
    if (st.op === 'draw' && st.upTo !== true) out.draw += fixed(st.count) ?? 0;
    else if (st.op === 'loseLife') out.lose += fixed(st.amount) ?? 0;
    else if (st.op === 'gainLife') out.gains = true;
  }
  return out;
}

/** The life a cost pays, when it is a fixed number ("Pay 4 life", CR 119.4). */
function lifeOf(cost: unknown): number {
  const other = isObj(cost) && Array.isArray(cost.other) ? cost.other : [];
  return other.reduce<number>((n, c) => n + (isObj(c) && c.kind === 'payLife' ? fixed(c.amount) ?? 0 : 0), 0);
}

/** The printed static effects of the permanents `player` controls. */
function staticsOf(view: GameView, player: PlayerId): Json[] {
  const out: Json[] = [];
  for (const id of view.zones.battlefield) {
    const o = view.objects[id];
    if (!o || o.controller !== player || o.faceDown) continue;
    for (const face of view.defs[o.defId]?.faces ?? []) for (const a of face.abilities ?? []) if (a.kind === 'static') for (const e of (a as { effects?: unknown[] }).effects ?? []) if (isObj(e)) out.push(e);
  }
  return out;
}

/** CR 104.3: "You can't lose the game" (Platinum Angel). */
const cantLose = (statics: Json[]): boolean => statics.some((e) => e.s === 'restrict' && e.mode === 'cant' && e.action === 'lose' && isYou(e.subject));
/** CR 614.1a: "If you would draw a card while your library has no cards in it, you win the game instead." */
const winsInstead = (statics: Json[]): boolean =>
  statics.some((e) => e.s === 'replace' && isObj(e.replaces) && e.replaces.ev === 'draw' && JSON.stringify(e.body ?? null).includes('"op":"winGame"'));

/** The warning for `action`, or null. */
export function loseWarning(view: GameView, player: PlayerId, action: Action): string | null {
  if (view.result) return null;
  const me = view.players.find((p) => p.id === player);
  if (!me) return null;
  let name = '';
  let effect: unknown;
  let life = 0;
  if (action.type === 'cast') {
    const o = view.objects[action.card];
    const def = o ? view.defs[o.defId] : undefined;
    const face = def?.faces[action.face ?? 0];
    if (!face) return null;
    name = face.name ?? def!.name;
    for (const a of face.abilities ?? []) {
      if (a.kind === 'spell') effect ??= (a as { effect?: unknown }).effect;
      if (a.kind !== 'static') continue;
      for (const e of (a as { effects?: unknown[] }).effects ?? []) {
        if (!isObj(e)) continue;
        if (e.s === 'additionalCost') life += lifeOf(e.cost);
        if (e.s === 'alternativeCost' && action.method !== undefined && e.name === action.method) life += lifeOf(e.cost);
      }
    }
  } else if (action.type === 'activate') {
    const info = findAbility(stateOfView(view), action.source, action.ability);
    if (!info || info.def.kind !== 'activated') return null;
    name = view.defs[view.objects[action.source]?.defId ?? '']?.name ?? 'This ability';
    effect = (info.def as { effect?: unknown }).effect;
    life = lifeOf((info.def as { cost?: unknown }).cost);
  } else return null;
  const steps = stepsFor(effect);
  const statics = staticsOf(view, player);
  if (cantLose(statics)) return null;
  const library = view.zones.library[player]?.length ?? 0;
  if (steps.draw > library && !winsInstead(statics)) {
    return `${name} has you draw ${steps.draw === 1 ? 'a card' : `${steps.draw} cards`}, but your library has ${library === 0 ? 'no cards' : library === 1 ? 'only 1 card' : `only ${library} cards`}: you would lose the game when you draw from the empty library.`;
  }
  const loss = life + (steps.gains ? 0 : steps.lose);
  if (loss > 0 && me.life - loss <= 0) {
    return `${name} costs or loses you ${loss} life and you have ${me.life}: you would lose the game at 0 life.`;
  }
  return null;
}

/**
 * The warning under the X question when the life the chosen X pays ("{2}{B}, Pay 2 life": Toxic Deluge's "pay X life", the cost line the engine lists for
 * each X, CR 601.2f) takes the player to 0 life or less (CR 119.4, 704.5a); none when they can't lose the game (CR 104.3, Platinum Angel).
 */
export function xLifeWarning(view: GameView, player: PlayerId, cost: string | undefined): string | null {
  const pay = Number(/Pay (\d+) life/.exec(cost ?? '')?.[1] ?? 0);
  const me = view.players.find((p) => p.id === player);
  if (view.result || !me || pay <= 0 || me.life - pay > 0 || cantLose(staticsOf(view, player))) return null;
  return `Paying ${pay} life leaves you at ${me.life - pay} life: you would lose the game.`;
}
