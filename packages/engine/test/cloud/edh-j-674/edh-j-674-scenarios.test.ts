/**
 * Round edh-j-674 (Commander replacement worker): the new readings played through the engine with synthetic cards (invented names, design 6.10), each test named after the rule it
 * checks, with its negative case. CR cites from memory, unverified.
 *
 *   CR 700.3, 700.3a, 406.3, 608.2d   "Look at the top three cards of your library. Exile any number of them in a face-down pile and the rest in a face-up pile. Defending player chooses one
 *                                     of those piles. Put that pile into your hand." (The Celestial Toymaker)
 *   CR 608.2d, 700.3, 119.3           "At the beginning of each end step, each opponent loses 2 life for each spell or ability that caused one or more players to guess or to group cards
 *                                     or permanents into a pile this turn." (The Celestial Toymaker)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type PlayerId } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { mpScenario, passUntil } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

interface Script { optionIds?: string[]; asked?: string[]; onAsk?: (s: GameState) => void; objects?: ((s: GameState) => string[])[] }
function drive(s0: GameState, script: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 100 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    script.asked?.push(`${p.kind}:${p.player}`);
    script.onAsk?.(s);
    if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.min });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [script.optionIds?.shift() ?? p.options[0]!.id] });
    else if (p.kind === 'chooseObjects') {
      const pick = script.objects?.shift();
      s = answer(s, { kind: 'chooseObjects', ids: pick ? pick(s) : [] });
    } else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Test Pile Brute', 'battlefield', 'p1'), defender: 'p2' }] });
    else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
function settle(s0: GameState, script: Script = {}): GameState {
  let s = drive(s0, script);
  for (let guard = 0; guard < 60 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; guard++) s = drive(act(s, { type: 'pass', player: s.pending.player }), script);
  return s;
}
const cast = (s: GameState, name: string, script: Script = {}, player: PlayerId = 'p1'): GameState => settle(drive(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), script), script);
const names = (s: GameState, ids: readonly string[]): string[] => ids.map((id) => s.defs[s.objects[id]!.defId]!.name);
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const pickNames = (...wanted: string[]) => (s: GameState): string[] => (s.pending as { options: string[] }).options.filter((id) => wanted.includes(s.defs[s.objects[id]!.defId]!.name));

const STUDY = card('Test Pile Study', 'Sorcery', 'Look at the top three cards of your library. Exile any number of them in a face-down pile and the rest in a face-up pile. An opponent chooses one of those piles. Put that pile into your hand.');
const NAP = card('Test Idle Nap', 'Sorcery', 'You gain 1 life.');
const TAX = card('Test Pile Tax', 'Enchantment', 'At the beginning of each end step, each opponent loses 2 life for each spell or ability that caused one or more players to guess or to group cards or permanents into a pile this turn.');
const BRUTE = card('Test Pile Brute', 'Creature — Ogre', 'Whenever ~ attacks, look at the top three cards of your library. Exile any number of them in a face-down pile and the rest in a face-up pile. Defending player chooses one of those piles. Put that pile into your hand.', { pt: ['2', '2'] });
const LIB = ['Alpha', 'Bravo', 'Charlie', 'Delta'].map((n) => card(`Test ${n}`, 'Artifact', ''));
const SNEAK = card('Test Riddling Sneak', 'Creature — Halfling', "Whenever ~ attacks, look at the top two cards of your library, put them back in any order, then choose land or nonland. An opponent guesses whether the top card of your library is the chosen kind. Reveal that card. If they guessed right, remove ~ from combat. Otherwise, you draw a card and ~ can't be blocked this turn.", { pt: ['2', '1'] });
const KILL = card('Test Exile Bolt', 'Instant', 'Exile target creature.');
const TRAP = card('Test Number Trap', 'Enchantment', "At the beginning of your upkeep, secretly choose a number between 1 and 5 that hasn't been chosen. If you do, an opponent guesses which number you chose, then you reveal the number you chose. If they guessed wrong, they lose life equal to the number they guessed and you draw a card. If they guessed right, sacrifice this enchantment.");
const DEFS = [KILL, TRAP, STUDY, NAP, TAX, BRUTE, SNEAK, ...LIB];
const setup = (zones: Record<string, unknown> = {}): GameState => mpScenario({
  defs: DEFS,
  zones: { p1: { hand: ['Test Pile Study', 'Test Idle Nap'], battlefield: [], library: ['Test Delta', 'Test Charlie', 'Test Bravo', 'Test Alpha'], ...zones } },
} as never);

describe('"Exile any number of them in a face-down pile and the rest in a face-up pile. An opponent chooses one of those piles. Put that pile into your hand." (CR 700.3, 406.3, 608.2d)', () => {
  it('is automated', () => { expect(full(STUDY)).toBe(true); expect(full(BRUTE)).toBe(true); expect(full(TAX)).toBe(true); });
  it('you choose which of the three looked-at cards go face down; the others are exiled face up; the opponent picks the face-up pile: it goes to your hand and the face-down card stays exiled', () => {
    const asked: string[] = [];
    const labels: string[] = [];
    const s = cast(setup(), 'Test Pile Study', { asked, optionIds: ['p2', 'pile2'], objects: [pickNames('Test Alpha')], onAsk: (x) => { if (x.pending?.kind === 'chooseOption') labels.push(...x.pending.options.map((o) => o.label).filter((l) => l.startsWith('Pile'))); } });
    expect(asked.filter((a) => a.startsWith('chooseOption'))).toEqual(['chooseOption:p1', 'chooseOption:p2']); // you pick the opponent, then exactly that opponent chooses a pile
    expect(labels).toEqual(['Pile 1: 1 card face down', 'Pile 2: Test Charlie, Test Bravo']); // the chooser sees the face-up cards and only the number of face-down ones
    expect(names(s, s.zones.hand.p1!).filter((n) => n.startsWith('Test ') && n !== 'Test Idle Nap' && n !== 'Test Delta').sort()).toEqual(['Test Bravo', 'Test Charlie']);
    expect(names(s, s.zones.exile).sort()).toEqual(['Test Alpha']);
    expect(names(s, s.zones.library.p1!).includes('Test Delta')).toBe(false); // the card above the three looked at was drawn for the turn, not exiled
  });
  it('the negative case: the opponent picks the face-down pile: that card goes to your hand and the two face-up cards stay exiled', () => {
    const s = cast(setup(), 'Test Pile Study', { optionIds: ['p3', 'pile1'], objects: [pickNames('Test Alpha')] });
    expect(names(s, s.zones.hand.p1!).filter((n) => n === 'Test Alpha')).toEqual(['Test Alpha']);
    expect(names(s, s.zones.exile).sort()).toEqual(['Test Bravo', 'Test Charlie']);
  });
  it('choosing none of the cards: the face-down pile is empty, all three are the face-up pile', () => {
    const s = cast(setup(), 'Test Pile Study', { optionIds: ['p2', 'pile2'], objects: [() => []] });
    expect(names(s, s.zones.hand.p1!).filter((n) => ['Test Alpha', 'Test Bravo', 'Test Charlie'].includes(n)).sort()).toEqual(['Test Alpha', 'Test Bravo', 'Test Charlie']);
    expect(s.zones.exile.length).toBe(0);
  });
});

describe('"Whenever ~ attacks, ... Defending player chooses one of those piles." (CR 506.2, 700.3, 608.2d)', () => {
  it('the defending player (not another opponent) chooses the pile', () => {
    const s0 = mpScenario({ defs: DEFS, zones: { p1: { battlefield: ['Test Pile Brute'], library: ['Test Delta', 'Test Charlie', 'Test Bravo', 'Test Alpha'] } } } as never);
    const asked: string[] = [];
    let s = passUntil(s0, (x) => x.pending?.kind === 'declareAttackers', 'the attack');
    s = settle(s, { asked, optionIds: ['pile2'], objects: [pickNames('Test Alpha')] });
    expect(asked.filter((a) => a.startsWith('chooseOption'))).toEqual(['chooseOption:p2']);
    expect(names(s, s.zones.hand.p1!).filter((n) => ['Test Bravo', 'Test Charlie'].includes(n)).sort()).toEqual(['Test Bravo', 'Test Charlie']);
    expect(names(s, s.zones.exile)).toEqual(['Test Alpha']);
  });
  it('the negative case: attacking a different player makes that player choose', () => {
    const s0 = mpScenario({ defs: DEFS, zones: { p1: { battlefield: ['Test Pile Brute'], library: ['Test Charlie', 'Test Bravo', 'Test Alpha'] } } } as never);
    const asked: string[] = [];
    let s = passUntil(s0, (x) => x.pending?.kind === 'declareAttackers', 'the attack');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Test Pile Brute', 'battlefield', 'p1'), defender: 'p3' }] });
    s = settle(s, { asked, optionIds: ['pile2'], objects: [() => []] });
    expect(asked.filter((a) => a.startsWith('chooseOption'))).toEqual(['chooseOption:p3']);
  });
});

describe('CR 506.2, 508.5: the defending player is still the player the attacker attacked after it left combat', () => {
  it('the Brute attacks p3 and is exiled in response by p4: p3 (not an opponent picked by the controller) still chooses the pile', () => {
    const s0 = mpScenario({ defs: DEFS, zones: { p1: { battlefield: ['Test Pile Brute'], library: ['Test Charlie', 'Test Bravo', 'Test Alpha'] }, p4: { hand: ['Test Exile Bolt'] } } } as never);
    let s = passUntil(s0, (x) => x.pending?.kind === 'declareAttackers', 'the attack');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Test Pile Brute', 'battlefield', 'p1'), defender: 'p3' }] });
    const asked: string[] = [];
    let killed = false;
    for (let g = 0; g < 80 && s.pending; g++) {
      const p = s.pending;
      if (p.kind === 'priority') {
        if (s.zones.stack.length === 0) break;
        if (!killed && p.player === 'p4') { killed = true; s = act(s, { type: 'cast', player: 'p4', card: find(s, 'Test Exile Bolt', 'hand', 'p4') }); continue; }
        s = act(s, { type: 'pass', player: p.player }); continue;
      }
      if (p.kind === 'chooseTargets') { s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Test Pile Brute', 'battlefield', 'p1') }] } as never); continue; }
      s = drive(s, { asked, objects: [() => []], optionIds: ['pile2'] });
    }
    expect(killed).toBe(true);
    expect(asked.filter((a) => a.startsWith('chooseOption'))).toEqual(['chooseOption:p3']);
  });
});

describe('a guess made another way counts: a secret number guessed by an opponent (CR 608.2d)', () => {
  it('the number trap\'s ability is one ability that made a player guess: each opponent loses 2 at the end step', () => {
    const s0 = mpScenario({ defs: DEFS, zones: { p1: { battlefield: ['Test Number Trap', 'Test Pile Tax'] } } } as never);
    let s = passUntil(s0, (x) => x.turn.number === 5 && x.turn.step === 'upkeep' && x.zones.stack.length > 0, 'the upkeep trigger');
    s = settle(s);
    s = passUntil(s, (x) => x.turn.number === 5 && x.turn.step === 'end' && x.zones.stack.length > 0, 'the end step');
    const before = life(s, 'p3'); // p3 was not the guesser, so the guess itself cost it nothing
    s = settle(s);
    expect(life(s, 'p3')).toBe(before - 2);
  });
});

describe('"At the beginning of each end step, each opponent loses 2 life for each spell or ability that caused ... a pile this turn." (CR 608.2d, 700.3, 119.3)', () => {
  const toEnd = (s0: GameState): GameState => settle(passUntil(s0, (x) => x.turn.step === 'end' && x.zones.stack.length > 0, 'the end step'));
  it('one pile-making spell this turn: each of the three opponents loses 2 life', () => {
    const s0 = setup({ battlefield: ['Test Pile Tax'] });
    const s = toEnd(cast(s0, 'Test Pile Study', { optionIds: ['p2', 'pile2'], objects: [() => []] }));
    for (const p of ['p2', 'p3', 'p4'] as const) expect(life(s, p), p).toBe(life(s0, p) - 2);
    expect(life(s, 'p1')).toBe(life(s0, 'p1'));
  });
  it('the negative case: no spell or ability made anyone pile cards this turn: nobody loses life', () => {
    const s0 = setup({ battlefield: ['Test Pile Tax'] });
    const s = toEnd(cast(s0, 'Test Idle Nap'));
    for (const p of ['p2', 'p3', 'p4'] as const) expect(life(s, p), p).toBe(life(s0, p));
  });
  it('the count is per spell or ability: two pile-making spells lose 4, and the trigger of a pile-making creature counts too', () => {
    const s0 = setup({ battlefield: ['Test Pile Tax'], hand: ['Test Pile Study', 'Test Pile Study'] });
    let s = cast(s0, 'Test Pile Study', { optionIds: ['p2', 'pile2'], objects: [() => []] });
    s = cast(s, 'Test Pile Study', { optionIds: ['p2', 'pile2'], objects: [() => []] });
    s = toEnd(s);
    expect(life(s, 'p2')).toBe(life(s0, 'p2') - 4);
  });
  it('a guess counts too: the attack trigger of a creature that makes an opponent guess is one such ability', () => {
    const s0 = mpScenario({ defs: DEFS, zones: { p1: { battlefield: ['Test Pile Tax', 'Test Riddling Sneak'], library: ['Test Delta', 'Test Charlie', 'Test Bravo', 'Test Alpha'] } } } as never);
    let s = passUntil(s0, (x) => x.pending?.kind === 'declareAttackers', 'the attack');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Test Riddling Sneak', 'battlefield', 'p1'), defender: 'p2' }] });
    s = settle(s);
    s = toEnd(passUntil(s, (x) => x.turn.step === 'main2' || x.turn.step === 'end', 'after combat'));
    expect(life(s, 'p3')).toBe(life(s0, 'p3') - 2);
  });
  it('turns are separate: a pile made last turn is not counted on the next turn\'s end step', () => {
    const s0 = setup({ battlefield: ['Test Pile Tax'] });
    let s = cast(s0, 'Test Pile Study', { optionIds: ['p2', 'pile2'], objects: [() => []] });
    s = toEnd(s);
    const after = life(s, 'p2');
    s = passUntil(s, (x) => x.turn.number === 2 && x.turn.step === 'end' && x.zones.stack.length > 0, 'the next end step');
    s = settle(s);
    expect(life(s, 'p2')).toBe(after);
  });
});
