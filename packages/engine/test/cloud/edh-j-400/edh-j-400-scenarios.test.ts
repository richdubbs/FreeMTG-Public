/**
 * Commander round edh-j-400: the engine behavior of the round, played through the engine with synthetic cards (design 6.10).
 *
 *   CR 116.2, 701.9a, 117.1a, 604.1   "You may discard this card any time you could cast an instant." (Circling Vultures): a static ability of the card in the hand; the owner discards it as an
 *                           action of their own whenever they have priority; it uses no stack; the card is discarded like any other discard (triggers see it)
 * CR cites not checked against the Comprehensive Rules text: the record lists them as unverified.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, legalActions, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, find, legal, life, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, cost = '{0}', extra: Partial<OracleCard> = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...extra } as OracleCard);
}
const zoneOf = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)?.zone;

describe('CR 116.2, 701.9a, 117.1a: "You may discard this card any time you could cast an instant." (sta.edhj400.permit.discardSelf.instant; Circling Vultures)', () => {
  const VULTURE = card('Test Carrion Bird', 'Creature — Bird', 'Flying\nYou may discard this card any time you could cast an instant.', '{B}', { power: '2', toughness: '2' });
  const PLAIN = card('Test Plain Bird', 'Creature — Bird', 'Flying', '{B}', { power: '2', toughness: '2' });
  const WATCHER = card('Test Discard Watcher', 'Enchantment', 'Whenever you discard a card, you gain 1 life.');
  const SPELL = card('Test Gain Spell', 'Instant', 'You gain 1 life.');
  const defs = [VULTURE, PLAIN, WATCHER, SPELL];
  const discards = (s: GameState, player: string) => legalActions(s, player).filter((a) => a.kind === 'special' && (a.action as { kind?: string }).kind === 'discardSelf');

  it('is parsed and automated: a static ability that functions in the hand', () => {
    expect(VULTURE.automation.level).toBe('full');
    const st = VULTURE.faces[0]!.abilities.find((a) => a.kind === 'static') as unknown as { zone: string[]; effects: { s: string; action: string }[] };
    expect(st.zone).toEqual(['hand']);
    expect(st.effects[0]).toMatchObject({ s: 'permit', action: 'discardSelf' });
  });
  it('the owner may discard it while they have priority: the card goes to the graveyard and no ability waits on the stack', () => {
    const s0 = scenario([], { p1: { hand: ['Test Carrion Bird'] }, defs });
    const a = discards(s0, 'p1');
    expect(a.length).toBe(1);
    expect(a[0]!.label).toBe('Discard Test Carrion Bird');
    const s = act(s0, a[0]!.action);
    expect(zoneOf(s, 'Test Carrion Bird')).toBe('graveyard');
    expect(s.zones.stack.length).toBe(0); // CR 116.1: a special action uses no stack
    expect(s.pending?.player).toBe('p1'); // and the player keeps priority
  });
  it('any time: also with a spell on the stack, and on the opponent\'s priority in the same way', () => {
    const s0 = scenario([], { p1: { hand: ['Test Gain Spell'] }, p2: { hand: ['Test Carrion Bird'] }, defs });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Gain Spell', 'hand', 'p1') });
    expect(s.zones.stack.length).toBe(1);
    s = pass(s); // p1 passes, p2 has priority with the spell on the stack
    expect(s.pending?.player).toBe('p2');
    const a = discards(s, 'p2');
    expect(a.length).toBe(1);
    const after = act(s, a[0]!.action);
    expect(zoneOf(after, 'Test Carrion Bird')).toBe('graveyard');
    expect(after.zones.stack.length).toBe(1); // the spell is still there: nothing was countered or responded to
  });
  it('it is a discard: "whenever you discard a card" triggers and the card is the one that was discarded', () => {
    const s0 = scenario([], { p1: { hand: ['Test Carrion Bird'], battlefield: ['Test Discard Watcher'] }, defs });
    let s = act(s0, discards(s0, 'p1')[0]!.action);
    for (let g = 0; g < 10 && s.zones.stack.length > 0; g++) s = pass(s);
    expect(life(s, 'p1')).toBe(21);
    expect(zoneOf(s, 'Test Carrion Bird')).toBe('graveyard');
  });
  it('the negative cases: not another player\'s card, not a card without the ability, not a card that is not in the hand', () => {
    const w = scenario([], { p1: { hand: ['Test Plain Bird'], battlefield: ['Test Carrion Bird'], graveyard: ['Test Carrion Bird'] }, p2: { hand: ['Test Carrion Bird'] }, defs });
    expect(discards(w, 'p1')).toEqual([]);
    const foreign = find(w, 'Test Carrion Bird', 'hand', 'p2');
    const r = applyAction(w, { type: 'special', player: 'p1', kind: 'discardSelf', object: foreign });
    expect(r.error).toBeDefined();
    expect(r.error!.rules).toContain('CR 701.9a');
    const plain = find(w, 'Test Plain Bird', 'hand', 'p1');
    expect(applyAction(w, { type: 'special', player: 'p1', kind: 'discardSelf', object: plain }).error).toBeDefined();
    expect(legal(w, 'p1', 'special')).toEqual([]);
  });
});
