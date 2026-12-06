/**
 * edh-f-12 sentence joins (parser/lower/ability.ts#buildProgram). Each joins sentences that are one instruction only for exactly the shape it names, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
/** Runs of consecutive sentences that are one instruction (each given by its exact normalized words, or a pattern). */
const PAIRS: readonly (readonly (string | RegExp)[])[] = [
  // Infernal Tutor (CR 608.2c, 701.23a): the hellbent sentence replaces both sentences before it (eff.edhf12.revealSearchSameName.hellbentAnyCard)
  ['reveal a card from your hand .', 'search your library for a card with the same name as that card , reveal it , put it into your hand , then shuffle .', 'if you have no cards in hand , instead search your library for a card , put it into your hand , then shuffle .'],
  // Rakdos Augermage (CR 701.20a, 701.9a, 608.2c): "that player" is the opponent whose choice the first sentence names (eff.edhf12.revealDiscardOfTheirChoice.thenTheyOfYours)
  [/^reveal your hand and discard a card of target opponent 's choice \.$/, 'then that player reveals their hand and discards a card of your choice .'],
  // Guard Dogs (CR 608.2c-d, 105.1): "that permanent" is the permanent the first sentence chooses (eff.edhf12.choosePermanent.preventCombatIfSharesColor)
  ['choose a permanent you control .', /^prevent all combat damage target .+ would deal this turn if it shares a color with that permanent \.$/],
  // Game Preserve (CR 701.20a, 608.2c): the condition and "those cards" read the cards the first sentence reveals (eff.edhf12.eachRevealsTop.ifAllCreatures.putOntoBattlefield)
  ['each player reveals the top card of their library .', "if all cards revealed this way are creature cards , put those cards onto the battlefield under their owners' control ."],
];
const is = (t: readonly Tok[], m: string | RegExp): boolean => (typeof m === 'string' ? norms(t) === m : m.test(norms(t)));

export function joinEdhF12<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const run = PAIRS.find((r) => r.every((m, k) => pieces[i + k] !== undefined && is(pieces[i + k]!.tokens, m)));
    if (run !== undefined) {
      out.push({ ...pieces[i]!, tokens: pieces.slice(i, i + run.length).flatMap((x) => x.tokens) });
      i += run.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
