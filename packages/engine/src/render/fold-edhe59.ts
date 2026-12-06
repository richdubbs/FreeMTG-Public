/**
 * edh-e-59 (Commander group E, round edh-e-59): the folds of its templates (parser/templates/zz-cloud/edh-e-59.json), called from render/fold.ts#foldAt.
 *
 * `chooseCreatureTypeThenUntapAll` (CR 205.3m, 608.2c, 701.26b; Riptide Chronologist, eff.edhe59.untap.all.typeOfYourChoice): the choice of a creature type and the untapping of every
 * creature of that type, said in one sentence, "Untap all creatures of the creature type of your choice." Both readings are the two steps (the choice first, family
 * choose-type-untap-all): "Choose a creature type. Untap all creatures of that type." Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { alt } from './text';

function chooseCreatureTypeThenUntapAll(list: EffectStep[], i: number): Folded | null {
  const a = list[i];
  const b = list[i + 1];
  if (a?.op !== 'chooseValue' || b?.op !== 'untap') return null;
  if (a.guard !== undefined || b.guard !== undefined || a.what !== 'creatureType' || JSON.stringify(a.who) !== '{"ref":"you"}' || a.link !== 'chosenCreatureType' || a.as !== 'chosenCreatureType') return null;
  if (JSON.stringify(b.what) !== '{"ref":"each","filter":{"types":["Creature"],"chosen":{"link":"chosenCreatureType","quality":"creatureType"}}}') return null;
  if (Object.keys(b).some((k) => !['op', 'what'].includes(k))) return null;
  const text = alt('choose a creature type. untap all creatures of the chosen type', 'untap all creatures of the creature type of your choice');
  return { clauses: [plain(text, { standalone: true })], consumed: 2 };
}

/** The folds of edh-e-59 (render/fold.ts#foldAt). */
export function foldEdhE59(list: EffectStep[], i: number): Folded | null {
  return chooseCreatureTypeThenUntapAll(list, i);
}
