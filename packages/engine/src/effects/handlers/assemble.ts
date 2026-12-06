/**
 * "Assemble a Contraption" (CR 701.45, 309; unverified, written from memory). Owner: edh-j-742.
 *
 * "To assemble a Contraption, put the top card of your Contraption deck onto the battlefield" (CR 701.45a). This build has no Contraption deck: the deckbuilder and the
 * game setup know only the main deck and the sideboard, and the cards of that deck are not in the card pool at all (silver-bordered and joke cards are out of the game).
 * The instruction therefore does what the rules say happens when the deck is empty, nothing, and says so in the log instead of staying silent. What is modeled for real
 * is the replacement: each assembling of a permanent is proposed first as ONE event (`{ev:'assemble'}`, effects/proposal-kinds/assemble.ts), so "If a Rigger you control
 * would assemble a Contraption, it assembles two Contraptions instead" (Steamflogger Boss) replaces it. If a Contraption deck is ever added, this handler is where "put the
 * top card of your Contraption deck onto the battlefield" (CR 701.45a) and the sprocket (CR 309) belong.
 *
 * Step: `{op:'action', action:'assemble', who, n?, subject?}`; `subject` is the permanent that assembles (its ability's source when absent); it binds nothing.
 */
import type { EffectStep, ObjRef } from '../../types/ability';
import type { StepHandler } from '../api';
import type { ObjHandle } from '../../types/state';
import { evalQty } from '../eval';
import { proposeResult } from '../propose';
import { resolveObjs } from '../refs';
import { playersOf } from './cards-util';
import { bindAs, NOTHING } from './zones-util';

type ActionStep = Extract<EffectStep, { op: 'action' }>;

/** Capability names (`feature:action.native.<name>`) of the native action of this module. */
export const ASSEMBLE_FEATURES: readonly string[] = ['action.native.assemble'];

const assemble: StepHandler<ActionStep> = (cx, st) => {
  const g = cx.g;
  bindAs(cx, st.as, []);
  const raw = st.n === undefined ? 1 : evalQty(cx, st.n);
  const times = raw === undefined || Number.isNaN(raw) ? 0 : Math.max(0, Math.floor(raw));
  const assembler: ObjHandle | undefined = st.subject !== undefined ? resolveObjs(cx, st.subject as ObjRef)[0] : { id: cx.source.id, zone: cx.source.zone };
  for (const p of playersOf(cx, st.who)) {
    for (let i = 0; i < times; i++) {
      // CR 614.1a: each assembling is proposed first, so a replacement ("it assembles two Contraptions instead") replaces it; the instructions of the replacement run instead
      if (assembler !== undefined && assembler.zone === 'battlefield' && proposeResult(g, { ev: 'assemble', object: assembler, player: p }) === null) continue;
      g.log(`${g.player(p).name} has no Contraption deck, so no Contraption is assembled.`, { rules: ['CR 701.45a'], level: 'info' });
    }
  }
  return NOTHING;
};

export const ASSEMBLE_NATIVES: Readonly<Record<string, StepHandler<ActionStep>>> = { assemble };
