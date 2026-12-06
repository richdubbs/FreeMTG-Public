/** Number words and Roman numerals, pure functions shared by the renderer and the game's log lines. */

export const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

/** "two" for counted things (Oracle writes small counts as words), digits above twenty. */
export function numWord(n: number): string {
  return Number.isInteger(n) && n >= 0 && n <= 20 ? NUMBER_WORDS[n]! : String(n);
}

export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
export const roman = (n: number): string => ROMAN[n] ?? String(n);
