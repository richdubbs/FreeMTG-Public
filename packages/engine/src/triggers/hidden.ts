/**
 * CR 701.9c: a discarded card put into a hidden zone without being revealed has undefined characteristics. A filter matches such a card only when it reads none of
 * them: who owns or controls it, its zone, that it is a card, which object it is ("discards a card", "another card"); "a land card", "a noncreature, nonland card",
 * "if it has madness" do not.
 */
import type { ObjectFilter } from '../types/ability';

const NOT_CHARACTERISTICS: ReadonlySet<string> = new Set(['zone', 'controller', 'owner', 'isCard', 'self', 'is', 'other']);

export function readsNoCharacteristic(f: ObjectFilter | undefined): boolean {
  return f === undefined || Object.keys(f).every((k) => NOT_CHARACTERISTICS.has(k));
}
