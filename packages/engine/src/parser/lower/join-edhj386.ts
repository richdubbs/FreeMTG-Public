/**
 * edh-j-386 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-j-386.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // Vault 112: Sadistic Simulation (CR 107.14, 118.12, 608.2d): the payment, what follows if energy was paid, and the free play (eff.edhj386.payAnyEnergy.shuffleExileThatMany.playOneFree)
  [/(^|, |: |-- |— )pay any amount of \{e\} \.$/, /^if you paid one or more \{e\} this way , shuffle your library , then exile that many cards from the top \.$/, /^you may play one of those cards without paying its mana cost \.$/],
  // Ogre Battlecaster (CR 601.2f, 118.8, 614.1a): the cast with its extra cost, the exile instead and the pump when it is cast (eff.edhj386.mayCast.obj.byPayingMana.inAddition.exileInstead.pumpByManaValue)
  [/(^|, |: )you may cast .* by paying .+ in addition to its other costs \.$/, /^if that spell would be put into a graveyard , exile it instead \.$/, /^when you cast that spell , (~|this creature) gets \+x\/\+0 until end of turn , where x is that spell 's mana value \.$/],
];

export function joinEdhJ386<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const shape = RUNS.find((r) => { if (/^(if|unless|otherwise) /.test(norms(pieces[i]!.tokens))) return false; const run = pieces.slice(i, i + r.length); return run.length === r.length && run.every((p, k) => r[k]!.test(norms(p.tokens))); });
    if (shape !== undefined) {
      out.push({ ...pieces[i]!, tokens: pieces.slice(i, i + shape.length).flatMap((p) => p.tokens) });
      i += shape.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
