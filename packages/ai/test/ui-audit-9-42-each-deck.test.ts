/**
 * Moments from games against the computer's ready-made decks:
 *  - Aven Interrupter ("Flash. When this creature enters, exile target spell. It becomes plotted.") is cast in answer to the opponent's spell, so its
 *    enter trigger takes that spell off the stack (CR 702.8a, 702.170d), and not later with nothing to take (CR 603.3d).
 *  - Mockingbird ("enter as a copy of any creature ... with mana value less than or equal to the amount of mana spent to cast this creature") is cast
 *    with the X that reaches the creature it copies, not every mana the computer has (CR 107.3a, 707.9).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type GameState, type OracleCard, type PlayerId } from '@openmtg/engine';
import { act, castAuto, scenario } from '../../engine/test/m3/scenario';
import { chooseAction, explainPriority } from '../src/index';

const AVEN = compileCard({ layout: 'normal', name: 'Aven Interrupter', mana_cost: '{1}{W}{W}', cmc: 3, type_line: 'Creature — Bird Rogue', colors: ['W'], power: '2', toughness: '2',
  oracle_text: 'Flash\nFlying\nWhen this creature enters, exile target spell. It becomes plotted. (Its owner may cast it as a sorcery on a later turn without paying its mana cost.)\nSpells your opponents cast from graveyards or from exile cost {2} more to cast.' } as OracleCard);
const MOCKINGBIRD = compileCard({ layout: 'normal', name: 'Mockingbird', mana_cost: '{X}{U}', cmc: 1, type_line: 'Creature — Bird Bard', colors: ['U'], power: '1', toughness: '1',
  oracle_text: "Flying\nYou may have this creature enter as a copy of any creature on the battlefield with mana value less than or equal to the amount of mana spent to cast this creature, except it's a Bird in addition to its other types and it has flying." } as OracleCard);
const DEFS = [AVEN, MOCKINGBIRD];
const cast = (s: GameState, name: string, p: PlayerId): number => explainPriority(viewFor(s, p), 'x').filter((x) => x.label === `Cast ${name}` && x.score > 0).length;

describe('Aven Interrupter', () => {
  const W3 = ['Plains', 'Plains', 'Plains'];
  it("in answer to the opponent's Pacifism on its creature: cast", () => {
    let s = scenario(['Plains', 'Grizzly Bears', 'Pacifism'], { defs: DEFS, p1: { hand: ['Pacifism'], battlefield: ['Plains', 'Plains'] }, p2: { hand: ['Aven Interrupter'], battlefield: [...W3, 'Grizzly Bears'] } });
    const bears = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Grizzly Bears')!;
    s = castAuto(s, 'Pacifism', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] } as never] });
    s = act(s, { type: 'pass', player: 'p1' });
    expect(s.pending?.player).toBe('p2');
    expect(cast(s, 'Aven Interrupter', 'p2')).toBe(1);
  });
  it('in its own main phase with no spell to take: held', () => {
    const s = scenario(['Plains'], { defs: DEFS, p1: { hand: ['Aven Interrupter'], battlefield: W3 } });
    expect(cast(s, 'Aven Interrupter', 'p1')).toBe(0);
  });
});

describe('Mockingbird', () => {
  const xFor = (battlefield2: string[]): number => {
    let s = scenario(['Plains', 'Island', ...battlefield2], { defs: DEFS, p1: { hand: ['Mockingbird'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Island', 'Island'] }, p2: { battlefield: battlefield2 } });
    const card = s.zones.hand.p1?.find((id) => s.objects[id]!.defId === 'Mockingbird') ?? Object.keys(s.objects).find((id) => s.objects[id]!.defId === 'Mockingbird')!;
    s = act(s, { type: 'cast', player: 'p1', card });
    expect(s.pending?.kind).toBe('chooseNumber');
    const v = viewFor(s, 'p1');
    const a = chooseAction(v, v.pending!, 'x') as { answer?: { n?: number } };
    return a.answer!.n!;
  };
  it('the only creature is Grizzly Bears (mana value 2): X = 1, not all six Islands', () => {
    expect(xFor(['Grizzly Bears'])).toBe(1);
  });
  it('Grizzly Bears and Hill Giant (mana value 4): X = 3, enough for the Giant', () => {
    expect(xFor(['Grizzly Bears', 'Hill Giant'])).toBe(3);
  });
});
