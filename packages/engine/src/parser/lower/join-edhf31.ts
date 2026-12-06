/**
 * edh-f-31 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-f-31.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // Glimpse of Tomorrow (CR 701.24a, 701.20a, 608.2c): the shuffle and reveal, and the three moves (eff.edhf31.shufflePermanents.revealThatMany.permanentsThenAuras.restBottom)
  [/(^|, |: )shuffle all permanents you own into your library , then reveal that many cards from the top of your library \.$/, /^put all non-aura permanent cards revealed this way onto the battlefield , then do the same for aura cards , then put the rest on the bottom of your library in a random order \.$/],
  // Slimefoot's Survey (CR 701.23a, 305.6, 701.20e): the search, the look and the split (eff.edhf31.searchBasicLandTypeLands.tapped.lookDomain.upToOneTop.restBottom)
  [/(^|, |: )search your library for up to two land cards that each have a basic land type , put them onto the battlefield tapped , then shuffle \.$/, /^look at the top x cards of your library , where x is the number of basic land types among lands you control \.$/, /^put up to one of them on top of your library and the rest on the bottom of your library in a random order \.$/],
  // Call to the Kindred (CR 701.20e, 608.2d, 205.3m): the optional look and what follows it (eff.edhf31.mayLookTop.mayPutCreatureSharingTypeWithEnchanted.restBottom)
  [/(^|, |: )you may look at the top [a-z0-9]+ cards of your library \.$/, /^if you do , you may put a creature card that shares a creature type with enchanted creature from among them onto the battlefield , then you put the rest of those cards on the bottom of your library in any order \.$/],
  // Juxtapose (CR 701.12a, 202.3): the two exchanges and the rule for ties (eff.edhf31.youAndTargetPlayer.exchangeGreatestManaValue.creaturesThenArtifacts)
  [/(^|, |: )you and target player exchange control of the creature you each control with the greatest mana value \.$/, /^then exchange control of artifacts the same way \.$/, /^if two or more permanents a player controls are tied for greatest , their controller chooses one of them \.$/],
  // Amplifire (CR 701.20a, 613.4b, 608.2h): the reveal, the base power and toughness and the bottom (eff.edhf31.revealUntilCreature.baseTwiceItsPowerToughness.untilYourNextTurn.revealedBottom)
  [/(^|, |: )reveal cards from the top of your library until you reveal a creature card \.$/, /^until your next turn , ~ 's base power becomes twice that card 's power and its base toughness becomes twice that card 's toughness \.$/, /^put the revealed cards on the bottom of your library in a random order \.$/],
];

export function joinEdhF31<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
