/**
 * Alternate wins and losses name the card and the reason in the log (CR 104.2b, 104.3e), and a "can't win" or "can't lose" effect that stops one names
 * the card and its text (CR 104.2b, 104.3b): Platinum Angel and Abyssal Persecutor stopping a win, a player kept in the game at 0 life by Platinum Angel
 * (written once per turn, not at every check of the state-based actions).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, castAuto, find, legal, pass, scenario } from '../m3/scenario';

function card(name: string, cost: string, type: string, text: string, o: { pt?: [string, string]; loyalty?: string; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}), ...(o.loyalty ? { loyalty: o.loyalty } : {}) } as OracleCard);
}
const PLAT = card('Platinum Angel', '{0}', 'Artifact Creature — Angel', "Flying\nYou can't lose the game and your opponents can't win the game.", { pt: ['4', '4'] });
const DOOR = card('Door to Nothingness', '{0}', 'Artifact', 'This artifact enters tapped.\n{W}{W}{U}{U}{B}{B}{R}{R}{G}{G}, {T}, Sacrifice this artifact: Target player loses the game.');
const TOE = card('Test of Endurance', '{2}{W}{W}', 'Enchantment', 'At the beginning of your upkeep, if you have 50 or more life, you win the game.', { colors: ['W'] });
const MC = card('Mortal Combat', '{2}{B}{B}', 'Enchantment', 'At the beginning of your upkeep, if twenty or more creature cards are in your graveyard, you win the game.', { colors: ['B'] });
const PHAGE = card('Phage the Untouchable', '{0}', 'Legendary Creature — Avatar Minion', "When Phage enters, if you didn't cast it from your hand, you lose the game.\nWhenever Phage deals combat damage to a creature, destroy that creature. It can't be regenerated.\nWhenever Phage deals combat damage to a player, that player loses the game.", { pt: ['4', '4'], colors: ['B'] });

const lines = (s: GameState, from = 0): string[] => s.log.slice(from).map((l) => `${l.text} [${(l.rules ?? []).join(', ')}]`);
const resolve = (s: GameState): GameState => { for (let i = 0; i < 10 && s.zones.stack.length > 0 && !s.result; i++) s = s.pending?.kind === 'priority' || !s.pending ? pass(s) : s; return s; };
const step = (s: GameState): GameState => {
  const d = s.pending;
  if (d?.kind === 'declareAttackers') return answer(s, { kind: 'declareAttackers', attacks: [] });
  if (d?.kind === 'declareBlockers') return answer(s, { kind: 'declareBlockers', blocks: [] });
  if (d?.kind === 'chooseObjects') return answer(s, { kind: 'chooseObjects', ids: [] } as never);
  if (d?.kind === 'payCost') return answer(s, { kind: 'payCost', auto: true });
  if (d && d.kind !== 'priority') throw new Error(`unexpected decision ${d.kind}`);
  return pass(s);
};
const runTo = (s: GameState, turn: number): GameState => { for (let i = 0; i < 200 && !s.result && s.turn.number < turn; i++) s = step(s); return s; };
const emptyLib = (s: GameState, p: 'p1' | 'p2', keep = 0) => { const lib = s.zones.library[p]!; for (const id of lib.slice(keep)) delete s.objects[id]; s.zones.library[p] = lib.slice(0, keep); };

const ANGEL_WHY = '"You can\'t lose the game and your opponents can\'t win the game." (Platinum Angel)';

describe('alternate wins and losses: the log names the card and the reason', () => {
  it("Thassa's Oracle, Laboratory Maniac (CR 104.2b)", () => {
    let s = scenario(["Thassa's Oracle", 'Island'], { p1: { hand: ["Thassa's Oracle"], battlefield: ['Island', 'Island'] } });
    emptyLib(s, 'p1', 1);
    s = castAuto(s, "Thassa's Oracle");
    for (let i = 0; i < 12 && !s.result && s.zones.stack.length; i++) s = step(s);
    expect(lines(s)).toEqual(expect.arrayContaining(['Bob loses the game: Alice won the game. [CR 104.2b]', "Alice wins the game: Thassa's Oracle's effect. [CR 104.2b]"]));
    expect(s.result?.reason).toBe("Alice wins by Thassa's Oracle's effect");
    s = scenario(['Laboratory Maniac', 'Plains'], { p1: { battlefield: ['Laboratory Maniac'] } });
    emptyLib(s, 'p1');
    s = runTo(s, 4);
    expect(lines(s)).toContain("Alice wins the game: Laboratory Maniac's effect. [CR 104.2b]");
  });
  it('Approach of the Second Sun, cast the second time (CR 104.2b)', () => {
    let s = scenario(['Approach of the Second Sun', 'Plains'], { p1: { hand: ['Approach of the Second Sun', 'Approach of the Second Sun'], battlefield: Array(14).fill('Plains') } });
    s = resolve(castAuto(s, 'Approach of the Second Sun'));
    expect(s.result).toBeNull();
    s = resolve(castAuto(s, 'Approach of the Second Sun'));
    expect(lines(s)).toContain("Alice wins the game: Approach of the Second Sun's effect. [CR 104.2b]");
  });
  it('Felidar Sovereign, Test of Endurance, Mortal Combat at the beginning of the upkeep', () => {
    for (const [name, lifeTotal, graveyard] of [['Felidar Sovereign', 40, []], ['Test of Endurance', 50, []], ['Mortal Combat', 20, Array(20).fill('Grizzly Bears')]] as const) {
      let s = scenario(['Felidar Sovereign', 'Grizzly Bears'], { defs: [TOE, MC], p1: { battlefield: [name], graveyard: [...graveyard] } });
      s.players[0]!.life = lifeTotal;
      s = runTo(s, 4);
      expect(lines(s)).toContain(`Alice wins the game: ${name}'s effect. [CR 104.2b]`);
    }
  });
  it('Door to Nothingness: target player loses the game (CR 104.3e)', () => {
    let s = scenario(['Plains'], { defs: [DOOR] , p1: { battlefield: ['Door to Nothingness'] } });
    s.objects[find(s, 'Door to Nothingness', 'battlefield')]!.tapped = false;
    s.players[0]!.manaPool = ['W', 'W', 'U', 'U', 'B', 'B', 'R', 'R', 'G', 'G'].map((t) => ({ type: t })) as never;
    s = act(s, legal(s, 'p1').find((x) => x.action.type === 'activate')!.action);
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    for (let i = 0; i < 12 && !s.result; i++) s = step(s);
    expect(lines(s)).toEqual(expect.arrayContaining(["Bob loses the game: Door to Nothingness's effect. [CR 104.3e]", 'Alice wins the game. [CR 104.2a]']));
  });
  it("Platinum Angel and Abyssal Persecutor stopping a win name the card (CR 104.2b)", () => {
    let s = scenario(['Laboratory Maniac', 'Plains'], { defs: [PLAT], p1: { battlefield: ['Laboratory Maniac'] }, p2: { battlefield: ['Platinum Angel'] } });
    emptyLib(s, 'p1');
    s = runTo(s, 4);
    expect(s.result).toBeNull();
    expect(lines(s)).toContain(`Alice can't win the game: ${ANGEL_WHY}. [CR 104.2b]`);
    s = scenario(['Approach of the Second Sun', 'Plains', 'Abyssal Persecutor'], { p1: { hand: ['Approach of the Second Sun', 'Approach of the Second Sun'], battlefield: [...Array(14).fill('Plains'), 'Abyssal Persecutor'] } });
    s = resolve(castAuto(s, 'Approach of the Second Sun'));
    s = resolve(castAuto(s, 'Approach of the Second Sun'));
    expect(s.result).toBeNull();
    expect(lines(s)).toContain(`Approach of the Second Sun resolves: Alice can't win the game: "You can't win the game and your opponents can't lose the game." (Abyssal Persecutor). [CR 104.2b, CR 608.2]`);
  });
  it('Platinum Angel keeps its controller in the game at 0 life: said once per turn (CR 704.5a, 104.3b)', () => {
    let s = scenario(['Lightning Bolt', 'Mountain'], { life: 3, defs: [PLAT], p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Platinum Angel'] } });
    s = resolve(castAuto(s, 'Lightning Bolt', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }] }));
    s = runTo(s, 3);
    const kept = `Bob can't lose the game: ${ANGEL_WHY}, although Bob has 0 or less life. [CR 704.5a, CR 104.3b]`;
    expect(s.result).toBeNull();
    const turns = s.log.filter((l) => `${l.text} [${(l.rules ?? []).join(', ')}]` === kept).map((l) => l.turn);
    expect(turns).toEqual([...new Set(turns)]); // once in each turn, not at every check
    expect(turns).toEqual(expect.arrayContaining([1, 2]));
  });
});
