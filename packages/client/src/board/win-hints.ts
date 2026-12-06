/**
 * How close a card's "you win the game" condition is (CR 104.2a, 104.3a): Felidar Sovereign, Test of Endurance, Battle of Wits, Helix Pinnacle, Mortal
 * Combat, Epic Struggle, Laboratory Maniac, Jace, Wielder of Mysteries, Thassa's Oracle, Approach of the Second Sun, Coalition Victory, Mechanized
 * Production and the like. Drawn as a marker on a permanent and on a card in its owner's hand, in the style of the ability-word and life lines of
 * conditions.ts: "Win at your upkeep, 100 or more tower counters: not met (it has 37, needs 100)". A life total ("40 or more life") is that file's line.
 *
 * The line's text must spell one of the known conditions; a card with another win condition shows nothing. "You" is the permanent's controller, or the
 * card's owner off the battlefield (CR 109.5); another player is named. Everything read is public: life totals, library, hand and graveyard sizes
 * (CR 401.3, 402.3), the battlefield, counters, and the spells cast this game from the viewer's history (a hidden entry is skipped). Never the order or the
 * cards of a library or a hand.
 */
import type { Color, GameObject, GameView, ObjectId, PlayerId } from '@openmtg/engine';
import type { Marker } from './Markers';
import { charsOf, defOf, shownFace } from './model';

const WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14,
  fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, hundred: 100,
};
const N = String.raw`(\d+|[a-z]+)`;
const num = (s: string): number | undefined => (/^\d+$/.test(s) ? Number(s) : WORDS[s.toLowerCase()]);
const COLOR_WORDS: Record<string, Color> = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const BASIC_TYPES = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'];

interface Ctx {
  view: GameView;
  o: GameObject;
  you: PlayerId;
}

/** "you" / "your" for the viewer, the player's name otherwise. */
function who(c: Ctx): { subj: string; poss: string; has: string } {
  if (c.view.viewer === c.you) return { subj: 'you', poss: 'your', has: 'you have' };
  const name = c.view.players.find((p) => p.id === c.you)?.name ?? 'its controller';
  return { subj: name, poss: `${name}'s`, has: `${name} has` };
}
const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
const yours = (c: Ctx): ObjectId[] => c.view.zones.battlefield.filter((id) => c.view.objects[id]?.controller === c.you);
function chars(c: Ctx, id: ObjectId) {
  const o = c.view.objects[id];
  return o ? charsOf(c.view, o) : null;
}
const typesOf = (c: Ctx, id: ObjectId): string[] => {
  const ch = chars(c, id);
  return [...((ch?.types as string[] | undefined) ?? []), ...((ch?.subtypes as string[] | undefined) ?? [])];
};
const nameOf = (c: Ctx, id: ObjectId): string | undefined => {
  const o = c.view.objects[id];
  return o ? defOf(c.view, o)?.name : undefined;
};
const library = (c: Ctx): number => c.view.zones.library[c.you]?.length ?? 0;
const life = (c: Ctx): number => c.view.players.find((p) => p.id === c.you)?.life ?? 0;

/** The timing words of the line: "at your upkeep", "at the end step", or none. */
function when(c: Ctx, line: string): string {
  if (/^At the beginning of your upkeep/i.test(line)) return ` at ${who(c).poss} upkeep`;
  if (/^At the beginning of (?:the|your) end step/i.test(line)) return ' at the end step';
  return '';
}

interface Hint { met: boolean; label: string; body: string }
interface WinRule {
  re: RegExp;
  read: (c: Ctx, m: RegExpExecArray, line: string) => Hint | undefined;
}

const RULES: WinRule[] = [
  // "if you have 40 or more life" (Felidar Sovereign, Test of Endurance): the life line of conditions.ts says it
  // Near-Death Experience
  {
    re: new RegExp(`if you have exactly ${N} life, you win the game`, 'i'),
    read: (c, m, line) => {
      const need = num(m[1]!);
      if (need === undefined) return undefined;
      const n = life(c);
      return { met: n === need, label: `Win${when(c, line)}, exactly ${need} life`, body: `${who(c).has} ${n} life${n === need ? '' : `, needs exactly ${need}`}` };
    },
  },
  // Battle of Wits (CR 401.3: the library's size is public)
  {
    re: new RegExp(`if you have ${N} or more cards in your library, you win the game`, 'i'),
    read: (c, m, line) => {
      const need = num(m[1]!);
      if (need === undefined) return undefined;
      const n = library(c);
      return { met: n >= need, label: `Win${when(c, line)}, ${need} or more cards in library`, body: `${who(c).has} ${n}${n >= need ? '' : `, needs ${need}`}` };
    },
  },
  // Triskaidekaphile (CR 402.3: the hand's size is public)
  {
    re: new RegExp(`if you have exactly ${N} cards in your hand, you win the game`, 'i'),
    read: (c, m, line) => {
      const need = num(m[1]!);
      if (need === undefined) return undefined;
      const n = c.view.zones.hand[c.you]?.length ?? 0;
      return { met: n === need, label: `Win${when(c, line)}, exactly ${need} cards in hand`, body: `${who(c).has} ${n}${n === need ? '' : `, needs exactly ${need}`}` };
    },
  },
  // Helix Pinnacle, Chance Encounter, Simic Ascendancy, Peace in Our Time, Darksteel Reactor, Azor's Elocutors (CR 122.1)
  {
    re: new RegExp(`(?:there are ${N} or more ([a-z]+) counters on this|this [a-z]+ has ${N} or more ([a-z]+) counters on it)`, 'i'),
    read: (c, m, line) => {
      if (!/you win the game/i.test(line) || c.o.zone !== 'battlefield') return undefined;
      const need = num(m[1] ?? m[3]!);
      const kind = (m[2] ?? m[4]!).toLowerCase();
      if (need === undefined) return undefined;
      const n = c.o.counters?.[kind] ?? 0;
      return { met: n >= need, label: `Win${when(c, line)}, ${need} or more ${kind} counters`, body: `it has ${n}${n >= need ? '' : `, needs ${need}`}` };
    },
  },
  // Mortal Combat (CR 404.2: graveyards are public)
  {
    re: new RegExp(`if ${N} or more creature cards are in your graveyard, you win the game`, 'i'),
    read: (c, m, line) => {
      const need = num(m[1]!);
      if (need === undefined) return undefined;
      const n = (c.view.zones.graveyard[c.you] ?? []).filter((id) => typesOf(c, id).includes('Creature')).length;
      return { met: n >= need, label: `Win${when(c, line)}, ${need} or more creature cards in graveyard`, body: `${who(c).has} ${n}${n >= need ? '' : `, needs ${need}`}` };
    },
  },
  // Mechanized Production
  {
    re: new RegExp(`if you control ${N} or more artifacts with the same name as one another, you win the game`, 'i'),
    read: (c, m, line) => {
      const need = num(m[1]!);
      if (need === undefined) return undefined;
      const counts = new Map<string, number>();
      for (const id of yours(c)) if (typesOf(c, id).includes('Artifact')) counts.set(nameOf(c, id) ?? '', (counts.get(nameOf(c, id) ?? '') ?? 0) + 1);
      const n = Math.max(0, ...counts.values());
      return { met: n >= need, label: `Win${when(c, line)}, ${need} or more artifacts of one name`, body: `${who(c).has} ${n}${n >= need ? '' : `, needs ${need}`}` };
    },
  },
  // Epic Struggle, Hellkite Tyrant, Revel in Riches, Biovisionary ("named ~"), Liliana's Contract and Maze's End ("with different names")
  {
    re: new RegExp(`if you control ${N} or more ([A-Za-z]+?)s?( named [^,]+| with different names)?, you win the game`, 'i'),
    read: (c, m, line) => {
      const need = num(m[1]!);
      if (need === undefined) return undefined;
      const word = m[2]!;
      const type = word[0]!.toUpperCase() + word.slice(1);
      const named = m[3]?.startsWith(' named ') ? m[3].slice(7).trim() : undefined;
      const ids = yours(c).filter((id) => (named !== undefined ? nameOf(c, id) === named : typesOf(c, id).includes(type)));
      const n = m[3] === ' with different names' ? new Set(ids.map((id) => nameOf(c, id))).size : ids.length;
      return { met: n >= need, label: `Win${when(c, line)}, ${need} or more ${word}s${m[3] ?? ''}`, body: `${who(c).has} ${n}${n >= need ? '' : `, needs ${need}`}` };
    },
  },
  // Laboratory Maniac, Jace, Wielder of Mysteries (CR 121.4: drawing from an empty library)
  {
    re: /If you would draw a card while your library has no cards in it, you win the game instead/i,
    read: (c) => {
      const n = library(c);
      return { met: n === 0, label: 'Win on a draw from an empty library', body: `${plural(n, 'card')} in ${who(c).poss} library` };
    },
  },
  // Coalition Victory
  {
    re: /You win the game if you control a land of each basic land type and a creature of each color/i,
    read: (c) => {
      const lands = new Set(yours(c).flatMap((id) => typesOf(c, id).filter((t) => BASIC_TYPES.includes(t)))).size;
      const colors = new Set(yours(c).filter((id) => typesOf(c, id).includes('Creature')).flatMap((id) => (chars(c, id)?.colors as string[] | undefined) ?? [])).size;
      return { met: lands === 5 && colors === 5, label: 'Win, every basic land type and a creature of each color', body: `${who(c).has} ${lands} of 5 land types, ${colors} of 5 colors` };
    },
  },
  // Thassa's Oracle: devotion when it enters, its own mana symbols included, against the library's size (CR 700.5)
  {
    re: /where X is your devotion to (white|blue|black|red|green)\b.*If X is greater than or equal to the number of cards in your library, you win the game/is,
    read: (c, m) => {
      const color = COLOR_WORDS[m[1]!.toLowerCase()]!;
      let d = 0;
      const ids = yours(c);
      if (c.o.zone !== 'battlefield') ids.push(c.o.id);
      for (const id of ids) {
        for (const s of chars(c, id)?.manaCost ?? []) {
          const sym = s as { color?: Color; colors?: Color[] };
          if (sym.color === color || sym.colors?.includes(color)) d++;
        }
      }
      const n = library(c);
      if (c.o.zone === 'battlefield') return undefined;
      return { met: d >= n, label: `Win as it enters, devotion to ${m[1]!.toLowerCase()} at least the library`, body: `devotion ${d} with it, ${plural(n, 'card')} in ${who(c).poss} library` };
    },
  },
  // Approach of the Second Sun: the casts of it this game from the public history (CR 601.2)
  {
    re: /you've cast another spell named ([^,]+) this game, you win the game/i,
    read: (c, m) => {
      if (c.o.zone !== 'hand') return undefined;
      const name = m[1]!.trim();
      const n = (c.view.history ?? []).filter((e) => e.ev === 'cast' && e.actor === c.you && !e.hidden && e.facts['name'] === name).length;
      return { met: n > 0, label: `Win if cast from hand after another ${name}`, body: n > 0 ? `${who(c).subj} cast it ${n === 1 ? 'once' : `${n} times`} this game` : 'none cast yet this game' };
    },
  },
  // Jace's -8, Doctor Doom, Fblthp: "then if your library has no cards in it, you win the game"
  {
    re: /if your library has no cards in it, you win the game/i,
    read: (c) => {
      const n = library(c);
      return { met: n === 0, label: 'Win if the library is empty then', body: `${plural(n, 'card')} in ${who(c).poss} library` };
    },
  },
];

/** The "you win the game" conditions of a permanent or of a card in hand, each with how close it is now. */
export function winMarkers(view: GameView, o: GameObject): Marker[] {
  if ((o.zone !== 'battlefield' && o.zone !== 'hand') || view.result) return [];
  const def = defOf(view, o);
  if (!def) return [];
  const text = def.faces[shownFace(def, o)]?.oracleText ?? '';
  if (!/win the game/i.test(text)) return [];
  const c: Ctx = { view, o, you: o.zone === 'battlefield' ? o.controller : o.owner };
  const out: Marker[] = [];
  for (const rule of RULES) {
    const m = rule.re.exec(text);
    // a condition quoted for an emblem or a granted ability (Ersta's -8) is not this card's own
    if (!m || (text.slice(0, m.index).match(/["“”]/g)?.length ?? 0) % 2 === 1) continue;
    const line = text.split('\n').find((l) => l.includes(m[0].split('\n')[0]!)) ?? '';
    let h: Hint | undefined;
    try {
      h = rule.read(c, m, line);
    } catch {
      continue;
    }
    if (!h) continue;
    out.push({ key: `win:${out.length}`, kind: 'layout', icon: h.met ? '✓' : '✗', text: `${h.label}: ${h.met ? 'met' : 'not met'} (${h.body})`, rule: 'A card that says "you win the game"; a "can\'t win" effect still stops it' });
  }
  // Jace, Wielder of Mysteries: its draw line already says the library count, so its -8 line adds nothing
  return out.filter((x, _i, all) => !(x.text.startsWith('Win if the library is empty') && all.some((y) => y.text.startsWith('Win on a draw from an empty library'))));
}
