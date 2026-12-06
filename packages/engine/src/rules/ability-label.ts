/** The words of an ability in a menu label or a log line: its text with the card's name for "~" and the name of the object that grants it. */
import type { GameState } from '../types/state';
import { charsOfObject } from './characteristics';
import { withOwnNameQuoted } from '../util/own-name';

/** The Oracle texts of the card an object is (for the words of its quoted abilities). */
export const oracleTextsOf = (s: GameState, defId: string): string[] => s.defs[defId]?.faces.map((f) => f.oracleText) ?? [];

/**
 * An ability's menu label: the card's name, then the ability's text with the card's reference to itself ("~", CR 201.5) written as its name, and, in an
 * ability another object grants, that object's name for the mark that stands where its name was (the "¤" the parser writes after spaces as long as the
 * name, parser/front/selfref.ts), when the granting object is known.
 */
export function abilityLabel(name: string, text: string, grantor?: string, oracle: readonly string[] = []): string {
  // a "~" inside a quoted ability is that ability's own object ("this token", CR 113.1c), as the card's Oracle text words it
  let t = name ? withOwnNameQuoted(text, name, oracle) : text;
  if (grantor) t = t.replace(/ *¤/g, (m) => `${m.startsWith(' ') ? ' ' : ''}${grantor}`);
  // the parser's normalized text writes an em dash as "--" (parser/front/text.ts); a label shows the dash the card prints ("Cycling—Pay 2 life.")
  t = t.replace(/--/g, '—');
  // a loyalty ability granted in quotes is written with its cost in brackets ("[0]: Proliferate", Ichormoon Gauntlet): shown as a printed one is ("0: Proliferate")
  t = t.replace(/^\[\s*([+−-]?\s*(?:\d+|X))\s*\]\s*:/, (_m, cost: string) => `${cost.replace(/\s+/g, '')}:`);
  return `${name}: ${t}`;
}

/** The name of the object that grants an ability, from the reference the layer system fixed in its definition (statics/mods.ts#withGrantor). */
export function grantorName(s: GameState, def: unknown): string | undefined {
  if (!(def as { text?: string }).text?.includes('¤')) return undefined;
  const find = (v: unknown): string | undefined => {
    if (Array.isArray(v)) { for (const x of v) { const r = find(x); if (r) return r; } return undefined; }
    if (v === null || typeof v !== 'object') return undefined;
    const o = v as Record<string, unknown>;
    if (o['ref'] === 'fixed' && o['source'] === true && Array.isArray(o['objects'])) {
      const id = (o['objects'][0] as { id?: string } | undefined)?.id;
      const g = id !== undefined && Object.hasOwn(s.objects, id) ? s.objects[id] : undefined;
      if (g) return g.faceDown ? undefined : charsOfObject(s, g).name || undefined;
    }
    for (const x of Object.values(o)) { const r = find(x); if (r) return r; }
    return undefined;
  };
  return find(def);
}
