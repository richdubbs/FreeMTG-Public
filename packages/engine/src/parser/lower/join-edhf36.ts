/**
 * edh-f-36 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-f-36.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // Smelting Vat (CR 701.20a, 202.3): the reveal and the split (eff.edhf36.revealTop.upToTwoNoncreatureArtifacts.totalManaValueOfSacrificed.restBottom)
  [/(^|, |: )reveal the top [a-z0-9]+ cards of your library \.$/, /^put up to two noncreature artifact cards with total mana value less than or equal to the sacrificed artifact 's mana value from among them onto the battlefield and the rest on the bottom of your library in a random order \.$/],
  // Arbiter of the Ideal (CR 701.20a, 122.1, 205.1b): the reveal, the option and the added type (eff.edhf36.revealTop.mayPutPermanentWithCounter.isEnchantmentToo)
  [/(^|, |: )reveal the top card of your library \.$/, /^if it's an artifact , creature , or land card , you may put it onto the battlefield with an? [a-z0-9+/-]+ counter on it \.$/, /^that permanent is an enchantment in addition to its other types \.$/],
  // Reweave (CR 701.21a, 608.2c, 701.20a): the sacrifice and what its controller then does (eff.edhf36.targetControllerSacrifices.revealUntilSharedCardType.battlefield.shuffle)
  [/(^|, |: )target permanent 's controller sacrifices it \.$/, /^if the player does , they reveal cards from the top of their library until they reveal a permanent card that shares a card type with the sacrificed permanent , put that card onto the battlefield , then shuffle \.$/],
  // Collision of Realms (CR 701.24a, 701.20a): the shuffle and the reveal (eff.edhf36.eachPlayer.shufflesCreaturesOwned.revealsUntilCreature.battlefield.restBottom)
  [/(^|, |: )each player shuffles all creatures they own into their library \.$/, /^each player who shuffled a nontoken creature into their library this way reveals cards from the top of their library until they reveal a creature card , then puts that card onto the battlefield and the rest on the bottom of their library in a random order \.$/],
  // Indomitable Creativity (CR 701.8a, 608.2c, 701.20a): the destruction, the reveals and the return (eff.edhf36.destroyXTargets.controllersRevealUntilArtifactOrCreature.exile.battlefield.shuffle)
  [/(^|, |: )destroy x target artifacts and\/or creatures \.$/, /^for each permanent destroyed this way , its controller reveals cards from the top of their library until an artifact or creature card is revealed and exiles that card \.$/, /^those players put the exiled cards onto the battlefield , then shuffle \.$/],
];

export function joinEdhF36<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
