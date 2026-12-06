/**
 * edh-h-45 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-h-45.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // Nebuchadnezzar (CR 701.20a, 608.2c): the random reveal and the discard of the named cards among them (eff.edhh45.player.revealsNAtRandom.discardsNamedRevealed)
  [/(^|, |: |\. )[a-z ]+ reveals [a-z0-9]+ cards at random from their hand \.$/, /^then that player discards all cards with that name revealed this way \.$/],
];

export function joinEdhH45<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    // a condition in front of the first sentence ("If you control an artifact, ...") would be read over the whole joined run, more than its own sentence (CR 608.2c): never joined then
    // "that name" is the name an instruction right before chose ("Choose a card name."): without it the run is not joined (nothing would name the cards to discard)
    if (i === 0 || !/(^|, |: )choose a card name \.$/.test(norms(pieces[i - 1]!.tokens))) { out.push(pieces[i]!); continue; }
    const shape = RUNS.find((r) => { if (/^(if|unless|otherwise) /.test(norms(pieces[i]!.tokens))) return false; const run = pieces.slice(i, i + r.length); return run.length === r.length && run.every((p, k) => r[k]!.test(norms(p.tokens))) && !norms(run[0]!.tokens).slice(0, -2).includes(' . '); });
    if (shape !== undefined) {
      out.push({ ...pieces[i]!, tokens: pieces.slice(i, i + shape.length).flatMap((p) => p.tokens) });
      i += shape.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
