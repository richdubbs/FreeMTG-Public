/**
 * Bug W3-6: Camouflage has each defending player divide creatures into piles, so The Celestial Toymaker counts it as a spell that caused a player to group
 * permanents into a pile this turn (CR 509.1, 608.2d).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type OracleCard } from '../../src/index';
import { act, answer, find, life, pass, scenario } from '../m3/scenario';

const CAMO = compileCard({ name: 'Camouflage', layout: 'normal', mana_cost: '{0}', type_line: 'Instant', colors: [],
  oracle_text: 'Cast this spell only during your declare attackers step.\nThis turn, instead of declaring blockers, each defending player chooses any number of creatures they control and divides them into a number of piles equal to the number of attacking creatures for whom that player is the defending player. Creatures those players control that can block additional creatures may likewise be put into additional piles. Assign each pile to a different one of those attacking creatures at random. Each creature in a pile that can block the creature that pile is assigned to does so. (Piles can be empty.)' } as OracleCard);

describe('W3-6: The Celestial Toymaker counts Camouflage', () => {
  it('each opponent loses 2 at the end step', () => {
    let s = scenario(['The Celestial Toymaker', 'Grizzly Bears', 'Hill Giant'], { defs: [CAMO], p1: { battlefield: ['The Celestial Toymaker', 'Grizzly Bears'], hand: ['Camouflage'] }, p2: { battlefield: ['Hill Giant'] } });
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    for (let i = 0; i < 20 && s.turn.step !== 'declareAttackers'; i++) s = pass(s);
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: bears, defender: 'p2' }] } as never);
    const cast = legalActions(s, 'p1').find((a) => a.label.startsWith('Cast Camouflage'));
    expect(cast).toBeDefined();
    s = act(s, cast!.action);
    let piles = 0;
    const step = () => {
      const d = s.pending as { kind: string; prompt?: string } | null;
      if (d?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d?.kind === 'chooseObjects') { if (/pile/.test(d.prompt ?? '')) piles++; s = answer(s, { kind: 'chooseObjects', ids: [] }); }
      else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] } as never);
      else s = pass(s);
    };
    for (let g = 0; g < 200 && s.turn.step !== 'end'; g++) step();
    expect(piles).toBe(1);
    const before = life(s, 'p2');
    for (let g = 0; g < 20 && s.turn.step === 'end' && s.turn.number === 1; g++) step();
    expect(life(s, 'p2')).toBe(before - 2);
  });
});
