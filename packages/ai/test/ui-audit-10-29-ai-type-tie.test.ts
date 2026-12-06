/**
 * ui-audit 10-29, the computer naming a creature type when two of its types tie (CR 205.3m, 607.2d): Llanowar Elves and Elvish Archdruid are each an
 * Elf and a Druid; the type its own cards' text rewards (Elvish Archdruid: "Other Elf creatures you control", "for each Elf you control") is named, not
 * the first in alphabetical order. And a creature-type change on its own (Amoeboid Changeling: "{T}: Target creature gains / loses all creature types until
 * end of turn", CR 613.1d) is no reason to tap a creature: nothing on the battlefield cares, so the bot keeps its blockers. Set-up helpers as in ui-audit 7-09:
 *  - "choose a creature type" for its own tribal cards names its main type (Cavern of Souls, Door of Destinies, Kindred Discovery);
 *  - for a card that shrinks the chosen type it names the opponent's type, not its own (Engineered Plague);
 *  - Coat of Arms is held when it would make the opponent's creatures bigger than its own, and cast when it helps the computer;
 *  - removal aims at the lord that makes the opponent's other creatures bigger (Lord of Atlantis) over a lone bigger creature;
 *  - its own lord is not the one it chump-blocks with; "for each Goblin you control" damage counts a changeling and wins.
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
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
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
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice passes and never attacks or blocks; the computer decides; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];

const zone = (s: GameState, name: string, owner?: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && (!owner || o.owner === owner))?.zone;
const chosen = (s: GameState, card: string): string | undefined => new RegExp(`^${card} enters with (\\w+) chosen`).exec(logs(s).find((x) => x.startsWith(`${card} enters with`)) ?? '')?.[1];

describe('ui-audit 10-29: the computer breaks a creature-type tie by its own cards\' text', () => {
  it('Metallic Mimic names Elf, not Druid, beside Llanowar Elves and Elvish Archdruid', () => {
    let s = sc({ p2: { hand: ['Metallic Mimic'], battlefield: ['Llanowar Elves', 'Elvish Archdruid', ...lands(2, 'Forest')] } });
    s = run(s, 2);
    expect(chosen(s, 'Metallic Mimic')).toBe('Elf');
  });
  it('two Raging Goblins (Goblin Berserker) and an Archdruid: Goblin, the race on the type line, over Berserker and Elf', () => {
    let s = sc({ p2: { hand: ['Metallic Mimic'], battlefield: ['Raging Goblin', 'Raging Goblin', 'Elvish Archdruid', ...lands(2, 'Forest')] } });
    s = run(s, 2);
    expect(chosen(s, 'Metallic Mimic')).toBe('Goblin');
  });
});

describe('ui-audit 10-29: the computer does not tap creatures for a creature-type change that does nothing', () => {
  it('three Amoeboid Changelings at 11 life stay untapped in its own main phase', () => {
    let s = sc({
      p1: { battlefield: ['Changeling Berserker', 'Changeling Berserker', 'Raging Goblin', ...lands(5, 'Mountain')] },
      p2: { battlefield: ['Maskwood Nexus', 'Coat of Arms', 'Amoeboid Changeling', 'Amoeboid Changeling', 'Amoeboid Changeling', 'Grizzly Bears', ...lands(5, 'Forest')] },
    });
    s.players[1]!.life = 11;
    s = run(s, 2, (x) => x.turn.number === 2 && x.turn.step === 'main1' && x.pending.player === 'p2' && x.pending.kind === 'priority');
    for (let i = 0; i < 10 && s.pending.player === 'p2' && s.turn.step === 'main1'; i++) s = bot1(s);
    expect(logs(s).filter((l) => /activates Amoeboid Changeling/.test(l))).toEqual([]);
    expect(Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === 'Amoeboid Changeling' && o.tapped)).toEqual([]);
  });
});
