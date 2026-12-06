/**
 * edh-j-501 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-j-501.json.
 *
 * `joinEdhJ501PutExiledIfYouDo` (CR 607.2a, 608.2c, 400.3; Foreboding Steamboat): "Put a card exiled with it into its owner's graveyard. If you do, investigate.": the "you do" is the move of
 * the sentence before, so the two sentences are joined and one template reads them (eff.edhj501.linked.putGraveyard.ifYouDo).
 *
 * `joinEdhJ501ChooseExileThem` (CR 101.4, 610.3, 608.2d; Foreboding Steamboat): "Each player chooses two nontoken, non-Vehicle creatures they control. Exile them until ~ leaves the battlefield.": "them" is
 * what each player chose, so the two sentences are joined and one template reads them (eff.edhj501.eachPlayer.chooses.exileThemUntilSelfLeaves).
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUN: readonly RegExp[] = [
  /(^|: )put a card exiled with (it|~) into its owner 's graveyard \.$/,
  /^if you do , .+ \.$/,
];

export function joinEdhJ501PutExiledIfYouDo<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const run = pieces.slice(i, i + RUN.length);
    if (run.length === RUN.length && run.every((x, k) => RUN[k]!.test(norms(x.tokens)))) {
      out.push({ ...pieces[i]!, tokens: run.flatMap((x) => x.tokens) });
      i += RUN.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}

const CHOOSE_RUN: readonly RegExp[] = [
  /(^|: )each player chooses .+ they control \.$/,
  /^exile them until ~ leaves the battlefield \.$/,
];

export function joinEdhJ501ChooseExileThem<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const run = pieces.slice(i, i + CHOOSE_RUN.length);
    if (run.length === CHOOSE_RUN.length && run.every((x, k) => CHOOSE_RUN[k]!.test(norms(x.tokens)))) {
      out.push({ ...pieces[i]!, tokens: run.flatMap((x) => x.tokens) });
      i += CHOOSE_RUN.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
