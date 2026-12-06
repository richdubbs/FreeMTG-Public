/**
 * The computer and the plays the general scoring gave nothing:
 *  - ninjutsu (CR 702.49a): a Ninja in the hand takes the place of an unblocked attacker in the declare blockers step;
 *  - foretell (CR 702.143a, 116.2h): {2} with the mana its other plays leave, the card cast later for its foretell cost;
 *  - suspend (CR 702.62a, 116.2f): Rift Bolt suspended for {R} instead of cast for {2}{R};
 *  - plot (CR 702.170a, 116.2k): a haste creature plotted with the mana left after combat instead of cast then;
 *  - a vote among objects with nothing to vote for (CR 701.38a): Council's Judgment is not cast;
 *  - a four-player Council's Judgment: every computer votes for an opponent's permanent (CR 701.38a).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, legalActions, viewFor, type Action, type GameState, type OracleCard } from '@openmtg/engine';
import { act as mpAct, drive, find as mpFind, mpScenario, pass as mpPass } from '../../engine/test/m12/rules/helpers';
import { act, castAuto, put, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const card = (o: Partial<OracleCard>) => compileCard({ layout: 'normal', colors: [], ...o } as OracleCard);
const NINJA = card({ name: 'Ninja of the Deep Hours', mana_cost: '{3}{U}', type_line: 'Creature — Human Ninja', power: '2', toughness: '2', colors: ['U'], keywords: ['Ninjutsu'],
  oracle_text: 'Ninjutsu {1}{U} ({1}{U}, Return an unblocked attacker you control to hand: Put this card onto the battlefield from your hand tapped and attacking.)\nWhenever this creature deals combat damage to a player, you may draw a card.' });
const LOOTER = card({ name: 'Looter il-Kor', mana_cost: '{1}{U}', type_line: 'Creature — Kor Rogue', power: '1', toughness: '1', colors: ['U'], keywords: ['Shadow'],
  oracle_text: 'Shadow (This creature can block or be blocked by only creatures with shadow.)\nWhenever this creature deals damage to an opponent, draw a card, then discard a card.' });
const SAW = card({ name: 'Saw It Coming', mana_cost: '{1}{U}{U}', type_line: 'Instant', colors: ['U'], keywords: ['Foretell'],
  oracle_text: 'Counter target spell.\nForetell {1}{U} (During your turn, you may pay {2} and exile this card from your hand face down. Cast it on a later turn for its foretell cost.)' });
const RIFT = card({ name: 'Rift Bolt', mana_cost: '{2}{R}', type_line: 'Sorcery', colors: ['R'], keywords: ['Suspend'],
  oracle_text: 'Rift Bolt deals 3 damage to any target.\nSuspend 1—{R} (Rather than cast this card from your hand, you may pay {R} and exile it with a time counter on it. At the beginning of your upkeep, remove a time counter. When the last is removed, you may cast it without paying its mana cost.)' });
const SLICK = card({ name: 'Slickshot Show-Off', mana_cost: '{1}{R}', type_line: 'Creature — Bird Wizard', power: '1', toughness: '2', colors: ['R'], keywords: ['Flying', 'Plot', 'Haste'],
  oracle_text: 'Flying, haste\nWhenever you cast a noncreature spell, this creature gets +2/+0 until end of turn.\nPlot {1}{R} (You may pay {1}{R} and exile this card from your hand. Cast it as a sorcery on a later turn without paying its mana cost. Plot only as a sorcery.)' });

const texts = (s: GameState): string[] => s.log.map((l) => (l as { text: string }).text);

/** p1 = the computer (every decision of p2 that is not priority too); p2 passes priority, or casts `p2cast` in its first main phase. */
function computerTurns(s: GameState, last: number, p2cast?: string): GameState {
  for (let n = 0; n < 400 && !s.result && s.turn.number <= last; n++) {
    const d = s.pending!;
    if (p2cast && d.player === 'p2' && d.kind === 'priority' && s.turn.step === 'main1' && s.zones.stack.length === 0) {
      const c = legalActions(s, 'p2').find((l) => l.label === `Cast ${p2cast}`);
      if (c) { s = act(s, c.action); continue; }
    }
    const v = viewFor(s, d.player);
    s = applyAction(s, d.player === 'p1' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: d.player }).state;
  }
  return s;
}

describe('ninjutsu (CR 702.49a)', () => {
  it('Ninja of the Deep Hours replaces the unblocked Looter il-Kor in the declare blockers step', () => {
    let s = scenario(['Island'], { p1: { hand: ['Ninja of the Deep Hours'], battlefield: ['Island', 'Island', 'Looter il-Kor'] }, defs: [NINJA, LOOTER] });
    s = computerTurns(s, 1);
    const log = texts(s);
    expect(log.some((t) => /activates Ninja of the Deep Hours: Ninjutsu/.test(t))).toBe(true);
    expect(log).toContain('Ninja of the Deep Hours deals 2 combat damage to Bob.');
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(18);
  });
  it('a Ninja smaller than the unblocked attacker stays in the hand', () => {
    let s = scenario(['Island', 'Hill Giant'], { p1: { hand: ['Ninja of the Deep Hours'], battlefield: ['Island', 'Island', 'Hill Giant'] }, defs: [NINJA] });
    s = computerTurns(s, 1);
    expect(texts(s).some((t) => /Ninjutsu/.test(t))).toBe(false);
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(17);
  });
});

describe('foretell (CR 702.143a)', () => {
  it('Saw It Coming is foretold with spare mana and cast from exile against a spell worth countering', () => {
    let s = scenario(['Island', 'Mountain', 'Hill Giant'], { p1: { hand: ['Saw It Coming'], battlefield: ['Island', 'Island', 'Island', 'Island'] }, p2: { hand: ['Hill Giant'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain'] }, defs: [SAW] });
    s = computerTurns(s, 2, 'Hill Giant');
    const log = texts(s);
    expect(log.some((t) => /Alice foretells a card/.test(t))).toBe(true);
    expect(log.some((t) => /Alice casts Saw It Coming/.test(t))).toBe(true);
    expect(log.some((t) => /Hill Giant is countered/.test(t))).toBe(true);
  });
  it('with three lands the computer keeps Saw It Coming in the hand (it could not cast it for its foretell cost after paying {2})', () => {
    let s = scenario(['Island'], { p1: { hand: ['Saw It Coming'], battlefield: ['Island', 'Island', 'Island'] }, defs: [SAW] });
    s = computerTurns(s, 1);
    expect(texts(s).some((t) => /foretells/.test(t))).toBe(false);
  });
});

describe('suspend and plot (CR 702.62a, 702.170a)', () => {
  it('Rift Bolt is suspended for {R} with the mana Slickshot Show-Off leaves, and cast for free on the next turn', () => {
    let s = scenario(['Mountain', 'Grizzly Bears'], { p1: { hand: ['Rift Bolt', 'Slickshot Show-Off'], battlefield: ['Mountain', 'Mountain', 'Mountain'] }, p2: { battlefield: ['Grizzly Bears'] }, defs: [RIFT, SLICK] });
    s = computerTurns(s, 3);
    const log = texts(s);
    expect(log.some((t) => /Alice casts Slickshot Show-Off/.test(t))).toBe(true);
    expect(log.some((t) => /suspend/i.test(t) && /Rift Bolt/.test(t))).toBe(true);
    expect(log.some((t) => /Alice pays \{2\}\{R\}/.test(t))).toBe(false);
    expect(log).toContain('Rift Bolt deals 3 damage to Grizzly Bears.');
  });
  it('a haste creature in the hand after combat is plotted with the mana left, then cast for free on the next turn', () => {
    let s = scenario(['Mountain'], { p1: { battlefield: ['Mountain', 'Mountain'] }, defs: [SLICK] });
    while (s.turn.step !== 'main2') s = act(s, { type: 'pass', player: s.pending!.player });
    put(s, 'p1', 'hand', 'Slickshot Show-Off');
    s = computerTurns(s, 3);
    const log = texts(s);
    expect(log.some((t) => /Alice plots/.test(t) || /plot/i.test(t) && /Slickshot/.test(t))).toBe(true);
    expect(log.some((t) => /Alice casts Slickshot Show-Off/.test(t))).toBe(true);
    expect(log.some((t) => /Slickshot Show-Off deals 1 combat damage to Bob/.test(t))).toBe(true);
  });
});

describe('plot: never a card the computer would never cast', () => {
  it('a sorcery whose text is resolved by hand is not plotted', () => {
    const ODD = card({ name: 'Test Odd Plot', mana_cost: '{2}{R}', type_line: 'Sorcery', colors: ['R'], keywords: ['Plot'], oracle_text: 'Each player names a song and hums it backwards.\nPlot {1}{R} (You may pay {1}{R} and exile this card from your hand. Cast it as a sorcery on a later turn without paying its mana cost. Plot only as a sorcery.)' });
    let s = scenario(['Mountain'], { p1: { battlefield: ['Mountain', 'Mountain'] }, defs: [ODD] });
    while (s.turn.step !== 'main2') s = act(s, { type: 'pass', player: s.pending!.player });
    put(s, 'p1', 'hand', 'Test Odd Plot');
    s = computerTurns(s, 1);
    expect(texts(s).some((t) => /plot/i.test(t))).toBe(false);
  });
});

describe('a vote among objects (CR 701.38a)', () => {
  it('Council\'s Judgment is not cast when no nonland permanent the computer doesn\'t control is on the battlefield', () => {
    let s = scenario(['Plains', "Council's Judgment"], { p1: { hand: ["Council's Judgment"], battlefield: ['Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Plains'] } });
    s = computerTurns(s, 1);
    expect(texts(s).some((t) => /casts Council's Judgment/.test(t))).toBe(false);
  });
  it('it is cast when there is one', () => {
    let s = scenario(['Plains', "Council's Judgment", 'Serra Angel'], { p1: { hand: ["Council's Judgment"], battlefield: ['Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Serra Angel'] } });
    s = computerTurns(s, 1);
    expect(texts(s).some((t) => /casts Council's Judgment/.test(t))).toBe(true);
  });
  it('four players: no computer votes for its own permanent', () => {
    let s = mpScenario({ players: 4, cards: ['Plains', "Council's Judgment", 'Hill Giant', 'Elite Vanguard', 'Propaganda'], zones: {
      p1: { hand: ["Council's Judgment"], battlefield: ['Plains', 'Plains', 'Plains'] },
      p2: { battlefield: ['Propaganda', 'Elite Vanguard'] }, p3: { battlefield: ['Elite Vanguard'] }, p4: { battlefield: ['Hill Giant'] } } });
    s = drive(mpAct(s, { type: 'cast', player: 'p1', card: mpFind(s, "Council's Judgment", 'hand', 'p1') }));
    const votes: [string, string][] = [];
    for (let i = 0; i < 40 && s.zones.stack.length > 0; i++) {
      const d = s.pending!;
      if (d.kind === 'priority') { s = mpPass(s); continue; }
      const a = chooseAction(viewFor(s, d.player), d, 'v') as Extract<Action, { type: 'answer' }>;
      if (d.kind === 'chooseObjects') for (const id of (a.answer as { ids: string[] }).ids) votes.push([d.player, s.objects[id]!.controller]);
      s = act(s, a);
    }
    expect(votes.length).toBe(4);
    for (const [voter, owner] of votes) expect(owner).not.toBe(voter);
  });
});

describe('ninjutsu: no swap for an equal creature', () => {
  it('an unblocked Ninja of the Deep Hours is not swapped for the Ninja in the hand again and again', () => {
    let s = scenario(['Island'], { p1: { hand: ['Ninja of the Deep Hours'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Island', 'Island', { name: 'Ninja of the Deep Hours' }] }, defs: [NINJA] });
    s = computerTurns(s, 1);
    expect(texts(s).filter((t) => /Ninjutsu/.test(t)).length).toBe(0);
    expect(texts(s)).toContain('Ninja of the Deep Hours deals 2 combat damage to Bob.');
  });
  it('a Ninja already attacking unblocked beside a Looter: the Looter goes back, once', () => {
    let s = scenario(['Island'], { p1: { hand: ['Ninja of the Deep Hours'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Island', 'Island', 'Ninja of the Deep Hours', 'Looter il-Kor'] }, defs: [NINJA, LOOTER] });
    s = computerTurns(s, 1);
    expect(texts(s).filter((t) => /activates Ninja of the Deep Hours: Ninjutsu/.test(t)).length).toBe(1);
    expect(texts(s).some((t) => /returns Looter il-Kor to their hand/.test(t))).toBe(true);
  });
  it('the cost returns the least valuable unblocked attacker (Looter il-Kor, not Serra Angel)', () => {
    let s = scenario(['Island', 'Serra Angel'], { p1: { hand: ['Ninja of the Deep Hours'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Serra Angel', 'Looter il-Kor'] }, defs: [NINJA, LOOTER] });
    s = computerTurns(s, 1);
    expect(texts(s).some((t) => /returns Looter il-Kor to their hand/.test(t))).toBe(true);
    expect(texts(s).some((t) => /returns Serra Angel to their hand/.test(t))).toBe(false);
  });
  it('under "Creatures get -1/-0" an attacking Ninja is not swapped for the Ninja in the hand again and again', () => {
    const SHRINK = card({ name: 'Test Shrinking Field', mana_cost: '{2}{B}', type_line: 'Enchantment', oracle_text: 'Creatures get -1/-0.', colors: ['B'] });
    let s = scenario(['Island'], { p1: { hand: ['Ninja of the Deep Hours'], battlefield: [...Array(8).fill('Island'), 'Ninja of the Deep Hours'] }, p2: { battlefield: ['Test Shrinking Field'] }, defs: [NINJA, SHRINK] });
    s = computerTurns(s, 1);
    expect(texts(s).filter((t) => /Ninjutsu/.test(t)).length).toBe(0);
  });
  it('a Ninja that entered by ninjutsu is not swapped for another Ninja in the hand', () => {
    let s = scenario(['Island'], { p1: { hand: ['Ninja of the Deep Hours', 'Ninja of the Deep Hours', 'Ninja of the Deep Hours'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Island', 'Island', 'Looter il-Kor'] }, defs: [NINJA, LOOTER] });
    s = computerTurns(s, 1);
    expect(texts(s).filter((t) => /activates Ninja of the Deep Hours: Ninjutsu/.test(t)).length).toBe(1);
  });
});

describe('offers to the other players (CR 608.2d)', () => {
  it('four players: no computer accepts an opponent\'s Tempt with Vengeance', () => {
    let s = mpScenario({ players: 4, cards: ['Mountain', 'Tempt with Vengeance'], zones: {
      p1: { hand: ['Tempt with Vengeance'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain'] }, p2: {}, p3: {}, p4: {} } });
    s = drive(mpAct(s, { type: 'cast', player: 'p1', card: mpFind(s, 'Tempt with Vengeance', 'hand', 'p1'), x: 2 } as Action));
    const answers: [string, boolean][] = [];
    for (let i = 0; i < 60 && s.zones.stack.length > 0; i++) {
      const d = s.pending!;
      if (d.kind === 'priority') { s = mpPass(s); continue; }
      const a = chooseAction(viewFor(s, d.player), d, 't') as Extract<Action, { type: 'answer' }>;
      if (d.kind === 'yesNo') answers.push([d.player, (a.answer as { yes: boolean }).yes]);
      s = act(s, a);
    }
    expect(answers.map(([p]) => p)).toEqual(['p2', 'p3', 'p4']);
    expect(answers.every(([, yes]) => !yes)).toBe(true);
  });
  for (const target of ['p1', 'p2'] as const) {
    it(`Browbeat (target ${target}): the computer at 3 life does not take the 5 damage`, () => {
      let s = scenario(['Mountain', 'Browbeat'], { p1: { hand: ['Browbeat'], battlefield: ['Mountain', 'Mountain', 'Mountain'] } });
      s.players.find((p) => p.id === 'p2')!.life = 3;
      s = castAuto(s, 'Browbeat', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: target }] } as never] });
      for (let n = 0; n < 40 && !s.result && s.zones.stack.length > 0; n++) {
        const d = s.pending!; const v = viewFor(s, d.player);
        if (d.kind === 'priority') { s = act(s, { type: 'pass', player: d.player }); continue; }
        s = act(s, d.player === 'p2' ? chooseAction(v, v.pending!, 'k') : { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'yesNo', yes: false } } as Action);
      }
      expect(s.players.find((p) => p.id === 'p2')!.life).toBe(3);
    });
  }
});
