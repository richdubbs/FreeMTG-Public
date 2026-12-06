/**
 * Durations as phrases (WP2): "until end of turn", "for as long as ~ remains tapped", "until your next turn". An empty string for `permanent`
 * (CR 611.2a: no stated duration, so the text says nothing).
 */
import type { Duration } from '../types/ability';
import { K } from './kernel';
import type { RenderState } from './state';
import { possessiveStep, turnOf } from './turn';
import { alt, NoRenderer } from './text';

export function dur(d: Duration, st: RenderState, _o: { context?: 'mods' | 'rule' } = {}): string {
  switch (d.d) {
    // edh-b-26 (CR 603.7a, 611.2a; Giant Slug; family until-end-of-that-turn): inside a delayed trigger the turn is also "that turn" (the parser reads the words only there)
    case 'endOfTurn': return alt('until end of turn', 'this turn', 'until the end of that turn');
    case 'endOfCombat': return alt('until end of combat', 'this combat', 'that combat' /* edh-j-357: the combat a delayed trigger's returned creature enters in (Noctis, Heir Apparent) */);
    case 'permanent': return '';
    case 'whileSource': {
      const self = K.obj({ ref: 'self' }, st, 'subject').text;
      switch (d.as) {
        case 'onBattlefield': return `for as long as ${self} ${alt('remains on the battlefield', 'is on the battlefield', 'stays on the battlefield')}`;
        case 'controlled': return `for as long as you control ${self}`;
        case 'attached': return `for as long as ${self} ${alt('remains attached to it', 'is attached to it', 'stays attached to it')}`;
        case 'tapped': return `for as long as ${self} ${alt('remains tapped', 'is tapped', 'stays tapped')}`;
        case 'controlledTapped': return `for as long as you control ${self} and ${self} remains tapped`; // edh-next-50 (CR 611.2b; Helm of Possession)
      }
      break;
    }
    case 'until': {
      // edh-next-52 (CR 610.3, 608.2c; Lumbering Battlement): the object's own leaving, said by the object's own ability, is also "until it leaves the battlefield" (family until-it-leaves)
      const ev = K.events([d.event], st, 'present');
      const own = d.event.ev === 'zoneChange' && d.event.subject?.self === true && d.event.from === 'battlefield' && d.event.to === undefined
        && st.trigger !== null && st.trigger.length > 0 && st.trigger.every((e) => e.ev === 'zoneChange' && e.subject.self === true); // "it" is the source only when the trigger is about the source itself (review edh-next-52)
      return own ? alt(`until ${ev}`, 'until it leaves the battlefield') : `until ${ev}`;
    }
    case 'untilExiledWith': return `until you exile another card with ${K.obj({ ref: 'self' }, st, 'object').text}`; // r5-dig (CR 611.2a, 607.2a)
    case 'untilNextTurn': return `until ${turnOf(d.whose, st, true)}`;
    case 'untilNextStep': {
      const step = possessiveStep(d.step, d.whose, st, true);
      return alt(`until ${step}`, `until the beginning of ${step}`);
    }
    // edh-h-15 (CR 611.2a, 500.5; Halfdane): "until the end of your next upkeep"
    case 'endOfNextStep': if (d.turn !== undefined) throw new NoRenderer('an armed end-of-step duration'); return `until the end of ${possessiveStep(d.step, d.whose, st, true)}`;
    // MX5: the display form of a chip or record (Oracle says it inside the sentence: render/stat.ts#nextUntapRestriction)
    case 'throughNextUntap': return `until the end of ${d.whose === undefined ? (d.steps === 2 ? "its controller's next two untap steps" : "its controller's next untap step") : possessiveStep('untap', d.whose, st, true)}`;
    case 'asLongAs': return `for as long as ${K.cond(d.cond, st)}`;
    // std-rx32 (CR 611.2b): about the object the effect names ("it", "that creature"), not the source
    case 'whileObject': {
      const o = K.obj(d.object, st, 'subject').text;
      // std-combat-1 (CR 611.2b, 301.5): "for as long as that Aura is attached to it"
      if (d.as === 'attached') {
        if (d.to === undefined) throw new NoRenderer('whileObject attached with no object it is attached to');
        return `for as long as ${o} is attached to ${K.obj(d.to, st, 'object').text}`;
      }
      // audit-fix-2 (CR 702.62a): suspend's haste (keyword expansion only; no Oracle sentence is parsed to it)
      if (d.as === 'kept') return 'until you lose control of the spell or the permanent it becomes';
      if (d.as === 'tappedPowerAtMost') { // edh-j-315 (CR 611.2b; Old Man of the Sea)
        if (d.to === undefined) throw new NoRenderer('whileObject tappedPowerAtMost with no source');
        const src = K.obj({ ref: 'self' }, st, 'subject').text;
        return `for as long as ${src} remains tapped and ${o}'s power remains less than or equal to ${src}'s power`;
      }
      if (d.as === 'enchanted') return `for as long as ${o} is enchanted`; // edh-e-2 (CR 611.2b, 303.4)
      if (d.as === 'onTop') return `${d.thisTurn === true ? 'until end of turn, ' : ''}for as long as ${o} remains on top of your library`; // edh-k-37 (CR 611.2b, 401.5; Temporal Aperture)
      return d.as === 'tapped' ? `for as long as ${o} remains tapped` : `for as long as ${o} has ${/^[aeiou]/.test(d.counter ?? '') ? 'an' : 'a'} ${d.counter ?? ''} counter on it`;
    }
    // FAST5X E29 (CR 611.2a, 514.2): "until the end of your next turn"
    case 'endOfNextTurn': return `until the end of ${turnOf(d.whose, st, true)}`;
    // edh-d-104 (CR 611.2a, 500.5a): "until end of combat on your next turn" (the record armed with its turn is never rendered: the parser writes no `turn`)
    case 'endOfCombatNextTurn': if (d.turn !== undefined) throw new NoRenderer('an armed end-of-combat duration'); return `until end of combat on ${turnOf(d.whose, st, true)}`;
    // FAST5X E29 (CR 611.2b, 400.7): the objects are the ones the permission names, said again as a pronoun or "that card"
    // std-control-1 (CR 500.7, 611.2a): the extra turn the sentence before added (parser/lower/ability.ts#joinSpeedFloor joins the two)
    // edh-d-116 (CR 611.2a, 500.1; Wall of Dust; template eff.edhd116.obj.cantAttack.duringControllersNextTurn): the next turn of the controller of the object the restriction is about
    case 'duringNextTurn': if (d.any === true) throw new NoRenderer('the next turn of the game, said by its own fold only (render/fold-edhj3.ts)'); if (d.whose !== undefined && d.whose.ref === 'controllerOf' && d.turn === undefined) return "during its controller's next turn"; return 'during that turn';
    case 'remainsExiled': return `for as long as ${alt('it remains exiled', 'that card remains exiled', 'they remain exiled', 'those cards remain exiled')}`;
  }
  throw new NoRenderer(`duration ${(d as { d: string }).d}`);
}
