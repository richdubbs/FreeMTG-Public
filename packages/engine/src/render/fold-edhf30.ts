/**
 * edh-f-30 (Commander group F, round edh-f-30): the folds of its templates (parser/templates/zz-cloud/edh-f-30.json), called from render/fold.ts#foldAt.
 *
 * `returnUnderTheirControl` (CR 110.2, 404.1; Jailbreak, eff.edhf30.return.bf.underTheirControl; family owners-control-their-control): "Return target permanent card in an opponent's
 * graveyard to the battlefield under their control.": a card in an opponent's graveyard enters under its owner's control (the graveyard's player is its owner, CR 404.1), so
 * "under their control" is one more wording of "under its owner's control" there, and only there (as render/fold-edhd85.ts says it for the return with a counter).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import { alt } from './text';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const OWNERS = " under its owner's control";
let insideGeneric = false;

function returnUnderTheirControl(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const m = list[i];
  if (insideGeneric || m?.op !== 'move' || m.what.ref !== 'target' || Object.keys(m).some((k) => !['op', 'what', 'to', 'as'].includes(k))) return null;
  if (m.to.zone !== 'battlefield' || m.to.controller !== 'owner' || Object.keys(m.to).length !== 2) return null;
  const spec = st.specs.get(m.what.id) as { max?: number; filter?: { zone?: unknown; owner?: unknown } } | undefined;
  if (spec?.max !== 1 || spec.filter?.zone !== 'graveyard' || spec.filter.owner !== 'opponent') return null; // only ONE card in an opponent's graveyard: "their" is its owner (CR 404.1)
  // the step's own renderer says it (and records what it records about the moved object); only the words of the controller get the second wording
  let text: string;
  insideGeneric = true;
  try { text = K.steps([m], st); } finally { insideGeneric = false; }
  if (text.split(OWNERS).length !== 2) return { clauses: [plain(text)], consumed: 1 };
  return { clauses: [plain(text.replace(OWNERS, ` under ${alt("its owner's control", 'their control')}`))], consumed: 1 };
}

/** The folds of edh-f-30 (render/fold.ts#foldAt). */
export function foldEdhF30(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return returnUnderTheirControl(list, i, st);
}
