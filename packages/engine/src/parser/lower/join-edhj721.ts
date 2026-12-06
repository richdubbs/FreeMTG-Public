/**
 * edh-j-721 sentence join (parser/lower/ability.ts#buildProgram). Joins the one exact run of four sentences that is one instruction, read by the template of
 * zz-cloud/edh-j-721.json (Takklemaggot: the dead creature's controller chooses a creature the Aura could enchant, and the Aura returns attached to it or as a non-Aura enchantment);
 * any other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => (x.kind === 'SELF' ? '~' : x.norm)).join(' ');
const RUN: readonly RegExp[] = [
  /(^|, )[^.]+ chooses a creature that ~ could enchant \.$/,
  /^if the player does , return ~ to the battlefield under your control attached to that creature \.$/,
  /^if they don't , return ~ to the battlefield under your control as a non-aura enchantment \.$/,
  /^it loses "[^"]*" and gains "[^"]*"$/,
];

export function joinEdhJ721<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const run = pieces.slice(i, i + RUN.length);
    if (run.length === RUN.length && run.every((p, k) => RUN[k]!.test(norms(p.tokens)))) {
      out.push({ ...pieces[i]!, tokens: run.flatMap((p) => p.tokens) });
      i += RUN.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
