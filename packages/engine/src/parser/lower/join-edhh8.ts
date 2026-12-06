/**
 * edh-h-8 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-h-8.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // Deicide (CR 608.2c, 400.7): the exile, the question about the card in exile and the shuffle (eff.edhh8.exile.ifExiledCardIsGod.searchSameName.exile)
  [/^exile [^.]+ \.$/, /^if the exiled card is a god card , search its controller ?'s graveyard , hand , and library for any number of cards with the same name as that card and exile them \.$/, /^then that player shuffles \.$/],
  // Stomping Slabs (CR 701.20a, 608.2c): the reveal with its put on the bottom, and the question about what was revealed (eff.edhh8.revealTop.bottom.ifNamedSelfRevealed.damage)
  [/^reveal the top \S+ cards of your library , then put those cards on the bottom of your library in any order \.$/, /^if a card named [^.,]+ was revealed this way , ~ deals [^.]+ \.$/],
];

/**
 * Stomping Slabs (CR 201.2, 201.5): "a card named <the card's own name> was revealed this way": the front end leaves a name after "named" as it is; here it is the name of the card
 * that prints the sentence, so the token that spells exactly that name becomes "~" (the name "~" stands for). Any other name is left alone (no template reads it).
 */
function ownNameAsSelf(tokens: Tok[], faceName: string | undefined): Tok[] {
  const at = tokens.findIndex((t, k) => t.norm === 'named' && tokens[k - 1]?.norm === 'card');
  const was = tokens.findIndex((t, k) => k > at && t.norm === 'was');
  if (at < 0 || was < 0 || faceName === undefined) return tokens;
  const run = tokens.slice(at + 1, was);
  if (run.length === 0 || run.some((t) => t.kind !== 'WORD') || run.map((t) => t.text).join(' ') !== faceName) return tokens;
  return [...tokens.slice(0, at + 1), { kind: 'SELF', text: '~', norm: '~', start: run[0]!.start, end: run[run.length - 1]!.end }, ...tokens.slice(was)];
}

export function joinEdhH8<P extends { tokens: Tok[] }>(pieces: readonly P[], faceName?: string): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const shape = RUNS.find((r) => { const run = pieces.slice(i, i + r.length); return run.length === r.length && run.every((p, k) => r[k]!.test(norms(p.tokens))); });
    if (shape !== undefined) {
      out.push({ ...pieces[i]!, tokens: ownNameAsSelf(pieces.slice(i, i + shape.length).flatMap((p) => p.tokens), faceName) });
      i += shape.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
