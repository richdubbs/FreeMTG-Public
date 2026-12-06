/**
 * The computer's choice of which player its non-attack effects reach with three opponents (CR 800.1): a gift is promised to the opponent whose board
 * threatens it least (CR 702.174a), a mill goes to the opponent with the fewest cards left in their library (CR 701.17a, 704.5b), "target player draws"
 * to itself, "target opponent creates tokens" to the weakest opponent, goad to the biggest creature (CR 701.15a).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { act, find } from '../../../engine/test/m3/scenario';
import { mpScenario } from '../../../engine/test/m12/rules/helpers';
import { chooseAction } from '../../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const card = (name: string): CardDef => {
  const line = LINES.find((l) => l.includes(`"name":${JSON.stringify(name)}`) && (JSON.parse(l) as { name: string }).name === name);
  if (!line) throw new Error(`not in the index: ${name}`);
  return compileCard(JSON.parse(line) as OracleCard);
};
const syn = (name: string, text: string, cost: string) => compileCard({ name, layout: 'normal', mana_cost: cost, type_line: 'Sorcery', oracle_text: text } as OracleCard);
const MILL = syn('Audit Mill', 'Target player mills four cards.', '{1}{U}');
const DRAW = syn('Audit Draw', 'Target player draws two cards.', '{2}{U}');
const GOAD = syn('Audit Goad', 'Goad target creature.', '{R}');
const CARDS = ['Swamp', 'Island', 'Mountain', 'Forest', 'Grizzly Bears', 'Serra Angel', 'Craw Wurm', 'Llanowar Elves'];

type Zones = NonNullable<Parameters<typeof mpScenario>[0]>['zones'];
const table = (zones: Zones, defs: CardDef[]): GameState => mpScenario({ cards: CARDS, defs, zones });
const plains = (n: number) => Array<string>(n).fill('Plains');

/** The computer (p1) casts `name`; it answers its own questions, the others pass, until the spell and its triggers are gone. The game log. */
function castAndResolve(s: GameState, name: string): string[] {
  s = act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  for (let i = 0; i < 80 && s.pending; i++) {
    const d = s.pending;
    s = act(s, d.player === 'p1' || d.kind !== 'priority' ? chooseAction(viewFor(s, d.player), d, 'audit-8-45') : { type: 'pass', player: d.player });
    if (s.zones.stack.length === 0 && s.pending?.kind === 'priority' && s.pending.player === 'p1') break;
  }
  return s.log.map((l) => l.text);
}

describe('which opponent the computer\'s effects reach, three opponents', () => {
  it('a gift goes to the opponent with the smallest board, not the one with the biggest (CR 702.174a)', () => {
    const s = table({
      p1: { hand: ['Peerless Recycling'], graveyard: ['Serra Angel', 'Craw Wurm'], battlefield: ['Forest', 'Forest'] },
      p2: { battlefield: ['Craw Wurm', 'Serra Angel'] }, p3: { battlefield: ['Llanowar Elves'] }, p4: { battlefield: ['Grizzly Bears'] },
    }, [card('Peerless Recycling')]);
    const log = castAndResolve(s, 'Peerless Recycling');
    expect(log).toContain('Alice promises Carol a gift (Peerless Recycling).');
  });

  it('a mill goes to the opponent with 20 cards left, not the focus with 60 (CR 701.17a)', () => {
    const s = table({ p1: { hand: ['Audit Mill'], battlefield: ['Island', 'Island'] }, p2: { battlefield: ['Grizzly Bears'], library: plains(40) }, p4: { library: plains(40) } }, [MILL]);
    expect(castAndResolve(s, 'Audit Mill')).toContain('Alice casts Audit Mill targeting Carol.');
  });

  it('kept right: "target player draws" goes to itself, "target opponent creates tokens" to the weakest, goad to the biggest creature', () => {
    expect(castAndResolve(table({ p1: { hand: ['Audit Draw'], battlefield: ['Island', 'Island', 'Island'] } }, [DRAW]), 'Audit Draw')).toContain('Alice casts Audit Draw targeting Alice.');
    const horror = castAndResolve(table({
      p1: { hand: ['Hunted Horror'], battlefield: ['Swamp', 'Swamp'] }, p2: { battlefield: ['Craw Wurm', 'Serra Angel'] }, p3: { battlefield: ['Llanowar Elves'] }, p4: { battlefield: ['Grizzly Bears'] },
    }, [card('Hunted Horror')]), 'Hunted Horror');
    expect(horror).toContain('The ability of Hunted Horror resolves: Carol creates 2 Centaur tokens.');
    expect(castAndResolve(table({ p1: { hand: ['Audit Goad'], battlefield: ['Mountain'] }, p2: { battlefield: ['Grizzly Bears'] }, p3: { battlefield: ['Craw Wurm'] } }, [GOAD]), 'Audit Goad')).toContain("Alice casts Audit Goad targeting Craw Wurm (Carol's).");
  });
});
