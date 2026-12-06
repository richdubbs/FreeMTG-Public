/**
 * edh-j-507 (Commander replacement worker, K=15; code edhj507): the folds of its templates (parser/templates/zz-cloud/edh-j-507.json), called from render/fold.ts#foldAt. (A fold file never
 * imports a value from fold.ts: fold.ts imports it back, an import cycle.) Each applies only when every part is exactly what the idiom says.
 *
 * `untilEotPumpAnd` (CR 611.2a, 613.4c, 603.7, 106.12, 614.1a; Chaos Moon, eff.edhj507.untilEot.pump.andWhenever and ...andIfMountainTapped.colorless): "Until end of turn, red creatures
 * get +1/+1 and whenever a player taps a Mountain for mana, that player adds an additional {R}." / "... and if a player taps a Mountain for mana, that Mountain produces colorless mana
 * instead of any other type.": a power and toughness change that lasts until end of turn, and a second lasting thing of the same duration (a delayed trigger, or a mana rule) said as
 * one sentence with the one "until end of turn" in front. Only those two steps, in that order, neither with a guard, name or link.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { firstAlt, parseMarked, serializeMarked } from './text';

const EOT = '{"d":"endOfTurn"}';
const UNTIL = 'until end of turn, ';
const TRAIL = ' until end of turn';

/**
 * `createUnlessAnyOpponentHasYouDraw` (CR 608.2d, 101.4, 121.1, 111.1; Research // Development, eff.edhj507.create.unlessAnyOpponentHasYouDraw): "Create a 3/1 red Elemental creature token
 * unless any opponent has you draw a card.": the opponents, one at a time, may have you draw one card (the first who does ends the asking); if none does, you create the token. Only
 * a `may` of "each opponent" (any one) whose only instruction is your one draw, followed by an `if` for "nobody did" whose only instruction is the token creation.
 */
function createUnlessAnyOpponentHasYouDraw(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [m, f] = [list[i], list[i + 1]];
  if (m?.op !== 'may' || f?.op !== 'if' || m.guard !== undefined || f.guard !== undefined || m.as === undefined || m.anyOne !== true || m.otherwise !== undefined || m.orDo !== undefined) return null;
  if (JSON.stringify(m.who) !== '{"ref":"each","who":"opponent"}' || JSON.stringify(m.do) !== '[{"op":"draw","who":{"ref":"you"},"count":1}]') return null;
  if (JSON.stringify(f.cond) !== JSON.stringify({ cond: 'did', step: m.as, not: true }) || f.else !== undefined || f.then.length !== 1 || f.then[0]!.op !== 'createToken') return null;
  const made = K.clause(f.then[0]!, st);
  const text = `${made.imp} unless any opponent has you draw a card`;
  return { clauses: [plain(text, { standalone: true })], consumed: 2 };
}

export function foldEdhJ507(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const unlessDraw = createUnlessAnyOpponentHasYouDraw(list, i, st);
  if (unlessDraw !== null) return unlessDraw;
  const [a, b] = [list[i], list[i + 1]];
  if (a?.op !== 'effect' || b === undefined || a.guard !== undefined || b.guard !== undefined || JSON.stringify(a.duration) !== EOT) return null;
  if (a.effects.length !== 1 || a.effects[0]!.s !== 'continuous' || (b.op !== 'delay' && b.op !== 'effect')) return null;
  // only the second parts the two templates build: a delayed trigger of a Mountain tapped for mana, or the Mountain mana rule (any other pair keeps its own wording)
  const mountainEvent = '{"at":"event","event":{"ev":"activate","player":"any","source":{"subtypes":["Mountain"]},"manaAbility":true,"tapped":true}}';
  const mountainRule = '[{"s":"rule","rule":"tappedLandManaOnlyColorless","player":{"ref":"each","who":"player"},"of":{"subtypes":["Mountain"]}}]';
  if (b.op === 'delay' ? JSON.stringify(b.when) !== mountainEvent || b.once !== undefined || b.batch !== undefined : JSON.stringify(b.effects) !== mountainRule) return null;
  if (b.op === 'delay' ? JSON.stringify(b.duration) !== EOT : JSON.stringify(b.duration) !== EOT || b.effects.length !== 1 || b.effects[0]!.s !== 'rule') return null;
  const pump = firstAlt(K.steps([a], st)).replace(/^all /, '');
  if (!pump.endsWith(TRAIL)) return null;
  const rest = K.steps([b], st);
  let body: string;
  if (b.op === 'delay') {
    // the delayed trigger says its own lead in several wordings; the ones that open with "until end of turn, " lose that lead (it now stands in front of the whole sentence)
    const nodes = parseMarked(rest);
    const group = nodes.length === 1 && typeof nodes[0] === 'object' ? nodes[0] : null;
    if (group === null) return null;
    const kept = group.alts.filter((o) => typeof o[0] === 'string' && o[0].startsWith(UNTIL)).map((o) => [(o[0] as string).slice(UNTIL.length), ...o.slice(1)]);
    if (kept.length === 0) return null;
    body = serializeMarked([{ alts: kept }]);
  } else {
    // a mana rule says "<rule> until end of turn" (render/stat.ts); the one lead in front of the sentence replaces that tail
    const said = firstAlt(rest);
    if (!said.endsWith(TRAIL)) return null;
    body = said.slice(0, -TRAIL.length);
  }
  return { clauses: [plain(`${UNTIL}${pump.slice(0, -TRAIL.length)} and ${body}`, { standalone: true })], consumed: 2 };
}
