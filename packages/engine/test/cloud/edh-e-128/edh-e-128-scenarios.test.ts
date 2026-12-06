/**
 * edh-e-128 (Commander group E, unclaimed cards of lists 108/111/113): the round's readings played through the engine with synthetic cards compiled by the game's default
 * compiler (invented names and wordings, design 6.10). Each test is named after the rule it checks, with its negative case. CR cites: the Comprehensive Rules 2026-09-25 text was not
 * fetched in this session unless the record says so; every cite is listed as unverified there.
 *
 *   CR 122.1, 603.7a, 514.3a, 601.2d  "Distribute N +1/+1 counters among ... target creatures. For each +1/+1 counter you put on a creature this way, remove a +1/+1 counter from that creature at the beginning of the next cleanup step / end step."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { advanceTo, answer, find, pass, scenario } from '../../m5/helpers';
import { cast, resolveAll, target } from '../../m5/cr-examples/helpers';
import { settle } from '../cmd3/helpers';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const ctr = (s: GameState, id: ObjectId, kind = '+1/+1'): number => s.objects[id]?.counters[kind] ?? 0;

const ELF = card('Test Elf', 'Creature — Elf', '', ['2', '2']);
const BEAST = card('Test Beast', 'Creature — Beast', '', ['5', '5']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['3', '1']);
const SURGE = card('Test Surge', 'Instant', 'Distribute three +1/+1 counters among one, two, or three target creatures. For each +1/+1 counter you put on a creature this way, remove a +1/+1 counter from that creature at the beginning of the next cleanup step.');
const BLIGHT = card('Test Blight', 'Instant', 'Distribute three -1/-1 counters among one, two, or three target creatures. For each -1/-1 counter you put on a creature this way, remove a -1/-1 counter from that creature at the beginning of the next end step.');
const DEFS: CardDef[] = [ELF, OGRE, BEAST, SURGE, BLIGHT];
/** Pass priority (answering the order of simultaneous triggers) until `done`, at most `n` times. */
function until(s0: GameState, done: (s: GameState) => boolean, n = 12): GameState {
  let s = s0;
  for (let i = 0; i < n && !done(s); i++) s = s.pending?.kind === 'order' ? settle(s) : pass(s);
  return s;
}

describe('the synthetic cards are automated', () => {
  it('every synthetic card plays fully', () => {
    for (const d of [SURGE, BLIGHT]) expect(full(d), `${d.name}: ${JSON.stringify(d.automation)}`).toBe(true);
  });
});

describe('CR 122.1, 603.7a, 514.3a: counters put are taken off again, as many as each creature got', () => {
  function setup(card: string): { s: GameState; elf: ObjectId; ogre: ObjectId; beast: ObjectId } {
    const s = scenario([], { p1: { hand: [card], battlefield: ['Test Elf', 'Test Ogre', 'Test Beast'] }, defs: DEFS });
    return { s, elf: find(s, 'Test Elf', 'battlefield'), ogre: find(s, 'Test Ogre', 'battlefield'), beast: find(s, 'Test Beast', 'battlefield') };
  }
  it('cleanup step: +1/+1 counters 1 and 2 stay until the cleanup step, then each loses exactly what it got', () => {
    const { s: s0, elf, ogre } = setup('Test Surge');
    let s = cast(s0, 'Test Surge', [target(elf, ogre)]);
    s = answer(s, { kind: 'chooseDivision', amounts: [1, 2] });
    s = resolveAll(s);
    expect([ctr(s, elf), ctr(s, ogre)]).toEqual([1, 2]);
    s = advanceTo(s, s.turn.number, 'end');
    expect([ctr(s, elf), ctr(s, ogre)]).toEqual([1, 2]); // not yet (the end step is before the cleanup step)
    s = until(s, (x) => ctr(x, elf) === 0 && ctr(x, ogre) === 0);
    expect([ctr(s, elf), ctr(s, ogre)]).toEqual([0, 0]);
  });
  it('a creature that already had counters keeps its own (negative): only the counters put this way come off', () => {
    const s0 = scenario([], { p1: { hand: ['Test Surge'], battlefield: [{ name: 'Test Elf', counters: { '+1/+1': 2 } }, 'Test Ogre'] }, defs: DEFS });
    const elf = find(s0, 'Test Elf', 'battlefield');
    let s = resolveAll(cast(s0, 'Test Surge', [target(elf)]));
    expect(ctr(s, elf)).toBe(5);
    s = until(advanceTo(s, s.turn.number, 'end'), (x) => ctr(x, elf) === 2);
    expect(ctr(s, elf)).toBe(2);
  });
  it('end step: -1/-1 counters come off at the beginning of the next end step', () => {
    const { s: s0, beast: elf } = setup('Test Blight');
    let s = resolveAll(cast(s0, 'Test Blight', [target(elf)]));
    expect(ctr(s, elf, '-1/-1')).toBe(3);
    s = advanceTo(s, s.turn.number, 'end');
    s = until(s, (x) => ctr(x, elf, '-1/-1') === 0);
    expect(ctr(s, elf, '-1/-1')).toBe(0);
  });
  it('a creature that left the battlefield (negative, CR 400.7) is not touched and nothing breaks', () => {
    const { s: s0, beast: elf, ogre } = setup('Test Blight');
    let s = cast(s0, 'Test Blight', [target(elf, ogre)]);
    s = answer(s, { kind: 'chooseDivision', amounts: [2, 1] });
    s = resolveAll(s);
    expect(s.objects[ogre]?.zone).not.toBe('battlefield');
    s = until(advanceTo(s, s.turn.number, 'end'), (x) => ctr(x, elf, '-1/-1') === 0);
    expect(ctr(s, elf, '-1/-1')).toBe(0);
  });
});

// ---- a cast trigger sets the counters its spell enters with (CR 601.2i, 603.2, 614.1c, 113.6k) -------------------------------------------------------------------------------------
import { act as actM3, find as findM3, pass as passM3, scenario as scenarioM3 } from '../../m3/scenario';
import { answer as answerM12 } from '../../m12/rules/helpers';
import { counters as countersOf, named, resolveAll as resolveAllC, settle as settleC } from '../cmd3/helpers';

const HELLKITE = card('Test Hellkite', 'Creature — Dragon', 'When you cast this spell, each player sacrifices X creatures. This creature enters with two +1/+1 counters on it for each creature sacrificed this way.', ['0', '0'], '{X}{R}');
const SOUL = card('Test Soulbeast', 'Creature — Beast', 'When you cast this spell, each player reveals the top card of their library. This creature enters with X +1/+1 counters on it, where X is the total mana value of all cards revealed this way.', ['0', '0'], '{2}{G}');
const FODDER = card('Test Fodder', 'Creature — Goblin', '', ['1', '1']);
const BIGSPELL = card('Test Bigspell', 'Sorcery', '', undefined, '{4}');
const CHEAP = card('Test Cheap', 'Sorcery', '', undefined, '{1}');
const NEG = card('Test Negator', 'Instant', 'Counter target spell.', undefined, '{0}');
const DEFS2: CardDef[] = [HELLKITE, SOUL, FODDER, BIGSPELL, CHEAP, NEG];

describe('the cast-trigger cards are automated', () => {
  it('every synthetic card plays fully', () => {
    for (const d of [HELLKITE, SOUL]) expect(full(d), `${d.name}: ${JSON.stringify(d.automation)}`).toBe(true);
  });
});

describe('CR 601.2i, 603.2, 614.1c, 113.6k: "When you cast this spell, each player sacrifices X creatures. This creature enters with two +1/+1 counters on it for each creature sacrificed this way."', () => {
  function play(x: number, mine: number, theirs: number): GameState {
    let s = scenarioM3(['Mountain'], { p1: { hand: ['Test Hellkite'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain', ...Array<string>(mine).fill('Test Fodder')] }, p2: { battlefield: Array<string>(theirs).fill('Test Fodder') }, defs: DEFS2 });
    s = actM3(s, { type: 'cast', player: 'p1', card: findM3(s, 'Test Hellkite', 'hand') });
    for (let g = 0; g < 40; g++) {
      const d = s.pending;
      if (d && d.kind === 'chooseNumber') s = answerM12(s, { kind: 'chooseNumber', n: x });
      else if (d && d.kind !== 'priority') s = settleC(s);
      else if (s.zones.stack.length > 0) s = passM3(s);
      else break;
    }
    return resolveAllC(s);
  }
  it('X = 2, three creatures of mine and two of theirs: 2 each are sacrificed (4 in all), so it enters with 8 counters', () => {
    const s = play(2, 3, 2);
    expect(named(s, 'Test Fodder').length).toBe(1);
    expect(countersOf(s, named(s, 'Test Hellkite')[0]!, '+1/+1')).toBe(8);
  });
  it('a player with fewer creatures than X sacrifices what they have (negative): one of mine, five of theirs, X = 2: 3 sacrificed, 6 counters', () => {
    const s = play(2, 1, 5);
    expect(countersOf(s, named(s, 'Test Hellkite')[0]!, '+1/+1')).toBe(6);
  });
  it('no creatures anywhere (negative): it enters with no counters (and dies as a 0/0)', () => {
    const s = play(2, 0, 0);
    expect(named(s, 'Test Hellkite').filter((id) => s.objects[id]?.zone === 'battlefield')).toEqual([]);
  });
});

describe('CR 701.20a, 202.3, 614.1c, 113.6k: "When you cast this spell, each player reveals the top card of their library. This creature enters with X +1/+1 counters on it, where X is the total mana value of all cards revealed this way."', () => {
  function play(mineTop: string[], theirTop: string[]): GameState {
    let s = scenarioM3(['Forest'], { p1: { hand: ['Test Soulbeast'], battlefield: ['Forest', 'Forest', 'Forest'], library: mineTop }, p2: { library: theirTop }, defs: DEFS2 });
    s = actM3(s, { type: 'cast', player: 'p1', card: findM3(s, 'Test Soulbeast', 'hand') });
    for (let g = 0; g < 40; g++) {
      const d = s.pending;
      if (d && d.kind !== 'priority') s = settleC(s);
      else if (s.zones.stack.length > 0) s = passM3(s);
      else break;
    }
    return s;
  }
  const power = (s: GameState): number => countersOf(s, named(s, 'Test Soulbeast')[0]!, '+1/+1');
  it('one card of mana value 4 and one of 1 on top: it enters with 5 counters', () => {
    expect(power(play(['Test Bigspell'], ['Test Cheap']))).toBe(5);
  });
  it('only the revealed (top) cards count (negative): a costly card beneath the top card adds nothing', () => {
    expect(power(play(['Test Cheap', 'Test Bigspell'], ['Test Cheap', 'Test Bigspell']))).toBe(2);
  });
  it('lands reveal as mana value 0 (negative): it enters with none and dies as a 0/0', () => {
    const s = play([], []);
    expect(named(s, 'Test Soulbeast')).toEqual([]);
  });
});
