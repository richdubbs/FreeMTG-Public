/**
 * The log names the type of mana a source made when it could have made another (CR 106.1b, 605.3b): "Alice pays {U}{B} by tapping Swamp and Watery Grave
 * (blue)." A basic land, or a source with one type of mana only, is named alone as before.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type GameState, type OracleCard, type PayCostDecision } from '../../src/index';
import { act, advanceTo, answer, castAuto, find, scenario } from '../m3/scenario';
import { answerUntilPriority, commanderScenario, legend } from '../m11/rules/helpers';

const texts = (s: GameState, from = 0): string[] => s.log.slice(from).map((e) => e.text);
const run = (bf: string[], spell: string, player: 'p1' | 'p2' = 'p1'): string[] => {
  let s = scenario([spell, ...bf], { [player]: { hand: [spell], battlefield: bf } });
  if (player === 'p2') s = advanceTo(s, 2, 'main1');
  const from = s.log.length;
  return texts(castAuto(s, spell, { player }), from);
};

describe('which mana was paid', () => {
  it('a shock land names the colour it made; the basic land beside it does not need to', () => {
    expect(run(['Swamp', 'Watery Grave'], 'Duskmantle Guildmage')).toContain('Alice pays {U}{B} by tapping Swamp and Watery Grave (blue).');
    expect(run(['Island', 'Watery Grave'], 'Duskmantle Guildmage')).toContain('Alice pays {U}{B} by tapping Island and Watery Grave (black).');
  });

  it('an "any colour" creature names the colour it made', () => {
    expect(run(['Swamp', 'Birds of Paradise'], 'Duskmantle Guildmage')).toContain('Alice pays {U}{B} by tapping Swamp and Birds of Paradise (blue).');
  });

  it('a pain land names the colour (and its damage line stays) or its colourless mana', () => {
    const coloured = run(['Mountain', 'Karplusan Forest'], 'Spined Sliver');
    expect(coloured).toContain('Alice taps Karplusan Forest for {G}.');
    expect(coloured).toContain('Karplusan Forest deals 1 damage to Alice.');
    expect(run(['Karplusan Forest', 'Karplusan Forest'], 'Clockwork Droid')).toContain('Alice pays {2} by tapping Karplusan Forest (colorless) and Karplusan Forest (colorless).');
  });

  it('a sacrificed source says its mana already; one-type sources are named alone', () => {
    expect(run(['Swamp', 'Lotus Petal'], 'Duskmantle Guildmage')).toContain('Alice sacrifices Lotus Petal for {U}.');
    expect(run(['Forest', 'Forest'], 'Grizzly Bears')).toContain('Alice pays {1}{G} by tapping Forest and Forest.');
    expect(run(['Sol Ring', 'Forest'], 'Abzan Beastmaster')).toContain('Alice pays {2}{G} by tapping Sol Ring and Forest.');
  });

  it('paying by hand with a chosen colour: the same words', () => {
    let s = scenario(['Duskmantle Guildmage', 'Swamp', 'Watery Grave'], { p1: { hand: ['Duskmantle Guildmage'], battlefield: ['Swamp', 'Watery Grave'] } });
    const from = s.log.length;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Duskmantle Guildmage', 'hand', 'p1') });
    const srcs = (s.pending as PayCostDecision).manaSources;
    const grave = srcs.find((m) => m.objectId === find(s, 'Watery Grave', 'battlefield'))!;
    const swamp = srcs.find((m) => m.objectId === find(s, 'Swamp', 'battlefield'))!;
    s = answer(s, { kind: 'payCost', auto: false, activations: [{ objectId: swamp.objectId, abilityKey: swamp.abilityKey }, { objectId: grave.objectId, abilityKey: grave.abilityKey, color: 'U' }] });
    expect(texts(s, from)).toContain('Alice pays {U}{B} by tapping Swamp and Watery Grave (blue).');
  });

  it('a filter land paid by hand: its line says the mana it made', () => {
    const heath = compileCard({ name: 'Test Heath', layout: 'normal', type_line: 'Land', mana_cost: '', oracle_text: '{T}: Add {C}.\n{W/B}, {T}: Add {W}{W}, {W}{B}, or {B}{B}.', colors: [] } as unknown as OracleCard);
    const meren = compileCard({ name: 'Test Meren', layout: 'normal', type_line: 'Creature — Human Shaman', mana_cost: '{2}{B}{G}', oracle_text: '', colors: [], power: '3', toughness: '4' } as unknown as OracleCard);
    let s = scenario(['Swamp', 'Forest', 'Plains'], { defs: [heath, meren], p1: { hand: ['Test Meren'], battlefield: ['Swamp', 'Test Heath', 'Forest', 'Plains'] } });
    const from = s.log.length;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Meren', 'hand', 'p1') });
    const srcs = (s.pending as PayCostDecision).manaSources;
    const of = (n: string) => srcs.find((m) => m.objectId === find(s, n, 'battlefield') && (n !== 'Test Heath' || m.manaCost !== undefined))!;
    s = answer(s, { kind: 'payCost', auto: false, activations: [{ objectId: of('Test Heath').objectId, abilityKey: of('Test Heath').abilityKey, colors: ['B', 'B'] }, { objectId: of('Forest').objectId, abilityKey: of('Forest').abilityKey }, { objectId: of('Plains').objectId, abilityKey: of('Plains').abilityKey }, { objectId: of('Swamp').objectId, abilityKey: of('Swamp').abilityKey }] });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    expect(texts(s, from)).toContain('Alice taps Test Heath for {B}{B}.');
  });

  it('a line of taps that is not a payment names the colour of each source that had a choice', () => {
    let s = scenario(['Forest', 'Watery Grave'], { p1: { battlefield: ['Forest', 'Watery Grave'] } });
    const from = s.log.length;
    const src = (n: string) => legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === find(s, n, 'battlefield'))!.action;
    s = act(s, src('Forest'));
    s = act(s, src('Watery Grave'));
    if (s.pending?.kind === 'chooseColor') s = answer(s, { kind: 'chooseColor', color: 'B' });
    expect(texts(s, from)).toContain('Alice taps Forest and Watery Grave (blue) for {G}{U}.');
  });

  it('the computer opponent: the same words for Bob', () => {
    expect(run(['Swamp', 'Watery Grave'], 'Duskmantle Guildmage', 'p2').some((t) => t === 'Bob pays {U}{B} by tapping Swamp and Watery Grave (blue).')).toBe(true);
  });

  it('Command Tower names the colour of the commander identity it made', () => {
    let s = commanderScenario({
      p1Commanders: [legend('Test Dimir Commander', '{U}{B}', ['2', '2'], ['U', 'B'])], p2Commanders: [legend('Test Bob Commander', '{G}', ['1', '1'], ['G'])],
      cards: ['Command Tower', 'Swamp', 'Duskmantle Guildmage'], p1: { battlefield: ['Command Tower', 'Swamp'], hand: ['Duskmantle Guildmage'] },
    });
    const from = s.log.length;
    s = answerUntilPriority(castAuto(s, 'Duskmantle Guildmage'));
    expect(texts(s, from)).toContain('Alice pays {U}{B} by tapping Command Tower (blue) and Swamp.');
  });
});
