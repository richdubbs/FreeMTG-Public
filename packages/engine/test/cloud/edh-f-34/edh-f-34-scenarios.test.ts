/**
 * Commander group F, part 4, round edh-f-34 (2026-11-10): the round's reading played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the card's wording, design 6.10), three-player games, with its negative cases. CR cites from memory (unverified and no network in this session).
 *
 *   CR 611.3a, 613.4c, 105.1, 401.1  "As long as the top card of your library is a creature card, creatures you control that share a color with that card get +1/+1."  (Crown of Convergence)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, findAll, pass, put } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { getChars } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, colors: string[], cost: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const pt = (s: GameState, id: ObjectId): string => { const c = getChars(s, id)!; return `${c.power}/${c.toughness}`; };

const CROWN = card('Test Crown', 'Artifact', 'As long as the top card of your library is a creature card, creatures you control that share a color with that card get +1/+1.\n{0}: Put the top card of your library on the bottom of your library.', [], '{2}');
const RED = card('Test Red Bear', 'Creature — Bear', '', ['R'], '{R}', ['2', '2']);
const GREEN = card('Test Green Ogre', 'Creature — Ogre', '', ['G'], '{G}', ['3', '3']);
const GOLD = card('Test Gold Cat', 'Creature — Cat', '', ['R', 'G'], '{R}{G}', ['1', '1']);
const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '', [], '{3}', ['2', '2']);
const SHOCK = card('Test Red Spell', 'Instant', 'You gain 1 life.', ['R'], '{R}');
const defs = [CROWN, RED, GREEN, GOLD, GOLEM, SHOCK];

/** p1 controls the Crown, a red Bear, a green Ogre and a red-green Cat; p2 controls a red Bear; the top card of p1's library is `top`. */
function board(top: string): GameState {
  return mpScenario({ players: 3, defs, zones: { p1: { battlefield: ['Test Crown', 'Test Red Bear', 'Test Green Ogre', 'Test Gold Cat'] }, p2: { battlefield: ['Test Red Bear'] } },
    setup: (s) => {
      // two copies at each end of the library: whichever end is the top, and after the first draw step of the game takes one card, the top card is a copy of `top`
      const ids = [0, 1, 2, 3].map(() => put(s, 'p1', 'library', top));
      const lib = s.zones.library['p1']!;
      const rest = lib.filter((x) => !ids.includes(x));
      s.zones.library['p1'] = [ids[0]!, ids[1]!, ...rest, ids[2]!, ids[3]!];
    } });
}

describe('CR 611.3a, 613.4c, 105.1: "As long as the top card of your library is a creature card, creatures you control that share a color with that card get +1/+1."', () => {
  it('is automated', () => expect(full(CROWN)).toBe(true));
  it('a red creature card on top: your red creatures (a red-green one too) get +1/+1; your green creature and another player\'s red creature do not', () => {
    const s = board('Test Red Bear');
    expect(pt(s, on(s, 'Test Red Bear', 'p1')[0]!)).toBe('3/3');
    expect(pt(s, on(s, 'Test Gold Cat', 'p1')[0]!)).toBe('2/2');
    expect(pt(s, on(s, 'Test Green Ogre', 'p1')[0]!)).toBe('3/3');
    expect(pt(s, on(s, 'Test Red Bear', 'p2')[0]!)).toBe('2/2');
  });
  it('negative: a red card on top that is not a creature card gives nothing', () => {
    const s = board('Test Red Spell');
    expect(pt(s, on(s, 'Test Red Bear', 'p1')[0]!)).toBe('2/2');
    expect(pt(s, on(s, 'Test Gold Cat', 'p1')[0]!)).toBe('1/1');
  });
  it('negative: a colorless creature card on top shares a color with nothing: no creature gets the bonus', () => {
    const s = board('Test Golem');
    expect(pt(s, on(s, 'Test Red Bear', 'p1')[0]!)).toBe('2/2');
    expect(pt(s, on(s, 'Test Green Ogre', 'p1')[0]!)).toBe('3/3');
  });
  it('the bonus follows the top card: after the red creature cards on top are put on the bottom, a card that is no creature card is on top and the bonus is gone', () => {
    let s = board('Test Red Bear');
    const bear = on(s, 'Test Red Bear', 'p1')[0]!;
    expect(pt(s, bear)).toBe('3/3');
    for (let n = 0; n < 2 && pt(s, bear) === '3/3'; n++) {
      const a = legalActions(s, 'p1').find((x) => x.kind === 'activate' && x.object === on(s, 'Test Crown', 'p1')[0])!;
      s = act(s, a.action as never);
      for (let guard = 0; guard < 20 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) s = s.pending?.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : pass(s);
    }
    expect(pt(s, bear)).toBe('2/2');
  });
});
