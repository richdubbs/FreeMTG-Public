/**
 * edh-j-619: `swapBlocks` (CR 509.1h, 506.4, 509.3; Sorrow's Path, General Jarkeld). Two creatures in combat trade blocks when each could take the other's place. The attackers
 * stay blocked and the order in which an attacker's blockers were declared is kept. Sorrow's Path emits a blocks-only declaration (its ruling: "blocks" abilities trigger again, "becomes
 * blocked" ones do not); General Jarkeld's trade triggers nothing.
 * CR cites from memory: unverified.
 */
import type { EffectStep } from '../../types/ability';
import type { ObjectId } from '../../types/ids';
import { charsOfObject, controllerOf } from '../../rules/characteristics';
import { blockDenial } from '../../rules/combat-rules';
import { gameOf, hookpoints } from '../../rules/hookpoints';
import { maxBlocks } from '../../statics/hooks';
import type { StepHandler } from '../api';
import { did, namesOf, NOTHING, permanentsOf } from './zones-util';

type Step = Extract<EffectStep, { op: 'swapBlocks' }>;

const swapBlocks: StepHandler<Step> = (cx, st) => {
  const g = cx.g;
  const combat = g.s.combat;
  const hs = permanentsOf(cx, st.what).filter((h) => h.zone === 'battlefield');
  if (!combat || hs.length !== 2 || hs[0]!.id === hs[1]!.id) return NOTHING;
  const [a, b] = [hs[0]!.id, hs[1]!.id] as [ObjectId, ObjectId];
  const could = (blocker: ObjectId, attacker: ObjectId): boolean => {
    const bo = g.s.objects[blocker];
    const ao = g.s.objects[attacker];
    if (!bo || !ao || bo.zone !== 'battlefield' || ao.zone !== 'battlefield') return false;
    // CR 509.1a: only a creature attacking the blocker's controller (or a planeswalker or battle they protect) can be blocked by it
    const rec = combat.attackers.find((x) => x.id === attacker);
    if (rec === undefined || rec.defendingPlayer !== controllerOf(g.s, bo)) return false;
    return blockDenial(g.s, bo, charsOfObject(g.s, bo), ao, charsOfObject(g.s, ao), controllerOf(g.s, bo)) === null;
  };
  if (st.side === 'blockers') {
    const ra = combat.blockers.find((x) => x.id === a);
    const rb = combat.blockers.find((x) => x.id === b);
    if (!ra || !rb) return NOTHING; // a target that is no longer a blocking creature is not acted on (CR 608.2b)
    const wasA = [...ra.blocking];
    const wasB = [...rb.blocking];
    if (!wasB.every((x) => could(a, x)) || !wasA.every((x) => could(b, x))) {
      g.log(`${g.nameOf(a)} and ${g.nameOf(b)} don't trade blocks: one couldn't block everything the other is blocking.`, { rules: ['CR 509.1a'], level: 'info' });
      return NOTHING;
    }
    // CR 509.1a: "can block an additional creature" and the like: each takes over as many attackers as the other blocked
    if (wasB.length > maxBlocks(g.s, a) || wasA.length > maxBlocks(g.s, b)) {
      g.log(`${g.nameOf(a)} and ${g.nameOf(b)} don't trade blocks: one couldn't block that many creatures.`, { rules: ['CR 509.1a'], level: 'info' });
      return NOTHING;
    }
    ra.blocking = wasB;
    rb.blocking = wasA;
    for (const at of combat.attackers) {
      const inA = wasA.includes(at.id);
      const inB = wasB.includes(at.id);
      if (inA === inB) continue; // blocked by both, or by neither: unchanged
      at.blockedBy = at.blockedBy.map((x) => (x === a ? b : x === b ? a : x));
    }
    g.log(`${g.nameOf(a)} and ${g.nameOf(b)} swap the creatures they are blocking.`, { rules: ['CR 509.1h'], level: 'action' });
    // the ruling for Sorrow's Path: "blocks" abilities of the two creatures (and of the attackers' side) trigger again; "becomes blocked" ones do not (the attackers stay blocked)
    const blocks = [...wasB.map((x) => ({ blocker: a, attacker: x })), ...wasA.map((x) => ({ blocker: b, attacker: x }))];
    if (blocks.length > 0) g.emit({ type: 'blockersDeclared', blocks, blocksOnly: true });
    return did(2);
  }
  const aa = combat.attackers.find((x) => x.id === a);
  const ab = combat.attackers.find((x) => x.id === b);
  if (!aa || !ab || !aa.blocked || !ab.blocked) return NOTHING; // two blocked attacking creatures
  if (!ab.blockedBy.every((x) => could(x, a)) || !aa.blockedBy.every((x) => could(x, b))) {
    g.log(`${g.nameOf(a)} and ${g.nameOf(b)} keep their blockers: one couldn't be blocked by everything that blocks the other.`, { rules: ['CR 509.1a'], level: 'info' });
    return NOTHING;
  }
  const wasA = [...aa.blockedBy];
  const wasB = [...ab.blockedBy];
  if (aa.defendingPlayer !== ab.defendingPlayer) return NOTHING; // blockers of one defending player can't block an attacker attacking another (CR 509.1a)
  // the blockers of each attacker after the swap must be a legal set (menace, "can't be blocked by more than one creature", CR 509.1b)
  const afterA = wasA.filter((x) => wasB.includes(x)).concat(wasB.filter((x) => !wasA.includes(x)));
  const afterB = wasB.filter((x) => wasA.includes(x)).concat(wasA.filter((x) => !wasB.includes(x)));
  const hp = gameOf(g.s);
  if (hookpoints.blockSetValid(hp, a, afterA) !== null || hookpoints.blockSetValid(hp, b, afterB) !== null) {
    g.log(`${g.nameOf(a)} and ${g.nameOf(b)} keep their blockers: the new blockers would not be a legal block.`, { rules: ['CR 509.1b'], level: 'info' });
    return NOTHING;
  }
  for (const r of combat.blockers) {
    const hasA = r.blocking.includes(a);
    const hasB = r.blocking.includes(b);
    if (hasA === hasB) continue; // blocking both, or neither: unchanged
    r.blocking = r.blocking.map((x) => (x === a ? b : x === b ? a : x));
  }
  aa.blockedBy = afterA;
  ab.blockedBy = afterB;
  g.log(`${namesOf(g, hs)} trade the creatures blocking them.`, { rules: ['CR 509.1h'], level: 'action' });
  return did(2);
};

export const EDH_J619_HANDLERS = { swapBlocks };
