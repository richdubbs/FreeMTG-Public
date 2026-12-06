/**
 * edh-j-672 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-j-672.json; any
 * other sentences stay as they are.
 *
 * `joinEdhJ672` (CR 608.2c, 608.2d, 118.12, 603.7; Arcum's Whistle): "Choose target non-Wall creature the active player has controlled continuously since the beginning of the turn.
 * That player may pay {X}, where X is that creature's mana value. If they don't pay, the creature attacks this turn if able, and at the beginning of the next end step, destroy it if
 * it didn't attack this turn.": "that player" is the active player the first sentence's description names and "the creature" the target, so the three sentences are one template
 * (eff.edhj672.activePlayerCreature.payOrAttack).
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  [/^choose target non-wall creature the active player has controlled continuously since the beginning of the turn \.$/,
    /^that player may pay \{x\} , where x is that creature 's mana value \.$/,
    /^if they don't pay , the creature attacks this turn if able , and at the beginning of the next end step , destroy it if it didn't attack this turn \.$/],
];

export function joinEdhJ672<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const shape = RUNS.find((r) => { const run = pieces.slice(i, i + r.length); return run.length === r.length && run.every((p, k) => r[k]!.test(norms(p.tokens))); });
    if (shape !== undefined) {
      out.push({ ...pieces[i]!, tokens: pieces.slice(i, i + shape.length).flatMap((p) => p.tokens) });
      i += shape.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
