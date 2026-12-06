/**
 * edh-f-41 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-f-41.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // Hans Eriksson (CR 701.20a, 508.4, 603.12): the reveal, the two outcomes and the fight (eff.edhf41.revealTop.creatureEntersAttacking.elseHand.thenFightsSelf)
  [/(^|, |: )reveal the top card of your library \.$/, /^if it's a creature card , put it onto the battlefield tapped and attacking defending player or a planeswalker they control \.$/, /^otherwise , put that card into your hand \.$/, /^when you put a creature card onto the battlefield this way , it fights ~ \.$/],
  // Next of Kin (CR 608.2d, 603.7): the option and the delayed return (eff.edhf41.mayPutLesserCreature.handOrCommandZone.returnAttachedNextEndStep)
  [/(^|, |: )you may put a creature card you own with lesser mana value from your hand or from the command zone onto the battlefield \.$/, /^if you do , return ~ to the battlefield attached to that creature at the beginning of the next end step \.$/],
];

export function joinEdhF41<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    // a condition in front of the first sentence ("If you control an artifact, ...") would be read over the whole joined run, more than its own sentence (CR 608.2c): never joined then (review)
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
