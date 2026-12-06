/**
 * How the log names a token before the word "token". Pure string functions (the engine layers may not import render/, whose `article` this follows).
 */

/** "Goblin Token" (CR 111.4: subtypes plus "Token") is "Goblin"; each face of a double-faced token too ("Incubator // Phyrexian"). */
export const tokenKindName = (name: string): string => name.replace(/ Token(?= \/\/|$)/g, '');

/** "a" or "an" for the phrase that follows, by the sound of its first word (the rule of render/text.ts `article`). */
export function article(phrase: string): 'a' | 'an' {
  const w = phrase.trim().replace(/^[^A-Za-z0-9]+/, '');
  if (/^(?:uni|use|usu|uti|uro|ura|eu|one|once)/i.test(w)) return 'a';
  if (/^(?:hour|honest|honor|heir)/i.test(w)) return 'an';
  if (/^[aeiou]/i.test(w)) return 'an';
  if (/^(?:x|[fhlmnrs])(?![a-z])/i.test(w)) return 'an';
  if (/^\d/.test(w)) return /^(?:8|11|18)/.test(w) ? 'an' : 'a';
  return 'a';
}

export const withArticle = (phrase: string): string => `${article(phrase)} ${phrase}`;
