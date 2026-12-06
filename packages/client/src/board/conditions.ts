/**
 * Whether the condition of an ability word is met now (CR 207.2c): threshold, delirium, metalcraft, ferocious, formidable, coven, hellbent, fateful hour,
 * spell mastery, descend 4 and 8, corrupted, morbid, revolt, raid, celebration, max speed, and the domain count. Drawn as a marker on a permanent and on a
 * card in its owner's hand, so the player sees "Delirium: not met (3 of 4 card types in your graveyard)" without counting.
 * Also a Case's "To solve" condition while it is unsolved on the battlefield (CR 720.3a): "To solve: not met (5 of 7 lands you control)".
 *
 * A line counts only when it starts with the ability word and its text spells the usual condition (a card that reuses the word for something else shows
 * nothing). "You" is the permanent's controller, or the card's owner off the battlefield (CR 109.5). Everything read is public: graveyards (CR 404.2),
 * the battlefield, life and poison totals, hand sizes (CR 402.3), speed, and the turn's history as the viewer's view keeps it (a hidden entry is skipped).
 */
import type { GameObject, GameView, HistoryEntry, ObjectId, PlayerId } from '@openmtg/engine';
import { ptNumbers } from '@openmtg/engine';
import type { Marker } from './Markers';
import { charsOf, defOf, shownFace } from './model';

type Reading = { met: boolean; text: string } | { count: string };

interface Ctx {
  view: GameView;
  you: PlayerId;
}

const PERMANENT_TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Land', 'Planeswalker'];
const BASIC_TYPES = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'];

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

function typesOf(c: Ctx, id: ObjectId): string[] {
  const o = c.view.objects[id];
  return o ? ((charsOf(c.view, o)?.types as string[] | undefined) ?? []) : [];
}
const graveyard = (c: Ctx): ObjectId[] => [...(c.view.zones.graveyard[c.you] ?? [])];
function yours(c: Ctx, type?: string): ObjectId[] {
  return c.view.zones.battlefield.filter((id) => {
    const o = c.view.objects[id];
    return o !== undefined && o.controller === c.you && (type === undefined || typesOf(c, id).includes(type));
  });
}
function subtypesOf(c: Ctx, id: ObjectId): string[] {
  const o = c.view.objects[id];
  return o ? ((charsOf(c.view, o)?.subtypes as string[] | undefined) ?? []) : [];
}
function colorsOf(c: Ctx, id: ObjectId): string[] {
  const o = c.view.objects[id];
  return o ? ((charsOf(c.view, o)?.colors as string[] | undefined) ?? []) : [];
}
function power(c: Ctx, id: ObjectId): number | null {
  const o = c.view.objects[id];
  const ch = o ? charsOf(c.view, o) : null;
  return ch ? ptNumbers(ch).power : null;
}
/** This turn's history entries the viewer can read (CR 603.4 style "this turn" facts). */
const thisTurn = (c: Ctx): HistoryEntry[] => (c.view.history ?? []).filter((e) => e.turn === c.view.turn.number && !e.hidden);
const factTypes = (e: HistoryEntry): string => String(e.facts['types'] ?? '');

/** "N of M <what>" when not met; the count alone when met. */
function atLeast(n: number, need: number, what: string, one: string, many?: string): Reading {
  return n >= need ? { met: true, text: `${plural(n, one, many)} ${what}` } : { met: false, text: `${n} of ${need} ${many ?? `${one}s`} ${what}` };
}

interface Condition {
  /** The ability word at the start of the line (CR 207.2c). */
  word: string;
  /** The condition the line's text must spell; absent: any line with the word (max speed, domain). */
  phrase?: RegExp;
  read: (c: Ctx) => Reading;
}

const CONDITIONS: Condition[] = [
  { word: 'Threshold', phrase: /seven or more cards (?:are )?in your graveyard/, read: (c) => atLeast(graveyard(c).length, 7, 'in your graveyard', 'card') },
  {
    word: 'Delirium',
    phrase: /four or more card types among cards in your graveyard/,
    read: (c) => atLeast(new Set(graveyard(c).flatMap((id) => typesOf(c, id))).size, 4, 'in your graveyard', 'card type'),
  },
  { word: 'Metalcraft', phrase: /three or more artifacts/, read: (c) => atLeast(yours(c, 'Artifact').length, 3, 'you control', 'artifact') },
  {
    word: 'Ferocious',
    phrase: /a creature with power 4 or greater/,
    read: (c) => {
      const best = Math.max(0, ...yours(c, 'Creature').map((id) => power(c, id) ?? 0));
      return best >= 4 ? { met: true, text: `you control a creature with power ${best}` } : { met: false, text: `your greatest power is ${best}, needs 4` };
    },
  },
  {
    word: 'Formidable',
    phrase: /total power 8 or greater/,
    read: (c) => atLeast(yours(c, 'Creature').reduce((sum, id) => sum + Math.max(0, power(c, id) ?? 0), 0), 8, 'among your creatures', 'total power', 'total power'),
  },
  {
    word: 'Coven',
    phrase: /three or more creatures with different powers/,
    read: (c) => atLeast(new Set(yours(c, 'Creature').map((id) => power(c, id)).filter((p) => p !== null)).size, 3, 'among your creatures', 'different power'),
  },
  {
    word: 'Hellbent',
    phrase: /no cards in hand/,
    read: (c) => {
      const n = c.view.zones.hand[c.you]?.length ?? 0;
      return { met: n === 0, text: n === 0 ? 'no cards in your hand' : `${plural(n, 'card')} in your hand` };
    },
  },
  {
    word: 'Fateful hour',
    phrase: /5 or less life/,
    read: (c) => {
      const life = c.view.players.find((p) => p.id === c.you)?.life ?? 0;
      return { met: life <= 5, text: `you have ${life} life${life <= 5 ? '' : ', needs 5 or less'}` };
    },
  },
  {
    word: 'Spell mastery',
    phrase: /two or more instant and\/or sorcery cards in your graveyard/,
    read: (c) => atLeast(graveyard(c).filter((id) => typesOf(c, id).some((t) => t === 'Instant' || t === 'Sorcery')).length, 2, 'in your graveyard', 'instant or sorcery card', 'instant and sorcery cards'),
  },
  {
    word: 'Descend 4',
    phrase: /four or more permanent cards in your graveyard/,
    read: (c) => atLeast(graveyard(c).filter((id) => typesOf(c, id).some((t) => PERMANENT_TYPES.includes(t))).length, 4, 'in your graveyard', 'permanent card'),
  },
  {
    word: 'Descend 8',
    phrase: /eight or more permanent cards in your graveyard/,
    read: (c) => atLeast(graveyard(c).filter((id) => typesOf(c, id).some((t) => PERMANENT_TYPES.includes(t))).length, 8, 'in your graveyard', 'permanent card'),
  },
  {
    word: 'Corrupted',
    phrase: /three or more poison counters/,
    read: (c) => {
      const most = Math.max(0, ...c.view.players.filter((p) => p.id !== c.you).map((p) => p.poison));
      return most >= 3 ? { met: true, text: `an opponent has ${plural(most, 'poison counter')}` } : { met: false, text: `most poison on an opponent is ${most} of 3` };
    },
  },
  {
    word: 'Morbid',
    phrase: /a creature died this turn/,
    read: (c) => {
      const died = thisTurn(c).some((e) => e.ev === 'zoneChange' && e.facts['from'] === 'battlefield' && e.facts['to'] === 'graveyard' && factTypes(e).includes('|Creature|'));
      return { met: died, text: died ? 'a creature died this turn' : 'no creature died this turn' };
    },
  },
  {
    word: 'Revolt',
    phrase: /a permanent (?:you controlled left the battlefield|left the battlefield under your control) this turn/,
    read: (c) => {
      const left = thisTurn(c).some((e) => e.ev === 'zoneChange' && e.facts['from'] === 'battlefield' && e.facts['controller'] === c.you);
      return { met: left, text: left ? 'a permanent of yours left the battlefield this turn' : 'no permanent of yours left the battlefield this turn' };
    },
  },
  {
    word: 'Raid',
    phrase: /you attacked (?:this turn|with a creature this turn)/,
    read: (c) => {
      const attacked = thisTurn(c).some((e) => e.ev === 'attacks' && (e.facts['controller'] === c.you || e.actor === c.you));
      return { met: attacked, text: attacked ? 'you attacked this turn' : 'you have not attacked this turn' };
    },
  },
  {
    word: 'Celebration',
    phrase: /two or more nonland permanents entered the battlefield under your control this turn/,
    read: (c) => {
      const n = thisTurn(c).filter((e) => e.ev === 'zoneChange' && e.facts['to'] === 'battlefield' && e.facts['controller'] === c.you && !factTypes(e).includes('|Land|')).length;
      return atLeast(n, 2, 'entered under your control this turn', 'nonland permanent');
    },
  },
  {
    word: 'Max speed',
    read: (c) => {
      const speed = c.view.designations.speed?.[c.you] ?? 0;
      return { met: speed >= 4, text: speed >= 4 ? 'your speed is 4' : `your speed is ${speed} of 4` };
    },
  },
  {
    word: 'Domain',
    read: (c) => {
      const n = BASIC_TYPES.filter((t) => yours(c, 'Land').some((id) => {
        const o = c.view.objects[id];
        return o !== undefined && ((charsOf(c.view, o)?.subtypes as string[] | undefined) ?? []).includes(t);
      })).length;
      return { count: plural(n, 'basic land type') + ' among your lands' };
    },
  },
  // A Case's "To solve" condition (CR 720.3a): checked at the beginning of its controller's end step; shown only while the Case is on the battlefield and
  // not solved. Each phrase is one printed Case's condition.
  { word: 'To solve', phrase: /^You control seven or more lands/, read: (c) => atLeast(yours(c, 'Land').length, 7, 'you control', 'land') },
  { word: 'To solve', phrase: /^You control three or more artifacts/, read: (c) => atLeast(yours(c, 'Artifact').length, 3, 'you control', 'artifact') },
  {
    word: 'To solve',
    phrase: /^You control three or more Detectives/,
    read: (c) => atLeast(yours(c).filter((id) => subtypesOf(c, id).includes('Detective')).length, 3, 'you control', 'Detective'),
  },
  {
    word: 'To solve',
    phrase: /^You have no cards in hand/,
    read: (c) => {
      const n = c.view.zones.hand[c.you]?.length ?? 0;
      return { met: n === 0, text: n === 0 ? 'no cards in your hand' : `${plural(n, 'card')} in your hand` };
    },
  },
  { word: 'To solve', phrase: /^There are fifteen or more cards in your graveyard/, read: (c) => atLeast(graveyard(c).length, 15, 'in your graveyard', 'card') },
  {
    word: 'To solve',
    phrase: /^Creatures you control have total power 8 or greater/,
    read: (c) => atLeast(yours(c, 'Creature').reduce((sum, id) => sum + Math.max(0, power(c, id) ?? 0), 0), 8, 'among your creatures', 'total power', 'total power'),
  },
  {
    word: 'To solve',
    phrase: /^There are five colors among permanents you control/,
    read: (c) => atLeast(new Set(yours(c).flatMap((id) => colorsOf(c, id))).size, 5, 'among permanents you control', 'color'),
  },
  {
    word: 'To solve',
    phrase: /^Three or more creatures are damaged/,
    read: (c) => atLeast(c.view.zones.battlefield.filter((id) => typesOf(c, id).includes('Creature') && (c.view.objects[id]?.damage ?? 0) > 0).length, 3, 'on the battlefield', 'damaged creature'),
  },
  {
    word: 'To solve',
    phrase: /^You control no suspected Skeletons/,
    read: (c) => {
      const n = yours(c).filter((id) => subtypesOf(c, id).includes('Skeleton') && c.view.objects[id]?.suspected !== undefined).length;
      return { met: n === 0, text: n === 0 ? 'you control no suspected Skeletons' : `you control ${plural(n, 'suspected Skeleton')}` };
    },
  },
  {
    word: 'To solve',
    phrase: /^Three or more creatures attacked this turn/,
    read: (c) => atLeast(new Set(thisTurn(c).filter((e) => e.ev === 'attacks' && e.subject !== undefined).map((e) => e.subject)).size, 3, 'attacked this turn', 'creature'),
  },
  {
    word: 'To solve',
    phrase: /^Three or more creature cards were put into graveyards from anywhere this turn/,
    read: (c) => atLeast(thisTurn(c).filter((e) => e.ev === 'zoneChange' && e.facts['to'] === 'graveyard' && e.facts['isCard'] !== false && factTypes(e).includes('|Creature|')).length, 3, 'put into graveyards this turn', 'creature card'),
  },
  {
    word: 'To solve',
    phrase: /^You've cast four or more instant and sorcery spells this turn/,
    read: (c) => atLeast(thisTurn(c).filter((e) => e.ev === 'cast' && e.actor === c.you && e.facts['copy'] !== true && /\|(?:Instant|Sorcery)\|/.test(factTypes(e))).length, 4, 'cast this turn', 'instant and sorcery spell'),
  },
  {
    word: 'To solve',
    phrase: /^You've gained 5 or more life this turn/,
    read: (c) => {
      const n = thisTurn(c).filter((e) => e.ev === 'life' && e.actor === c.you && e.facts['change'] === 'gain').reduce((sum, e) => sum + Number(e.facts['amount'] ?? 0), 0);
      return n >= 5 ? { met: true, text: `you gained ${n} life this turn` } : { met: false, text: `you gained ${n} of 5 life this turn` };
    },
  },
  {
    word: 'To solve',
    phrase: /^Three or more sources you controlled dealt damage this turn/,
    read: (c) => atLeast(new Set(thisTurn(c).filter((e) => e.ev === 'damage' && e.facts['amount'] !== 0 && e.facts['source.controller'] === c.you).map((e) => e.facts['source.id'])).size, 3, 'of yours dealt damage this turn', 'source'),
  },
];

const LINE = /^([A-Z][a-z]+(?: [a-z]+)?(?: \d)?) — (.*)$/;

/**
 * A line whose condition is checked only as the permanent itself enters ("This creature enters with two +1/+1 counters on it if a creature died this turn",
 * "When this creature enters, if you attacked this turn, ..."): once the permanent is on the battlefield the condition no longer does anything, so a
 * "not met" there would read as if the permanent had lost something. Shown on the card in hand only.
 */
const ENTERS_ONLY = /^(?:When this [a-z]+ enters(?! or)\b|(?:This|As this) [a-z]+ enters(?! or)\b)/;

/**
 * The hint as the viewer reads it: "you" is the card's controller, so on another player's card it names that player ("2 of 3 artifacts Computer
 * controls", "in Alice's graveyard") instead of reading as the viewer's own.
 */
function forViewer(view: GameView, you: PlayerId, text: string): string {
  if (view.viewer === you) return text;
  const name = view.players.find((p) => p.id === you)?.name ?? 'its controller';
  return text
    .replace(/\byou have\b/g, `${name} has`)
    .replace(/\byou control\b/g, `${name} controls`)
    .replace(/\bof yours\b/g, `of ${name}'s`)
    .replace(/\byour\b/g, `${name}'s`)
    .replace(/\byou\b/g, name);
}


/** The ability-word conditions of a permanent or of a card in hand, each with whether it is met now (CR 207.2c). */
export function conditionMarkers(view: GameView, o: GameObject): Marker[] {
  if (o.zone !== 'battlefield' && o.zone !== 'hand') return [];
  const def = defOf(view, o);
  if (!def) return [];
  const text = def.faces[shownFace(def, o)]?.oracleText ?? '';
  return conditionsOf(view, text, o.zone === 'battlefield' ? o.controller : o.owner, o.zone === 'battlefield', o.solved === true);
}

/**
 * The ability-word conditions of a spell or an ability on the stack, from its text, for its controller: a condition in the text of a spell is checked as
 * it resolves (CR 608.2c), so the players deciding whether to respond (destroy an artifact under a metalcraft spell) see whether it is met now.
 */
export function stackConditionMarkers(view: GameView, text: string, controller: PlayerId, opts: { sourceId?: ObjectId; spellId?: ObjectId } = {}): Marker[] {
  if (opts.sourceId !== undefined) return conditionsOf(view, abilityWordLines(view, text, opts.sourceId), controller, false, false);
  // A permanent spell's own abilities do nothing while it is on the stack (CR 113.6): only a line read as it enters ("enters with ... if", "When this
  // creature enters, if ...") is checked as it resolves; a threshold bonus, an end-step raid trigger or a formidable activation is left to the permanent.
  const spell = opts.spellId !== undefined ? view.objects[opts.spellId] : undefined;
  const types = spell ? ((charsOf(view, spell)?.types as string[] | undefined) ?? []) : [];
  const shown = types.some((t) => PERMANENT_TYPES.includes(t)) ? text.split('\n').filter((line) => ENTERS_ONLY.test(LINE.exec(line.trim())?.[2] ?? '')).join('\n') : text;
  return conditionsOf(view, shown, controller, false, false);
}

/**
 * The ability-word lines of an ability's source whose condition the ability's text spells. An ability on the stack carries its text without the ability
 * word ("Whenever Heir of the Wilds attacks, if you control a creature with power 4 or greater, ..."), so its "if" (checked again as it resolves, CR 603.4)
 * is matched to the source's "Ferocious —" line by the condition's own wording. An ability of a source that is gone or has no such line gets nothing.
 */
function abilityWordLines(view: GameView, text: string, sourceId: ObjectId): string {
  const src = view.objects[sourceId];
  const def = src ? defOf(view, src) : undefined;
  if (!src || !def) return '';
  const lines = (def.faces[shownFace(def, src)]?.oracleText ?? '').split('\n').filter((line) => {
    const m = LINE.exec(line.trim());
    const cond = m && CONDITIONS.find((x) => x.word === m[1] && x.phrase?.test(m[2]!) && x.word !== 'To solve');
    return cond ? cond.phrase!.test(text) : false;
  });
  return lines.join('\n');
}

function conditionsOf(view: GameView, text: string, you: PlayerId, onBattlefield: boolean, solved: boolean): Marker[] {
  const c: Ctx = { view, you };
  const out: Marker[] = [];
  for (const line of text.split('\n')) {
    const m = LINE.exec(line.trim());
    if (!m) continue;
    const cond = CONDITIONS.find((x) => x.word === m[1] && (!x.phrase || x.phrase.test(m[2]!)));
    if (!cond || out.some((x) => x.key === `cond:${cond.word}`)) continue;
    if (cond.word === 'To solve' && (!onBattlefield || solved)) continue;
    if (onBattlefield && ENTERS_ONLY.test(m[2]!)) continue;
    let r: Reading;
    try {
      r = cond.read(c);
    } catch {
      continue;
    }
    const body = forViewer(view, c.you, 'count' in r ? r.count : `${r.met ? 'met' : 'not met'} (${r.text})`);
    out.push({
      key: `cond:${cond.word}`,
      kind: 'layout',
      icon: 'count' in r ? '#' : r.met ? '✓' : '✗',
      text: `${cond.word}: ${body}`,
      rule: cond.word === 'To solve'
        ? 'Checked at the beginning of your end step: if it is met then, this Case becomes solved'
        : `${cond.word} is an ability word: it has no rules meaning of its own; the line's own condition is what counts`,
    });
  }
  out.push(...lifeMarkers(c, text).filter((m) => !(m.key === 'cond:life:less:5' && out.some((x) => x.key === 'cond:Fateful hour')))); // fateful hour says it already
  return out;
}

const NUMBER_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const numberOf = (w: string): number | null => (/^\d+$/.test(w) ? Number(w) : NUMBER_WORDS[w.toLowerCase()] ?? null);

/**
 * A life-total condition in the card's text (CR 119.1; the "if" of a triggered ability is checked as it triggers and again as it resolves, CR 603.4):
 * "if you have 40 or more life" (Felidar Sovereign), "as long as you have 30 or more life" (Serra Ascendant), "5 or less life", and "if you gained 3 or
 * more life this turn", "at least 7 life more than your starting life total". Shown with the player's life now, so "40 or more life: not met (you have
 * 34 life, needs 40)" is read off the card.
 */
function lifeMarkers(c: Ctx, text: string): Marker[] {
  const me = c.view.players.find((p) => p.id === c.you);
  if (!me) return [];
  const out: Marker[] = [];
  const has = c.view.viewer === c.you ? 'you have' : `${me.name} has`; // the controller's life, named when another player reads it
  const add = (key: string, met: boolean, label: string, body: string, rule: string): void => {
    if (out.some((x) => x.key === key)) return;
    out.push({ key, kind: 'layout', icon: met ? '✓' : '✗', text: `${label}: ${met ? 'met' : 'not met'} (${body})`, rule });
  };
  for (const m of text.matchAll(/\b(?:if|as long as|while) you have (\w+) or (more|less) life\b/gi)) {
    const n = numberOf(m[1]!);
    if (n === null) continue;
    const more = m[2]!.toLowerCase() === 'more';
    const met = more ? me.life >= n : me.life <= n;
    add(`cond:life:${m[2]}:${n}`, met, `${n} or ${m[2]!.toLowerCase()} life`, `${has} ${me.life} life${met ? '' : `, needs ${n}${more ? '' : ' or less'}`}`,
      'The life total this card asks for; an "if" of a triggered ability is checked when it triggers and again as it resolves');
  }
  // "as long as you have at least 7 life more than your starting life total" (Righteous Valkyrie, Angel of Destiny; CR 103.4)
  const start = (c.view as { options?: { startingLife?: number } }).options?.startingLife;
  for (const m of text.matchAll(/\b(?:if|as long as|while) you have at least (\w+) life more than your starting life total\b/gi)) {
    const n = numberOf(m[1]!);
    if (n === null || start === undefined) continue;
    const met = me.life >= start + n;
    add(`cond:life:start:${n}`, met, `${n} more life than the starting ${start}`, `${has} ${me.life} life${met ? '' : `, needs ${start + n}`}`,
      'The starting life total plus the number this card asks for');
  }
  const gained = (me as { turnStats?: { lifeGained?: number } }).turnStats?.lifeGained;
  for (const m of text.matchAll(/\bif you(?:'ve)? gained (\w+) or more life this turn\b/gi)) {
    const n = numberOf(m[1]!);
    if (n === null || gained === undefined) continue;
    add(`cond:gained:${n}`, gained >= n, `Gained ${n} or more life this turn`, `${gained} gained this turn`, 'The life you gained this turn');
  }
  return out;
}
