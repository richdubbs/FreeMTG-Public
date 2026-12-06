/**
 * Fight spells and abilities (CR 701.14a): the bot fights with a creature that wins, against a creature it beats, and does not fight a creature that
 * kills its own for nothing.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type Action, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario, type Zones } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const card = (name: string, cost: string, type: string, text: string, pt?: [string, string]): CardDef =>
  compileCard({ oracle_id: name, name, layout: 'normal', mana_cost: cost, cmc: 1, type_line: type, oracle_text: text, colors: ['G'], color_identity: ['G'], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as never);
const EXTRA = [
  card('Prey Upon', '{G}', 'Sorcery', "Target creature you control fights target creature you don't control."),
  card('Test Brawler', '{2}{G}', 'Creature — Beast', "When this creature enters, it fights up to one target creature you don't control.", ['3', '3']),
];
const SYN = new Set(EXTRA.map((d) => d.name));
const name = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;

/** The bot's first main phase: its casts and the targets it chooses, as card names. */
function mainPhase(cards: string[], p1: Zones, p2: Zones): { casts: string[]; targets: string[][] } {
  let s = scenario([...cards.filter((c) => !SYN.has(c)), 'Forest'], { p1, p2, defs: EXTRA });
  const casts: string[] = [];
  const targets: string[][] = [];
  for (let i = 0; i < 40 && s.pending && !s.result && s.turn.step === 'main1'; i++) {
    const v = viewFor(s, s.pending.player);
    const a = chooseAction(v, v.pending!, 'scenario');
    if (a.type === 'cast') casts.push(name(s, a.card));
    if (a.type === 'answer' && a.answer.kind === 'chooseTargets') targets.push(a.answer.targets.flatMap((t) => (t.kind === 'object' ? [name(s, t.id)] : [])));
    s = act(s, a);
  }
  return { casts, targets };
}
const F = (n: number): string[] => Array(n).fill('Forest') as string[];

describe('fight spells', () => {
  it('does not fight a bigger creature that kills its own (Prey Upon, Grizzly Bears against Hill Giant)', () => {
    const r = mainPhase(['Prey Upon', 'Grizzly Bears', 'Hill Giant'], { hand: ['Prey Upon'], battlefield: ['Grizzly Bears', ...F(2)] }, { battlefield: ['Hill Giant'] });
    expect(r.casts).not.toContain('Prey Upon');
  });

  it('fights the creature it beats, not the bigger one (Grizzly Bears against Llanowar Elves, not Craw Wurm)', () => {
    const r = mainPhase(['Prey Upon', 'Grizzly Bears', 'Craw Wurm', 'Llanowar Elves'], { hand: ['Prey Upon'], battlefield: ['Grizzly Bears', ...F(2)] }, { battlefield: ['Craw Wurm', 'Llanowar Elves'] });
    expect(r.casts).toEqual(['Prey Upon']);
    expect(r.targets).toEqual([['Grizzly Bears'], ['Llanowar Elves']]);
  });

  it('a deathtouch creature still fights the big one (Typhoid Rats against Craw Wurm)', () => {
    const r = mainPhase(['Prey Upon', 'Typhoid Rats', 'Craw Wurm'], { hand: ['Prey Upon'], battlefield: ['Typhoid Rats', ...F(2)] }, { battlefield: ['Craw Wurm'] });
    expect(r.targets).toEqual([['Typhoid Rats'], ['Craw Wurm']]);
  });

  it('a creature that fights as it enters fights nothing rather than a creature that kills it', () => {
    const r = mainPhase(['Test Brawler', 'Craw Wurm'], { hand: ['Test Brawler'], battlefield: F(3) }, { battlefield: ['Craw Wurm'] });
    expect(r.casts).toEqual(['Test Brawler']);
    expect(r.targets).toEqual([[]]);
  });

  it('a creature that fights as it enters picks the creature it beats', () => {
    const r = mainPhase(['Test Brawler', 'Craw Wurm', 'Llanowar Elves'], { hand: ['Test Brawler'], battlefield: F(3) }, { battlefield: ['Craw Wurm', 'Llanowar Elves'] });
    expect(r.targets).toEqual([['Llanowar Elves']]);
  });
});
