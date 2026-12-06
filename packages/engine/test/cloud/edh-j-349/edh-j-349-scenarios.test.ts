/**
 * edh-j-349: the round's pieces played through the engine with synthetic cards (invented names, design 6.10).
 *   CR 608.2c, 118.12, 101.4  "For each <creature>, its controller may pay {n}. If that player doesn't, <effect>" (a payment inside a loop, the effect of every creature whose controller declined)
 * CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, pass, put, scenario } from '../../m3/scenario';
import { getChars } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');

const FLATS = card('Test Tide Flats', 'Enchantment', '{U}{U}: For each attacking creature without flying, its controller may pay {1}. If that player doesn\'t, creatures you control blocking that creature gain first strike until end of turn.');
const BEAR = card('Test Walker', 'Creature — Bear', '', ['2', '2']);
const BIRD = card('Test Glider', 'Creature — Bird', 'Flying', ['1', '1']);
const WALL = card('Test Guard', 'Creature — Wall', '', ['0', '4']);
const REACHER = card('Test Reacher', 'Creature — Spider', 'Reach', ['0', '4']);

/** Both attackers (a Bear and a flyer) attack p2; p2's Guard blocks the Bear; ends in the declare blockers step with p1 holding priority. */
function toBlocks(extra: Partial<Record<'p1' | 'p2', object>> = {}): GameState {
  let s = scenario(['Plains', 'Island'], { p1: { battlefield: ['Test Walker', 'Test Glider', 'Plains', 'Plains'] }, p2: { battlefield: ['Test Tide Flats', 'Test Guard', 'Test Reacher', 'Island', 'Island'] }, defs: [FLATS, BEAR, BIRD, WALL, REACHER], ...extra } as never);
  for (let g = 0; g < 40; g++) {
    const d = s.pending;
    if (!d) break;
    if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Test Walker', 'battlefield'), defender: 'p2' }, { attacker: find(s, 'Test Glider', 'battlefield'), defender: 'p2' }] });
    else if (d.kind === 'declareBlockers') return answer(s, { kind: 'declareBlockers', blocks: [{ blocker: find(s, 'Test Guard', 'battlefield'), attacker: find(s, 'Test Walker', 'battlefield') }, { blocker: find(s, 'Test Reacher', 'battlefield'), attacker: find(s, 'Test Glider', 'battlefield') }] });
    else s = pass(s);
  }
  throw new Error('no blockers');
}
const guards = (s: GameState): ObjectId[] => [find(s, 'Test Guard', 'battlefield'), find(s, 'Test Reacher', 'battlefield')];
const hasFirstStrike = (s: GameState, id: ObjectId): boolean => JSON.stringify(getChars(s, id).abilities ?? getChars(s, id)).includes('first strike');

/** p2 activates the enchantment (paying with its two Islands) and everything that comes up is answered: p1, whose creatures attack, is asked about each payment. */
function play(s0: GameState, pays: boolean[]): { s: GameState; asked: string[] } {
  let s = s0;
  while (s.pending?.kind === 'priority' && s.pending.player !== 'p2') s = pass(s);
  s = act(s, { type: 'activate', player: 'p2', source: find(s, 'Test Tide Flats', 'battlefield'), ability: 'p:0:0' });
  const asked: string[] = [];
  const queue = [...pays];
  for (let g = 0; g < 60 && (s.pending && (s.pending.kind !== 'priority' || s.zones.stack.length > 0)); g++) {
    const d = s.pending!;
    asked.push(`${d.kind}:${d.player}`);
    if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: queue.shift() ?? false });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'priority') s = pass(s);
    else throw new Error(`unexpected ${d.kind}`);
  }
  return { s, asked };
}

describe('CR 608.2c, 118.12, 101.4: "For each attacking creature without flying, its controller may pay {1}. If that player doesn\'t, creatures you control blocking that creature gain first strike"', () => {
  it('is automated', () => expect(full(FLATS), JSON.stringify(FLATS.automation)).toBe(true));
  it('the controller of the attacker declines: the creature blocking THAT attacker gains first strike (the creature blocking the flyer does not: the flyer is not asked)', () => {
    const { s, asked } = play(toBlocks(), [false]);
    const [onBear] = guards(s);
    expect(asked.filter((a) => a.startsWith('yesNo'))).toEqual(['yesNo:p1']);
    expect(hasFirstStrike(s, onBear!)).toBe(true);
    expect(guards(s).filter((id) => hasFirstStrike(s, id)).length).toBe(1);
  });
  it('the controller pays {1}: nobody gains first strike (the negative case)', () => {
    const { s } = play(toBlocks(), [true]);
    expect(guards(s).filter((id) => hasFirstStrike(s, id)).length).toBe(0);
    expect(s.players.find((p) => p.id === 'p1')).toBeDefined();
  });
});
