const CR_LIST = String.raw`CR\s+\d[\d.a-z-]*(?:\s*[-–]\s*\d[\d.a-z-]*)?(?:\s*(?:,|;|and)\s*(?:CR\s+)?\d[\d.a-z-]*(?:\s*[-–]\s*\d[\d.a-z-]*)?)*`;

/** Remove Comprehensive Rules citations (`CR 123.4a`, `(CR 701.20a)`, etc.) from player-facing text. */
export function stripRuleCitations(text: string): string {
  let out = text;
  // Whole parenthetical that only contains CR citations (with optional leading words like "see ").
  out = out.replace(new RegExp(String.raw`\s*\(\s*(?:see\s+)?${CR_LIST}\s*\)`, 'g'), '');
  // Trailing ", CR ..." or "; CR ..." inside a parenthetical before ")".
  out = out.replace(new RegExp(String.raw`\s*[,;]\s*${CR_LIST}(?=\s*\))`, 'g'), '');
  // Inline "(CR ...: explanation)" inside parentheses -> "(explanation)".
  out = out.replace(new RegExp(String.raw`\(\s*${CR_LIST}:\s*`, 'g'), '(');
  // Leading "CR ...: rest" or "CR ...; rest" -> capitalized rest (without leading prefix).
  out = out.replace(new RegExp(String.raw`^\s*${CR_LIST}\s*[:;]\s*([a-z])?`), (_, ch?: string) => (ch ? ch.toUpperCase() : ''));
  // Standalone "CR ..." or trailing ", CR ...".
  out = out.replace(new RegExp(String.raw`(?:^|\s*[,;]\s*)${CR_LIST}$`), '');
  // Any remaining inline CR citations.
  out = out.replace(new RegExp(String.raw`\b${CR_LIST}\b`, 'g'), '');
  return out
    .replace(/\(\s*\)/g, '')
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/\(\s+/g, '(')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
