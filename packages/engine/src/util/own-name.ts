/**
 * An ability's text as a log line or prompt shows it: the card's reference to itself ("~", CR 201.5) written as the card's name.
 * Browser-safe: plain strings only.
 */
export function withOwnName(text: string, name: string | undefined): string {
  return name ? text.replace(/~/g, name) : text;
}

const escapeRe = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * As `withOwnName`, but a "~" inside a quoted ability is the object that ability is given to (a token the ability creates, an emblem), not the card (CR 113.1c, 201.5a): it
 * reads as the words the card's Oracle text (`oracle`) has there ("this token"), or "this object" when no Oracle text holds the quote. A quote within the quote
 * ("... token with ' ~ gets +1/+1 ...'", Urza's Saga) is read the same way; the space the compiled text has after an opening quote is not the Oracle's.
 */
export function withOwnNameQuoted(text: string, name: string | undefined, oracle: readonly string[] = []): string {
  if (name === undefined) return text;
  const out = text.replace(/"[^"]*"/g, (quote) => {
    if (!quote.includes('~')) return quote;
    const q = quote.replace(/(["']) +~/g, '$1~');
    const pieces = q.split('~');
    const re = new RegExp(pieces.map(escapeRe).join('([^"]+?)'));
    for (const o of oracle) {
      const m = re.exec(o);
      if (m) return pieces.map((p, i) => (i === 0 ? p : `${m[i]!}${p}`)).join('');
    }
    return q.replace(/~/g, 'this object');
  });
  return out.replace(/~/g, name);
}

/**
 * A message written to the player who acts ("You can't pay 3WW with the mana you can produce.") as a log line about that player, which every player reads:
 * "you" becomes "they" (one word that fits every player and needs no change of verb), "your" "their".
 */
export function aboutThem(message: string): string {
  const swap: Record<string, string> = { you: 'they', your: 'their', yours: 'theirs', yourself: 'themselves', "you're": "they're", "you've": "they've", "you'll": "they'll", "you'd": "they'd" };
  return message.replace(/\b(you(?:r|rs|rself|'re|'ve|'ll|'d)?)\b/gi, (w) => {
    const to = swap[w.toLowerCase()];
    if (to === undefined) return w;
    return w[0] === w[0]!.toUpperCase() ? to[0]!.toUpperCase() + to.slice(1) : to;
  });
}
