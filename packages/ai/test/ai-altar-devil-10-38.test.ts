/**
 * Ashnod's Altar beside Mayhem Devil ("Whenever a player sacrifices a permanent, Mayhem Devil deals 1 damage to any target"): a creature of the computer's
 * about to die anyway (Lightning Bolt aimed at it) is sacrificed to the Altar in response, for the Devil's damage. The Devil itself too: its ability sees
 * its own sacrifice (CR 603.10a; Scryfall ruling 2019-05-03). Without anything about to die, nothing is sacrificed.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type Action, type GameState } from '@openmtg/engine';
import { castAuto, pass, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const card = (name: string) => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const onField = (s: GameState, name: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name);
const said = (s: GameState, re: RegExp): string[] => s.log.map((e) => e.text).filter((t) => re.test(t));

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
function cast(s: GameState, spell: string, target: string): GameState {
  s = castAuto(s, spell, { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] } as never] });
  return drive(pass(s), (x) => x.zones.stack.length > 0);
}
const NAMES = ["Ashnod's Altar", 'Mayhem Devil', 'Grizzly Bears', 'Lightning Bolt', 'Mountain', 'Swamp'];
const defs = NAMES.map(card);
const game = (p1: object, p2: object): GameState => scenario(['Swamp'], { defs, p1, p2 });
const LIBRARY = ['Swamp', 'Swamp', 'Swamp', 'Swamp'];

describe("Ashnod's Altar with Mayhem Devil", () => {
  it('Lightning Bolt on Mayhem Devil: the Devil is sacrificed to the Altar in response and deals 1 damage', () => {
    let s = game({ hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, { battlefield: ["Ashnod's Altar", 'Mayhem Devil'], library: LIBRARY });
    const devil = onField(s, 'Mayhem Devil')[0]!;
    s = cast(s, 'Lightning Bolt', devil);
    expect(said(s, /^Bob sacrifices Mayhem Devil/)).toHaveLength(1);
    expect(said(s, /^Mayhem Devil deals 1 damage/)).toHaveLength(1);
  });
  it('Lightning Bolt on Grizzly Bears beside the Devil: the Bears go to the Altar, the Devil stays', () => {
    let s = game({ hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, { battlefield: ["Ashnod's Altar", 'Mayhem Devil', 'Grizzly Bears'], library: LIBRARY });
    const bears = onField(s, 'Grizzly Bears')[0]!;
    s = cast(s, 'Lightning Bolt', bears);
    expect(said(s, /^Bob sacrifices Grizzly Bears/)).toHaveLength(1);
    expect(onField(s, 'Mayhem Devil')).toHaveLength(1);
  });
  it('nothing about to die: nothing is sacrificed', () => {
    let s = game({ battlefield: ['Mountain'] }, { battlefield: ["Ashnod's Altar", 'Mayhem Devil', 'Grizzly Bears'], library: LIBRARY });
    s = drive(s, (x) => x.turn.number < 3);
    expect(said(s, /^Bob sacrifices/)).toHaveLength(0);
  });
});
