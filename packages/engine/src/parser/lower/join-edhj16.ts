/**
 * edh-j-16 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-j-16.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // Risky Move (CR 608.2d, 705.2, 613.1b, 108.4): the creature and the opponent, the coin and the control (eff.edhj16.chooseCreatureAndOpponent.flipLose.opponentGainsControl)
  [/(^|, |: )choose a creature you control and an opponent \.$/, /^flip a coin \.$/, /^if you lose the flip , that opponent gains control of that creature \.$/],
  // Liege of the Tangle (CR 608.2c, 611.2b, 122.1, 613.1d): the lands, the counters, the lasting creature and the lands that stay lands (eff.edhj16.chooseLands.awakeningCounters.becomeCreaturesWhileCounter);
  // the first sentence is read in the order "put an awakening counter on <the lands>" (its "each of them" names the lands the sentence chose, which no pattern can bind inside one sentence)
  [/(^|, |: )you may choose any number of target lands you control and put an awakening counter on each of them \.$/, /^each of those lands is an 8\/8 green elemental creature for as long as it has an awakening counter on it \.$/, /^they're still lands \.$/],
];

/** "[trigger,] you may choose X and put an awakening counter on each of them." as "[trigger,] put an awakening counter on X." (the tokens keep their ranges). */
function awakeningFirst(t: Tok[]): Tok[] {
  const choose = t.findIndex((x, k) => x.norm === 'choose' && t[k - 1]?.norm === 'may' && t[k - 2]?.norm === 'you');
  const and = t.length - 10; // "and put an awakening counter on each of them ." is the last ten tokens
  // the first moved token starts where "you may choose" started, so the unit's range still covers the whole sentence (the ledger claims the range from its first and last token)
  const moved = t.slice(and + 1, and + 6);
  const lead = t[choose - 2]!;
  const r = (x: Tok): [number, number] | undefined => (x as unknown as { range?: [number, number] }).range;
  const m0 = moved[0]!;
  moved[0] = r(lead) !== undefined ? ({ ...m0, range: [r(lead)![0], r(m0)![1]] } as unknown as Tok) : { ...m0, start: lead.start };
  return [...t.slice(0, choose - 2), ...moved, ...t.slice(choose + 1, and), t[t.length - 1]!];
}

export function joinEdhJ16<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    // a condition in front of the first sentence would be read over the whole joined run, more than its own sentence (CR 608.2c): never joined then
    const shape = RUNS.find((r) => { if (/^(if|unless|otherwise) /.test(norms(pieces[i]!.tokens))) return false; const run = pieces.slice(i, i + r.length); return run.length === r.length && run.every((p, k) => r[k]!.test(norms(p.tokens))) && !norms(run[0]!.tokens).slice(0, -2).includes(' . '); });
    if (shape !== undefined) {
      const run = pieces.slice(i, i + shape.length).map((p) => p.tokens);
      if (shape === RUNS[1]) run[0] = awakeningFirst(run[0]!);
      out.push({ ...pieces[i]!, tokens: run.flat() });
      i += shape.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
