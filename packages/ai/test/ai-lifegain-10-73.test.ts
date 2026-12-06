/**
 * The computer and its lifegain payoffs before its lifelink attack: a creature with "Whenever you gain life" (Vito, Thorn of the Dusk Rose; Voice of
 * the Blessed) is cast in the precombat main phase when a lifelink creature of the bot's will attack, so the combat damage life gain sets it off
 * (CR 702.15b, 603.2). Real card wordings from the card index.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());
type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function run(s: S, turn: number): S {
  for (let i = 0; i < 3000 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
    else s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const before = (s: GameState, a: RegExp, b: RegExp): boolean => { const l = logs(s); const i = l.findIndex((t) => a.test(t)); const j = l.findIndex((t) => b.test(t)); return i >= 0 && j >= 0 && i < j; };
const lands = ['Swamp', 'Swamp', 'Swamp', 'Plains', 'Plains'];

describe('computer: "whenever you gain life" creatures before its lifelink attack (CR 702.15b, 603.2)', () => {
  it('Vito, Thorn of the Dusk Rose is cast before Vampire Nighthawk attacks, so the lifelink gain drains the opponent', () => {
    let s = sc({ p2: { battlefield: [...lands, 'Vampire Nighthawk'], hand: ['Vito, Thorn of the Dusk Rose'] } });
    s = run(s, 2);
    expect(before(s, /Bob casts Vito, Thorn of the Dusk Rose/, /Bob attacks with Vampire Nighthawk/)).toBe(true);
    expect(lifeOf(s, 'p1')).toBe(16);
  });
  it('Voice of the Blessed is cast before the lifelink attack and gets its counter', () => {
    let s = sc({ p2: { battlefield: [...lands, 'Vampire Nighthawk'], hand: ['Voice of the Blessed'] } });
    s = run(s, 2);
    expect(before(s, /Bob casts Voice of the Blessed/, /Bob attacks with Vampire Nighthawk/)).toBe(true);
    expect(logs(s)).toContain('A +1/+1 counter is put on Voice of the Blessed.');
  });
  it('without a lifelink attacker the payoff still waits for the second main phase (Grizzly Bears attacks, Vito after combat)', () => {
    let s = sc({ p2: { battlefield: [...lands, 'Grizzly Bears'], hand: ['Vito, Thorn of the Dusk Rose'] } });
    s = run(s, 2);
    expect(before(s, /Bob attacks with Grizzly Bears/, /Bob casts Vito, Thorn of the Dusk Rose/)).toBe(true);
  });
});

describe('computer: no life to gain under Sulfuric Vortex or Erebos (CR 614.1a, 119.7)', () => {
  for (const hate of ['Sulfuric Vortex', 'Erebos, God of the Dead']) {
    for (const gain of ['Feed the Clan', 'Healing Salve']) {
      it(`${gain} is not cast at 3 life while the opponent has ${hate}: it would gain nothing`, () => {
        let s = sc({ p1: { battlefield: [hate, 'Mountain'] }, p2: { battlefield: ['Forest', 'Forest', 'Plains', 'Plains'], hand: [gain, 'Grizzly Bears'] } });
        s.players[1]!.life = 3;
        s = run(s, 3);
        expect(logs(s).some((t) => t.startsWith(`Bob casts ${gain}`))).toBe(false);
        expect(logs(s)).toContain('Bob casts Grizzly Bears.');
      });
    }
    it(`the Lifelink Aura is not cast while the opponent has ${hate}`, () => {
      let s = sc({ p1: { battlefield: [hate, 'Mountain'] }, p2: { battlefield: ['Plains', 'Plains', 'Grizzly Bears'], hand: ['Lifelink'] } });
      s = run(s, 2);
      expect(logs(s).some((t) => t.startsWith('Bob casts Lifelink'))).toBe(false);
    });
  }
  it('without either card the Lifelink Aura is cast', () => {
    let s = sc({ p1: { battlefield: ['Mountain'] }, p2: { battlefield: ['Plains', 'Plains', 'Grizzly Bears'], hand: ['Lifelink'] } });
    s = run(s, 2);
    expect(logs(s).some((t) => t.startsWith('Bob casts Lifelink'))).toBe(true);
  });
  it('Vito is not hurried before combat under Sulfuric Vortex: the lifelink attack gains nothing', () => {
    let s = sc({ p1: { battlefield: ['Sulfuric Vortex'] }, p2: { battlefield: [...lands, 'Vampire Nighthawk'], hand: ['Vito, Thorn of the Dusk Rose'] } });
    s = run(s, 2);
    expect(before(s, /Bob attacks with Vampire Nighthawk/, /Bob casts Vito, Thorn of the Dusk Rose/)).toBe(true);
  });
  for (const hate of [null, 'Erebos, God of the Dead']) {
    it(`at 4 life against two Grizzly Bears, Vampire Nighthawk ${hate ? 'stays home under Erebos (its lifelink gains nothing)' : 'attacks (its lifelink keeps the computer above the crack-back)'}`, () => {
      let s = sc({ p1: { battlefield: [...(hate ? [hate] : []), 'Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: ['Swamp', 'Vampire Nighthawk'] } });
      s.players[1]!.life = 4;
      s = run(s, 2);
      expect(logs(s).some((t) => t.startsWith('Bob attacks with Vampire Nighthawk'))).toBe(hate === null);
    });
  }
});

describe('computer: the "whenever you gain life" creature before the creature whose entering gains it life (CR 603.2)', () => {
  for (const order of [["Ajani's Pridemate", 'Trelasarra, Moon Dancer'], ['Trelasarra, Moon Dancer', "Ajani's Pridemate"]]) {
    it(`with Righteous Valkyrie out, Ajani's Pridemate is cast before Trelasarra, Moon Dancer (a Cleric), so both get a counter (hand: ${order.join(', ')})`, () => {
      let s = sc({ p2: { battlefield: ['Righteous Valkyrie', 'Plains', 'Plains', 'Forest', 'Forest'], hand: order } });
      s = run(s, 2);
      expect(before(s, /Bob casts Ajani's Pridemate/, /Bob casts Trelasarra, Moon Dancer/)).toBe(true);
      expect(logs(s)).toContain("A +1/+1 counter is put on Ajani's Pridemate.");
    });
  }
});

describe("computer: the opponent's attack triggers in the crack-back (CR 508.1m, 603.2)", () => {
  const board = (hellrider: boolean): S => {
    const s = sc({
      p1: { battlefield: ['Erebos, God of the Dead', 'Monastery Swiftspear', 'Jackal Pup', hellrider ? 'Hellrider' : 'Gray Merchant of Asphodel'] },
      p2: { battlefield: ['Soul Warden', 'Righteous Valkyrie', 'Voice of the Blessed', 'Plains', 'Plains', 'Plains', 'Swamp', 'Swamp', 'Swamp'] },
    });
    s.players[1]!.life = 6;
    for (const id of s.zones.battlefield) if (s.objects[id]!.defId === 'Voice of the Blessed') s.objects[id]!.counters['+1/+1'] = 2;
    return s;
  };
  it('at 6 life against Swiftspear, Jackal Pup and Hellrider (3 damage from its triggers whatever is blocked), two blockers stay home', () => {
    const s = run(board(true), 2);
    const attack = logs(s).find((t) => t.startsWith('Bob attacks with')) ?? '';
    expect(attack).not.toMatch(/Righteous Valkyrie.*Voice of the Blessed|Voice of the Blessed.*Righteous Valkyrie/);
  });
  it('with a Gray Merchant in place of Hellrider (no attack triggers) both still attack', () => {
    const s = run(board(false), 2);
    expect(logs(s)).toContain('Bob attacks with Righteous Valkyrie (attacking Alice), Voice of the Blessed (attacking Alice).');
  });
});
