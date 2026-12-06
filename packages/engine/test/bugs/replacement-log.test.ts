/**
 * Replacement effects as the players read them (CR 614.1, 614.6, 616.1): the log says which effect changed the event (Rest in Peace, Leyline of the Void,
 * Containment Priest, Doubling Season, Anointed Procession, Hardened Scales, Alhammarret's Archive, Notion Thief, dredge, "enters tapped"), the CR 616.1
 * order question names each effect by its text, a stolen draw stays hidden from the player it was stolen from, and dredge's yes/no question and log line
 * say what dredge does (its reminder text, CR 702.52a) rather than just "Dredge 4".
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const D = [
  card('Rest in Peace', 'Enchantment', 'When Rest in Peace enters, exile all graveyards.\nIf a card or token would be put into a graveyard from anywhere, exile it instead.'),
  card('Leyline of the Void', 'Enchantment', "If Leyline of the Void is in your opening hand, you may begin the game with it on the battlefield.\nIf a card would be put into an opponent's graveyard from anywhere, exile it instead."),
  card('Doubling Season', 'Enchantment', 'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.\nIf an effect would put one or more counters on a permanent you control, it puts twice that many of those counters on that permanent instead.'),
  card('Hardened Scales', 'Enchantment', 'If one or more +1/+1 counters would be put on a creature you control, that many plus one +1/+1 counters are put on it instead.'),
  card('Anointed Procession', 'Enchantment', 'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.'),
  card('Notion Thief', 'Creature — Human Rogue', 'Flash\nIf an opponent would draw a card except the first one they draw in each of their draw steps, instead that player skips that draw and you draw a card.', ['3', '1']),
  card('Alhammarret\'s Archive', 'Legendary Artifact', 'If you would gain life, you gain twice that much life instead.\nIf you would draw a card except the first one you draw in each of your draw steps, draw two cards instead.'),
  card('Containment Priest', 'Creature — Human Cleric', "Flash\nIf a nontoken creature would enter and it wasn't cast, exile it instead.", ['2', '2']),
  card('Golgari Thug', 'Creature — Human Warrior', 'When Golgari Thug dies, put target creature card from your graveyard on top of your library.\nDredge 4 (If you would draw a card, you may mill four cards instead. If you do, return this card from your graveyard to your hand.)', ['1', '1']),
  card('Test Bolt', 'Instant', 'Destroy target creature.'),
  card('Test Bear', 'Creature — Bear', '', ['2', '2']),
  card('Test Draw', 'Sorcery', 'Draw two cards.'),
  card('Test Tokens', 'Sorcery', 'Create a 1/1 white Soldier creature token.'),
  card('Test Counters', 'Sorcery', 'Put a +1/+1 counter on target creature.'),
  card('Test Life', 'Sorcery', 'You gain 3 life.'),
  card('Test Reanimate', 'Sorcery', 'Return target creature card from your graveyard to the battlefield.'),
  card('Test Gift', 'Sorcery', 'Target opponent draws a card.'),
  card('Test Guildgate', 'Land', 'This land enters tapped.\n{T}: Add {G}.'),
];
interface Run { p1: string[]; p2: string[]; prompts: string[] }
/** Alice plays `spell`; targets from `tgt`; the first option of any order question, yes to any yes/no; the new log lines of each view and the questions asked. */
function run(p1: Record<string, string[]>, p2: Record<string, string[]>, spell: string, tgt?: (s: GameState) => unknown): Run {
  let s: GameState = scenario([], { p1, p2, defs: D });
  const at = s.log.length;
  s = act(s, { type: spell === 'Test Guildgate' ? 'playLand' : 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') } as never);
  const prompts: string[] = [];
  for (let i = 0; i < 20 && s.pending && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); i++) {
    const p = s.pending as { kind: string; prompt?: string; options?: { id: string; label: string }[] };
    if (p.kind !== 'priority') prompts.push(`${p.prompt ?? ''}${p.options ? ' | ' + p.options.map((o) => o.label).join(' | ') : ''}`);
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [tgt!(s)] } as DecisionAnswer);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseReplacement') s = answer(s, { kind: 'chooseReplacement', id: p.options![0]!.id });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true } as DecisionAnswer);
    else s = pass(s);
  }
  const lines = (v: 'p1' | 'p2'): string[] => viewFor(s, v).log.slice(at).map((l) => l.text);
  return { p1: lines('p1'), p2: lines('p2'), prompts };
}
const onField = (n: string, o = 'p1') => (s: GameState) => ({ kind: 'object', id: find(s, n, 'battlefield', o) });
const both = (r: Run, line: string): void => { expect(r.p1).toContain(line); expect(r.p2).toContain(line); };

describe('replacement effects in the log and the questions', () => {
  it('CR 614.6: a card exiled instead of put into a graveyard names the effect (Rest in Peace, Leyline of the Void)', () => {
    both(run({ hand: ['Test Bolt'], battlefield: ['Rest in Peace'] }, { battlefield: ['Test Bear'] }, 'Test Bolt', onField('Test Bear', 'p2')), 'Test Bear is put into exile instead (Rest in Peace).');
    both(run({ hand: ['Test Bolt'], battlefield: ['Leyline of the Void'] }, { battlefield: ['Test Bear'] }, 'Test Bolt', onField('Test Bear', 'p2')), 'Test Bear is put into exile instead (Leyline of the Void).');
  });
  it('CR 614.1c: Containment Priest exiles a creature put onto the battlefield and says so', () => {
    const r = run({ hand: ['Test Reanimate'], graveyard: ['Test Bear'] }, { battlefield: ['Containment Priest'] }, 'Test Reanimate', (s) => ({ kind: 'object', id: find(s, 'Test Bear', 'graveyard', 'p1') }));
    both(r, 'Test Reanimate resolves: Test Bear is put into exile instead (Containment Priest).');
  });
  it('CR 616.1: two token doublers each log their step', () => {
    const r = run({ hand: ['Test Tokens'], battlefield: ['Doubling Season', 'Anointed Procession'] }, {}, 'Test Tokens');
    both(r, 'Doubling Season: 2 tokens instead of 1.');
    both(r, 'Anointed Procession: 4 tokens instead of 2.');
  });
  it('CR 616.1: Doubling Season and Hardened Scales: the order question names each effect by its text, and the log each step', () => {
    const r = run({ hand: ['Test Counters'], battlefield: ['Doubling Season', 'Hardened Scales', 'Test Bear'] }, {}, 'Test Counters', onField('Test Bear'));
    const q = r.prompts.find((p) => p.startsWith('Choose which replacement'))!;
    expect(q).toContain('to 1 +1/+1 counter being put on Test Bear');
    expect(q).toContain('Doubling Season: If an effect would put one or more counters');
    expect(q).toContain('Hardened Scales: If one or more +1/+1 counters');
    both(r, 'Doubling Season: 2 +1/+1 counters instead of 1.');
    both(r, 'Hardened Scales: 3 +1/+1 counters instead of 2.');
  });
  it("CR 614.1a: Alhammarret's Archive doubles life and draws, and says so", () => {
    both(run({ hand: ['Test Life'], battlefield: ["Alhammarret's Archive"] }, {}, 'Test Life'), "Alice gains 6 life instead of 3 (Alhammarret's Archive).");
    const r = run({ hand: ['Test Draw'], battlefield: ["Alhammarret's Archive"], library: Array(6).fill('Test Bear') }, {}, 'Test Draw');
    both(r, "Alhammarret's Archive: Alice would draw a card; draw two cards instead.");
    expect(r.p2.filter((t) => t === 'Alice draws two cards.')).toHaveLength(2);
  });
  it('CR 400.2: Notion Thief names the stolen draw to its controller only', () => {
    const r = run({ hand: ['Test Draw'], library: Array(4).fill('Test Bear') }, { battlefield: ['Notion Thief'], library: Array(4).fill('Test Bear') }, 'Test Draw');
    both(r, 'Notion Thief: Alice would draw a card; instead Alice skips that draw and Bob draws a card.');
    expect(r.p1.filter((t) => t === 'Bob draws a card.')).toHaveLength(2);
    expect(r.p2.filter((t) => t === 'Bob draws Test Bear.')).toHaveLength(2);
  });
  it('CR 702.52a: the dredge question and log line say what dredge does', () => {
    const r = run({ hand: ['Test Draw'], graveyard: ['Golgari Thug'], library: Array(8).fill('Test Bear') }, {}, 'Test Draw');
    expect(r.prompts).toContain('Golgari Thug: Dredge 4: If you would draw a card, you may mill 4 cards instead. If you do, return Golgari Thug from your graveyard to your hand. Do you?');
    both(r, 'Golgari Thug: Alice would draw a card; mill 4 cards instead.');
    both(r, 'Alice mills Test Bear, Test Bear, Test Bear, Test Bear.');
  });
  it('CR 614.1c: a land that enters tapped says so', () => {
    both(run({ hand: ['Test Guildgate'] }, {}, 'Test Guildgate'), 'Test Guildgate enters tapped.');
  });
});
