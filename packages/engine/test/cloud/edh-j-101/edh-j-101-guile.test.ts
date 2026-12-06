/**
 * edh-j-101: "If a spell or ability you control would counter a spell, instead exile that spell and you may play that card without paying its mana cost." (Guile), played with
 * synthetic cards (invented names, design 6.10). CR 614.1a, 701.6a, 118.9, 601.2 (cites from memory, unverified); Scryfall rulings 2007-10-01: exiling is mandatory, casting is not;
 * the spell was never countered; a spell that can't be countered stays and resolves.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, answer, find, life, pass, scenario, zoneNames } from '../../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full';
const GUILE = card('Test Guile', 'Creature — Elemental', "If a spell or ability you control would counter a spell, instead exile that spell and you may play that card without paying its mana cost.", ['3', '2']);
const NEGATE = card('Test Negate', 'Instant', 'Counter target spell.');
const ZAP = card('Test Zap', 'Instant', 'Test Zap deals 2 damage to any target.', undefined, '{1}');
const STUBBORN = card('Test Stubborn', 'Instant', "This spell can't be countered.\nTest Stubborn deals 1 damage to any target.");
const LAPSE = card('Test Lapse', 'Instant', "Counter target spell. If that spell is countered this way, put it on top of its owner's library instead of into that player's graveyard.");
const DISSIPATE = card('Test Dissipate', 'Instant', 'Counter target spell. If that spell is countered this way, exile it instead of putting it into its owner\'s graveyard.');
const defs = [GUILE, NEGATE, ZAP, STUBBORN, LAPSE, DISSIPATE];
const tgt = (k: 'player' | 'object', id: string): TargetChoice => ({ kind: k, id } as TargetChoice);

/** p2 (active player here is p1) casts `spell` at p1; p1 responds with Negate on it. Returns the state after Negate resolves and any free-cast decisions are answered by `play`. */
function play(guileFor: 'p1' | 'p2' | null, spell: string, play: boolean, counter = 'Test Negate'): GameState {
  const s0 = scenario([], { defs, p1: { hand: [counter], battlefield: guileFor === 'p1' ? ['Test Guile'] : [] }, p2: { hand: [spell], battlefield: guileFor === 'p2' ? ['Test Guile', 'Plains'] : ['Plains'] } });
  // p1 passes priority so that p2 can cast: give p2 priority by passing in main phase, p2 casts at p1's face
  let s = pass(s0); // p2 gets priority
  s = act(s, { type: 'cast', player: 'p2', card: find(s, spell, 'hand', 'p2') });
  for (let i = 0; i < 6 && s.pending != null && s.pending.kind !== "priority"; i++) {
    if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [tgt('player', 'p1')] });
    else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
    else break;
  }
  s = pass(s); // p2 passes: p1 gets priority with the spell on the stack
  // p1 has priority with the spell on the stack: cast Negate on it
  s = act(s, { type: 'cast', player: 'p1', card: find(s, counter, 'hand', 'p1') });
  if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [tgt('object', s.zones.stack[0]!)] });
  for (let i = 0; i < 12 && (s.zones.stack.length > 0 || s.pending != null && s.pending.kind !== "priority"); i++) {
    const k = s.pending?.kind;
    if (k === 'yesNo') s = answer(s, { kind: 'yesNo', yes: play });
    else if (k === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [tgt('player', 'p2')] });
    else if (k === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
    else s = pass(s);
  }
  return s;
}

describe('Guile: a spell you counter is exiled instead and you may play it free', () => {
  it('the card is automated', () => expect(full(GUILE), JSON.stringify(GUILE.automation)).toBe(true));
  it('without Guile the countered spell goes to its owner\'s graveyard', () => {
    const s = play(null, 'Test Zap', true);
    expect(zoneNames(s, 'graveyard', 'p2')).toContain('Test Zap');
    expect(life(s, 'p1')).toBe(20);
  });
  it('with your Guile: it is exiled, not countered, and you play it without paying; its effect happens for you', () => {
    const s = play('p1', 'Test Zap', true);
    expect(life(s, 'p2')).toBe(18); // p1 cast it for free (p1 has no mana), choosing p2
    expect(s.zones.exile.some((id) => s.objects[id]!.defId === 'Test Zap')).toBe(false); // it resolved: back in its owner's graveyard
    expect(zoneNames(s, 'graveyard', 'p2')).toContain('Test Zap');
  });
  it('casting is not mandatory: declining leaves it exiled and gone', () => {
    const s = play('p1', 'Test Zap', false);
    expect(zoneNames(s, 'graveyard', 'p2')).not.toContain('Test Zap');
    expect(s.zones.exile.some((id) => s.objects[id]!.defId === 'Test Zap')).toBe(true);
    expect(life(s, 'p2')).toBe(20);
  });
  it('negative: Guile controlled by the opponent does not change your counterspell', () => {
    const s = play('p2', 'Test Zap', true);
    expect(zoneNames(s, 'graveyard', 'p2')).toContain('Test Zap');
    expect(s.zones.exile.some((id) => s.objects[id]!.defId === 'Test Zap')).toBe(false);
  });
  it("ruling 2007-10-01: a spell that can't be countered stays and resolves", () => {
    const s = play('p1', 'Test Stubborn', true);
    expect(life(s, 'p1')).toBe(19);
    expect(s.zones.exile.some((id) => s.objects[id]!.defId === 'Test Stubborn')).toBe(false);
  });
  it.each(['Test Lapse', 'Test Dissipate'])('ruling 2007-10-01: %s sends the spell elsewhere, but Guile still exiles it and lets you play it', (counter) => {
    const s = play('p1', 'Test Zap', true, counter);
    expect(life(s, 'p2')).toBe(18);
    expect(s.zones.library.p2!.some((id) => s.objects[id]!.defId === 'Test Zap')).toBe(false);
  });
  it('a render-only wording that names a group of players is not automated (the delayed life loss has one payer)', () => {
    const d = card('Test Group Asp', 'Creature — Snake', 'When ~ enters, each opponent loses 2 life at the beginning of their next draw step unless they pay {2} before that step.', ['1', '1']);
    expect(full(d)).toBe(false);
  });
});
