/**
 * edh-j-368: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and wordings, design 6.10). Alice (p1) controls the
 * card under test unless a test says otherwise. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (cited from memory: unverified).
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, TargetChoice } from '../../../src/index';
import { tweak } from '../../m4/helpers';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { card, full } from '../cmd3/helpers';

type Pending = NonNullable<GameState['pending']>;
const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
/** Runs the game until the stack is empty and a player has priority; `on` answers a decision or returns undefined for the default (pass, pay, fewest objects, no). */
function drive(s0: GameState, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const castBy = (s: GameState, name: string, player = 'p1'): GameState => act(s, { type: 'cast', player, card: find(s, name, 'hand', player) });
const treasures = (s: GameState, p = 'p1'): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && defOf(s, id).startsWith('token:Treasure')).length;
/** Reveals the named cards (all offered when `names` is `all`). */
const reveal = (names: string[] | 'all') => (p: Pending, s: GameState): DecisionAnswer | undefined => {
  if (p.kind !== 'chooseObjects') return undefined;
  const opts = p.options as ObjectId[];
  return { kind: 'chooseObjects', ids: names === 'all' ? opts : opts.filter((id) => names.includes(defOf(s, id))) };
};

describe('CR 701.20a, 202.3, 608.2c: "Reveal up to five nonland cards from your hand. For each of those cards that has the same mana value as another card revealed this way, create a Treasure token."', () => {
  const GAMBIT = card('Test Gambit', 'Sorcery', 'Reveal up to five nonland cards from your hand. For each of those cards that has the same mana value as another card revealed this way, create a Treasure token.', undefined, '{0}');
  const two = (n: string) => card(n, 'Sorcery', 'Draw a card.', undefined, '{2}');
  const three = (n: string) => card(n, 'Sorcery', 'Draw a card.', undefined, '{3}');
  const LAND = card('Test Waste', 'Land', '', undefined, '');
  const base = (hand: string[]): GameState => scenario([], { defs: [GAMBIT, two('Test Two A'), two('Test Two B'), two('Test Two C'), three('Test Three A'), three('Test Three B'), card('Test One A', 'Sorcery', 'Draw a card.', undefined, '{1}'), LAND], p1: { hand: ['Test Gambit', ...hand] } });
  it('is full', () => expect(full(GAMBIT)).toBe(true));
  it('every revealed card whose mana value another revealed card has makes a Treasure: two pairs make four, a single makes none', () => {
    const s = drive(castBy(base(['Test Two A', 'Test Two B', 'Test Three A', 'Test Three B', 'Test One A']), 'Test Gambit'), reveal('all'));
    expect(treasures(s)).toBe(4);
  });
  it('three cards of one mana value make three Treasures', () => {
    const s = drive(castBy(base(['Test Two A', 'Test Two B', 'Test Two C']), 'Test Gambit'), reveal('all'));
    expect(treasures(s)).toBe(3);
  });
  it('negative: cards of different mana values make none', () => {
    const s = drive(castBy(base(['Test Two A', 'Test Three A', 'Test One A']), 'Test Gambit'), reveal('all'));
    expect(treasures(s)).toBe(0);
  });
  it('negative: only the cards revealed count (a matching card left in hand makes nothing)', () => {
    const s = drive(castBy(base(['Test Two A', 'Test Two B', 'Test Three A']), 'Test Gambit'), reveal(['Test Two A', 'Test Three A']));
    expect(treasures(s)).toBe(0);
  });
  it('negative: revealing none makes none, and a land is not offered (nonland cards only)', () => {
    let offered: string[] = [];
    const s = drive(castBy(base(['Test Two A', 'Test Two B', 'Test Waste']), 'Test Gambit'), (p, st) => { if (p.kind === 'chooseObjects') { offered = (p.options as ObjectId[]).map((id) => defOf(st, id)); return { kind: 'chooseObjects', ids: [] }; } return undefined; });
    expect(offered).not.toContain('Test Waste');
    expect(treasures(s)).toBe(0);
  });
});

describe('CR 605.3b, 106.4, 500.5: "Target player activates a mana ability of each land they control. Then that player loses all unspent mana and you add the mana lost this way."', () => {
  const DRAIN = card('Test Drain', 'Sorcery', 'Target player activates a mana ability of each land they control. Then that player loses all unspent mana and you add the mana lost this way.', undefined, '{0}');
  const pool = (s: GameState, p: string): string => s.players.find((x) => x.id === p)!.manaPool.map((u) => u.type).sort().join('');
  const target = (id: string) => (p: Pending): DecisionAnswer | undefined => (p.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'player', id }] as TargetChoice[] } : undefined);
  const base = (p2: string[], p1: string[] = []): GameState => scenario(['Forest', 'Mountain', 'Island'], { defs: [DRAIN], p1: { hand: ['Test Drain'], battlefield: p1 }, p2: { battlefield: p2 } });
  const answerColor = (p: Pending): DecisionAnswer | undefined => (p.kind === 'chooseColor' ? ({ kind: 'chooseColor', color: (p as unknown as { options: string[] }).options[0] } as DecisionAnswer) : undefined);
  it('is full', () => expect(full(DRAIN)).toBe(true));
  it("the target's lands are tapped for mana and all of it moves to the caster's pool", () => {
    const s = drive(castBy(base(['Forest', 'Mountain', 'Mountain']), 'Test Drain'), (p, st) => target('p2')(p) ?? answerColor(p));
    expect(pool(s, 'p1')).toBe('GRR');
    expect(pool(s, 'p2')).toBe('');
    for (const id of s.zones.battlefield) expect(s.objects[id]!.tapped).toBe(true);
  });
  it("negative: the caster's own lands are not tapped and an already tapped land adds nothing", () => {
    const s0 = base(['Forest', 'Mountain'], ['Island']);
    const forest = find(s0, 'Forest', 'battlefield', 'p2');
    const s1 = tweak(s0, (t) => { t.objects[forest]!.tapped = true; });
    const s = drive(castBy(s1, 'Test Drain'), (p) => target('p2')(p) ?? answerColor(p));
    expect(pool(s, 'p1')).toBe('R');
    expect(s.objects[find(s, 'Island', 'battlefield', 'p1')]!.tapped).toBe(false);
  });
  it('a land with two mana abilities: only the one the player can activate is offered, so the unpayable one cannot be chosen to dodge the tap', () => {
    const GATE = card('Test Gate', 'Land', '{T}: Add {C}.\n{1}, {T}: Add {W}{W}.', undefined, '');
    const s0 = scenario(['Forest'], { defs: [DRAIN, GATE], p1: { hand: ['Test Drain'] }, p2: { battlefield: ['Test Gate'] } });
    const s = drive(castBy(s0, 'Test Drain'), (p) => target('p2')(p) ?? (p.kind === 'chooseOption' ? { kind: 'chooseOption', ids: [(p.options as { id: string }[]).slice(-1)[0]!.id] } as DecisionAnswer : undefined) ?? answerColor(p));
    expect(pool(s, 'p1')).toBe('C');
    expect(s.objects[find(s, 'Test Gate', 'battlefield', 'p2')]!.tapped).toBe(true);
  });
  it('mana already in the target\'s pool is lost to the caster too', () => {
    const s0 = base(['Forest']);
    const s1 = tweak(s0, (t) => { t.players.find((x) => x.id === 'p2')!.manaPool.push({ type: 'U' } as never); });
    const s = drive(castBy(s1, 'Test Drain'), (p) => target('p2')(p) ?? answerColor(p));
    expect(pool(s, 'p1')).toBe('GU');
    expect(pool(s, 'p2')).toBe('');
  });
});

describe('CR 506.4, 510.1, 605.3b, 106.4, 505.1: Pygmy Hippo-like "whenever ~ attacks and isn\'t blocked, you may have defending player activate a mana ability of each land they control and lose all unspent mana. If you do, ~ assigns no combat damage this turn and at the beginning of your next main phase this turn, you add an amount of {C} equal to the amount of mana that player lost this way."', () => {
  const HIPPO = card('Test Hippo', 'Creature — Hippo', "Whenever ~ attacks and isn't blocked, you may have defending player activate a mana ability of each land they control and lose all unspent mana. If you do, ~ assigns no combat damage this turn and at the beginning of your next main phase this turn, you add an amount of {C} equal to the amount of mana that player lost this way.", ['2', '2']);
  const pool = (s: GameState, p: string): string => s.players.find((x) => x.id === p)!.manaPool.map((u) => u.type).sort().join('');
  const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
  const base = (): GameState => {
    return scenario(['Forest'], { defs: [HIPPO], p1: { battlefield: ['Test Hippo'] }, p2: { battlefield: ['Forest', 'Forest', 'Forest'] } });
  };
  const play = (yes: boolean): GameState => {
    let s = base();
    const hippo = find(s, 'Test Hippo', 'battlefield', 'p1');
    s = answer(toDeclareAttackersState(s), { kind: 'declareAttackers', attacks: [{ attacker: hippo, defender: 'p2' }] } as DecisionAnswer);
    for (let i = 0; i < 60 && !(s.turn.step === 'main2' && s.pending?.kind === 'priority' && s.zones.stack.length === 0); i++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes });
      else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected ${p.kind}`);
    }
    return s;
  };
  function toDeclareAttackersState(s: GameState): GameState {
    for (let i = 0; i < 40 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
    return s;
  }
  it('is full', () => expect(full(HIPPO)).toBe(true));
  it('yes: the opponent\'s three lands are tapped and their mana lost, the Hippo deals no damage, and in the second main phase its controller adds that much {C}', () => {
    const s = play(true);
    expect(life(s, 'p2')).toBe(20);
    expect(pool(s, 'p2')).toBe('');
    expect(pool(s, 'p1')).toBe('CCC');
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2').every((id) => s.objects[id]!.tapped)).toBe(true);
  });
  it('negative: declining does nothing: the Hippo deals its damage and no mana is added', () => {
    const s = play(false);
    expect(life(s, 'p2')).toBe(18);
    expect(pool(s, 'p1')).toBe('');
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2').some((id) => s.objects[id]!.tapped)).toBe(false);
  });
});
