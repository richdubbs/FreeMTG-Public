/** edh-e-155 (CR 702.22c): the quality check of "bands with other [quality]", judged for the creature's own controller (rules/combat-rules.ts takes it as a parameter). */
import { matchesFilter } from '../rules/filter';
import { filterCtxOutside } from '../rules/filter-env';
import type { QualityCheck } from '../rules/combat-rules';

export const bandQuality: QualityCheck = (s, o, f) => matchesFilter(s, o, f, filterCtxOutside(s, { controller: o.controller, sourceId: o.id }));
