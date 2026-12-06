/**
 * Commander group E, worker K=10, round edh-m-10: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the cards' wordings, design 6.10), three-player games, with their negative cases. CR cites from memory (unverified).
 *
 *   CR 601.2b, 107.1, 607.2d, 120.3        "As an additional cost to cast this spell, choose a number between 0 and 5. / ~ deals X damage to target creature and 5 minus X damage to that
 *                                           creature's controller, where X is the chosen number."                                                                (Liquid Fire)
 *   CR 702.30a, 118.9, 603.2               "You may pay {0} rather than pay the echo cost for permanents you control."                                           (Thick-Skinned Goblin)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, PlayerId, TargetChoice } from '../../../src/index';
import { activatedAbilities } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { card, full } from '../cmd3/helpers';

type Pending = NonNullable<GameState['pending']>;
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const damageOn = (s: GameState, id: ObjectId): number => s.objects[id]!.damage;
const onField = (s: GameState, name: string, who: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === who && s.defs[s.objects[id]!.defId]!.name === name);

/** Answer decisions until a player has priority with an empty stack. `on` answers first; the defaults pay automatically, keep the order and say no. */
function drive(s0: GameState, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): { s: GameState; asked: string[] } {
  let s = s0;
  const asked: string[] = [];
  for (let i = 0; i < 300 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    asked.push(`${p.kind}:${p.player}`);
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return { s, asked };
}

describe('CR 601.2b, 107.1, 607.2d, 120.3: "As an additional cost to cast this spell, choose a number between 0 and 5." and "X damage to target creature and 5 minus X damage to that creature\'s controller"', () => {
  const FIRE = card('Test Flare', 'Sorcery', "As an additional cost to cast this spell, choose a number between 0 and 5.\nTest Flare deals X damage to target creature and 5 minus X damage to that creature's controller, where X is the chosen number.", undefined, '{0}');
  const WALL = card('Test Wall', 'Creature — Wall', '', ['0', '9'], '{0}');
  const TWIN = card('Test Twin', 'Instant', 'Copy target instant or sorcery spell. You may choose new targets for the copy.', undefined, '{0}');
  const defs = [FIRE, WALL, TWIN];
  const cast = (n: number, opts: { target?: 'p2' | 'p3' } = {}): { s: GameState; wall: ObjectId; asked: string[]; start: number } => {
    const s0 = mpScenario({ players: 3, defs, zones: { p1: { hand: ['Test Flare'] }, p2: { battlefield: ['Test Wall'] }, p3: { battlefield: ['Test Wall'] } } });
    const walls = (opts.target ?? 'p2') === 'p2' ? onField(s0, 'Test Wall', 'p2') : onField(s0, 'Test Wall', 'p3');
    const { s, asked } = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Flare', 'hand', 'p1') }), (p) => {
      if (p.kind === 'chooseNumber') return { kind: 'chooseNumber', n };
      if (p.kind === 'chooseTargets') return { kind: 'chooseTargets', targets: [{ kind: 'object', id: walls[0]! }] as TargetChoice[] };
      return undefined;
    });
    return { s, wall: walls[0]!, asked, start: life(s0, 'p2') };
  };
  it('is automated', () => expect(full(FIRE)).toBe(true));
  it('the caster chooses the number while casting; the creature is dealt that much and its controller the rest of 5 (3: 3 and 2)', () => {
    const r = cast(3);
    expect(r.asked).toContain('chooseNumber:p1');
    expect(damageOn(r.s, r.wall)).toBe(3);
    expect(life(r.s, 'p2')).toBe(r.start - 2);
  });
  it('ruling 2009-05-01: choosing 0 deals 5 damage to the creature\'s controller and none to the creature', () => {
    const r = cast(0);
    expect(damageOn(r.s, r.wall)).toBe(0);
    expect(life(r.s, 'p2')).toBe(r.start - 5);
  });
  it('ruling 2009-05-01: choosing 5 deals no damage to the creature\'s controller', () => {
    const r = cast(5);
    expect(damageOn(r.s, r.wall)).toBe(5);
    expect(life(r.s, 'p2')).toBe(r.start);
  });
  it('negative: only the controller of the targeted creature is dealt the rest, not the caster or the third player', () => {
    const r = cast(1, { target: 'p3' });
    expect(damageOn(r.s, r.wall)).toBe(1);
    expect(life(r.s, 'p3')).toBe(r.start - 4);
    expect(life(r.s, 'p1')).toBe(r.start);
    expect(life(r.s, 'p2')).toBe(r.start);
  });
  it('negative: a number outside 0 to 5 is refused', () => {
    const s0 = mpScenario({ players: 3, defs, zones: { p1: { hand: ['Test Flare'] }, p2: { battlefield: ['Test Wall'] } } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Flare', 'hand', 'p1') });
    for (let guard = 0; guard < 10 && s.pending?.kind !== 'chooseNumber'; guard++) s = s.pending?.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : pass(s);
    expect(s.pending?.kind).toBe('chooseNumber');
    expect(() => answer(s, { kind: 'chooseNumber', n: 6 })).toThrow();
    expect(() => answer(s, { kind: 'chooseNumber', n: -1 })).toThrow();
  });
  it('a copy of the spell has the same chosen number (CR 707.10): the copy, aimed at the other creature, deals the same split', () => {
    const s0 = mpScenario({ players: 3, defs, zones: { p1: { hand: ['Test Flare', 'Test Twin'] }, p2: { battlefield: ['Test Wall'] }, p3: { battlefield: ['Test Wall'] } } });
    const w2 = onField(s0, 'Test Wall', 'p2')[0]!;
    const w3 = onField(s0, 'Test Wall', 'p3')[0]!;
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Flare', 'hand', 'p1') });
    for (let guard = 0; guard < 12 && s.pending?.kind !== 'priority'; guard++) {
      const p = s.pending!;
      s = p.kind === 'chooseNumber' ? answer(s, { kind: 'chooseNumber', n: 2 }) : p.kind === 'chooseTargets' ? answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: w2 }] }) : answer(s, { kind: 'payCost', auto: true });
    }
    const flare = s.zones.stack[s.zones.stack.length - 1]!;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Twin', 'hand', 'p1') });
    let targetsAsked = 0;
    for (let guard = 0; guard < 40 && !(s.zones.stack.length === 0 && s.pending?.kind === 'priority'); guard++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: targetsAsked++ === 0 ? flare : w3 }] }); // the Twin targets the Flare; the copy is then aimed at the other creature
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
      else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    const start = life(s0, 'p2');
    // the original hit the first creature for 2 and its controller for 3; the copy, aimed at the other creature, dealt the same 2 and 3
    expect(damageOn(s, w2)).toBe(2);
    expect(damageOn(s, w3)).toBe(2);
    expect(life(s, 'p3')).toBe(start - 3);
    expect(life(s, 'p2') + life(s, 'p3')).toBe(2 * start - 6);
  });
});

describe('CR 601.2b, 607.2d: a number chosen as an additional cost is kept by the permanent the spell becomes', () => {
  const GEM = card('Test Gem', 'Artifact', 'As an additional cost to cast this spell, choose a number between 0 and 5.\n{T}: Add X mana of any one color, where X is the chosen number.', undefined, '{0}');
  it('the artifact reads the number chosen as it was cast (3: adds 3 mana)', () => {
    const s0 = scenario([], { defs: [GEM], p1: { hand: ['Test Gem'] } });
    const { s } = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Gem', 'hand', 'p1') }), (p) => (p.kind === 'chooseNumber' ? { kind: 'chooseNumber', n: 3 } : undefined));
    const gem = find(s, 'Test Gem', 'battlefield', 'p1');
    expect(full(GEM)).toBe(true);
    const before = s.players.find((x) => x.id === 'p1')!.manaPool.length;
    const ab = activatedAbilities(s, s.objects[gem]!)[0]!.key;
    let s2 = act(s, { type: 'activate', player: 'p1', source: gem, ability: ab });
    for (let i = 0; i < 5 && s2.pending && s2.pending.kind !== 'priority'; i++) s2 = s2.pending.kind === 'chooseColor' ? answer(s2, { kind: 'chooseColor', color: 'R' }) : answer(s2, { kind: 'payCost', auto: true });
    expect(s2.players.find((x) => x.id === 'p1')!.manaPool.length).toBe(before + 3);
  });
});

describe('CR 702.30a, 118.9: "You may pay {0} rather than pay the echo cost for permanents you control." (rulings 2021-03-19)', () => {
  const GOBLIN = card('Test Pardoner', 'Creature — Goblin Shaman', 'You may pay {0} rather than pay the echo cost for permanents you control.', ['1', '2'], '{0}');
  const BRUTE = card('Test Brute', 'Creature — Ogre', 'Trample\nEcho {9}', ['5', '5'], '{0}');
  const SHAH = card('Test Shah', 'Creature — Efreet', "Echo {9}\nWhen this creature's echo cost is paid, you gain 4 life.", ['2', '2'], '{0}');
  const defs = [GOBLIN, BRUTE, SHAH];
  /**
   * p1 puts `name` onto the battlefield (cast on turn 1, with `others` already in play) and the game runs to p1's next first main phase; at the echo payment, a yes/no
   * is asked whether to pay: `payZero` answers the one that offers {0}, and `payReal` whether to then pay the echo cost.
   */
  const run = (name: string, p1Field: string[], p2Field: string[], payZero: boolean): { s: GameState; prompts: string[] } => {
    const s0 = scenario([], { defs, p1: { hand: [name], battlefield: p1Field }, p2: { battlefield: p2Field } });
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') })).s;
    const prompts: string[] = [];
    for (let i = 0; i < 400 && s.pending && !(s.turn.number >= 3 && s.turn.step === 'main1' && s.zones.stack.length === 0); i++) {
      const p = s.pending;
      if (p.kind === 'priority') { s = pass(s); continue; }
      if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (p.kind === 'yesNo') { const text = (p as { prompt?: string }).prompt ?? ''; prompts.push(text); s = answer(s, { kind: 'yesNo', yes: /\{0\}|nothing/.test(text) ? payZero : false }); }
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
      else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
      else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
    }
    return { s, prompts };
  };
  it('is full', () => expect(full(GOBLIN)).toBe(true));
  it('control of the Pardoner: the echo cost {9} that cannot be paid is paid with {0}: the permanent stays', () => {
    const r = run('Test Brute', ['Test Pardoner'], [], true);
    expect(onField(r.s, 'Test Brute', 'p1').length).toBe(1);
    expect(r.prompts.some((t) => /\{0\}/.test(t))).toBe(true);
  });
  it('rulings: effects that check whether the echo cost was paid are satisfied by the {0} (the echo trigger gains 4 life)', () => {
    const r = run('Test Shah', ['Test Pardoner'], [], true);
    expect(onField(r.s, 'Test Shah', 'p1').length).toBe(1);
    expect(life(r.s, 'p1')).toBe(24);
  });
  it('the player may decline the {0}: with the real cost out of reach the permanent is sacrificed', () => {
    const r = run('Test Brute', ['Test Pardoner'], [], false);
    expect(onField(r.s, 'Test Brute', 'p1').length).toBe(0);
  });
  it('negative: without the Pardoner the echo cost cannot be paid and the permanent is sacrificed, and no {0} is offered', () => {
    const r = run('Test Brute', [], [], true);
    expect(onField(r.s, 'Test Brute', 'p1').length).toBe(0);
    expect(r.prompts.some((t) => /\{0\}/.test(t))).toBe(false);
  });
  it('negative: only for permanents its controller controls: an opponent\'s Pardoner does not help p1', () => {
    const r = run('Test Brute', [], ['Test Pardoner'], true);
    expect(onField(r.s, 'Test Brute', 'p1').length).toBe(0);
  });
});
