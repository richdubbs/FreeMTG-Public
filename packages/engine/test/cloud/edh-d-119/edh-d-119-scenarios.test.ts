/**
 * edh-d-119 (Commander group D, own round 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names,
 * the cards' wordings, design 6.10), in four-player games. CR cites from memory (unverified).
 *
 *   CR 701.30, 613.4c, 702.19   "Target creature gets +2/+2 until end of turn. Clash with an opponent. If you win, that creature gets an additional +2/+2 and gains trample
 *                               until end of turn."
 *   CR 601.2b, 608.2h, 613.4c    "As an additional cost to cast this spell, you may sacrifice any number of Spirits. Target creature gets +3/+0 until end of turn. For each
 *                               Spirit sacrificed this way, that creature gets an additional +3/+0 until end of turn."
 *   CR 608.2c, 608.2h, 120.3     "~ deals 4 damage to target creature an opponent controls. Then ~ deals 2 damage to each other creature that player controls if you control a
 *                               creature with power 4 or greater."
 *   CR 601.2i, 608.2h, 700.9     "Target creature gets -2/-2 until end of turn. It gets an additional -1/-1 until end of turn for each modified creature you controlled as you
 *                               cast this spell."
 *   CR 701.26b, 608.2c, 105.2   "Untap target creature and each other creature that shares a color with it. Those creatures get +2/+0 until end of turn."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, hasKeyword, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; colors?: string[]; keywords?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: opts.keywords ?? [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);

function settle(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; guard < 200; guard++) {
    const p = s.pending;
    if (!p) break;
    if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); continue; }
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
const cast = (s: GameState, name: string): GameState => settle(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }));

// ---- Rally the Righteous ----------------------------------------------------------------------------------------------------------------------------------------

const RALLY = card('Test Rally', 'Instant', 'Untap target creature and each other creature that shares a color with it. Those creatures get +2/+0 until end of turn.');
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'], colors: ['G'] });
const ELK = card('Test Elk', 'Creature — Elk', '', { pt: ['3', '3'], colors: ['G'] });
const GHOUL = card('Test Ghoul', 'Creature — Zombie', '', { pt: ['2', '2'], colors: ['B'] });
const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '', { pt: ['4', '4'] });

describe('CR 701.26b, 608.2c, 105.2: "Untap target creature and each other creature that shares a color with it. Those creatures get +2/+0 until end of turn."', () => {
  const defs = [RALLY, BEAR, ELK, GHOUL, GOLEM];
  const play = (target: string): GameState => {
    let s = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Rally'], battlefield: [{ name: 'Test Elk', tapped: true }, { name: 'Test Golem', tapped: true }] }, p2: { battlefield: [{ name: 'Test Bear', tapped: true }] }, p3: { battlefield: [{ name: 'Test Ghoul', tapped: true }] } } } as never);
    const id = on(s, target, 'p1')[0]!;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Rally', 'hand', 'p1') });
    if (s.pending?.kind !== 'chooseTargets') throw new Error(`expected the target choice, got ${s.pending?.kind}`);
    return settle(answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id }] as never }));
  };
  const state = (s: GameState, name: string, who: PlayerId): { tapped: boolean; power: number } => {
    const id = on(s, name, who)[0]!;
    return { tapped: s.objects[id]!.tapped === true, power: Number(getChars(s, id).power) };
  };
  it('is automated', () => expect(full(RALLY)).toBe(true));
  it('the target and each other creature that shares a color with it untap and get +2/+0, whoever controls them; the others do not', () => {
    const s = play('Test Elk');
    expect(state(s, 'Test Elk', 'p1')).toEqual({ tapped: false, power: 5 });
    expect(state(s, 'Test Bear', 'p2')).toEqual({ tapped: false, power: 4 }); // green too, another player's
    expect(state(s, 'Test Ghoul', 'p3')).toEqual({ tapped: true, power: 2 }); // black (the negative case)
    expect(state(s, 'Test Golem', 'p1')).toEqual({ tapped: true, power: 4 }); // colorless
  });
  it('a colorless target shares a color with nothing: only it untaps and gets +2/+0', () => {
    const s = play('Test Golem');
    expect(state(s, 'Test Golem', 'p1')).toEqual({ tapped: false, power: 6 });
    expect(state(s, 'Test Elk', 'p1')).toEqual({ tapped: true, power: 3 });
    expect(state(s, 'Test Bear', 'p2')).toEqual({ tapped: true, power: 2 });
  });
});

// ---- Fistful of Force -------------------------------------------------------------------------------------------------------------------------------------------

const costed = (name: string, cost: string): CardDef => compileCard({ name, layout: 'normal', mana_cost: cost, type_line: 'Sorcery', oracle_text: 'You gain 1 life.', colors: [], keywords: [] } as unknown as OracleCard);
const FORCE = card('Test Force', 'Instant', 'Target creature gets +2/+2 until end of turn. Clash with an opponent. If you win, that creature gets an additional +2/+2 and gains trample until end of turn.');
const BIG = costed('Test Big', '{6}');
const SMALL = costed('Test Small', '{1}');

describe('CR 701.30, 613.4c, 702.19: "Target creature gets +2/+2 until end of turn. Clash with an opponent. If you win, that creature gets an additional +2/+2 and gains trample until end of turn."', () => {
  const defs = [FORCE, BEAR, BIG, SMALL];
  const play = (mine: string, theirs: string): GameState => {
    const lib = (n: string): string[] => [n, n, n];
    let s = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Force'], battlefield: ['Test Bear'], library: lib(mine) }, p2: { library: lib(theirs) }, p3: { library: lib(theirs) }, p4: { library: lib(theirs) } } });
    const bear = on(s, 'Test Bear', 'p1')[0]!;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Force', 'hand', 'p1') });
    for (let guard = 0; guard < 60; guard++) {
      const p = s.pending;
      if (!p) break;
      if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); }
      else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bear }] as never });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
      else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
      else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
    }
    return s;
  };
  it('is automated', () => expect(full(FORCE)).toBe(true));
  it('you win the clash: +2/+2 and an additional +2/+2, and trample', () => {
    const s = play('Test Big', 'Test Small');
    const bear = on(s, 'Test Bear', 'p1')[0]!;
    expect(Number(getChars(s, bear).power)).toBe(6);
    expect(Number(getChars(s, bear).toughness)).toBe(6);
    expect(hasKeyword(getChars(s, bear), 'trample')).toBe(true);
  });
  it('you do not win (the negative cases: a lower mana value, and a tie): only +2/+2, no trample', () => {
    for (const [mine, theirs] of [['Test Small', 'Test Big'], ['Test Small', 'Test Small']] as const) {
      const s = play(mine, theirs);
      const bear = on(s, 'Test Bear', 'p1')[0]!;
      expect(Number(getChars(s, bear).power), mine + theirs).toBe(4);
      expect(hasKeyword(getChars(s, bear), 'trample'), mine + theirs).toBe(false);
    }
  });
});

// ---- Devouring Rage ---------------------------------------------------------------------------------------------------------------------------------------------

const RAGE = card('Test Rage', 'Instant', 'As an additional cost to cast this spell, you may sacrifice any number of Spirits.\nTarget creature gets +3/+0 until end of turn. For each Spirit sacrificed this way, that creature gets an additional +3/+0 until end of turn.');
const WISP = card('Test Wisp', 'Creature — Spirit', '', { pt: ['1', '1'] });

describe('CR 601.2b, 608.2h, 613.4c: "As an additional cost ..., you may sacrifice any number of Spirits. Target creature gets +3/+0 until end of turn. For each Spirit sacrificed this way, that creature gets an additional +3/+0 until end of turn."', () => {
  const defs = [RAGE, BEAR, WISP, GHOUL];
  const play = (sacrifice: number): GameState => {
    let s = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Rage'], battlefield: ['Test Bear', 'Test Wisp', 'Test Wisp', 'Test Ghoul'] } } });
    const bear = on(s, 'Test Bear', 'p1')[0]!;
    const wisps = on(s, 'Test Wisp', 'p1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Rage', 'hand', 'p1') });
    for (let guard = 0; guard < 60; guard++) {
      const p = s.pending;
      if (!p) break;
      if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); }
      else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bear }] as never });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: sacrifice > 0 });
      else if (p.kind === 'chooseObjects') {
        expect(p.options.every((id) => wisps.includes(id))).toBe(true); // only Spirits may be sacrificed: the Zombie is never offered
        s = answer(s, { kind: 'chooseObjects', ids: wisps.slice(0, sacrifice) });
      } else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: sacrifice } as never);
      else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 400)}`);
    }
    expect(on(s, 'Test Wisp', 'p1')).toHaveLength(2 - sacrifice);
    return s;
  };
  const power = (s: GameState): number => Number(getChars(s, on(s, 'Test Bear', 'p1')[0]!).power);
  it('is automated', () => expect(full(RAGE)).toBe(true));
  it('no Spirit sacrificed (the negative case): +3/+0 only', () => expect(power(play(0))).toBe(5));
  it('one Spirit sacrificed: +3/+0 and an additional +3/+0', () => expect(power(play(1))).toBe(8));
  it('two Spirits sacrificed: an additional +3/+0 for each', () => {
    const s = play(2);
    expect(power(s)).toBe(11);
    expect(Number(getChars(s, on(s, 'Test Bear', 'p1')[0]!).toughness)).toBe(2);
    expect(on(s, 'Test Ghoul', 'p1')).toHaveLength(1);
  });
});

// ---- Flames of the Raze-Boar ------------------------------------------------------------------------------------------------------------------------------------

const FLAMES = card('Test Flames', 'Instant', '~ deals 4 damage to target creature an opponent controls. Then ~ deals 2 damage to each other creature that player controls if you control a creature with power 4 or greater.');
const GIANT = card('Test Giant', 'Creature — Giant', '', { pt: ['7', '7'], colors: ['R'] });

describe('CR 608.2c, 608.2h, 120.3: "~ deals 4 damage to target creature an opponent controls. Then ~ deals 2 damage to each other creature that player controls if you control a creature with power 4 or greater."', () => {
  const defs = [FLAMES, BEAR, ELK, GIANT];
  const play = (mine: string): GameState => {
    let s = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Flames'], battlefield: [mine] }, p2: { battlefield: ['Test Elk', 'Test Bear', 'Test Bear'] }, p3: { battlefield: ['Test Bear'] } } });
    const elk = on(s, 'Test Elk', 'p2')[0]!;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Flames', 'hand', 'p1') });
    if (s.pending?.kind !== 'chooseTargets') throw new Error(`expected the target choice, got ${s.pending?.kind}`);
    return settle(answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: elk }] as never }));
  };
  it('is automated', () => expect(full(FLAMES)).toBe(true));
  it('you control a creature with power 4 or greater: 4 damage to the target, then 2 to each OTHER creature of that player; other players\' creatures are untouched', () => {
    const s = play('Test Giant');
    expect(on(s, 'Test Elk', 'p2')).toHaveLength(0);
    expect(on(s, 'Test Bear', 'p2')).toHaveLength(0); // 2 damage destroyed both 2/2s
    expect(on(s, 'Test Bear', 'p3')).toHaveLength(1);
    expect(on(s, 'Test Giant', 'p1')).toHaveLength(1);
    expect(s.objects[on(s, 'Test Giant', 'p1')[0]!]!.damage ?? 0).toBe(0);
  });
  it('your only creature has power 2 (the negative case): only the 4 damage', () => {
    const s = play('Test Bear');
    expect(on(s, 'Test Elk', 'p2')).toHaveLength(0);
    expect(on(s, 'Test Bear', 'p2')).toHaveLength(2);
    for (const b of on(s, 'Test Bear', 'p2')) expect(s.objects[b]!.damage ?? 0).toBe(0);
  });
});

// ---- Lethal Exploit ---------------------------------------------------------------------------------------------------------------------------------------------

const EXPLOIT = card('Test Exploit', 'Instant', 'Target creature gets -2/-2 until end of turn. It gets an additional -1/-1 until end of turn for each modified creature you controlled as you cast ~.');

describe('CR 601.2i, 608.2h, 700.9: "Target creature gets -2/-2 until end of turn. It gets an additional -1/-1 until end of turn for each modified creature you controlled as you cast ~."', () => {
  const defs = [EXPLOIT, BEAR, GIANT];
  /** p1 controls `modified` Bears with a +1/+1 counter and one plain Bear; p2 controls one Bear with a counter (not yours) and the Giant that is targeted. */
  const play = (modified: number): GameState => {
    const mine = [...Array.from({ length: modified }, () => ({ name: 'Test Bear', counters: { '+1/+1': 1 } })), 'Test Bear'];
    let s = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Exploit'], battlefield: mine }, p2: { battlefield: ['Test Giant', { name: 'Test Bear', counters: { '+1/+1': 1 } }] } } } as never);
    const giant = on(s, 'Test Giant', 'p2')[0]!;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Exploit', 'hand', 'p1') });
    if (s.pending?.kind !== 'chooseTargets') throw new Error(`expected the target choice, got ${s.pending?.kind}`);
    return settle(answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: giant }] as never }));
  };
  const giant = (s: GameState): { p: number; t: number } => {
    const c = getChars(s, on(s, 'Test Giant', 'p2')[0]!);
    return { p: Number(c.power), t: Number(c.toughness) };
  };
  it('is automated', () => expect(full(EXPLOIT)).toBe(true));
  it('no modified creature of yours (the negative case; an opponent\'s does not count): -2/-2 only', () => expect(giant(play(0))).toEqual({ p: 5, t: 5 }));
  it('two modified creatures you control: -2/-2 and an additional -1/-1 for each', () => expect(giant(play(2))).toEqual({ p: 3, t: 3 }));
  it('three: the unmodified creature beside them counts nothing', () => expect(giant(play(3))).toEqual({ p: 2, t: 2 }));
});
