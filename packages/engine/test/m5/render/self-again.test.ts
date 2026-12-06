/**
 * H6 (CR 608.2c, 201.5, 115.1): "it" / "its" names the object itself again only when no other singular object has been named. With a target
 * named in between, the object itself is written "~" (Oracle: "this creature"), so a model that points a later reference at the object itself
 * cannot pass as the text "..., then destroy it".
 */
import { describe, it } from 'vitest';
import type { EffectStep, EventPattern } from '../../../src/types/ability';
import { accepts, objTarget, rejects, self, spell, t, trig } from './build';

const enters: EventPattern = { ev: 'zoneChange', subject: { self: true }, to: 'battlefield' } as EventPattern;
const pump = (what: unknown): EffectStep => ({ op: 'effect', effects: [{ s: 'continuous', affects: what, mods: [{ layer: '7c', power: 1, toughness: 1 }] }], duration: { d: 'endOfTurn' } } as EffectStep);
const destroy = (what: unknown): EffectStep => ({ op: 'destroy', what } as EffectStep);
const CTX = { selfNames: ['Test Card'], selfTypes: ['Creature'] };

describe('H6: a repeated reference to the object itself beside a named target', () => {
  const text = 'When Test Card enters, target creature gets +1/+1 until end of turn. Destroy it.';
  it('"it" is the target, never the object itself', () => {
    accepts(trig([enters], [pump(t('a')), destroy(t('a'))], {}, [objTarget('a')]), text, CTX);
    rejects(trig([enters], [pump(t('a')), destroy(self)], {}, [objTarget('a')]), text, CTX);
  });
  it('with nothing else named "it" is still the object itself', () => {
    accepts(trig([enters], [pump(self), destroy(self)]), 'When Test Card enters, it gets +1/+1 until end of turn. Destroy it.', CTX);
  });
});
void spell;
