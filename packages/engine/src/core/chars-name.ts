/**
 * The name of an object after the layers, for the log (core/game.ts#nameOf), asked through a reader the characteristics module installs
 * (rules/characteristics.ts): the game core does not import the layer system, which imports most of the engine. Undefined when no reader is installed or
 * nothing can change a name (no layer sources), so the printed name stands.
 */
import type { ObjectId } from '../types/ids';
import type { GameState } from '../types/state';

type NameReader = (s: GameState, id: ObjectId) => string | undefined;
let reader: NameReader | null = null;

export function installCharsNameReader(f: NameReader): void {
  reader = f;
}

export function charsNameOf(s: GameState, id: ObjectId): string | undefined {
  return reader?.(s, id);
}
