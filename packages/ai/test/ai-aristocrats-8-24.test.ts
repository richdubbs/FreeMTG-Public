/**
 * The computer getting value from its free sacrifice outlets (Viscera Seer, Woe Strider, Carrion Feeder, Yawgmoth, Goblin Bombardment):
 *  - it sacrifices a creature the opponent is about to take for good (Control Magic), a token about to be bounced (it ceases to exist), its creatures
 *    before a board wipe, and a creature its own trigger is about to sacrifice (Ball Lightning); it keeps a creature that is only borrowed for the turn;
 *  - with Blood Artist / Zulaport Cutthroat it sees the drains that win, sacrificing the drain creatures and the outlet last;
 *  - it does not throw creatures away for nothing.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type Action, type GameState } from '@openmtg/engine';
import { castAuto, pass, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const card = (name: string) => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const onField = (s: GameState, name: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name);
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const said = (s: GameState, re: RegExp): string[] => s.log.map((e) => e.text).filter((t) => re.test(t));

/** p2 = the computer (every decision of p2, and every non-priority decision of p1); p1 passes priority. Runs while `go` holds. */
function drive(s: GameState, go: (s: GameState) => boolean): GameState {
  for (let n = 0; n < 600 && !s.result && go(s); n++) {
    const d = s.pending!; const v = viewFor(s, d.player);
    const a: Action = d.player === 'p2' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: d.player };
    const r = applyAction(s, a);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}
/** p1 casts `spell` (at `target`, if any) and the stack is played out with the computer answering. */
function cast(s: GameState, spell: string, target?: string): GameState {
  s = castAuto(s, spell, target ? { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] } as never] } : {});
  return drive(pass(s), (x) => x.zones.stack.length > 0);
}
const NAMES = ['Viscera Seer', 'Woe Strider', 'Carrion Feeder', 'Yawgmoth, Thran Physician', 'Goblin Bombardment', 'Blood Artist', 'Zulaport Cutthroat',
  'Grizzly Bears', 'Serra Angel', 'Ball Lightning', 'Control Magic', 'Act of Treason', 'Unsummon', 'Wrath of God', 'Raise the Alarm', 'Island', 'Plains', 'Mountain', 'Swamp'];
const defs = NAMES.map(card);
const game = (p1: object, p2: object, life?: number): GameState => {
  const s = scenario(['Swamp'], { defs, p1, p2 });
  if (life !== undefined) s.players.find((p) => p.id === 'p1')!.life = life;
  return s;
};
const ISLANDS = ['Island', 'Island', 'Island', 'Island'];
const LIBRARY = ['Swamp', 'Swamp', 'Swamp', 'Swamp'];

describe('a creature about to be lost goes to the outlet first', () => {
  for (const outlet of ['Viscera Seer', 'Woe Strider', 'Yawgmoth, Thran Physician']) {
    it(`${outlet}: Serra Angel is sacrificed in response to Control Magic`, () => {
      let s = game({ hand: ['Control Magic'], battlefield: ISLANDS }, { battlefield: [outlet, 'Serra Angel'], library: LIBRARY });
      const angel = onField(s, 'Serra Angel')[0]!;
      s = cast(s, 'Control Magic', angel);
      expect(s.objects[angel]?.zone).not.toBe('battlefield');
      expect(said(s, /^Bob sacrifices Serra Angel/)).toHaveLength(1);
    });
  }
  it('Viscera Seer keeps Serra Angel against Act of Treason (it comes back at end of turn)', () => {
    let s = game({ hand: ['Act of Treason'], battlefield: ['Mountain', 'Mountain', 'Mountain'] }, { battlefield: ['Viscera Seer', 'Serra Angel'], library: LIBRARY });
    const angel = onField(s, 'Serra Angel')[0]!;
    s = cast(s, 'Act of Treason', angel);
    expect(s.objects[angel]?.zone).toBe('battlefield');
    expect(said(s, /^Bob sacrifices/)).toHaveLength(0);
  });
  it('Viscera Seer sacrifices the Soldier token Unsummon is aimed at; Blood Artist drains', () => {
    let s = game({ hand: ['Unsummon'], battlefield: ['Island'] }, { hand: ['Raise the Alarm'], battlefield: ['Viscera Seer', 'Blood Artist', 'Plains', 'Plains'], library: LIBRARY });
    s = drive(s, (x) => !(x.turn.number === 3 && x.turn.step === 'main1'));
    const tokens = s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token');
    expect(tokens).toHaveLength(2);
    const before = lifeOf(s, 'p1');
    s = cast(s, 'Unsummon', tokens[0]!);
    expect(said(s, /^Bob sacrifices Soldier/)).toHaveLength(1);
    expect(lifeOf(s, 'p1')).toBe(before - 1);
  });
  it('Woe Strider feeds Grizzly Bears, then Blood Artist, in response to Wrath of God: every death still drains', () => {
    let s = game({ hand: ['Wrath of God'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains'] }, { battlefield: ['Woe Strider', 'Grizzly Bears', 'Blood Artist'], library: LIBRARY });
    s = cast(s, 'Wrath of God');
    const sacs = said(s, /^Bob sacrifices/);
    expect(sacs[0]).toMatch(/Grizzly Bears/);
    expect(said(s, /^The ability of Woe Strider resolves: Bob scries 1/).length).toBeGreaterThan(0);
    expect(lifeOf(s, 'p1')).toBe(17);
  });
  it("Carrion Feeder takes Ball Lightning when Ball Lightning's end-step trigger is about to sacrifice it", () => {
    let s = game({ battlefield: ['Island'] }, { hand: ['Ball Lightning'], battlefield: ['Carrion Feeder', 'Mountain', 'Mountain', 'Mountain'], library: LIBRARY });
    s = drive(s, (x) => x.turn.number < 3);
    expect(s.objects[onField(s, 'Carrion Feeder')[0]!]?.counters['+1/+1']).toBe(1);
  });
});

describe('death drains for the win', () => {
  it('Goblin Bombardment with Zulaport Cutthroat and Grizzly Bears: 2 damage per sacrifice finishes the opponent at 4', () => {
    let s = game({ battlefield: ['Island'] }, { battlefield: ['Goblin Bombardment', 'Zulaport Cutthroat', 'Grizzly Bears'] }, 4);
    s = drive(s, (x) => x.turn.number < 2);
    expect(s.result?.winner).toBe('p2');
  });
  it('Viscera Seer with Blood Artist and three Grizzly Bears: the opponent at 3 is drained out, the Artist and the Seer go last', () => {
    let s = game({ battlefield: ['Island'] }, { battlefield: ['Viscera Seer', 'Blood Artist', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'], library: LIBRARY }, 3);
    s = drive(s, (x) => x.turn.number < 2);
    expect(s.result?.winner).toBe('p2');
    expect(said(s, /^Bob sacrifices/).every((t) => /Grizzly Bears/.test(t))).toBe(true);
  });
  it('no win in reach (opponent at 20): Goblin Bombardment and Blood Artist keep every creature', () => {
    let s = game({ battlefield: ['Island'] }, { battlefield: ['Goblin Bombardment', 'Blood Artist', 'Grizzly Bears', 'Serra Angel'] });
    s = drive(s, (x) => x.turn.number < 2);
    expect(said(s, /^Bob sacrifices/)).toHaveLength(0);
  });
});
