/**
 * edh-j-40 sentence joins (parser/lower/ability.ts#sequence): sentences that only read together, joined so one template reads them.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');

/**
 * CR 601.2c, 601.7a, 705.1, 608.2c (Mogg Assassin): "You choose target creature an opponent controls, and that opponent chooses target creature. Flip a coin. If you win the flip, destroy
 * the creature you chose. If you lose the flip, destroy the creature your opponent chose." is one instruction: the later sentences name the two targets the first one announced, so the four
 * sentences are joined and one template reads them (eff.edhj40.chooseTwoCreatures.coinFlipDestroy). Any other sentences are left as they are.
 */
export function joinEdhJ40CoinFlipChoices<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const want = [
    'you choose target creature an opponent controls , and that opponent chooses target creature .',
    'flip a coin .',
    'if you win the flip , destroy the creature you chose .',
    'if you lose the flip , destroy the creature your opponent chose .',
  ];
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    if (i + 3 < pieces.length && want.every((w, k) => norms(pieces[i + k]!.tokens) === w || (k === 1 && norms(pieces[i + k]!.tokens) === 'flip one coin .'))) {
      out.push({ ...p, tokens: [0, 1, 2, 3].flatMap((k) => pieces[i + k]!.tokens) });
      i += 3;
      continue;
    }
    out.push(p);
  }
  return out;
}
