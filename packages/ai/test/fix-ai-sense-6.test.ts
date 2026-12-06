/**
 * The computer at instant speed:
 *  - it counters what would kill it or win for the opponent: a pump that makes an attack lethal, Fling with its real amount, a counterspell aimed at its
 *    own lethal spell, a Fog against its own lethal attack, a removal permanent aimed at its creature; never a spell that can't be countered;
 *  - it survives with what it holds: life gain or prevention against lethal damage, protection or hexproof against removal, a pump against burn on its
 *    creature in combat, a Fog after first-strike damage;
 *  - it wins with what it holds: several pumps or burn spells together, firebreathing, a "sacrifice this: damage" ability, infect and trample damage.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: index });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
/** The computer answers while the decision is its own. */
function bot(s: S): S {
  for (let i = 0; i < 40 && !s.result && s.pending?.player === 'p2'; i++) { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
  return s;
}
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice casts, paying automatically. */
function cast(s: S, name: string, targets: unknown[] = []): S {
  s = step(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  while (s.pending?.player === 'p1' && s.pending.kind !== 'priority') {
    const k = s.pending.kind;
    s = ans(s, k === 'chooseTargets' ? { kind: k, targets } : { kind: 'payCost', auto: true });
  }
  return s;
}
/** Alice attacks with everything, to her declare blockers step with priority. */
function attackAll(s: S): S {
  while (s.pending?.kind !== 'declareAttackers') s = s.pending.player === 'p2' ? bot(s) : pass1(s);
  const d = s.pending as unknown as { candidates: { id: string }[] };
  s = ans(s, { kind: 'declareAttackers', attacks: d.candidates.map((c) => ({ attacker: c.id, defender: 'p2' })) });
  while (!(s.turn.step === 'declareBlockers' && s.pending?.player === 'p1' && s.pending.kind === 'priority')) s = s.pending.player === 'p2' ? bot(s) : pass1(s);
  return s;
}
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number, blocks: (s: S) => unknown[] = () => []): S {
  for (let i = 0; i < 800 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: blocks(s) }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
/** Both pass (the computer deciding its own) to the end of the turn, or the end of the game. */
function finishTurn(s: S): S {
  for (let i = 0; i < 40 && !s.result && s.turn.step !== 'end'; i++) s = s.pending.player === 'p2' ? bot(s) : pass1(s);
  return s;
}
/** To the computer's own declare blockers step of turn 2, Alice with priority after declaring no blocks. */
function toBobsBlockers(s: S): S {
  while (!(s.turn.number === 2 && s.turn.step === 'declareBlockers' && s.pending?.player === 'p1' && s.pending.kind === 'priority')) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const obj = (s: GameState, name: string): { kind: 'object'; id: string } => ({ kind: 'object', id: find(s, name, 'battlefield') });

describe('counterspells: what is worth one', () => {
  it('C5-76: Giant Growth makes an unblocked Grizzly Bears lethal; the computer counters it', () => {
    let s = sc({ p1: { battlefield: ['Forest', 'Forest', { name: 'Grizzly Bears', since: -1 }], hand: ['Giant Growth'] }, p2: { battlefield: ['Island', 'Island'], hand: ['Counterspell'] } });
    s.players[1]!.life = 4;
    s = attackAll(s);
    s = bot(pass1(cast(s, 'Giant Growth', [obj(s, 'Grizzly Bears')])));
    s = finishTurn(s);
    expect(s.result).toBeNull();
    expect(lifeOf(s, 'p2')).toBe(2);
  });
  it('C5-76: a Giant Growth that does not make the attack lethal is not countered', () => {
    let s = sc({ p1: { battlefield: ['Forest', 'Forest', { name: 'Grizzly Bears', since: -1 }], hand: ['Giant Growth'] }, p2: { battlefield: ['Island', 'Island'], hand: ['Counterspell'] } });
    s.players[1]!.life = 12;
    s = attackAll(s);
    s = bot(pass1(cast(s, 'Giant Growth', [obj(s, 'Grizzly Bears')])));
    expect(s.log.some((e) => e.text.startsWith('Bob casts Counterspell'))).toBe(false);
  });
  it('C5-76: Overrun in the main phase makes three Bears lethal next combat; the computer counters it', () => {
    let s = sc({ p1: { battlefield: ['Forest', 'Forest', 'Forest', 'Forest', 'Forest', ...['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'].map((name) => ({ name, since: -1 }))], hand: ['Overrun'] },
      p2: { battlefield: ['Island', 'Island'], hand: ['Counterspell'] } });
    s.players[1]!.life = 12;
    while (s.turn.step !== 'main1') s = pass1(s);
    s = bot(pass1(cast(s, 'Overrun')));
    expect(s.zones.stack.length).toBe(2);
  });
  it('C5-77: Fling with Shivan Dragon at the computer at 5 life; it counters it', () => {
    let s = sc({ p1: { battlefield: ['Mountain', 'Mountain', 'Shivan Dragon'], hand: ['Fling'] }, p2: { battlefield: ['Island', 'Island'], hand: ['Counterspell'] } });
    s.players[1]!.life = 5;
    s = step(s, { type: 'cast', player: 'p1', card: find(s, 'Fling', 'hand', 'p1') });
    s = ans(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    while (s.pending.kind !== 'priority') s = ans(s, s.pending.kind === 'payCost' ? { kind: 'payCost', auto: true } : { kind: 'chooseObjects', ids: [find(s, 'Shivan Dragon', 'battlefield')] });
    s = bot(pass1(s));
    expect(s.zones.stack.length).toBe(2);
  });
  it('C5-78: Alice counters the computer\'s lethal Lava Axe; the computer counters back', () => {
    let s = sc({ p1: { battlefield: ['Island', 'Island'], hand: ['Counterspell'] },
      p2: { battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Island', 'Island'], hand: ['Lava Axe', 'Counterspell'] } });
    s.players[0]!.life = 5;
    while (!(s.zones.stack.length > 0 && s.pending?.player === 'p1')) s = s.pending.player === 'p2' ? bot(s) : pass1(s);
    s = bot(pass1(cast(s, 'Counterspell', [{ kind: 'object', id: s.zones.stack[0] }])));
    expect(s.zones.stack.length).toBe(3);
  });
  it('C5-78: Alice counters the computer\'s Shivan Dragon; the computer counters back', () => {
    let s = sc({ p1: { battlefield: ['Island', 'Island'], hand: ['Counterspell'] },
      p2: { battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Island', 'Island'], hand: ['Shivan Dragon', 'Counterspell'] } });
    while (!(s.zones.stack.length > 0 && s.pending?.player === 'p1')) s = s.pending.player === 'p2' ? bot(s) : pass1(s);
    s = bot(pass1(cast(s, 'Counterspell', [{ kind: 'object', id: s.zones.stack[0] }])));
    expect(s.zones.stack.length).toBe(3);
  });
  it('C5-86: the computer does not counter Carnage Tyrant', () => {
    let s = sc({ p1: { battlefield: ['Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest'], hand: ['Carnage Tyrant'] }, p2: { battlefield: ['Island', 'Island'], hand: ['Counterspell'] } });
    s = bot(pass1(cast(s, 'Carnage Tyrant')));
    expect(s.zones.stack.length).toBe(0);
  });
  it('C5-89: the computer attacks for lethal, Alice casts Fog, the computer counters it', () => {
    let s = sc({ p1: { battlefield: ['Forest', 'Forest'], hand: ['Fog'] }, p2: { battlefield: ['Island', 'Island', { name: 'Hill Giant', since: -1 }], hand: ['Counterspell'] } });
    s.players[0]!.life = 3;
    s = toBobsBlockers(s);
    s = bot(pass1(cast(s, 'Fog')));
    expect(s.zones.stack.length).toBe(2);
  });
  it('C5-89: Alice gains 3 life with Healing Salve against the lethal attack; the computer counters it', () => {
    let s = sc({ p1: { battlefield: ['Plains'], hand: ['Healing Salve'] }, p2: { battlefield: ['Island', 'Island', { name: 'Hill Giant', since: -1 }], hand: ['Counterspell'] } });
    s.players[0]!.life = 3;
    s = toBobsBlockers(s);
    s = step(s, { type: 'cast', player: 'p1', card: find(s, 'Healing Salve', 'hand', 'p1') });
    while (s.pending.kind !== 'priority') {
      const d = s.pending as unknown as { kind: string; options?: unknown[] };
      s = ans(s, d.kind === 'chooseOption' ? { kind: 'chooseOption', ids: [(s.pending as unknown as { options: { id: string }[] }).options[0]!.id] } : d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] } : { kind: 'payCost', auto: true });
    }
    s = bot(pass1(s));
    expect(s.zones.stack.length).toBe(2);
  });
  for (const card of ['Journey to Nowhere', 'Pacifism']) it(`C5-91: ${card} on the computer's Shivan Dragon; it counters it`, () => {
    let s = sc({ p1: { battlefield: ['Plains', 'Plains', 'Plains'], hand: [card] }, p2: { battlefield: ['Island', 'Island', 'Shivan Dragon'], hand: ['Counterspell'] } });
    s = cast(s, card, [obj(s, 'Shivan Dragon')]);
    s = bot(pass1(s));
    expect(s.zones.stack.length).toBe(2);
  });
});

describe('surviving with what it holds', () => {
  it('C5-79: Lightning Bolt at the computer at 3 life; it gains life with Healing Salve', () => {
    let s = sc({ p1: { battlefield: ['Mountain'], hand: ['Lightning Bolt'] }, p2: { battlefield: ['Plains'], hand: ['Healing Salve'] } });
    s.players[1]!.life = 3;
    s = bot(pass1(cast(s, 'Lightning Bolt', [{ kind: 'player', id: 'p2' }])));
    s = finishTurn(s);
    expect(s.result).toBeNull();
  });
  it('C5-79: a Hill Giant attacks the computer at 3 life; it casts Rest for the Weary', () => {
    let s = sc({ p1: { battlefield: [{ name: 'Hill Giant', since: -1 }] }, p2: { battlefield: ['Plains', 'Plains', 'Plains'], hand: ['Rest for the Weary'] } });
    s.players[1]!.life = 3;
    s = attackAll(s);
    s = finishTurn(s);
    expect(s.result).toBeNull();
  });
  it('C5-79: a Hill Giant attacks the computer at 3 life; it casts Revitalize', () => {
    let s = sc({ p1: { battlefield: [{ name: 'Hill Giant', since: -1 }] }, p2: { battlefield: ['Plains', 'Plains', 'Plains'], hand: ['Revitalize'] } });
    s.players[1]!.life = 3;
    s = attackAll(s);
    s = finishTurn(s);
    expect(s.result).toBeNull();
  });
  it('C5-80: facing a lethal Hill Giant, the computer does not aim Healing Salve\'s prevention at the attacker, and survives', () => {
    let s = sc({ p1: { battlefield: [{ name: 'Hill Giant', since: -1 }] }, p2: { battlefield: ['Plains', 'Plains', 'Plains'], hand: ['Healing Salve'] } });
    s.players[1]!.life = 3;
    s = attackAll(s);
    s = finishTurn(s);
    expect(s.log.some((e) => e.text === 'Bob casts Healing Salve targeting Hill Giant.')).toBe(false);
    expect(s.result).toBeNull();
  });
  for (const card of ['Gods Willing', 'Blossoming Defense', 'Heroic Intervention']) it(`C5-81: Murder on the computer's Serra Angel; it saves it with ${card}`, () => {
    let s = sc({ p1: { battlefield: ['Swamp', 'Swamp', 'Swamp'], hand: ['Murder'] }, p2: { battlefield: ['Plains', 'Forest', 'Plains', 'Forest', 'Serra Angel'], hand: [card] } });
    s = bot(pass1(cast(s, 'Murder', [obj(s, 'Serra Angel')])));
    expect(s.zones.stack.length).toBe(2);
    for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = s.pending.player === 'p2' ? bot(s) : pass1(s);
    expect(find(s, 'Serra Angel', 'battlefield')).toBeTruthy();
  });
  it('C5-85: Titanic Growth in the first-strike damage step; the computer Fogs', () => {
    let s = sc({ p1: { battlefield: [{ name: 'Youthful Knight', since: -1 }, { name: 'Llanowar Elves', since: -1 }, 'Forest', 'Forest'], hand: ['Titanic Growth'] },
      p2: { battlefield: ['Forest'], hand: ['Fog'] } });
    s.players[1]!.life = 7;
    s = attackAll(s);
    while (!(s.turn.step === 'combatDamage' && s.pending?.player === 'p1' && s.pending.kind === 'priority')) s = s.pending.player === 'p2' ? bot(s) : pass1(s);
    s = pass1(cast(s, 'Titanic Growth', [obj(s, 'Llanowar Elves')]));
    s = finishTurn(s);
    expect(s.result).toBeNull();
  });
  it('C5-90: Alice bolts the computer\'s unblocked Hill Giant; it saves it with Giant Growth', () => {
    let s = sc({ p1: { battlefield: ['Mountain'], hand: ['Lightning Bolt'] }, p2: { battlefield: ['Forest', { name: 'Hill Giant', since: -1 }], hand: ['Giant Growth'] } });
    s.players[0]!.life = 20;
    s = toBobsBlockers(s);
    s = bot(pass1(cast(s, 'Lightning Bolt', [obj(s, 'Hill Giant')])));
    expect(s.zones.stack.length).toBe(2);
  });
});

describe('winning with what it holds', () => {
  for (const [lifeAt, mountains] of [[6, 3], [8, 3]] as const) it(`C5-82: an unblocked Shivan Dragon, Alice at ${lifeAt}, ${mountains} Mountains open: the computer firebreathes for the win`, () => {
    let s = sc({ p1: {}, p2: { battlefield: [...Array<string>(mountains).fill('Mountain'), { name: 'Shivan Dragon', since: -1 }] } });
    s.players[0]!.life = lifeAt;
    s = run(s, 2);
    expect(s.result?.winner).toBe('p2');
  });
  it('C5-82: with no lethal in reach and nothing else to spend it on, the Dragon breathes fire with its three spare Mountains (8 damage)', () => {
    let s = sc({ p1: {}, p2: { battlefield: ['Mountain', 'Mountain', 'Mountain', { name: 'Shivan Dragon', since: -1 }] } });
    s.players[0]!.life = 20;
    s = run(s, 2);
    expect(lifeOf(s, 'p1')).toBe(12);
  });
  it('C5-83: Grizzly Bears unblocked, Alice at 8, two Giant Growths: the computer casts both', () => {
    let s = sc({ p2: { battlefield: ['Forest', 'Forest', { name: 'Grizzly Bears', since: -1 }], hand: ['Giant Growth', 'Giant Growth'] } });
    s.players[0]!.life = 8;
    s = run(s, 2);
    expect(s.result?.winner).toBe('p2');
  });
  it('C5-84: Seal of Fire, Alice at 2: the computer sacrifices it', () => {
    let s = sc({ p2: { battlefield: ['Mountain', 'Mountain', 'Seal of Fire'] } });
    s.players[0]!.life = 2;
    s = run(s, 2);
    expect(s.result?.winner).toBe('p2');
  });
  it('C5-84: Seal of Fire, Alice at 20: the computer keeps it', () => {
    let s = sc({ p2: { battlefield: ['Mountain', 'Mountain', 'Seal of Fire'] } });
    s = run(s, 2);
    expect(find(s, 'Seal of Fire', 'battlefield')).toBeTruthy();
  });
  it('C5-87: Glistener Elf unblocked, Alice at 7 poison: the computer casts Giant Growth', () => {
    let s = sc({ p2: { battlefield: ['Forest', { name: 'Glistener Elf', since: -1 }], hand: ['Giant Growth'] } });
    s.players[0]!.poison = 7;
    s = run(s, 2);
    expect(s.result?.winner).toBe('p2');
  });
  it('C5-87: Colossal Dreadmaw blocked by Hill Giant, Alice at 6: Giant Growth tramples over for the win', () => {
    let s = sc({ p1: { battlefield: [{ name: 'Hill Giant', since: -1 }] }, p2: { battlefield: ['Forest', { name: 'Colossal Dreadmaw', since: -1 }], hand: ['Giant Growth'] } });
    s.players[0]!.life = 6;
    s = run(s, 2, (x) => [{ blocker: find(x, 'Hill Giant', 'battlefield'), attacker: find(x, 'Colossal Dreadmaw', 'battlefield') }]);
    expect(s.result?.winner).toBe('p2');
  });
  it('C5-88: Lightning Bolt and Shock in hand, Alice at 5: the computer casts both at her', () => {
    let s = sc({ p1: { battlefield: [{ name: 'Serra Angel', since: -1 }] }, p2: { battlefield: ['Mountain', 'Mountain'], hand: ['Lightning Bolt', 'Shock'] } });
    s.players[0]!.life = 5;
    s.players[1]!.life = 3;
    s = run(s, 2);
    expect(s.result?.winner).toBe('p2');
  });
  // with one Mountain the two can't both be cast now; the burn in hand still finishes her, so one goes at her at the end of her turn and the other on
  // the computer's turn (the burn plan, score.ts#burnPlan)
  it('C5-88: Lightning Bolt and Shock with one Mountain, Alice at 5: one at the end of her turn, the other on the next', () => {
    let s = sc({ p1: { battlefield: [{ name: 'Serra Angel', since: -1 }] }, p2: { battlefield: ['Mountain'], hand: ['Lightning Bolt', 'Shock'] } });
    s.players[0]!.life = 5;
    s = run(s, 1);
    expect(lifeOf(s, 'p1')).toBeLessThan(5);
    s = run(s, 2);
    expect(s.result?.winner).toBe('p2');
  });
});

describe('no cards wasted on what does not matter', () => {
  it('choosing Lightning Bolt\'s target with one Mountain: Shock can\'t be cast too, so the Bolt goes to the Bears', () => {
    let s = sc({ p1: { battlefield: [{ name: 'Grizzly Bears', since: -1 }] }, p2: { battlefield: ['Mountain'], hand: ['Lightning Bolt', 'Shock'] } });
    s.players[0]!.life = 5;
    s = run(s, 1);
    expect(lifeOf(s, 'p1')).toBe(5);
  });
  it('Blood Tithe makes the computer lose 3 life at 3: Mending Hands prevents damage, not life loss, so it keeps it', () => {
    let s = sc({ p1: { battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp'], hand: ['Blood Tithe'] }, p2: { battlefield: ['Plains'], hand: ['Mending Hands'] } });
    s.players[1]!.life = 3;
    while (s.turn.step !== 'main1') s = pass1(s);
    s = bot(pass1(cast(s, 'Blood Tithe')));
    expect(s.log.some((e) => e.text.startsWith('Bob casts Mending Hands'))).toBe(false);
  });
  it('Frost Breath only taps the computer\'s Serra Angel: Blossoming Defense is kept', () => {
    let s = sc({ p1: { battlefield: ['Island', 'Island', 'Island'], hand: ['Frost Breath'] }, p2: { battlefield: ['Forest', 'Serra Angel'], hand: ['Blossoming Defense'] } });
    while (s.turn.step !== 'main1') s = pass1(s);
    s = bot(pass1(cast(s, 'Frost Breath', [obj(s, 'Serra Angel')])));
    expect(s.log.some((e) => e.text.startsWith('Bob casts Blossoming Defense'))).toBe(false);
  });
  it('Giant Growth with Lightning Bolt but no red mana: the pump is not cast for a lethal it can\'t finish', () => {
    let s = sc({ p2: { battlefield: ['Forest', 'Forest', { name: 'Grizzly Bears', since: -1 }], hand: ['Giant Growth', 'Lightning Bolt'] } });
    s.players[0]!.life = 7;
    s = run(s, 2);
    expect(lifeOf(s, 'p1')).toBe(5);
  });
  it('Bottle Gnomes is sacrificed for 3 life against a lethal Lightning Bolt', () => {
    let s = sc({ p1: { battlefield: ['Mountain'], hand: ['Lightning Bolt'] }, p2: { battlefield: ['Plains', 'Bottle Gnomes'] } });
    s.players[1]!.life = 3;
    s = bot(pass1(cast(s, 'Lightning Bolt', [{ kind: 'player', id: 'p2' }])));
    s = finishTurn(s);
    expect(s.result).toBeNull();
  });
});

describe('counterspells: a sweeper is worth one when it takes something of the computer\'s', () => {
  const wrath = (bobs: (string | { name: string; since: number })[]): S => {
    let s = sc({ p1: { battlefield: ['Plains', 'Plains', 'Plains', 'Plains', ...['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'].map((name) => ({ name, since: -1 }))], hand: ['Wrath of God'] },
      p2: { battlefield: ['Island', 'Island', ...bobs], hand: ['Counterspell'] } });
    s.players[1]!.life = 20;
    while (s.turn.step !== 'main1') s = pass1(s);
    return bot(pass1(cast(s, 'Wrath of God')));
  };
  it('Wrath of God that kills only its caster\'s creatures is not countered', () => {
    const s = wrath([]);
    expect(s.log.some((e) => e.text.startsWith('Bob casts Counterspell'))).toBe(false);
  });
  it('Wrath of God that kills the computer\'s Serra Angel is countered', () => {
    expect(wrath([{ name: 'Serra Angel', since: -1 }]).zones.stack.length).toBe(2);
  });
  it('Plague Wind ("destroy all creatures you don\'t control", read from its caster\'s side) aimed at the computer\'s Serra Angels is countered', () => {
    let s = sc({ p1: { battlefield: [...Array<string>(9).fill('Swamp'), { name: 'Grizzly Bears', since: -1 }], hand: ['Plague Wind'] },
      p2: { battlefield: ['Island', 'Island', { name: 'Serra Angel', since: -1 }, { name: 'Serra Angel', since: -1 }], hand: ['Counterspell'] } });
    while (s.turn.step !== 'main1') s = pass1(s);
    s = bot(pass1(cast(s, 'Plague Wind')));
    expect(s.zones.stack.length).toBe(2);
  });
});
