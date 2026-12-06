/**
 * Why a spell can't be cast now, for the theme of UI audit 6-51 (sorcery timing, "can't cast" locks, one-spell limits, missing targets, additional costs):
 * `castDenial` gives the engine's reason, with real card wordings. A discard cost of a spell cast from the hand says the spell itself doesn't count.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { activationDenials, castDenial, compileCard } from '../../src/index';
import { find, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const defs = [
  card('Divination', 'Sorcery', 'Draw two cards.', { cost: '{2}{U}' }),
  card('Ancestral Recall', 'Instant', 'Target player draws three cards.', { cost: '{U}' }),
  card('Grand Abolisher', 'Creature — Human Cleric', "During your turn, your opponents can't cast spells or activate abilities of artifacts, creatures, or enchantments.", { cost: '{W}{W}', pt: ['2', '2'] }),
  card('Ethersworn Canonist', 'Artifact Creature — Human Cleric', "Each player who has cast a nonartifact spell this turn can't cast additional nonartifact spells.", { cost: '{1}{W}', pt: ['2', '2'] }),
  card('Rule of Law', 'Enchantment', "Each player can't cast more than one spell each turn.", { cost: '{2}{W}' }),
  card('Archon of Emeria', 'Creature — Archon', "Flying\nEach player can't cast more than one spell each turn.\nNonbasic lands your opponents control enter tapped.", { cost: '{2}{W}', pt: ['2', '3'] }),
  card('Gaddock Teeg', 'Legendary Creature — Kithkin Advisor', "Noncreature spells with mana value 4 or greater can't be cast.\nNoncreature spells with {X} in their mana costs can't be cast.", { cost: '{G}{W}', pt: ['2', '2'] }),
  card('Drannith Magistrate', 'Creature — Human Wizard', "Your opponents can't cast spells from anywhere other than their hands.", { cost: '{1}{W}', pt: ['1', '3'] }),
  card('Faithless Looting', 'Sorcery', 'Draw two cards, then discard two cards.\nFlashback {2}{R} (You may cast this card from your graveyard for its flashback cost. Then exile it.)', { cost: '{R}' }),
  card('Fling', 'Instant', "As an additional cost to cast this spell, sacrifice a creature.\nFling deals damage equal to the sacrificed creature's power to any target.", { cost: '{1}{R}' }),
  card('Tormenting Voice', 'Sorcery', 'As an additional cost to cast this spell, discard a card.\nDraw two cards.', { cost: '{1}{R}' }),
  card('Act of Treason', 'Sorcery', 'Gain control of target creature until end of turn. Untap that creature. It gains haste until end of turn. (It can attack and {T} this turn.)', { cost: '{2}{R}' }),
  card('Unholy Heat', 'Instant', 'Unholy Heat deals 2 damage to target creature or planeswalker.\nDelirium — Unholy Heat deals 6 damage instead if there are four or more card types among cards in your graveyard.', { cost: '{R}' }),
  card('Prodigal Pyromancer', 'Creature — Human Wizard', '{T}: This creature deals 1 damage to any target.', { pt: ['1', '1'], cost: '{2}{R}' }),
  card('Silence', 'Instant', "Your opponents can't cast spells this turn.", { cost: '{W}' }),
  card('Murderous Cut', 'Instant', 'Delve (Each card you exile from your graveyard while casting this spell pays for {1}.)\nDestroy target creature.', { cost: '{4}{B}' }),
  card('Wild Mongrel', 'Creature — Dog', 'Discard a card: Wild Mongrel gets +1/+1 and becomes the color of your choice until end of turn.', { pt: ['2', '2'], cost: '{1}{G}' }),
  card('Fireball', 'Sorcery', 'This spell costs {1} more to cast for each target beyond the first.\nFireball deals X damage divided as you choose among any number of targets.', { cost: '{X}{R}' }),
];
const lands = ['Island', 'Island', 'Mountain', 'Mountain', 'Plains', 'Swamp'];
const FIX = ['Island', 'Mountain', 'Plains', 'Swamp', 'Grizzly Bears'];
const why = (s: GameState, name: string, zone: 'hand' | 'graveyard' = 'hand'): string => castDenial(s, 'p1', find(s, name, zone, 'p1'))?.message ?? '';
const p2turn = (s: GameState): GameState => ({ ...s, turn: { ...s.turn, activePlayer: 'p2' } } as GameState);

describe('castDenial: why a spell in the hand can\'t be cast now (real wordings)', () => {
  it('CR 307.1: sorcery timing: the other player\'s turn, combat, a spell on the stack', () => {
    const s = scenario(FIX, { p1: { hand: ['Divination'], battlefield: lands }, defs });
    expect(why(s, 'Divination')).toBe('');
    expect(why(p2turn(s), 'Divination')).toBe('You can only cast a sorcery during your own turn.');
    expect(why({ ...s, turn: { ...s.turn, step: 'declareBlockers' } } as GameState, 'Divination')).toBe('You can only cast a sorcery during your main phase.');
    expect(why({ ...s, zones: { ...s.zones, stack: ['x'] } } as GameState, 'Divination')).toBe('You can only cast a sorcery when the stack is empty.');
  });

  it('CR 601.3: Grand Abolisher, Gaddock Teeg and Rule of Law are named', () => {
    let s = scenario(FIX, { p1: { hand: ['Ancestral Recall', 'Fireball', 'Murderous Cut'], battlefield: lands }, p2: { battlefield: ['Grand Abolisher'] }, defs });
    expect(why(p2turn(s), 'Ancestral Recall')).toMatch(/\(Grand Abolisher\)\.$/);
    s = scenario(FIX, { p1: { hand: ['Fireball', 'Murderous Cut'], battlefield: lands }, p2: { battlefield: ['Gaddock Teeg'] }, defs });
    expect(why(s, 'Fireball')).toMatch(/\{X\} in their mana costs can't be cast\.\" \(Gaddock Teeg\)/);
    expect(why(s, 'Murderous Cut')).toMatch(/mana value 4 or greater can't be cast\.\" \(Gaddock Teeg\)/);
    s = scenario(FIX, { p1: { hand: ['Ancestral Recall'], battlefield: lands }, p2: { battlefield: ['Rule of Law'] }, defs });
    const once = { ...s, players: s.players.map((p) => (p.id === 'p1' ? { ...p, turnStats: { ...p.turnStats, spellsCast: 1 } } : p)) } as GameState;
    expect(why(once, 'Ancestral Recall')).toMatch(/\(Rule of Law\)\.$/);
  });

  it('CR 101.2: Rule of Law and Archon of Emeria both stop a second spell: the first is quoted, the other named after it', () => {
    const s = scenario(FIX, { p1: { hand: ['Ancestral Recall'], battlefield: lands }, p2: { battlefield: ['Rule of Law', 'Archon of Emeria'] }, defs });
    const once = { ...s, players: s.players.map((p) => (p.id === 'p1' ? { ...p, turnStats: { ...p.turnStats, spellsCast: 1 } } : p)) } as GameState;
    expect(why(once, 'Ancestral Recall')).toMatch(/\(Rule of Law\)\. Archon of Emeria also stops this\.$/);
    expect(why(s, 'Ancestral Recall')).toBe('');
  });

  it('CR 601.2c, 115.1: no legal target', () => {
    const s = scenario(FIX, { p1: { hand: ['Act of Treason', 'Unholy Heat'], battlefield: lands }, defs });
    expect(why(s, 'Act of Treason')).toBe('Act of Treason needs a target but there is no legal one.');
    expect(why(s, 'Unholy Heat')).toBe('Unholy Heat needs a target but there is no legal one.');
  });

  it('CR 118.3: additional costs: no creature to sacrifice; the only card in hand is the spell that needs a discard', () => {
    const s = scenario(FIX, { p1: { hand: ['Fling', 'Tormenting Voice'], battlefield: lands }, defs });
    expect(why(s, 'Fling')).toBe("You don't have enough permanents or cards to pay: Sacrifice 1 creature.");
    expect(why(s, 'Tormenting Voice')).toBe('');
    const alone = scenario(FIX, { p1: { hand: ['Tormenting Voice'], battlefield: lands }, defs });
    expect(castDenial(alone, 'p1', find(alone, 'Tormenting Voice', 'hand', 'p1'))).toEqual({
      message: "You don't have enough permanents or cards to pay: Discard 1 card. The card you're casting doesn't count: it is on the stack while you pay.",
      rules: ['CR 118.3', 'CR 601.2a'],
    });
  });

  it('a discard cost of a permanent\'s ability (Wild Mongrel) gets no note about casting', () => {
    const s = scenario(FIX, { p1: { battlefield: ['Wild Mongrel'] }, defs });
    expect(activationDenials(s, 'p1', find(s, 'Wild Mongrel', 'battlefield', 'p1')).map((d) => d.message)).toEqual(["You don't have enough permanents or cards to pay: Discard 1 card."]);
  });
});
