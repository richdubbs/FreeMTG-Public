/**
 * The lasting effects and delayed triggered abilities that name a card, as markers under it (CR 611.2, 603.7, 610.3): a pump or a restriction "until end of
 * turn", a "sacrifice it at the beginning of the next end step" waiting, a card exiled "until ~ leaves the battlefield" (on the exiled card and on the
 * permanent that holds it), a card an Oblivion Ring-like permanent exiled and returns when it leaves the battlefield (a linked pair of abilities, CR 607.2a).
 * Only effects locked to specific objects as they began (CR 611.2c) are shown; an effect of a static ability is the card's own text.
 * Read only from the view (`continuousEffects`, `delayedTriggers`, `untilMoves`, the permanents' `links` and definitions).
 */
import type { CardDef, ContinuousEffectRec, DelayedTriggerRec, Duration, GameObject, GameView, ObjectId, PlayerId } from '@openmtg/engine';
import { renderAbility } from '@openmtg/engine';
import type { Marker } from './Markers';
import { charsOf, copiedFaceOf, isHidden, objectName, playerName } from './model';

type Handle = { id: string };
type PlayerRefLike = { ref?: string; players?: PlayerId[] } | undefined;

function whoseText(view: GameView, ref: PlayerRefLike, controller: PlayerId): string {
  const ps = ref?.ref === 'fixed' && ref.players?.length ? ref.players : [controller];
  return ps.map((p) => (p === view.viewer ? 'your' : `${playerName(view, p)}'s`)).join(' or ');
}

/** The words of a duration ("until end of turn"); empty when it has no short reading. */
export function durationWords(view: GameView, d: Duration, controller: PlayerId, sourceName: string): string {
  switch (d.d) {
    case 'endOfTurn':
      return 'until end of turn';
    case 'endOfCombat':
      return 'until end of combat';
    case 'untilNextTurn':
      return `until ${whoseText(view, (d as { whose?: PlayerRefLike }).whose, controller)} next turn`;
    case 'endOfNextTurn':
      return `until the end of ${whoseText(view, (d as { whose?: PlayerRefLike }).whose, controller)} next turn`;
    case 'duringNextTurn':
      return `during ${whoseText(view, (d as { whose?: PlayerRefLike }).whose, controller)} next turn`;
    case 'throughNextUntap':
      return 'until its controller\'s next untap step';
    case 'untilNextStep':
      return `until the next ${stepWord((d as { step: string }).step)}`;
    case 'whileSource': {
      // CR 611.2b: the words of the "for as long as" the effect lasts
      if (!sourceName) return '';
      const as = (d as { as?: string }).as;
      const youControl = controller === view.viewer ? 'you control' : `${playerName(view, controller)} controls`;
      if (as === 'controlled') return `for as long as ${youControl} ${sourceName}`;
      if (as === 'attached') return `for as long as ${sourceName} stays attached`;
      if (as === 'tapped') return `for as long as ${sourceName} stays tapped`;
      if (as === 'controlledTapped') return `for as long as ${youControl} ${sourceName} and it stays tapped`;
      return `for as long as ${sourceName} stays on the battlefield`;
    }
    case 'until': {
      const ev = (d as { event?: { ev?: string; subject?: { self?: boolean }; from?: string } }).event;
      if (ev?.ev === 'zoneChange' && ev.subject?.self && ev.from === 'battlefield' && sourceName) return `until ${sourceName} leaves the battlefield`;
      return '';
    }
    default:
      return '';
  }
}

const STEP_WORDS: Record<string, string> = {
  untap: 'untap step',
  upkeep: 'upkeep',
  draw: 'draw step',
  main1: 'main phase',
  main2: 'main phase',
  beginCombat: 'beginning of combat',
  declareAttackers: 'declare attackers step',
  declareBlockers: 'declare blockers step',
  combatDamage: 'combat damage step',
  endCombat: 'end of combat step',
  end: 'end step',
  cleanup: 'cleanup step',
};
const stepWord = (s: string): string => STEP_WORDS[s] ?? 'step';

const fixedIds = (ref: unknown): string[] => {
  const r = ref as { ref?: string; objects?: Handle[] } | undefined;
  return r?.ref === 'fixed' && Array.isArray(r.objects) ? r.objects.map((h) => h.id) : [];
};

const CANT: Partial<Record<string, string>> = {
  attack: 'Can\'t attack',
  block: 'Can\'t block',
  beBlocked: 'Can\'t be blocked',
  attackPlayer: 'Can\'t attack that player',
  untap: 'Doesn\'t untap',
  untapDuringUntapStep: 'Doesn\'t untap during its untap step',
  activate: 'Its abilities can\'t be activated',
  beTargeted: 'Can\'t be targeted',
  beDestroyed: 'Can\'t be destroyed',
  beRegenerated: 'Can\'t be regenerated',
  dealDamage: 'Can\'t deal damage',
  transform: 'Can\'t transform',
  sacrifice: 'Can\'t be sacrificed',
  beSacrificed: 'Can\'t be sacrificed',
  phaseIn: 'Can\'t phase in',
};
const MUST: Partial<Record<string, string>> = { attack: 'Attacks if able', block: 'Blocks if able' };

/** "Is an artifact creature": the card types an effect adds, Creature last (CR 205.2a). */
function typeWords(add: readonly string[], subtypes: readonly string[] = []): string {
  // card types in lower case, creature types as printed, "creature" last: "Is an artifact creature", "Is an Elemental creature", "Is a Dragon"
  const words = [...add.filter((t) => t !== 'Creature').map((t) => t.toLowerCase()), ...subtypes, ...add.filter((t) => t === 'Creature').map((t) => t.toLowerCase())].join(' ');
  return `Is ${/^[aeiouAEIOU]/.test(words) ? 'an' : 'a'} ${words}`;
}

/** A keyword as rules text writes it: "flying", "first strike" (the engine's names are camel case: `firstStrike`). */
const keywordWords = (k: string): string => k.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();

/** What a lasting effect does to the object, in a few words; null for what other markers already show (gained abilities) or what has no short reading. */
function effectWords(e: ContinuousEffectRec): string | null {
  const eff = e.effect as { s: string; action?: string; mode?: string; mods?: { layer: number | string; power?: number; toughness?: number; add?: unknown[]; controller?: unknown; types?: { add?: string[] }; subtypes?: { add?: string[] } }[] };
  if (eff.s === 'restrict') {
    const words = eff.mode === 'cant' ? CANT[eff.action ?? ''] : eff.mode === 'mustIfAble' ? MUST[eff.action ?? ''] : undefined;
    return words ?? null;
  }
  if (eff.s !== 'continuous' || !eff.mods) return null;
  const parts: string[] = [];
  for (const m of eff.mods) {
    if (m.layer === '7c' && (typeof m.power === 'number' || typeof m.toughness === 'number')) {
      const sign = (n: number) => (n < 0 ? `${n}` : `+${n}`);
      parts.push(`${sign(m.power ?? 0)}/${sign(m.toughness ?? 0)}`);
    } else if (m.layer === 2) parts.push('Control changed');
    else if (m.layer === 4 && m.types?.add?.length) parts.push(typeWords(m.types.add, m.subtypes?.add ?? [])); // crew, "becomes a creature" (CR 702.122a, 205.1b)
    else if (m.layer === 4 && m.subtypes?.add?.length) parts.push(typeWords([], m.subtypes.add)); // "becomes a Dragon in addition to its other types" (CR 205.1b, 613.1d)
    else if (m.layer === 6) {
      // abilities it loses (Turn to Frog, Canopy Claws; CR 613.1f): the card picture still shows them
      const x = m as { removeAll?: boolean; exceptMana?: true; remove?: string[]; removeAbilities?: { text?: string }[] };
      if (x.removeAll) parts.push(x.exceptMana ? 'Loses all abilities except mana abilities' : 'Loses all abilities');
      else {
        const names = [...(x.remove ?? []).map(keywordWords), ...(x.removeAbilities ?? []).map((a) => (a.text ? `"${a.text}"` : '')).filter((t) => t !== '')];
        if (names.length) parts.push(`Loses ${names.join(', ')}`);
      }
    } else if (m.layer === '7b' && typeof m.power === 'number' && typeof m.toughness === 'number') parts.push(`base power and toughness ${m.power}/${m.toughness}`); // CR 613.4b
  }
  const words = parts.join(', ');
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : null;
}

function affects(e: ContinuousEffectRec): string[] {
  const eff = e.effect as { affects?: unknown; subject?: unknown };
  return [...fixedIds(eff.affects), ...fixedIds(eff.subject)];
}

/** "Gained from an effect ... until end of turn": the duration of the effect that gave a granted ability (key `g:<effect id>:<n>`), empty when it has none. */
export function grantDuration(view: GameView, key: string): string {
  const id = /^g:([^:~]+)/.exec(key)?.[1];
  const e = id === undefined ? undefined : (view.continuousEffects ?? []).find((x) => x.id === id);
  if (!e || e.duration.d === 'permanent') return '';
  return durationWords(view, e.duration, e.controller, e.sourceName);
}

/**
 * The card that gave a granted ability (key `g:<effect id>:<n>`): a permanent's static ability (`g:live:<source id>:...`, Rancor's "Enchanted creature ... has
 * trample") or a resolved spell or ability (its effect record's source name); null when it is the permanent's own ability or unknown, or the source is hidden.
 */
export function grantSource(view: GameView, key: string, self?: ObjectId): string | null {
  const live = /^g:live:([^:]+):/.exec(key)?.[1];
  if (live !== undefined) {
    const src = view.objects?.[live];
    return live === self || !src || isHidden(src) ? null : objectName(view, live);
  }
  const id = /^g:([^:~]+)/.exec(key)?.[1];
  const e = id === undefined ? undefined : (view.continuousEffects ?? []).find((x) => x.id === id);
  return e?.sourceName ?? null;
}

function whenWords(view: GameView, d: DelayedTriggerRec, o?: GameObject): string {
  const w = d.when as { at: string; step?: string; next?: boolean; turn?: string; whose?: unknown };
  const ev = o ? eventWhen(view, d, o) : null;
  if (ev) return ev;
  if (w.at === 'endOfCombat') return 'at end of combat';
  if (w.at === 'step') {
    const step = stepWord(w.step ?? '');
    if (w.turn === 'next') return `at the beginning of the ${step} of the next turn`;
    // "at the beginning of your next upkeep" (rebound, CR 702.88a): the step of the delayed ability's controller's turn, not whichever comes next
    if (w.whose === 'you') return `at the beginning of ${d.controller === view.viewer ? 'your' : `${playerName(view, d.controller)}'s`} next ${step}`;
    if (w.whose === 'opponent') return `at the beginning of ${d.controller === view.viewer ? 'an opponent' : `an opponent of ${playerName(view, d.controller)}`}'s next ${step}`;
    return `at the beginning of the next ${step}`;
  }
  return 'later, when its event happens';
}

/** What a delayed triggered ability will do to the objects bound to `name`, in a few words. */
function delayedVerb(d: DelayedTriggerRec, name: string): string {
  for (const step of d.do as { op: string; what?: { ref?: string; name?: string }; to?: { zone?: string } }[]) {
    if (step.what?.ref !== 'bound' || step.what.name !== name) continue;
    if (step.op === 'sacrifice') return 'Will be sacrificed';
    // rebound (CR 702.88a): "you may cast this card from exile without paying its mana cost"
    if (step.op === 'cast') { const c = step as { free?: boolean; optional?: boolean }; return `${c.optional ? 'May be cast' : 'Will be cast'}${c.free ? ' without paying its mana cost' : ''}`; }
    if (step.op === 'destroy') return 'Will be destroyed';
    if (step.op === 'move') {
      const zone = step.to?.zone;
      if (zone === 'battlefield') return 'Returns to the battlefield';
      if (zone === 'hand') return 'Returns to its owner\'s hand';
      if (zone === 'exile') return 'Will be exiled';
      if (zone === 'graveyard') return 'Will be put into the graveyard';
      if (zone === 'library') return 'Will be put into its library';
    }
  }
  return 'A delayed ability acts on it';
}

type ObjectPattern = { is?: { ref?: string; objects?: Handle[]; name?: string }; types?: string[] };
type EventPattern = { ev?: string; subject?: ObjectPattern; source?: ObjectPattern; from?: string; to?: string; combat?: boolean };

/** The event patterns an event delayed ability waits for (its `event` and each `or`); empty for one that waits for a step. */
function eventPatterns(d: DelayedTriggerRec): EventPattern[] {
  const w = d.when as { at: string; event?: EventPattern; or?: EventPattern[] };
  return w.at === 'event' ? [w.event, ...(w.or ?? [])].filter((p): p is EventPattern => p !== undefined) : [];
}

/** The objects an event pattern is about (the one that dies, leaves, deals damage), each with the zone it was in: a fixed object or one captured by name. */
function patternObjects(d: DelayedTriggerRec, p: EventPattern): { id: string; zone?: string }[] {
  const is = (p.subject ?? p.source)?.is;
  if (is?.ref === 'fixed') return is.objects ?? [];
  if (is?.ref === 'bound' && is.name) return d.captured[is.name] ?? [];
  return [];
}

/** Whether an event delayed ability names an object in its event ("When that creature dies this turn, ..."): it is shown on that object, not in the notice. */
export function namesEventObject(d: DelayedTriggerRec): boolean {
  return eventPatterns(d).some((p) => patternObjects(d, p).length > 0);
}

/** "dies", "is exiled", "leaves the battlefield": what happens to the object in a pattern, in the printed words; null without a short reading. */
function eventVerb(view: GameView, p: EventPattern, o: GameObject): string | null {
  if (p.ev === 'zoneChange' && p.from === 'battlefield') {
    if (p.to === 'graveyard') return p.subject?.types?.includes('Creature') || charsOf(view, o)?.types.includes('Creature') ? 'dies' : 'is put into a graveyard';
    if (p.to === 'exile') return 'is exiled';
    if (p.to === 'hand') return 'is returned to a hand';
    if (p.to === undefined) return 'leaves the battlefield';
  }
  if (p.ev === 'damage' && p.source) return p.combat ? 'deals combat damage' : 'deals damage';
  return null;
}

/** "when it dies or is exiled this turn": the event an event delayed ability waits for, about `o`; null when no pattern names `o` or one has no reading. */
function eventWhen(view: GameView, d: DelayedTriggerRec, o: GameObject): string | null {
  const verbs: string[] = [];
  for (const p of eventPatterns(d)) {
    if (!patternObjects(d, p).some((h) => h.id === o.id)) continue;
    const v = eventVerb(view, p, o);
    if (v === null) return null;
    if (!verbs.includes(v)) verbs.push(v);
  }
  if (!verbs.length) return null;
  return `when it ${verbs.join(' or ')}${d.duration?.d === 'endOfTurn' ? ' this turn' : d.duration?.d === 'endOfCombat' ? ' this combat' : ''}`;
}

/** What an event delayed ability does to the object its event names ("Returns to the battlefield tapped"); null when it does something else. */
function eventSubjectVerb(d: DelayedTriggerRec): string | null {
  for (const step of d.do as { op: string; what?: { ref?: string; role?: string }; to?: { zone?: string; tapped?: boolean } }[]) {
    if (step.what?.ref !== 'event' || step.what.role !== 'subject') continue;
    if (step.op === 'move' && step.to?.zone === 'battlefield') return `Returns to the battlefield${step.to.tapped ? ' tapped' : ''}`;
    if (step.op === 'move' && step.to?.zone === 'hand') return 'Returns to its owner\'s hand';
    if (step.op === 'move' && step.to?.zone === 'exile') return 'Will be exiled';
  }
  return null;
}

/** "draw a card": what an event delayed ability does, read by the renderer, without its final period; undefined without a reading. */
function doWords(d: DelayedTriggerRec, sourceName: string): string | undefined {
  try {
    const text = renderAbility({ kind: 'spell', text: '', effect: { targets: d.targets ?? [], steps: d.do } } as unknown as Parameters<typeof renderAbility>[0], { selfNames: [sourceName] }).join(' ');
    if (!text || text.includes('[cannot render')) return undefined;
    return (text.charAt(0).toLowerCase() + text.slice(1)).replace(/\.$/, '');
  } catch {
    return undefined;
  }
}

/**
 * The markers of the event delayed abilities whose event names `o` as a fixed object (CR 603.7c: "When that creature dies this turn, you draw a card", earthbend's
 * "When it dies or is exiled, return it to the battlefield tapped"). Only while `o` is still the object named (CR 400.7: once it left, it never triggers).
 * Records of one source that do the same to `o` are one marker ("when it dies or is exiled").
 */
function eventObjectMarkers(view: GameView, o: GameObject): Marker[] {
  const groups = new Map<string, { d: DelayedTriggerRec; head: string; verbs: string[]; tail: string; source: string }>();
  for (const d of view.delayedTriggers ?? []) {
    if (Object.values(d.captured).some((hs) => hs.some((h) => h.id === o.id))) continue;
    const pats = eventPatterns(d).filter((p) => (p.subject ?? p.source)?.is?.ref === 'fixed' && patternObjects(d, p).some((h) => h.id === o.id && (h.zone === undefined || h.zone === o.zone)));
    if (!pats.length) continue;
    const source = objectName(view, d.source.id);
    const verbs = pats.map((p) => eventVerb(view, p, o));
    const turn = d.duration?.d === 'endOfTurn' ? ' this turn' : d.duration?.d === 'endOfCombat' ? ' this combat' : '';
    const self = eventSubjectVerb(d);
    const mine = view.viewer !== null && d.controller === view.viewer;
    const reading = self ? undefined : doWords(d, source);
    const what = self ?? (reading === undefined ? 'its delayed ability triggers' : mine ? reading : `“${reading}”`);
    const tail = `${turn}|${self ? 'self' : 'do'}|${what}`;
    const key = `${d.source.id}|${tail}`;
    const g = groups.get(key);
    const vs = verbs.map((v) => v ?? 'meets its event');
    if (g) g.verbs.push(...vs.filter((v) => !g.verbs.includes(v)));
    else groups.set(key, { d, head: d.id, verbs: [...new Set(vs)], tail, source });
  }
  const out: Marker[] = [];
  for (const g of groups.values()) {
    const [turn, kind, what] = g.tail.split('|') as [string, string, string];
    const when = `when it ${g.verbs.join(' or ')}${turn}`;
    const whose = view.viewer !== null && g.d.controller === view.viewer ? '' : `, ${playerName(view, g.d.controller)}'s`;
    const text = kind === 'self' ? `${what} ${when} (${g.source}${whose})` : `${when.charAt(0).toUpperCase()}${when.slice(1)}: ${what} (${g.source}${whose})`;
    out.push({ key: `dte:${g.head}`, kind: 'lasting', text, rule: `A delayed triggered ability of ${g.source}` });
  }
  return out;
}

type StepLike = { op?: string; what?: { ref?: string; link?: string }; to?: { zone?: string } };
type TriggerLike = { kind?: string; trigger?: { on?: { ev?: string; subject?: { self?: boolean }; from?: string; to?: string }[] }; effect?: { steps?: StepLike[] } };

/**
 * The face whose abilities a permanent has: the card it copies for a copy (Phyrexian Metamorph as Isochron Scepter, Clone as Duplicant; CR 707.2, its
 * own imprint fills its own link), else the face of its own card it shows.
 */
function shownFace(view: GameView, o: GameObject): CardDef['faces'][number] | undefined {
  return (isHidden(o) ? undefined : copiedFaceOf(view, o)) ?? view.defs[o.defId]?.faces[o.face ?? 0];
}

/**
 * The links a permanent's "When ~ leaves the battlefield, return the exiled card to the battlefield" ability reads (CR 607.2a: Oblivion Ring, Journey to
 * Nowhere, Fiend Hunter, Detention Sphere). Read from the definition of the face it shows; empty for a permanent with no such ability.
 */
function returnLinks(view: GameView, o: GameObject): string[] {
  const face = shownFace(view, o);
  const out: string[] = [];
  for (const a of (face?.abilities ?? []) as TriggerLike[]) {
    if (a.kind !== 'triggered' || !a.trigger?.on?.some((e) => e.ev === 'zoneChange' && e.subject?.self === true && e.from === 'battlefield' && e.to === undefined)) continue;
    for (const step of a.effect?.steps ?? []) {
      if (step.op === 'move' && step.what?.ref === 'linked' && step.what.link && step.to?.zone === 'battlefield' && !out.includes(step.what.link)) out.push(step.what.link);
    }
  }
  return out;
}

/**
 * The objects a permanent's link holds: the link by its name, or by its name under the namespace of the effect that gave the ability (a copy effect or a
 * grant, `<effect id>#<link>`; CR 607.2h, 707.2).
 */
function linkObjects(holder: GameObject, link: string): { id: ObjectId; zone: string }[] {
  const out: { id: ObjectId; zone: string }[] = [];
  for (const [key, value] of Object.entries(holder.links ?? {})) if (key === link || key.endsWith(`#${link}`)) out.push(...(value.objects ?? []));
  return out;
}

/** The cards in exile a permanent holds under a link its leaves-the-battlefield ability returns. */
function heldCards(view: GameView, holder: GameObject): ObjectId[] {
  if (holder.zone !== 'battlefield' || !holder.links) return [];
  const ids: ObjectId[] = [];
  for (const link of returnLinks(view, holder)) {
    for (const h of linkObjects(holder, link)) {
      if (h.zone === 'exile' && view.objects[h.id]?.zone === 'exile' && !ids.includes(h.id)) ids.push(h.id);
    }
  }
  return ids;
}

function linkedMarkers(view: GameView, o: GameObject): Marker[] {
  const out: Marker[] = [];
  if (o.zone === 'exile') {
    for (const holder of Object.values(view.objects)) {
      if (holder.zone !== 'battlefield' || !holder.links || !heldCards(view, holder).includes(o.id)) continue;
      const name = objectName(view, holder.id);
      out.push({ key: `lx:${holder.id}`, kind: 'lasting', text: `Exiled by ${name}; returns when it leaves the battlefield`, rule: `${name}'s leaves-the-battlefield ability returns it` });
    }
  }
  const held = heldCards(view, o);
  if (held.length) out.push({ key: 'lxh', kind: 'lasting', text: `Holds ${held.map((id) => objectName(view, id)).join(', ')}`, rule: `${held.length === 1 ? 'It returns' : 'They return'} to the battlefield when this permanent leaves the battlefield` });
  out.push(...exiledWithMarkers(view, o));
  out.push(...hauntMarkers(view, o));
  return out;
}

/** The creature a card in exile haunts, by the card's `haunting` link (CR 702.55a): only while that creature is still the one on the battlefield. */
function hauntedBy(view: GameView, card: GameObject): ObjectId[] {
  if (card.zone !== 'exile') return [];
  return (card.links?.['haunting']?.objects ?? []).filter((h) => h.zone === 'battlefield' && view.objects[h.id]?.zone === 'battlefield').map((h) => h.id);
}

/** CR 702.55a, 702.55c: "Haunted by <card>" on the creature, "Haunting <creature>" on the card in exile, whose ability triggers when that creature dies. */
function hauntMarkers(view: GameView, o: GameObject): Marker[] {
  const out: Marker[] = [];
  if (o.zone === 'battlefield') {
    for (const card of Object.values(view.objects)) {
      if (!hauntedBy(view, card).includes(o.id)) continue;
      const name = objectName(view, card.id);
      out.push({ key: `haunt:${card.id}`, kind: 'lasting', text: `Haunted by ${name}`, rule: `When it dies, ${name}'s haunt ability triggers` });
    }
  }
  const haunted = hauntedBy(view, o);
  if (haunted.length) out.push({ key: 'haunting', kind: 'lasting', text: `Haunting ${haunted.map((id) => objectName(view, id)).join(', ')}`, rule: 'Its ability triggers when that creature dies' });
  return out;
}

/**
 * The links an ability of a permanent's shown face reads (CR 607.2a: Chrome Mox, Isochron Scepter, Ugin's Labyrinth, Mimic Vat, hideaway): any ability node
 * reading `{ ref: 'linked', link }`, `castLinked`, or `exiledWithSelf` (`'exiled'`). The Oblivion Ring-like return links are left to `heldCards`.
 */
function exiledWithLinks(view: GameView, o: GameObject): string[] {
  const face = shownFace(view, o);
  const returns = returnLinks(view, o);
  const out: string[] = [];
  const add = (link: string) => {
    if (link && !returns.includes(link) && !out.includes(link)) out.push(link);
  };
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const x of node) visit(x);
      return;
    }
    if (!node || typeof node !== 'object') return;
    const rec = node as Record<string, unknown>;
    if (rec.ref === 'linked' && typeof rec.link === 'string') add(rec.link);
    if (typeof rec.castLinked === 'string') add(rec.castLinked);
    if (rec.exiledWithSelf === true) add('exiled');
    for (const v of Object.values(rec)) visit(v);
  };
  visit(face?.abilities ?? []);
  return out;
}

/** The cards in exile a permanent's linked abilities read (imprint, Mimic Vat, hideaway). */
function exiledWithCards(view: GameView, holder: GameObject): ObjectId[] {
  if (holder.zone !== 'battlefield' || !holder.links) return [];
  const ids: ObjectId[] = [];
  for (const link of exiledWithLinks(view, holder)) {
    for (const h of linkObjects(holder, link)) {
      const ex = view.objects[h.id];
      if (h.zone === 'exile' && ex?.zone === 'exile' && ex.kind === 'card' && !ids.includes(h.id)) ids.push(h.id);
    }
  }
  return ids;
}

/** A card hidden from the viewer is named only as a face-down card (CR 406.3, 702.75a: a hideaway card is exiled face down). */
function exiledName(view: GameView, id: ObjectId): string {
  const c = view.objects[id];
  return c && isHidden(c) ? 'a face-down card' : objectName(view, id);
}

function exiledWithMarkers(view: GameView, o: GameObject): Marker[] {
  const out: Marker[] = [];
  if (o.zone === 'exile') {
    for (const holder of Object.values(view.objects)) {
      if (holder.zone !== 'battlefield' || !holder.links || !exiledWithCards(view, holder).includes(o.id)) continue;
      const name = objectName(view, holder.id);
      out.push({ key: `lxw:${holder.id}`, kind: 'lasting', text: `Exiled with ${name}`, rule: `${name}'s abilities refer to it` });
    }
  }
  const cards = exiledWithCards(view, o);
  if (cards.length) out.push({ key: 'lxwh', kind: 'lasting', text: `Exiled with it: ${cards.map((id) => exiledName(view, id)).join(', ')}`, rule: 'Its abilities refer to the card exiled with it' });
  return out;
}

export function lastingMarkers(view: GameView, o: GameObject): Marker[] {
  const out: Marker[] = [];
  for (const e of view.continuousEffects ?? []) {
    if (e.copy || e.asEntry || e.textOf || e.duration.d === 'permanent' || !affects(e).includes(o.id)) continue;
    const what = effectWords(e);
    if (what === null) continue;
    const until = durationWords(view, e.duration, e.controller, e.sourceName);
    const named = e.duration.d === 'whileSource' && until.includes(e.sourceName); // "for as long as Sower of Temptation stays on the battlefield" already says whose
    out.push({ key: `fx:${e.id}`, kind: 'lasting', text: `${what}${until ? ` ${until}` : ''}${named ? '' : ` (${e.sourceName})`}`, rule: `An effect of ${e.sourceName}` });
  }
  sumRepeatedPumps(out);
  dropRepeatedLines(out);
  for (const d of view.delayedTriggers ?? []) {
    for (const [name, handles] of Object.entries(d.captured)) {
      if (!handles.some((h) => h.id === o.id)) continue;
      const source = objectName(view, d.source.id);
      out.push({ key: `dt:${d.id}:${name}`, kind: 'lasting', text: `${delayedVerb(d, name)} ${whenWords(view, d, o)} (${source})`, rule: `A delayed triggered ability of ${source}` });
    }
  }
  out.push(...eventObjectMarkers(view, o));
  for (const u of view.untilMoves ?? []) {
    const until = durationWords(view, u.duration, u.controller, u.sourceName);
    // a permanent phased out "until ~ leaves the battlefield" (Oubliette) stays on the battlefield, phased out; it phases in, not returns (CR 702.26b, 610.3)
    const phase = u.phase;
    if (u.objects.some((x) => x.object.id === o.id)) {
      if (phase) out.push({ key: `um:${u.id}`, kind: 'lasting', text: `Phased out ${until || `until an effect of ${u.sourceName} ends`}${phase.tapped ? ', then phases in tapped' : ''}`, rule: 'It does not phase in during its controller\'s untap step; it phases in when that happens' });
      else out.push({ key: `um:${u.id}`, kind: 'lasting', text: until ? `Exiled ${until}` : `Exiled until an effect of ${u.sourceName} ends`, rule: 'It returns when that happens' });
    }
    if (u.source.id === o.id) {
      const names = u.objects.filter((x) => view.objects[x.object.id]?.zone === x.object.zone && (!phase || view.objects[x.object.id]?.phasedOut)).map((x) => objectName(view, x.object.id));
      const leaves = until === `until ${u.sourceName} leaves the battlefield`;
      const verb = phase ? 'Keeps phased out' : 'Holds';
      if (names.length) out.push({ key: `umh:${u.id}`, kind: 'lasting', text: `${verb} ${names.join(', ')} ${leaves ? 'until it leaves the battlefield' : 'until its effect ends'}`, rule: `${names.length === 1 ? (phase ? 'It phases' : 'It returns') : (phase ? 'They phase' : 'They return')}${phase ? ' in' : ''} when that happens (CR ${phase ? '702.26c, ' : ''}610.3)` });
    }
  }
  out.push(...linkedMarkers(view, o));
  return out;
}

/**
 * The same "+N/+M until end of turn (source)" from one source several times (firebreathing activated again and again, CR 602.1, 611.2): one marker with
 * the total and how many times, in place of a column of identical lines.
 */
function sumRepeatedPumps(out: Marker[]): void {
  const seen = new Map<string, { at: number; n: number; p: number; t: number }>();
  for (let i = 0; i < out.length; i++) {
    const m = /^([+-]\d+)\/([+-]\d+) (.*) \((.+)\)$/.exec(out[i]!.text);
    if (!m) continue;
    const g = seen.get(`${m[3]}|${m[4]}`);
    if (!g) { seen.set(`${m[3]}|${m[4]}`, { at: i, n: 1, p: Number(m[1]), t: Number(m[2]) }); continue; }
    g.n++; g.p += Number(m[1]); g.t += Number(m[2]);
    const sign = (x: number): string => (x < 0 ? `${x}` : `+${x}`);
    out[g.at] = { ...out[g.at]!, text: `${sign(g.p)}/${sign(g.t)} ${m[3]} (${m[4]}, ${g.n} times)` };
    out.splice(i, 1);
    i--;
  }
}

/**
 * The same effect from the same source several times (Zealous Conscripts copied again and again by Kiki-Jiki, each copy's "gain control of target permanent
 * until end of turn" aimed at the same permanent; CR 611.2): one line, not a column of identical ones. The pumps are summed first (`sumRepeatedPumps`).
 */
function dropRepeatedLines(out: Marker[]): void {
  const seen = new Set<string>();
  for (let i = 0; i < out.length; i++) {
    if (!seen.has(out[i]!.text)) { seen.add(out[i]!.text); continue; }
    out.splice(i, 1);
    i--;
  }
}

type DamagePattern = {
  ev?: string;
  combat?: boolean;
  source?: { is?: { ref?: string; objects?: Handle[] }; colors?: string[] };
  recipient?: { object?: { is?: { ref?: string; objects?: Handle[] } }; player?: string | { ref?: string; players?: PlayerId[] } };
};
type PreventRec = { pattern: DamagePattern; amount: number | 'all' | 'some'; uses: number | 'all' | undefined };

const COLOR_WORDS: Record<string, string> = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };

/** A lasting prevention effect on damage (CR 615): "prevent the next 3 damage", "the next time ... prevent that damage", "prevent all combat damage". */
function preventRec(e: ContinuousEffectRec): PreventRec | null {
  const eff = e.effect as { s: string; replaces?: DamagePattern; body?: { b?: string; amount?: unknown }; shield?: { uses?: number | 'all'; amount?: unknown } };
  if (eff.s !== 'replace' || eff.replaces?.ev !== 'damage' || eff.body?.b !== 'prevent') return null;
  const budget = typeof eff.shield?.amount === 'number' ? eff.shield.amount : eff.body.amount;
  const amount = budget === 'all' ? 'all' : typeof budget === 'number' ? (eff.shield ? (e.usesLeft ?? budget) : budget) : 'some';
  return { pattern: eff.replaces, amount, uses: eff.shield?.uses === 'all' ? 'all' : eff.shield ? (e.usesLeft ?? eff.shield.uses) : undefined };
}

/** "Prevents the next 3 damage", "Prevents the next damage", "Prevents all combat damage": what is left of the shield, in a few words (CR 615.7, 615.8). */
function preventWords(view: GameView, p: PreventRec): string {
  const kind = p.pattern.combat ? 'combat damage' : 'damage';
  let what: string;
  if (typeof p.amount === 'number' && p.uses === 'all') what = `Prevents the next ${p.amount} ${kind}`;
  else if (typeof p.uses === 'number') what = `Prevents ${typeof p.amount === 'number' ? `${p.amount} of ` : ''}the next ${kind}${p.uses > 1 ? ` (${p.uses} times)` : ''}`;
  else if (typeof p.amount === 'number') what = `Prevents ${p.amount} of each ${kind}`;
  else what = p.amount === 'all' ? `Prevents all ${kind}` : `Prevents some ${kind}`;
  const src = p.pattern.source;
  const named = src?.is?.ref === 'fixed' ? (src.is.objects ?? []).map((h) => objectName(view, h.id)) : [];
  const colors = (src?.colors ?? []).map((c) => COLOR_WORDS[c] ?? c).join(' or ');
  if (named.length) what += ` from ${named.join(', ')}`;
  else if (src?.is?.ref === 'fixed') what += colors ? ` from a ${colors} source (none chosen)` : ' from a chosen source (none chosen)';
  else if (colors) what += ` from ${colors} sources`;
  return what;
}

function shieldMarker(view: GameView, e: ContinuousEffectRec, p: PreventRec, key: string): Marker {
  const until = e.duration.d === 'permanent' ? '' : durationWords(view, e.duration, e.controller, e.sourceName);
  return { key, kind: 'shield', text: `${preventWords(view, p)}${until ? ` ${until}` : ''} (${e.sourceName})`, rule: `A prevention effect of ${e.sourceName}` };
}

type RedirectRec = { pattern: DamagePattern; to: { ref?: string; objects?: { id: ObjectId }[]; players?: PlayerId[] }; amount?: number; uses?: number };

/** A lasting redirection of damage (CR 614.9): "the next 1 damage that would be dealt to ~ this turn is dealt to target creature you control instead". */
function redirectRec(e: ContinuousEffectRec): RedirectRec | null {
  const eff = e.effect as { s: string; replaces?: DamagePattern; body?: { b?: string; to?: RedirectRec['to']; amount?: unknown }; shield?: { uses?: number | 'all'; amount?: unknown } };
  if (eff.s !== 'replace' || eff.replaces?.ev !== 'damage' || eff.body?.b !== 'redirect') return null;
  const budget = typeof eff.body.amount === 'number' ? eff.body.amount : typeof eff.shield?.amount === 'number' ? eff.shield.amount : undefined;
  return {
    pattern: eff.replaces,
    to: eff.body.to ?? {},
    ...(budget !== undefined ? { amount: e.usesLeft ?? budget } : typeof eff.shield?.uses === 'number' ? { uses: e.usesLeft ?? eff.shield.uses } : {}),
  };
}

/** "The next 1 damage to it is dealt to Grizzly Bears instead until end of turn (Nomads en-Kor)": where the damage goes, and how much of it (CR 614.9). */
function redirectMarker(view: GameView, e: ContinuousEffectRec, r: RedirectRec, subject: string): Marker {
  const lead = r.amount !== undefined ? `The next ${r.amount} damage` : r.uses !== undefined ? `The next damage${r.uses > 1 ? ` (${r.uses} times)` : ''}` : 'All damage';
  const src = r.pattern.source;
  const named = src?.is?.ref === 'fixed' ? (src.is.objects ?? []).map((h) => objectName(view, h.id)) : [];
  const colors = (src?.colors ?? []).map((c) => COLOR_WORDS[c] ?? c).join(' or ');
  const from = named.length ? ` from ${named.join(', ')}` : src?.is?.ref === 'fixed' ? ' from a chosen source (none chosen)' : colors ? ` from ${colors} sources` : '';
  const dest = [...(r.to.objects ?? []).map((h) => objectName(view, h.id)), ...(r.to.players ?? []).map((p) => playerName(view, p))];
  const where = r.to.ref === 'fixed' && dest.length ? dest.join(', ') : r.to.ref === 'controllerOf' ? "that source's controller" : 'another permanent or player';
  const until = e.duration.d === 'permanent' ? '' : durationWords(view, e.duration, e.controller, e.sourceName);
  return { key: `rd:${e.id}`, kind: 'shield', text: `${lead}${from} to ${subject} is dealt to ${where} instead${until ? ` ${until}` : ''} (${e.sourceName})`, rule: `A redirection effect of ${e.sourceName}` };
}

/** The prevention shields on damage that would be dealt to this permanent, or that it would deal (CR 615.1, 615.7, 611.2c). */
export function preventionMarkers(view: GameView, o: GameObject): Marker[] {
  const out: Marker[] = [];
  for (const e of view.continuousEffects ?? []) {
    const rd = redirectRec(e);
    if (rd && rd.pattern.recipient?.object?.is?.ref === 'fixed' && (rd.pattern.recipient.object.is.objects ?? []).some((h) => h.id === o.id)) out.push(redirectMarker(view, e, rd, 'it'));
    const p = preventRec(e);
    if (!p) continue;
    const to = p.pattern.recipient?.object?.is;
    const kind = p.pattern.combat ? 'Combat damage' : 'Damage';
    if (to?.ref === 'fixed' && (to.objects ?? []).some((h) => h.id === o.id)) {
      // "prevent all combat damage that would be dealt to ~" on a creature: said as damage dealt TO it, so it does not read like the companion shield on the
      // damage it deals (Maze of Ith makes both)
      if (p.amount === 'all' && p.uses === undefined && !p.pattern.source) {
        const until = e.duration.d === 'permanent' ? '' : durationWords(view, e.duration, e.controller, e.sourceName);
        out.push({ key: `pv:${e.id}`, kind: 'shield', text: `${kind} dealt to it is prevented${until ? ` ${until}` : ''} (${e.sourceName})`, rule: `A prevention effect of ${e.sourceName}` });
      } else out.push(shieldMarker(view, e, p, `pv:${e.id}`));
    } else if (!p.pattern.recipient && p.pattern.source?.is?.ref === 'fixed' && (p.pattern.source.is.objects ?? []).some((h) => h.id === o.id)) {
      const until = durationWords(view, e.duration, e.controller, e.sourceName);
      out.push({ key: `pvs:${e.id}`, kind: 'shield', text: `${kind} it would deal is prevented${until ? ` ${until}` : ''} (${e.sourceName})`, rule: `A prevention effect of ${e.sourceName}` });
    }
    const r = e.effect as { s: string; mode?: string; action?: string; subject?: unknown };
    if (r.s === 'restrict' && r.mode === 'cant' && r.action === 'preventDamage' && fixedIds(r.subject).includes(o.id)) {
      const until = durationWords(view, e.duration, e.controller, e.sourceName);
      out.push({ key: `npv:${e.id}`, kind: 'lasting', text: `Damage to it can't be prevented${until ? ` ${until}` : ''} (${e.sourceName})`, rule: `An effect of ${e.sourceName}` });
    }
  }
  return out;
}

/**
 * The prevention shields on damage that would be dealt to this player (Healing Salve on a player, Circle of Protection's "to you"), and the effects on all
 * damage that every player sees on their own panel: "prevent all combat damage that would be dealt this turn" (Fog) and "damage can't be prevented this
 * turn" (Skullcrack) (CR 615.1, 615.12).
 */
export function playerShieldMarkers(view: GameView, player: PlayerId): Marker[] {
  const out: Marker[] = [];
  const cantSeen = new Set<string>();
  out.push(...zeroLifeMarkers(view, player), ...playerLifeFloorMarkers(view, player));
  for (const e of view.continuousEffects ?? []) {
    const p = preventRec(e);
    if (p) {
      const r = p.pattern.recipient;
      const who = r?.player;
      const mine = who === 'you' ? e.controller === player : typeof who === 'object' && who.ref === 'fixed' && (who.players ?? []).includes(player);
      if (mine || (!r && !p.pattern.source)) out.push(shieldMarker(view, e, p, `pv:${e.id}`));
      else if (!r && p.pattern.source?.is === undefined && p.pattern.source?.colors?.length) out.push(shieldMarker(view, e, p, `pv:${e.id}`));
      continue;
    }
    const rd = redirectRec(e);
    const rp = rd?.pattern.recipient?.player;
    if (rd && (rp === 'you' ? e.controller === player : typeof rp === 'object' && rp.ref === 'fixed' && (rp.players ?? []).includes(player))) {
      out.push(redirectMarker(view, e, rd, playerName(view, player)));
      continue;
    }
    const eff = e.effect as { s: string; mode?: string; action?: string; subject?: { ref?: string; players?: PlayerId[] } };
    const covers = eff.subject?.ref === 'each' || (eff.subject?.ref === 'fixed' && (eff.subject.players ?? []).includes(player));
    if (eff.s === 'restrict' && eff.mode === 'cant' && (eff.action === 'preventDamage' || eff.action === 'preventCombatDamage') && covers && !cantSeen.has(e.sourceName)) {
      cantSeen.add(e.sourceName);
      const until = durationWords(view, e.duration, e.controller, e.sourceName);
      out.push({ key: `npv:${e.id}`, kind: 'lasting', text: `${eff.action === 'preventCombatDamage' ? 'Combat damage' : 'Damage'} can't be prevented${until ? ` ${until}` : ''} (${e.sourceName})`, rule: `An effect of ${e.sourceName}` });
    }
  }
  out.push(...playerRestrictionMarkers(view, player));
  return out;
}

const PHASE_WORDS: Record<string, string> = { beginning: 'beginning phase', main: 'main phase', combat: 'combat phase', ending: 'ending phase' };

/**
 * The skips waiting for this player (CR 614.10, 500.11): "Target player skips their next draw step" (Fatigue), "skip your next combat phase", "skip your next
 * turn", shown on the player's panel from the moment the effect begins until the skip happens (a one-use shield is removed as it is used). A static ability's
 * skip ("Players skip their untap steps", Stasis) is the permanent's own text and is not repeated here.
 */
export function playerSkipMarkers(view: GameView, player: PlayerId): Marker[] {
  // several waiting skips of one kind from one source are one line ("Skips their next 4 turns": Ral Zarek, Guest Lecturer's coin flips)
  const groups = new Map<string, { id: string; what: string; once: boolean; count: number; until: string; sourceName: string }>();
  for (const e of view.continuousEffects ?? []) {
    const eff = e.effect as { s: string; replaces?: { ev?: string; step?: string; phase?: string; extra?: boolean; whose?: unknown }; body?: { b?: string }; shield?: { uses?: number | 'all' } };
    const r = eff.replaces;
    if (eff.s !== 'replace' || eff.body?.b !== 'skip' || !r || (r.ev !== 'step' && r.ev !== 'phase' && r.ev !== 'beginTurn')) continue;
    const who = r.whose as PlayerRefLike | string | undefined;
    const mine = who === 'you' ? e.controller === player : who === 'opponent' ? e.controller !== player : who === undefined || who === 'any' || (typeof who === 'object' && who.ref === 'fixed' && (who.players ?? []).includes(player));
    if (!mine) continue;
    const once = eff.shield !== undefined && eff.shield.uses !== 'all';
    const what = r.ev === 'step' ? STEP_WORDS[r.step ?? ''] ?? 'step' : r.ev === 'phase' ? PHASE_WORDS[r.phase ?? ''] ?? 'phase' : r.extra ? 'extra turn' : 'turn';
    const uses = once && typeof e.usesLeft === 'number' && e.usesLeft > 1 ? e.usesLeft : 1;
    const until = once ? '' : durationWords(view, e.duration, e.controller, e.sourceName);
    const k = `${e.sourceName}|${what}|${once}|${until}`;
    const cur = groups.get(k);
    if (cur && once) cur.count += uses;
    else if (!cur) groups.set(k, { id: e.id, what, once, count: uses, until, sourceName: e.sourceName });
  }
  const out: Marker[] = [];
  for (const { id, what, once, count, until, sourceName } of groups.values()) {
    const left = count > 1 ? `${count} ` : '';
    const thing = once ? `next ${left}${what}${left ? 's' : ''}` : `${what}s`;
    const subject = player === view.viewer ? 'You skip your' : `Skips their`;
    out.push({ key: `skip:${id}`, kind: 'lasting', text: `${subject} ${thing}${until ? ` ${until}` : ''} (${sourceName})`, rule: `An effect of ${sourceName}: the ${what} does not happen` });
  }
  return out;
}

const PLAYER_CANT: Partial<Record<string, string>> = {
  lose: 'Can\'t lose the game',
  win: 'Can\'t win the game',
  gainLife: 'Can\'t gain life',
  loseLife: 'Can\'t lose life',
  cast: 'Can\'t cast spells',
  castAtInstantSpeed: 'Can cast spells only as a sorcery',
  activate: 'Can\'t activate abilities',
  playLand: 'Can\'t play lands',
  draw: 'Can\'t draw cards',
  search: 'Can\'t search libraries',
  payLife: 'Can\'t pay life',
  beTargeted: 'Can\'t be targeted',
  beEnchanted: 'Can\'t be enchanted',
  receiveDamage: 'Damage to them is prevented',
  attackPlayer: 'Can\'t be attacked',
};

/** Does a restriction's player subject cover this player ("you", "your opponents", "each player", or the players it named as it began)? */
function subjectCovers(subject: unknown, controller: PlayerId, player: PlayerId): boolean {
  const r = subject as { ref?: string; players?: PlayerId[]; who?: string } | undefined;
  if (r?.ref === 'fixed') return (r.players ?? []).includes(player);
  if (r?.ref === 'you') return controller === player;
  if (r?.ref === 'each') return r.who === 'player' || ((r.who === 'opponent' || r.who === 'otherPlayer') && controller !== player);
  return false;
}

/**
 * The lasting "can't" effects on a player that began when a spell or ability resolved (CR 611.2): Angel's Grace ("You can't lose the game this turn and your
 * opponents can't win the game this turn"), Silence ("Your opponents can't cast spells this turn"), Teferi's Protection ("Until your next turn, your life total
 * can't change and you gain protection from everything"). Shown on that player's panel to every player, with the source and how long it lasts; a static
 * ability's restriction is the permanent's own text.
 */
export function playerRestrictionMarkers(view: GameView, player: PlayerId): Marker[] {
  const out: Marker[] = [];
  const byEffect = new Map<string, { e: ContinuousEffectRec; actions: string[] }>();
  for (const e of view.continuousEffects ?? []) {
    const eff = e.effect as { s: string; mode?: string; action?: string; subject?: unknown; other?: unknown; max?: unknown; when?: unknown; alone?: unknown };
    if (eff.s !== 'restrict' || eff.mode !== 'cant' || !eff.action || !subjectCovers(eff.subject, e.controller, player)) continue;
    let text = PLAYER_CANT[eff.action];
    if (!text) continue;
    if (eff.other !== undefined || eff.max !== undefined || eff.when !== undefined) text = eff.action === 'cast' ? 'Can\'t cast some spells' : `${text} (in some cases)`;
    // one line per source, duration and wording: "Can't gain life" and "Can't lose life" of one effect read "Life total can't change"
    const k = `${e.sourceName}|${JSON.stringify(e.duration)}`;
    const g = byEffect.get(k) ?? { e, actions: [] };
    if (!g.actions.includes(text)) g.actions.push(text);
    byEffect.set(k, g);
  }
  for (const { e, actions } of byEffect.values()) {
    let parts = actions;
    if (parts.includes(PLAYER_CANT.gainLife!) && parts.includes(PLAYER_CANT.loseLife!)) {
      parts = ['Life total can\'t change', ...parts.filter((t) => t !== PLAYER_CANT.gainLife && t !== PLAYER_CANT.loseLife)];
    }
    const until = durationWords(view, e.duration, e.controller, e.sourceName);
    const line = parts.map((t, i) => (i === 0 ? t : t.charAt(0).toLowerCase() + t.slice(1))).join(', ');
    out.push({ key: `pr:${e.id}`, kind: 'lasting', text: `${line}${until ? ` ${until}` : ''} (${e.sourceName})`, rule: `An effect of ${e.sourceName}` });
  }
  return out;
}

/**
 * A turn or combat another player will control (CR 724.1: Sorin Markov's "You control target player during that player's next turn"), shown on that player's
 * panel for every player until it happens. Waiting skips are playerSkipMarkers.
 */
export function playerTurnMarkers(view: GameView, player: PlayerId): Marker[] {
  const out: Marker[] = [];
  for (const c of view.playerControl ?? []) {
    if (c.active || c.player !== player || (c.during !== 'turn' && c.during !== 'combat')) continue;
    const who = c.controller === view.viewer ? 'You' : playerName(view, c.controller);
    const whose = player === view.viewer ? 'your' : 'their';
    out.push({ key: `pc:${c.id}`, kind: 'lasting', text: `${who} will control ${whose} next ${c.during === 'turn' ? 'turn' : 'combat'} (${c.sourceName})`, rule: 'That player makes every decision for this player then' });
  }
  return out;
}

/** Does a player reference of an effect cover this player: "you" (its controller), "each player", "your opponents", or the players it named as it began? */
function playerRefCovers(ref: unknown, controller: PlayerId, player: PlayerId): boolean {
  if (ref === undefined || ref === 'you') return controller === player;
  if (ref === 'opponent') return controller !== player;
  if (ref === 'any' || ref === 'each') return true;
  const r = ref as { ref?: string; players?: PlayerId[]; who?: string };
  if (r.ref === 'fixed') return (r.players ?? []).includes(player);
  if (r.ref === 'you') return controller === player;
  if (r.ref === 'each') return r.who === 'player' || ((r.who === 'opponent' || r.who === 'otherPlayer') && controller !== player);
  return false;
}

/** "Damage that would reduce your life total to less than 1 reduces it to 1 instead" (Angel's Grace, Worship, Ali from Cairo; CR 120.3a, 614.1a)? */
function isLifeFloor(eff: unknown): boolean {
  const e = eff as { s?: string; replaces?: { ev?: string; change?: string; fromDamage?: boolean }; body?: { b?: string; amount?: { set?: { op?: string } } } };
  const r = e.replaces;
  if (e.s !== 'replace' || r?.ev !== 'life' || r.change !== 'loss' || r.fromDamage !== true || e.body?.b !== 'modify') return false;
  const set = e.body.amount?.set;
  return set?.op === 'min' && JSON.stringify(set).includes('"q":"life"');
}

/**
 * The life floors that began when a spell resolved, on the player they protect, for every viewer: Angel's Grace's "Until end of turn, damage that would
 * reduce your life total to less than 1 reduces it to 1 instead" (CR 120.3a, 614.1a, 611.2). A static floor (Worship, Ali from Cairo) is its permanent's
 * own text.
 */
export function playerLifeFloorMarkers(view: GameView, player: PlayerId): Marker[] {
  const out: Marker[] = [];
  for (const e of view.continuousEffects ?? []) {
    if (!isLifeFloor(e.effect) || !playerRefCovers((e.effect as { replaces: { player?: unknown } }).replaces.player, e.controller, player)) continue;
    const until = durationWords(view, e.duration, e.controller, e.sourceName);
    out.push({ key: `floor:${e.id}`, kind: 'shield', text: `Damage can't reduce life total below 1${until ? ` ${until}` : ''} (${e.sourceName})`, rule: `A replacement effect of ${e.sourceName}: damage that would reduce the life total to less than 1 reduces it to 1 instead` });
  }
  return out;
}

/** Does an effect keep `player` in the game at 0 or less life: "You don't lose the game for having 0 or less life", "You can't lose the game" (CR 704.5a, 104.3b)? */
function keepsIn(eff: unknown, controller: PlayerId, player: PlayerId): boolean {
  const e = eff as { s?: string; rule?: string; player?: unknown; mode?: string; action?: string; subject?: unknown };
  if (e.s === 'rule' && e.rule === 'noLossForZeroLife') return playerRefCovers(e.player, controller, player);
  return e.s === 'restrict' && e.mode === 'cant' && e.action === 'lose' && playerRefCovers(e.subject, controller, player);
}

/**
 * Why a player with 0 or less life is still in the game, on that player's panel for every viewer (CR 704.5a, 104.3b): the permanent or the effect that keeps
 * them in, with its words (Phyrexian Unlife, Platinum Angel, Lich's Mastery, Angel's Grace). Nothing while the life total is above 0 or once they have lost.
 */
export function zeroLifeMarkers(view: GameView, player: PlayerId): Marker[] {
  const p = view.players.find((x) => x.id === player);
  if (!p || typeof p.life !== 'number' || p.life > 0 || p.hasLost === true || view.result) return [];
  const why: { key: string; words: string; source: string }[] = [];
  for (const e of view.continuousEffects ?? []) {
    if (keepsIn(e.effect, e.controller, player)) why.push({ key: e.id, words: '', source: e.sourceName });
  }
  for (const id of [...view.zones.battlefield, ...(view.zones.command ?? [])]) {
    const o = view.objects[id];
    const c = o ? charsOf(view, o) : null;
    if (!o || !c || o.phasedOut) continue;
    for (const a of c.abilities) {
      const d = a.def as { kind: string; condition?: unknown; effects?: unknown[] };
      if (d.kind !== 'static' || d.condition !== undefined || !(d.effects ?? []).some((x) => keepsIn(x, c.controller, player))) continue;
      const words = view.chars?.[id]?.abilities.find((x) => x.key === a.key)?.text ?? '';
      why.push({ key: `${id}:${a.key}`, words, source: c.name || objectName(view, id) });
    }
  }
  return why.map((w) => ({
    key: `zero:${w.key}`,
    kind: 'lasting',
    text: `Still in the game at ${p.life} life: ${w.words ? `"${w.words}" (${w.source})` : `an effect of ${w.source}`}`,
    rule: `A player with 0 or less life loses the game, but ${w.source} stops it`,
  }));
}
