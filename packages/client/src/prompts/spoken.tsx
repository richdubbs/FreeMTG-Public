/**
 * Text with mana and other card symbols as a screen reader says it: "{1}{W}" is read as "1 generic mana, one white mana" and "{T}" as "tap", not as
 * braces and letters. `Spoken` shows the text as it was written and gives screen readers the spoken form instead.
 */
import { splitSymbols } from '../cards/mana';

/** The text with each symbol by its spoken name; symbols next to each other are joined by commas. */
export function spokenSymbols(text: string): string {
  let out = '';
  let lastGlyph = false;
  for (const p of splitSymbols(text)) {
    if (p.kind === 'text') {
      out += p.text;
      lastGlyph = false;
    } else {
      out += (lastGlyph ? ', ' : '') + p.glyph.name;
      lastGlyph = true;
    }
  }
  return out;
}

/** The text as written on screen, and its spoken form for screen readers when it has symbols. */
export function Spoken({ text }: { text: string }) {
  const said = spokenSymbols(text);
  if (said === text) return <>{text}</>;
  return (
    <>
      <span aria-hidden="true">{text}</span>
      <span className="sr-only">{said}</span>
    </>
  );
}
