/**
 * The computer and copies, part 2 (CR 707.10, 707.10c): Twincast on the human's Counterspell aimed at the computer's spell, and copies of the
 * computer's own triggered and activated abilities (Strionic Resonator, Lithoform Engine, Rings of Brighthearth).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, viewFor, type Action, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { drive, target } from '../../engine/test/m5/cr-examples/helpers';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());
type Opts = Parameters<typeof scenario>[1];
function sc(opts: NonNullable<Opts>): GameState {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(typeof x === 'string' ? x : x.name);
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...[...names].filter((n) => !FIXTURE.has(n)).map(indexCard), ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s;
}
const ai = (s: GameState): Action => { const v = viewFor(s, s.pending!.player); return chooseAction(v, v.pending!, `cp:${v.pending!.id}`); };
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const named = (s: GameState, zone: string[], name: string): boolean => zone.some((id) => s.objects[id]?.defId === name);

/** The computer plays; the human passes, except that it counters the computer's first spell with Counterspell when `counter` is set. Until turn 3. */
function play(s: GameState, counter = false): GameState {
  let countered = false;
  for (let g = 0; g < 300 && s.pending && !s.result && s.turn.number <= 2; g++) {
    if (s.pending.player === 'p1' && s.pending.kind === 'priority') {
      const c = legalActions(s, 'p1').find((x) => x.label.startsWith('Cast Counterspell'));
      const top = s.zones.stack[s.zones.stack.length - 1];
      if (counter && !countered && c && top !== undefined && s.objects[top]?.controller === 'p2') { countered = true; s = drive(act(s, c.action), [target(top)]); continue; }
      s = act(s, { type: 'pass', player: 'p1' } as never);
    } else s = act(s, ai(s));
  }
  return s;
}

describe('the computer copies the human counterspell aimed at its spell', () => {
  it('Serra Angel is countered: the computer Twincasts the Counterspell, the copy counters it, and the Angel resolves', () => {
    const s = play(sc({ p1: { hand: ['Counterspell'], battlefield: ['Island', 'Island'] }, p2: { hand: ['Serra Angel', 'Twincast'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Island', 'Island'] } }), true);
    expect(logs(s)).toContain('Alice casts Counterspell targeting Serra Angel.');
    expect(logs(s)).toContain('Bob casts Twincast targeting Counterspell.');
    expect(logs(s)).toContain('Twincast resolves: Bob puts a copy of Counterspell onto the stack targeting Counterspell.');
    expect(named(s, s.zones.battlefield, 'Serra Angel')).toBe(true);
  });
  it('a countered Opt is not worth the Twincast: the computer keeps it', () => {
    let s = sc({ p1: { hand: ['Counterspell'], battlefield: ['Island', 'Island'] }, p2: { hand: ['Opt', 'Twincast'], battlefield: ['Island', 'Island', 'Island'] } });
    while (s.pending?.player !== 'p2') s = act(s, { type: 'pass', player: 'p1' } as never);
    s = act(s, legalActions(s, 'p2').find((x) => x.label.startsWith('Cast Opt'))!.action);
    s = play(s, true);
    expect(logs(s)).toContain('Alice casts Counterspell targeting Opt.');
    expect(logs(s).some((l) => l.startsWith('Bob casts Twincast'))).toBe(false);
    expect(named(s, s.zones.hand.p2!, 'Twincast')).toBe(true);
  });
});

describe('the computer copies its own triggered and activated abilities', () => {
  for (const copier of ['Strionic Resonator', 'Lithoform Engine']) {
    it(`${copier} copies Elvish Visionary's draw trigger`, () => {
      const s = play(sc({ p2: { hand: ['Elvish Visionary'], battlefield: [copier, 'Mountain', 'Mountain', 'Forest', 'Forest'] } }));
      expect(logs(s).some((l) => l.startsWith(`Bob activates ${copier} targeting ability of Elvish Visionary`))).toBe(true);
      expect(logs(s).filter((l) => l === 'Bob draws a card.' || l.endsWith(' resolves: Bob draws a card.')).length).toBe(3); // the turn's draw, the trigger and its copy
    });
  }
  it('a Flametongue Kavu trigger whose copy would hit the same, already dead creature is not copied', () => {
    const s = play(sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { hand: ['Flametongue Kavu'], battlefield: ['Strionic Resonator', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain'] } }));
    expect(logs(s)).toContain('Bob casts Flametongue Kavu.');
    expect(logs(s).some((l) => l.startsWith('Bob activates Strionic Resonator'))).toBe(false);
  });
  it('Rings of Brighthearth: pays to copy a Prodigal Pyromancer ping for the win', () => {
    let s = sc({ p2: { battlefield: ['Rings of Brighthearth', 'Prodigal Pyromancer', 'Mountain', 'Mountain'] } });
    s.players[0]!.life = 2;
    s = play(s);
    expect(logs(s)).toContain("Bob puts a copy of Prodigal Pyromancer's ability onto the stack targeting Alice.");
    expect(s.result?.winner).toBe('p2');
  });
  it('Rings of Brighthearth: does not pay {2} to copy an equip ability', () => {
    const s = play(sc({ p2: { battlefield: ['Rings of Brighthearth', 'Bonesplitter', 'Elvish Visionary', 'Mountain', 'Mountain', 'Mountain'] } }));
    expect(logs(s).some((l) => l.startsWith('Bob activates Bonesplitter') || /Equip/.test(l))).toBe(true);
    expect(logs(s).some((l) => l.startsWith('Bob puts a copy of ability of Bonesplitter'))).toBe(false);
  });
});
