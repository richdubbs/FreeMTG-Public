/**
 * The mutation harness of guards G2 and G9 (design 6.8).
 *
 *  - **G2, closed vocabulary (nonsense-word mutation).** One content word of each sentence of a deterministic sample of cards is replaced by an invented
 *    word; the mutated card must never have a `full` ability that carries that word in its behavior. Exempt by design: open classes (a card name after
 *    "named", a counter name before "counter(s)", design 6.11) and the card's own names. Counted, not judged: a word that ends up in no ability (absorbed:
 *    reminder text, structure), and a word that ends up ONLY in an ability's `label` (an ability word or flavor word before a dash, CR 207.2c-d: it has
 *    no rules meaning and the label never affects behavior, design 6.2 step 4).
 *  - **G9, near-miss mutations per template.** Each example of each template is mutated the ways design 6.8 lists (append "unless ...", swap
 *    target/each/all, add "instead", insert "up to", negate with "don't", drop the duration); every mutation must fail to parse, or parse to different
 *    JSON. A mutation that still parses, fully automated, to the SAME JSON as the example is a template that silently ignores words.
 *
 * Both are deterministic (a seeded hash picks cards and words; no Math.random) and work with whatever templates the engine is given.
 */
import { createHash } from 'node:crypto';
import type { AbilityDef, OracleCard, Template } from '@openmtg/engine';
import type { CardRun, CoverageEngine } from './engine';
import { behaviorOf, stableJson } from './snapshot';
import { guessTypeLine } from './try';

const seeded = (seed: string, s: string): string => createHash('sha256').update(`${seed}\u0000${s}`).digest('hex');

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// G2
// ---------------------------------------------------------------------------------------------------------------------------------------------------

/** Not an English word, not in the lexicon, not a card name. */
export const NONSENSE_WORD = 'zorblaxine';

export interface NonsenseViolation { name: string; face: number; original: string; mutated: string; ability: string }

export interface NonsenseResult {
  cards: number;
  mutations: number;
  /** Mutations whose word ended up in an ability that is not full: what G2 asks for. */
  rejected: number;
  /** Mutations whose word ended up in no ability at all (reminder text, structure). */
  absorbed: number;
  /** Mutations whose word ended up only in an ability's `label` (ability word or flavor word, CR 207.2c-d): counted, not judged. */
  labelOnly: number;
  violations: NonsenseViolation[];
}

const WORD = /[A-Za-z][A-Za-z'-]*[A-Za-z]|[A-Za-z]/g;

/** Positions of the words of `text` a mutation may replace (outside reminder text; not a name; not an open class). */
export function mutableWords(text: string, names: readonly string[]): { start: number; end: number; word: string }[] {
  const reminder: [number, number][] = [];
  for (const m of text.matchAll(/\([^)]*\)/g)) reminder.push([m.index!, m.index! + m[0].length]);
  // edh-next-2: the name of a legendary token is an open class like a name after "named": "Create Ashaya, the Awoken World, a legendary 4/4 ..." (design 6.11)
  const tokenNames: [number, number][] = [];
  for (const m of text.matchAll(/\b[Cc]reate ([A-Z][^,.:]*(?:, (?:the|of) [^,.:]*)?), (?=an? )/g)) tokenNames.push([m.index! + m[0].indexOf(m[1]!), m.index! + m[0].indexOf(m[1]!) + m[1]!.length]);
  // edh-next-50: a multi-word name after "named" is one open class ("a card named The Animus", "tokens named Cordyceps Infected"), not only its first word (design 6.11)
  for (const m of text.matchAll(/\bnamed ([A-Z][A-Za-z'-]*(?: (?:(?:of|the|and|in|to|a) )*[A-Z][A-Za-z'-]*)*)/g)) tokenNames.push([m.index! + 6, m.index! + 6 + m[1]!.length]);
  // edh-e-70 (Shield of Kaldra): the last name of a list of names, "Equipment named Sword of Kaldra, ~, and Helm of Kaldra have ...", is an open class too
  for (const m of text.matchAll(/\bnamed [^.\n]*?, and ([A-Z][A-Za-z'-]*(?: (?:(?:of|the|and|in|to|a) )*[A-Z][A-Za-z'-]*)*)/g)) tokenNames.push([m.index! + m[0].length - m[1]!.length, m.index! + m[0].length]);
  // edh-k-24 (Garth One-Eye): the names of a list "chosen from among A, B, and C." are card names, an open class (design 6.11)
  for (const m of text.matchAll(/\bchosen from among ([^.\n]*)\./g)) tokenNames.push([m.index! + m[0].indexOf(m[1]!), m.index! + m[0].indexOf(m[1]!) + m[1]!.length]);
  const nameWords = new Set(names.flatMap((n) => n.split(/[\s,/]+/)).map((w) => w.toLowerCase()).filter((w) => w.length > 0));
  const out: { start: number; end: number; word: string }[] = [];
  const words = [...text.matchAll(WORD)].map((m) => ({ start: m.index!, end: m.index! + m[0].length, word: m[0] }));
  words.forEach((w, i) => {
    if (w.word.length < 3) return;
    if (reminder.some(([a, b]) => w.start >= a && w.end <= b)) return;
    if (nameWords.has(w.word.toLowerCase())) return;
    if (tokenNames.some(([a, b]) => w.start >= a && w.end <= b)) return;
    const prev = words[i - 1]?.word.toLowerCase();
    const next = words[i + 1]?.word.toLowerCase();
    if (prev === 'named' || next === 'counter' || next === 'counters') return; // open classes (design 6.11)
    out.push(w);
  });
  return out;
}

function withFaceText(card: OracleCard, face: number, text: string): OracleCard {
  if (card.card_faces && card.card_faces.length > 1) {
    const faces = card.card_faces.map((f, i) => (i === face ? { ...f, oracle_text: text } : f));
    return { ...card, card_faces: faces };
  }
  return { ...card, oracle_text: text };
}

const caseLike = (model: string, word: string): string => (model[0] === model[0]!.toUpperCase() ? word[0]!.toUpperCase() + word.slice(1) : word);

/** Deterministic sample: the `count` cards with the smallest seeded hash of their oracle id. */
export function sampleBySeed(cards: readonly OracleCard[], count: number, seed: string): OracleCard[] {
  return [...cards].map((c) => ({ c, h: seeded(seed, c.oracle_id ?? c.name) })).sort((a, b) => (a.h < b.h ? -1 : a.h > b.h ? 1 : 0)).slice(0, count).map((x) => x.c);
}

/**
 * The abilities that carry `word`: in their behavior or text (`label: false`), or only in their ability-word / flavor-word label (`label: true`). The labels
 * are the ability's own and, since FAST5X E11, the flavor words that name the modes of a modal spell ("• Use the Relic — ...", `modes.options[i].label`,
 * CR 207.2d): the ability's text repeats those, so they are taken out of it before the word is looked for elsewhere.
 */
function abilitiesWithWord(run: CardRun, word: string): { face: number; ability: AbilityDef; full: boolean; labelOnly: boolean }[] {
  if (!run.def) return [];
  const out: { face: number; ability: AbilityDef; full: boolean; labelOnly: boolean }[] = [];
  run.def.faces.forEach((f, fi) => f.abilities.forEach((a, ai) => {
    const labels: string[] = [];
    let rest = JSON.stringify(a, (k, v: unknown) => (k === 'label' && typeof v === 'string' ? (labels.push(v.toLowerCase()), undefined) : v)).toLowerCase();
    for (const l of labels) rest = rest.split(l).join(' ');
    const inLabel = labels.some((l) => l.includes(word));
    const elsewhere = rest.includes(word);
    if (!inLabel && !elsewhere) return;
    const level = a.kind === 'manual' ? 'manual' : run.def!.automation.faces?.[fi]?.abilities[ai]?.level;
    out.push({ face: fi, ability: a, full: level === 'full', labelOnly: !elsewhere });
  }));
  return out;
}

/** G2 over `cards` (the caller samples; design: 5,000 random cards of the index). One mutation per sentence. */
export function nonsenseMutations(cards: readonly OracleCard[], engine: CoverageEngine, opts: { seed?: string; word?: string } = {}): NonsenseResult {
  const seed = opts.seed ?? 'g2';
  const word = (opts.word ?? NONSENSE_WORD).toLowerCase();
  const res: NonsenseResult = { cards: 0, mutations: 0, rejected: 0, absorbed: 0, labelOnly: 0, violations: [] };
  for (const card of cards) {
    res.cards++;
    const faces = card.card_faces && card.card_faces.length > 1 ? card.card_faces : [card];
    faces.forEach((face, fi) => {
      const text = face.oracle_text ?? '';
      const names = [card.name, ...faces.map((f) => f.name), ...faces.map((f) => f.name.split(',')[0]!)];
      // one word per sentence: sentences end at a period outside parentheses and quotes; reminder text is never mutated (it is never parsed)
      let offset = 0;
      for (const line of text.split('\n')) {
        const bySentence = new Map<number, { start: number; end: number; word: string }[]>();
        let parens = 0;
        let quoted = false;
        let sentenceNo = 0;
        const sentenceAt: number[] = [];
        for (let i = 0; i < line.length; i++) {
          const ch = line[i]!;
          if (ch === '"') quoted = !quoted;
          else if (ch === '(') parens++;
          else if (ch === ')') parens = Math.max(0, parens - 1);
          sentenceAt.push(sentenceNo);
          if (ch === '.' && parens === 0 && !quoted) sentenceNo++;
        }
        for (const w of mutableWords(line, names)) bySentence.set(sentenceAt[w.start]!, [...(bySentence.get(sentenceAt[w.start]!) ?? []), w]);
        for (const [n, candidates] of bySentence) {
          const start = offset;
          const pick = candidates[parseInt(seeded(seed, `${card.name}|${fi}|${offset}|${n}`).slice(0, 8), 16) % candidates.length]!;
          const sentence = line;
          const mutated = text.slice(0, start + pick.start) + caseLike(pick.word, word) + text.slice(start + pick.end);
          res.mutations++;
          const run = engine.run(withFaceText(card, fi, mutated));
          const all = abilitiesWithWord(run, word);
          if (all.length === 0) {
            res.absorbed++;
            continue;
          }
          const hits = all.filter((h) => !h.labelOnly);
          if (hits.length === 0) {
            res.labelOnly++;
            continue;
          }
          const bad = hits.find((h) => h.full);
          if (bad) res.violations.push({ name: card.name, face: fi, original: pick.word, mutated: (sentence.slice(0, pick.start) + caseLike(pick.word, word) + sentence.slice(pick.end)).trim(), ability: bad.ability.text ?? '' });
          else res.rejected++;
        }
        offset += line.length + 1;
      }
    });
  }
  return res;
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// G9
// ---------------------------------------------------------------------------------------------------------------------------------------------------

export type NearMissKind = 'append-unless' | 'swap-quantifier' | 'add-instead' | 'insert-up-to' | 'negate' | 'drop-duration';

const DURATIONS = /\s+(until end of turn|until your next turn|this turn|until end of combat)\b/i;

const beforeFinalPeriod = (text: string, insert: string): string => (/\.\s*$/.test(text) ? text.replace(/\.\s*$/, `${insert}.`) : `${text}${insert}`);

/** The near-miss mutations of one example text (only those that change it). */
export function nearMisses(text: string): { kind: NearMissKind; text: string }[] {
  const out: { kind: NearMissKind; text: string }[] = [];
  const add = (kind: NearMissKind, t: string): void => {
    if (t !== text) out.push({ kind, text: t });
  };
  add('append-unless', beforeFinalPeriod(text, ' unless target opponent pays {1}'));
  if (/\btarget\b/i.test(text)) add('swap-quantifier', text.replace(/\btarget\b/i, (w) => (w[0] === 'T' ? 'Each' : 'each')));
  else if (/\beach\b/i.test(text)) add('swap-quantifier', text.replace(/\beach\b/i, (w) => (w[0] === 'E' ? 'Target' : 'target')));
  else if (/\ball\b/i.test(text)) add('swap-quantifier', text.replace(/\ball\b/i, (w) => (w[0] === 'A' ? 'Each' : 'each')));
  add('add-instead', beforeFinalPeriod(text, ' instead'));
  // a count (not inside a mana symbol or a P/T): "draw two cards" -> "draw up to two cards"; else a target: "target creature" -> "up to one target creature"
  const num = /(?<![{\w/+-])(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b(?![}/])/i.exec(text.replace(/\{[^}]*\}/g, (m) => ' '.repeat(m.length)));
  if (num) add('insert-up-to', `${text.slice(0, num.index)}up to ${text.slice(num.index)}`);
  else if (/\btarget\b/i.test(text)) add('insert-up-to', text.replace(/\btarget\b/i, (w) => (w[0] === 'T' ? 'Up to one target' : 'up to one target')));
  // (CR 207.2c-d; edh-d-97, "Last Stand — You can't lose the game."): an ability word or flavor word label before an em dash is no part of the ability,
  // so the negation goes after it ("Don't last Stand — ..." changed only the label and kept the meaning)
  const label = /^[A-Z][^—\n.:]* — /.exec(text)?.[0] ?? '';
  const body = text.slice(label.length);
  if (/\byou (\w+)/.test(body)) add('negate', label + body.replace(/\byou (\w+)/, "you don't $1"));
  else if (/^[A-Z][a-z]+\b/.test(body) && !/^(When|Whenever|At|If|As|Until)\b/.test(body)) add('negate', `${label}Don't ${body[0]!.toLowerCase()}${body.slice(1)}`);
  if (DURATIONS.test(text)) add('drop-duration', text.replace(DURATIONS, ''));
  return out;
}

/** The type lines of a rule first, then the ones the example had before (so an example that parsed before still does). */
function firstThen(t: Pick<Template, 'kind'>, text: string, first: string[]): string[] {
  const before = t.kind === 'static' ? [/^(enchant|equip)/i.test(text) ? 'Enchantment — Aura' : 'Enchantment'] : ['Instant', 'Sorcery', guessTypeLine(text)];
  return [...new Set([...first, ...before])];
}

/**
 * The type lines an example of `t` is tried under, in order (invented card, design 6.10). An effect or rider sentence is a spell's text (CR 113.3a):
 * an Instant, then a Sorcery, and only then the `try` guess (which reads "Creatures you control ...", "Other ...", "Enchanted ..." as an Enchantment's
 * static ability and would leave such an effect example unparsed and its template unchecked).
 */
export function exampleTypeLines(t: Pick<Template, 'kind'>, text: string): string[] {
  // a trigger that is a line of an Aura or of an enchantment ("When this Aura enters attached to a creature, ...", "When this enchantment enters, ..."; edh-j-393, edh-g-2)
  if (t.kind === 'trigger' && /^when this aura\b/i.test(text)) return ['Enchantment — Aura'];
  if (t.kind === 'trigger' && /^when this enchantment\b/i.test(text)) return ['Enchantment'];
  if (t.kind === 'trigger' || t.kind === 'ability') return ['Creature — Spirit'];
  if (t.kind === 'cost') return ['Artifact Creature — Golem'];
  // examples that are abilities of a kind of permanent or spell the guess never makes; under the default type line they never
  // parsed fully and their templates had no near miss tried
  // - Saga chapters "I — ...", "II -- ..." (CR 715.2; edh-d-101, The Creation of Avacyn)
  if (/^(I|II|III|IV|V|VI)\s+(—|--)\s/.test(text)) return firstThen(t, text, ['Enchantment — Saga']);
  // - loyalty abilities "+1: ...", "−2: ..." and "As this planeswalker enters" (CR 606.1, 306.5; edh-next-137, edh-d-94)
  if (/(^|\n)[+−-]?\d+:\s/.test(text) || /^as this planeswalker enters\b/i.test(text)) return firstThen(t, text, ['Legendary Planeswalker — Example']);
  // - "As this Vehicle enters" (CR 301.7; edh-d-94), "this Equipment" anywhere (CR 301.5; edh-d-97, Eater of Virtue)
  if (/^as this vehicle enters\b/i.test(text)) return firstThen(t, text, ['Artifact — Vehicle']);
  if (/\bthis equipment\b/i.test(text)) return firstThen(t, text, ['Artifact — Equipment']);
  // - the Aura that returns itself when its creature dies (CR 303.4, 603.6c; edh-g-13, edh-j-383, edh-j-721): "When(ever) enchanted creature dies, ..." is an Aura's trigger
  if (/^when(ever)? enchanted \w+ dies\b/i.test(text)) return firstThen(t, text, ['Enchantment — Aura']);
  // - "Defender, convoke" before an enters trigger is a creature's text (edh-f-26)
  if (/^defender, convoke\n/i.test(text)) return firstThen(t, text, ['Creature — Spirit']);
  // - artifacts: "for each other artifact you control" (edh-h-16), "this artifact" (edh-j-303, -389, edh-k-34, edh-m-21), the sacrifice cost "Sacrifice ~ and any number of creatures
  //   you control" (edh-j-515) and a tap ability that names a card (edh-k-1)
  if (/\bfor each other artifact you control\b|\bthis artifact\b|^(\{[^}]*\}, )*\{t\}, sacrifice ~ and any number of creatures you control:|^(\{[^}]*\}, )*\{t\}: target (player|opponent) chooses a card name, then reveals the top card of their library\b/i.test(text)) return firstThen(t, text, ['Artifact']);
  // - an enchantment's text: "has assist" for the first spell cast each turn (edh-k-1013), "exiled with this enchantment" (edh-k-22)
  if (/^the first spell you cast during each of your turns has assist\./i.test(text) || /\bexiled with this enchantment\b/i.test(text)) return firstThen(t, text, ['Enchantment']);
  // - "You may reveal the first card you draw each turn" is a creature's static ability (edh-next-132, God-Eternal Kefnet)
  if (/^you may reveal the first card you draw\b/i.test(text)) return firstThen(t, text, ['Legendary Creature — God']);
  // - "Enchant player" is a Curse (CR 303.4, 205.3h; edh-next-144)
  if (/^enchant player\b/i.test(text)) return firstThen(t, text, ['Enchantment — Aura Curse']);
  // - "As ~ enters, ...", "As this enchantment enters, ..." and "As Example <Name> enters, ..." of a permanent (CR 614.12a; edh-next-138, -144)
  if (/^as (~|this enchantment|example [a-z]+) enters\b/i.test(text)) return firstThen(t, text, /^as this enchantment\b/i.test(text) ? ['Enchantment'] : ['Artifact', 'Enchantment']);
  // std-typechange-2 (CR 306.8): a static ability about the object's own loyalty counters is a planeswalker's ("During your turn, as long as ~ has two or more loyalty
  // counters on it, ~ is a 2/5 Samurai creature ...": the renderer says that identity of a planeswalker only)
  if (t.kind === 'static' && /^during your turn, as long as ~ has [^,]* loyalty counters? on it,/i.test(text)) return ['Legendary Planeswalker — Example'];
  // (CR 301.5, 303.4): "Equipped creature ..." is an Equipment's static ability; on an Aura the renderer says "enchanted creature", so such an
  // example never parsed fully there and a template whose examples all begin "Equipped" had no near miss tried
  if (t.kind === 'static' && /^equipped\b/i.test(text)) return ['Artifact — Equipment'];
  // edh-e-70 (CR 303.4): an effect example that is an Aura's whole enchant line and ability ("Enchant creature\nAt the beginning of the upkeep of enchanted creature's controller, ...") is an Aura's
  if (t.kind === 'effect' && /^enchant [a-z ]+\n/i.test(text)) return ['Enchantment — Aura'];
  // edh-d-17 (CR 607.2d, 614.12a; Brass Herald): an effect example that starts with the linked "As this creature enters, choose a creature type." is a creature's two abilities (the choice and the trigger that reads it)
  if (/^as this creature enters, choose a creature type\./i.test(text)) return ['Artifact Creature — Golem'];
  // edh-d-72 (CR 614.12a, 607.2d, 603.4; Callous Oppressor, Tablet of the Guilds): an example whose entering choice is "this artifact"'s ("an opponent chooses a creature type") or that reads the two colors it chose in a cast trigger is an artifact creature's abilities
  if (/^as this (artifact|creature) enters, an opponent chooses a creature type\./i.test(text) || /^as this (artifact|creature) enters, choose two colors\.\nwhenever you cast\b/i.test(text)) return ['Artifact Creature — Golem'];
  // edh-fix-3 (CR 701.43a, 508.1): "If ~ hasn't been exerted this turn, you may exert it as it attacks." is a creature's own static ability: "this creature" and
  // an attack need a creature (edh-combat-1; on an Enchantment the example never parsed and its template had no near miss tried)
  if (t.kind === 'static' && /\b(this creature|as (it|he|she) attacks)\b/i.test(text)) return ['Creature — Spirit'];
  // edh-zones-16 (CR 107.3, 601.2b; Open the Way): "X can't be greater than the number of players in the game." is a line of a sorcery: the largest X the spell may announce
  if (t.kind === 'static' && /^x can't be greater than\b/i.test(text)) return ['Sorcery'];
  // edh-e-116 (CR 406.3, 607.2a; Pyxis of Pandemonium): "Each player exiles the top card of their library face down" and "Each player turns face up all cards they own exiled with ~, ..." are abilities of an artifact
  if (/each player (exiles the top card of their library face down|turns face up all cards they own exiled with)/i.test(text)) return firstThen(t, text, ['Artifact']);
  // edh-b-6 (CR 601.3, 513.1; Necrologia): "Cast ~ only during your end step." is a restriction of a spell on itself: an instant (on an Enchantment it never parsed and the template had no near miss tried)
  if (t.kind === 'static' && /^cast (~|example subject) only\b/i.test(text)) return ['Instant'];
  // edh-next-90 (CR 702.61a, 113.6; Molten Disaster): "If this spell was kicked, it has split second." is a static ability of a spell on the stack (a line of a sorcery)
  if (t.kind === 'static' && /(^|\n)if [^\n]*, it has split second\./i.test(text)) return ['Sorcery'];
  // edh-e-66 (CR 107.3m, 614.12, 122.6; Apocalypse Hydra): "~ enters with X +1/+1 counters on it. If X is 5 or more, it enters with an additional X ..." is the line of a creature with {X} in its cost
  if (t.kind === 'static' && /^(~|example subject) enters with x [^.]* counters on it\. if x is\b/i.test(text)) return ['Creature — Hydra'];
  // a static ability of the spell itself ("If this spell is the first spell ...", "As an additional cost to cast this spell, ...": CR 601.2f, 118.9;
  // edh-next-143, -144), after the narrower spell lines above
  if (t.kind === 'static' && /\bthis spell\b/i.test(text)) return firstThen(t, text, ['Instant', 'Sorcery']);
  if (t.kind === 'static') return [/^(enchant|equip)/i.test(text) ? 'Enchantment — Aura' : 'Enchantment'];
  // edh-perms-4 (CR 303.4a): an effect example that is a whole enters trigger of an Aura or an enchantment ("When this Aura enters, it loses ...") is an ability of that permanent, not spell text
  // edh-e-37: and the leaves-the-battlefield trigger of the enchanted creature (Traveling Plague's return of the Aura)
  if (/^when this aura\b/i.test(text) || /^when(ever)? enchanted creature leaves the battlefield\b/i.test(text)) return ['Enchantment — Aura'];
  if (/^when this enchantment\b/i.test(text)) return ['Enchantment'];
  // edh-c-90 (CR 205.1b, 306.5): "~ becomes a 3/3 ... creature that's still a land" is the ability of a land itself, "... that's still a planeswalker" of a planeswalker's loyalty ability
  if (/\bthat's still a land\b/i.test(text)) return ['Land'];
  if (/\bthat's still a planeswalker\b/i.test(text)) return ['Legendary Planeswalker — Example'];
  return [...new Set(['Instant', 'Sorcery', guessTypeLine(text)])];
}

/** A synthetic card in which an example of `t` is an ability of the right kind (invented name, design 6.10), under `typeLine` (default: the first of `exampleTypeLines`). */
export function exampleCard(t: Pick<Template, 'kind'>, text: string, typeLine: string = exampleTypeLines(t, text)[0]!): OracleCard {
  // (edh-next-138): an example that names its own card "Example <Name>" (no ~) is that card
  const self = text.includes('~') ? undefined : /\bExample [A-Z][a-z]+\b/.exec(text)?.[0];
  // edh-j-663 (CR 701.28, 712.8): "As this creature transforms into ~, ..." is the line of the back face of a transforming card whose front face exiles creature cards from the graveyard
  if (t.kind === 'static' && /^as this (creature|permanent) transforms into ~,/i.test(text)) {
    return { name: 'Example Front // Olag, Example', layout: 'transform', type_line: 'Legendary Creature — Human // Legendary Creature — Zombie', colors: [], mana_cost: '', card_faces: [
      { name: 'Example Front', mana_cost: '', type_line: 'Legendary Creature — Human', oracle_text: 'Exile two creature cards from your graveyard: Transform ~. Activate only as a sorcery.', colors: [], power: '2', toughness: '2' },
      { name: 'Olag, Example', mana_cost: '', type_line: 'Legendary Creature — Zombie', oracle_text: text, colors: [], power: '4', toughness: '4' },
    ] } as unknown as OracleCard;
  }
  // edh-j-330 (CR 603.6c): "When this creature is put into exile, ..." is read only in an ability granted to a permanent (the look-back is from the battlefield): the example is tried as the grant
  if (t.kind === 'trigger' && /^when this (creature|artifact) is put into exile,/i.test(text)) text = `Whenever you cast a spell, target creature you control gains "${text}" until end of turn.`;
  // a name inside a quoted ability stays the literal "~" the parser reads (edh-j-721: "... gains \"At the beginning of that player's upkeep, ~ deals 3 damage ...\"")
  let oracle = /"[^"]*~[^"]*"/.test(text) ? text : text.replace(/~/g, 'Example Subject');
  // edh-perms-4: an Aura that enchants a card in a graveyard has its enchant line (the example's own quoted "enchant <type> card in a graveyard" names the type)
  const grave = /^Enchantment — Aura/.test(typeLine) ? /enchant (\w+) card in a graveyard/i.exec(oracle) : null;
  if (grave) oracle = `Enchant ${grave[1]!} card in a graveyard\n${oracle}`;
  const c = { name: self ?? 'Example Subject', layout: 'normal', type_line: typeLine, oracle_text: t.kind === 'cost' && !oracle.includes(':') ? `${oracle}: Draw a card.` : oracle, mana_cost: '{1}', colors: [], keywords: [] } as OracleCard;
  if (/\bCreature\b/.test(typeLine)) Object.assign(c, { power: '2', toughness: '2' });
  // r4-repl (CR 107.3, 601.2b): an instant or sorcery example that reads X without defining it ("Draw X cards. If X is 6 or more, ...") is a spell with {X} in its cost
  if (/^(Instant|Sorcery)\b/.test(typeLine) && /\bX\b/.test(oracle.replace(/,? where X is [^.]*/g, '')) && !/\{X\}|\bX is the\b/.test(oracle)) c.mana_cost = '{X}';
  // edh-e-66: the creature whose entering X counters are read has {X} in its cost
  if (/^Creature\b/.test(typeLine) && /^Example Subject enters with X [^.]* counters on it\. If X is\b/.test(oracle)) c.mana_cost = '{X}{G}';
  return c;
}

/** The meaning of a fully automated parse (canonical JSON without display text), or null when anything is manual or the gate refused it. */
export function automatedMeaning(run: CardRun): string | null {
  if (!run.def) return null;
  const parseOk = run.parse.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual') && f.gate.every((g) => g.ok));
  if (!parseOk || run.parse.faces.length === 0) return null;
  const abilities = run.parse.faces.flatMap((f) => f.abilities);
  if (abilities.length === 0 || JSON.stringify(abilities).includes('"op":"manual"')) return null;
  return stableJson(abilities.map(behaviorOf));
}

export interface NearMissViolation { template: string; example: string; kind: NearMissKind; mutated: string }

export interface NearMissResult {
  templates: number;
  examples: number;
  /** Examples that do not parse fully automated with the whole template set under any of their type lines (nothing to compare with). */
  unparsedExamples: { template: string; example: string }[];
  /** Templates none of whose examples could be checked: G9 says nothing about them, which the gate reports as a failure. */
  uncheckedTemplates: string[];
  /**
   * W3 integration: templates whose `needs` the engine does not provide (design 6.9: they build a form behind a capability a later milestone registers, so
   * every example is "needs-engine" and none can parse fully). They are not failures; they are checked once the engine provides what they need.
   */
  gatedTemplates: string[];
  mutations: number;
  violations: NearMissViolation[];
}

export function nearMissMutations(templates: readonly Template[], engine: CoverageEngine): NearMissResult {
  const res: NearMissResult = { templates: 0, examples: 0, unparsedExamples: [], uncheckedTemplates: [], gatedTemplates: [], mutations: 0, violations: [] };
  for (const t of templates) {
    res.templates++;
    if ((t.needs ?? []).some((n) => !engine.caps.has(n))) {
      res.gatedTemplates.push(t.id);
      continue;
    }
    let checked = 0;
    for (const ex of t.examples ?? []) {
      res.examples++;
      // the first type line under which the example parses fully automated; its mutations are parsed under the same one
      let base: string | null = null;
      let typeLine = '';
      for (const tl of exampleTypeLines(t, ex.text)) {
        base = automatedMeaning(engine.run(exampleCard(t, ex.text, tl)));
        typeLine = tl;
        if (base !== null) break;
      }
      if (base === null) {
        res.unparsedExamples.push({ template: t.id, example: ex.text });
        continue;
      }
      checked++;
      for (const m of nearMisses(ex.text)) {
        res.mutations++;
        if (automatedMeaning(engine.run(exampleCard(t, m.text, typeLine))) === base) res.violations.push({ template: t.id, example: ex.text, kind: m.kind, mutated: m.text });
      }
    }
    if (checked === 0) res.uncheckedTemplates.push(t.id);
  }
  return res;
}
