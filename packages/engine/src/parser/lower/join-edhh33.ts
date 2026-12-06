/**
 * edh-h-33 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-h-33.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // Kaya, Ghost Assassin (CR 701.13, 614.1, 608.2c, 603.7): the exile of this permanent or of up to one target creature, and the return of that card (eff.edhh33.exile.selfOrUpToOneTargetCreature.returnNextUpkeep)
  [/(^|: )exile ~ or up to one target creature \.$/, /^return that card to the battlefield under its owner 's control at the beginning of your next upkeep \.$/],
  // Love on the Battlefield (CR 508.1, 603.7, 510.2): the grant and draw of the attack trigger and the delayed trigger of its second sentence (eff.edhh33.attackers.firstStrikeDrawThenCounterOnCombatDamage)
  [/^those creatures gain first strike until end of turn , then draw a card \.$/, /^whenever either of those creatures deals combat damage to a player this combat , put a \+1\/\+1 counter on it \.$/],
  // Living Laser (CR 707.10, 111.1, 508.4, 603.7): the copies for each card discarded, how they enter and their exile (eff.edhh33.copy.forEachDiscarded.tappedAttacking.exileNextEnd)
  [/^for each card you've discarded this turn , create a token that's a copy of ~ , except the token isn't legendary \.$/, /^the tokens enter tapped and attacking \.$/, /^exile the tokens at the beginning of the next end step \.$/],
];

export function joinEdhH33<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    // a condition in front of the first sentence would be read over the whole joined run, more than its own sentence (CR 608.2c): never joined then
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
