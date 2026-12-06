/**
 * "As ~ enters, choose ..." in the log (CR 614.12a, 607.2d, 608.2d). Haktos the Unscarred: "As Haktos enters, choose 2, 3, or 4 at random." The game picks
 * the number, so the entering line says it was picked at random. Choices a player makes keep the plain line ("Pithing Needle enters with Lightning Bolt
 * chosen."). Guardian Archon: "As this creature enters, secretly choose an opponent.": in a game of three, neither the log nor the view of another player
 * names the chosen opponent.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { act, answer, castAuto, find, passBoth, scenario } from '../m3/scenario';
import { mpScenario } from '../m12/rules/helpers';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const HAKTOS = card('Haktos the Unscarred', 'Legendary Creature — Human Warrior', 'Haktos attacks each combat if able.\nAs Haktos enters, choose 2, 3, or 4 at random.\nHaktos has protection from each mana value other than the chosen number.', ['6', '1']);
const NEEDLE = card('Pithing Needle', 'Artifact', 'As this artifact enters, choose a card name.\nActivated abilities of sources with the chosen name can\'t be activated unless they\'re mana abilities.');
const ARCHON = card('Guardian Archon', 'Creature — Archon', 'Flying\nAs this creature enters, secretly choose an opponent.\nReveal the player you chose: You and target permanent you control each gain protection from the chosen player until end of turn. Activate only once.', ['5', '5']);

const enterLine = (s: GameState, name: string): string | undefined => s.log.find((l) => l.text.startsWith(`${name} enters with`))?.text;

describe('CR 614.12a, 608.2d: the log of an "as it enters" choice', () => {
  it('Haktos the Unscarred: the number is logged as picked at random, for both players', () => {
    let s = passBoth(castAuto(scenario([], { p1: { hand: ['Haktos the Unscarred'] }, defs: [HAKTOS] }), 'Haktos the Unscarred'));
    for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = passBoth(s);
    const n = s.objects[find(s, 'Haktos the Unscarred', 'battlefield', 'p1')]!.links?.['chosenNumber']?.values?.[0];
    expect(['2', '3', '4']).toContain(n);
    expect(enterLine(s, 'Haktos the Unscarred')).toBe(`Haktos the Unscarred enters with ${n} chosen at random.`);
    expect(viewFor(s, 'p2').log.some((l) => l.text === `Haktos the Unscarred enters with ${n} chosen at random.`)).toBe(true);
  });
  it('Pithing Needle: a name the player chose is logged without "at random"', () => {
    let s = passBoth(castAuto(scenario([], { p1: { hand: ['Pithing Needle'] }, defs: [NEEDLE] }), 'Pithing Needle'));
    s = answer(s, { kind: 'chooseName', name: 'Lightning Bolt' } as DecisionAnswer);
    expect(enterLine(s, 'Pithing Needle')).toBe('Pithing Needle enters with Lightning Bolt chosen.');
  });
  it('Guardian Archon in a game of three: the secretly chosen opponent is in no other player\'s log or view', () => {
    let s = mpScenario({ players: 3, defs: [ARCHON], zones: { p1: { hand: ['Guardian Archon'] } } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Guardian Archon', 'hand', 'p1') });
    for (let i = 0; i < 20 && !(s.pending?.kind === 'chooseOption' && s.pending.player === 'p1'); i++) s = act(s, { type: 'pass', player: (s.pending as { player: 'p1' }).player });
    expect(s.pending?.kind).toBe('chooseOption');
    s = answer(s, { kind: 'chooseOption', ids: ['p3'] } as DecisionAnswer);
    const id = find(s, 'Guardian Archon', 'battlefield', 'p1');
    expect(s.objects[id]!.links?.['opponent']?.players).toEqual(['p3']);
    expect(viewFor(s, 'p1').objects[id]!.links?.['opponent']?.players).toEqual(['p3']);
    for (const p of ['p2', 'p3'] as const) {
      const v = viewFor(s, p);
      expect(v.objects[id]!.links?.['opponent']?.players).toBeUndefined();
      expect(v.objects[id]!.links?.['opponent']?.secret).toEqual(['p1']);
      expect(v.log.some((l) => /Guardian Archon enters with|chooses Carol|Carol is chosen/.test(l.text))).toBe(false);
    }
  });
});
