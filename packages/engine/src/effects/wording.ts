/**
 * The words of the questions and log lines of a resolution taken from the card's own text: the card's name for its reference to itself ("~", CR 201.5), the
 * sentences of an ability's text, and the two instructions of an "A or B" choice (CR 608.2d: the player chooses among instructions they are told).
 */
import type { EffectStep } from '../types/ability';
import { KEYWORD_DATA_FILES } from '../keywords/data/index';

/**
 * The text with the card's name for "~" and em dashes for "--". Inside the quoted ability of a token being made ("create a 0/1 Eldrazi Spawn creature token
 * with "Sacrifice ~: Add {C}.""), "~" is that token itself, not the card (CR 111.4, 201.5): it reads "this token".
 */
export const withName = (text: string, name: string): string => {
  const parts = text.split('"');
  return parts.map((part, i) => {
    const tokenOwn = i % 2 === 1 && /\btokens?\b[^.]*$/.test(parts[i - 1]!) && !/[.:]\s*$/.test(parts[i - 1]!);
    return part.replace(/~/g, tokenOwn ? 'this token' : name);
  }).join('"').replace(/--/g, '—');
};

/** The first letter in upper case. */
export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** The sentences of an ability's text, without reminder text in parentheses. */
export const sentencesOf = (text: string): string[] =>
  text.replace(/\([^()]*\)/g, ' ').split('\n').flatMap((line) => line.match(/(?:[^.!?]|\.(?=\d))+(?:[.!?]+|$)/g) ?? []).map((x) => x.trim().replace(/\s+/g, ' ')).filter((x) => x.length > 0);

/** The reminder text of each keyword with one (CR 207.2a), by lower-case name. */
let reminders: Map<string, string> | undefined;

/**
 * The meaning of a bare keyword line ("Dredge 4") in its reminder text, with the number for "{n}" and the card's name for "this card" ("If you would draw a card,
 * you may mill 4 cards instead. If you do, return Golgari Thug from your graveyard to your hand."); undefined when the text is not one keyword with a reminder.
 */
export function keywordReminder(text: string, name: string): string | undefined {
  const m = /^([A-Za-z][A-Za-z' -]*?)(?: (\d+|X))?\.?$/.exec(text.trim());
  if (m === null) return undefined;
  if (reminders === undefined) {
    reminders = new Map();
    for (const f of KEYWORD_DATA_FILES) {
      const d = f.data as { name?: string; reminder?: string };
      if (typeof d.name === 'string' && typeof d.reminder === 'string' && d.reminder.trim() !== '') reminders.set(d.name.toLowerCase(), d.reminder);
    }
  }
  const r = reminders.get(m[1]!.toLowerCase());
  if (r === undefined || (r.includes('{n}') && m[2] === undefined)) return undefined;
  return r.replace(/\{n\}/g, m[2] ?? '').replace(/\bthis card\b/g, name);
}

/** The verbs of the card's words that name each kind of step. */
const VERBS: Readonly<Record<string, string>> = {
  search: 'search', draw: 'draw', discard: 'discard', sacrifice: 'sacrifice', sacrificeChoice: 'sacrifice', damage: 'deals?', gainLife: 'gains?', loseLife: 'loses?',
  putCounters: 'put', removeCounters: 'remove', createToken: 'create', cast: 'cast', play: 'play', pay: 'pay', tap: 'tap', untap: 'untap', mill: 'mill', scry: 'scry',
  surveil: 'surveil', copy: 'copy', reveal: 'reveal', shuffle: 'shuffle', exile: 'exile', attach: 'attach', destroy: 'destroy', return: 'return',
};

/** The kind of a step, as its verb names it ("exile" for a move to exile, "return" for a move to the hand or the battlefield). */
function verbOf(st: EffectStep | undefined): string | undefined {
  if (st === undefined) return undefined;
  if (st.op === 'move') {
    const zone = (st as { to?: { zone?: string } }).to?.zone;
    return zone === 'exile' ? VERBS['exile'] : zone === 'hand' || zone === 'battlefield' ? `(?:return|put)` : undefined;
  }
  if (st.op === 'action') return VERBS[String((st as { action?: string }).action)];
  return VERBS[st.op];
}

/** How many of the steps' verbs a sentence says. */
export function verbScore(sentence: string, steps: readonly EffectStep[]): number {
  return steps.filter((d) => { const v = verbOf(d); return v !== undefined && new RegExp(`\\b${v}`, 'i').test(sentence); }).length;
}

/** Whether the sentence's "may" is followed by the step's verb ("you may reveal the top four cards" for a reveal step). */
export function mayLeadsWith(sentence: string, step: EffectStep | undefined): boolean {
  const v = verbOf(step);
  return v !== undefined && new RegExp(`\\bmay\\s+${v}\\b`, 'i').test(sentence);
}

/**
 * The two instructions of an "A or B" sentence of `text` (CR 608.2d), the first carried out by `first`, the second by `second`: the sentence is cut at the " or "
 * (or ", or ") after which the second instruction's verb starts; when both instructions have the same verb and the second does not repeat it ("Destroy all green
 * creatures or all white creatures"), the first one's words up to where the second's start are put before it. Undefined when no sentence can be cut so.
 */
export function instructionWords(text: string, first: readonly EffectStep[], second: readonly EffectStep[], name: string): [string, string] | undefined {
  const v1 = verbOf(first[0]);
  const v2 = verbOf(second[0]);
  if (v1 === undefined || v2 === undefined) return undefined;
  const starts = (x: string, v: string): boolean => new RegExp(`^(?:~ )?${v}\\b`, 'i').test(x);
  const tidy = (x: string): string => capital(withName(x.trim().replace(/[.,;]$/, ''), name));
  for (const sentence of sentencesOf(text)) {
    const cuts = [...sentence.matchAll(/,? or /g)];
    for (const m of cuts) {
      const left = sentence.slice(0, m.index);
      const right = sentence.slice(m.index! + m[0].length);
      // a leading clause ("Whenever a creature dies, tap ...") is not part of the first instruction
      const core = starts(left, v1) ? left : left.slice(left.lastIndexOf(', ') + 2);
      if (!starts(core, v1)) continue;
      if (starts(right, v2)) return [tidy(core), tidy(right)];
    }
    if (v1 === v2 && cuts.length > 0) {
      const m = cuts[0]!;
      const left = sentence.slice(0, m.index);
      const right = sentence.slice(m.index! + m[0].length);
      const word = right.split(' ')[0]!;
      const at = left.search(new RegExp(`\\b${word.replace(/[^\w]/g, '')}\\b`));
      if (at > 0 && starts(left, v1)) return [tidy(left), tidy(`${left.slice(0, at)}${right}`)];
    }
  }
  return undefined;
}
