/**
 * edh-h-65 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-h-65.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // Thought Dissector (CR 701.20a, 608.2c): the capped reveal, the artifact card put onto the battlefield and the rest (eff.edhh65.player.revealsUntilArtifactOrX.putIt.sacrifice.restGraveyard)
  [/(^|, |: )[a-z ]+ reveals cards from the top of their library until an artifact card or x cards are revealed , whichever comes first \.$/, /^if an artifact card is revealed this way , put it onto the battlefield under your control and sacrifice ~ \.$/, /^put the rest of the revealed cards into that player 's graveyard \.$/],
  // Helm of Obedience (CR 701.17a, 608.2c): the mill repeated one card at a time and what happens to a creature card milled (eff.edhh65.player.millsRepeatUntilCreatureOrX.sacrifice.putOne)
  [/(^|, |: )[a-z ]+ mills a card , then repeats this process until a creature card or x cards have been put into their graveyard this way , whichever comes first \.$/, /^if one or more creature cards were put into that graveyard this way , sacrifice ~ and put one of them onto the battlefield under your control \.$/],
];

export function joinEdhH65<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    // a condition in front of the first sentence ("If you control an artifact, ...") would be read over the whole joined run, more than its own sentence (CR 608.2c): never joined then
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
