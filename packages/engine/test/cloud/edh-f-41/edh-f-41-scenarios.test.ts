/**
 * edh-f-41 (Commander group F, round edh-f-41): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test, Bob (p2) is the opponent. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25
 * (cited from memory: unverified).
 *
 *   CR 701.20a, 508.4, 603.12, 701.14a   "Whenever ~ attacks, reveal the top card of your library. If it's a creature card, put it onto the battlefield tapped and attacking defending
 *                                         player or a planeswalker they control. Otherwise, put that card into your hand. When you put a creature card onto the battlefield this
 *                                         way, it fights ~." (Hans Eriksson)
 *   CR 608.2d, 202.3, 408.1, 603.7       "When enchanted creature dies, you may put a creature card you own with lesser mana value from your hand or from the command zone onto
 *                                         the battlefield. If you do, return ~ to the battlefield attached to that creature at the beginning of the next end step." (Next of Kin)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, TargetChoice } from '../../../src/index';
import { act, advanceTo, answer, find, pass, scenario } from '../../m3/scenario';
import { attackWith, card, full } from '../cmd3/helpers';
import { mpScenario } from '../../m12/rules/helpers';

type Pending = NonNullable<GameState['pending']>;
const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const zone = (s: GameState, z: 'hand' | 'graveyard' | 'library', p: string): string[] => s.zones[z][p]!.map((id) => defOf(s, id)).filter((n) => n !== 'Plains').sort(); // the scenario fills libraries with Plains
const field = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => defOf(s, id)).sort();
const exiled = (s: GameState): string[] => s.zones.exile.map((id) => defOf(s, id)).sort();
const optionNames = (s: GameState, p: Pending): string[] => ((p as unknown as { options: ObjectId[] }).options).map((id) => defOf(s, id)).sort();
/** The ids of the options of a chooseObjects decision named in `want` (one option per name listed). */
const pick = (s: GameState, p: Pending, want: readonly string[]): DecisionAnswer => {
  const left = [...want];
  return { kind: 'chooseObjects', ids: (p as unknown as { options: ObjectId[] }).options.filter((id) => { const k = left.indexOf(defOf(s, id)); if (k < 0) return false; left.splice(k, 1); return true; }) };
};
const LOG = process.env['EDHF41_LOG'] === '1';
/**
 * Runs the game until the stack is empty and a player has priority. `on` answers a decision or returns undefined for the default: pass priority, pay automatically, keep the order
 * offered, say no, take the fewest objects or options (the first ones offered), the lowest number.
 */
function drive(s0: GameState, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (LOG && p.kind !== 'priority') console.log(p.kind, p.player, (p as { prompt?: string }).prompt, p.kind === 'chooseObjects' ? optionNames(s, p) : '');
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.min });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const castIt = (s: GameState, name: string): GameState => act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4'], '{3}{R}');
const IMP = card('Test Imp', 'Creature — Imp', '', ['1', '1'], '{B}');
const GIANT = card('Test Giant', 'Creature — Giant', '', ['6', '6'], '{4}{R}{R}');
const TRINKET = card('Test Trinket', 'Artifact', '', undefined, '{1}');
const SHRINE = card('Test Shrine', 'Enchantment', '', undefined, '{2}{W}{W}');
const SPARK = card('Test Spark', 'Instant', 'Draw a card.', undefined, '{R}');
const JOLT = card('Test Jolt', 'Instant', 'Draw a card.', undefined, '{1}{R}');
const BLAST = card('Test Blast', 'Instant', 'Draw a card.', undefined, '{2}{R}');
const RITE = card('Test Rite', 'Sorcery', 'Draw a card.', undefined, '{2}{B}');
const CHANT = card('Test Chant', 'Sorcery', 'Draw a card.', undefined, '{U}');


describe('CR 701.20a, 508.4, 603.12, 701.14a: "Whenever ~ attacks, reveal the top card of your library. If it\'s a creature card, put it onto the battlefield tapped and attacking defending player or a planeswalker they control. Otherwise, put that card into your hand. When you put a creature card onto the battlefield this way, it fights ~."', () => {
  const HUNTER = card('Test Hunter', 'Creature — Human Scout', "Whenever Test Hunter attacks, reveal the top card of your library. If it's a creature card, put it onto the battlefield tapped and attacking defending player or a planeswalker they control. Otherwise, put that card into your hand. When you put a creature card onto the battlefield this way, it fights Test Hunter.", ['4', '4'], '{2}{G}');
  /** Attack with the Hunter and stop once its attack trigger and what follows it have resolved (before combat damage). */
  const run = (top: string): GameState => {
    const s0 = scenario([], { defs: [HUNTER, BEAR, GIANT, SPARK], p1: { battlefield: [{ name: 'Test Hunter', since: 0 }], library: [top, 'Test Spark'] } });
    let s = attackWith(s0, [find(s0, 'Test Hunter', 'battlefield', 'p1')]);
    for (let i = 0; i < 40 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) s = drive(s);
    return s;
  };
  const damage = (s: GameState, name: string): number => s.objects[find(s, name, 'battlefield', 'p1')]!.damage;
  it('is full', () => expect(full(HUNTER)).toBe(true));
  it('a creature card enters tapped and attacking, then fights the Hunter: a 2/2 dies to the 4 damage and deals 2', () => {
    const s = run('Test Bear');
    expect(zone(s, 'graveyard', 'p1')).toEqual(['Test Bear']);
    expect(damage(s, 'Test Hunter')).toBe(2);
    expect(zone(s, 'hand', 'p1')).toEqual([]);
  });
  it('a 6/6 survives the fight, is tapped and attacking, and kills the Hunter; an instant goes to your hand and nothing fights', () => {
    const big = run('Test Giant');
    const giant = find(big, 'Test Giant', 'battlefield', 'p1');
    expect(big.objects[giant]!.tapped).toBe(true);
    expect(big.combat?.attackers.some((a) => a.id === giant)).toBe(true);
    expect(zone(big, 'graveyard', 'p1')).toEqual(['Test Hunter']);
    const spell = run('Test Spark');
    expect(zone(spell, 'hand', 'p1')).toEqual(['Test Spark']);
    expect(damage(spell, 'Test Hunter')).toBe(0);
    expect(field(spell, 'p1')).toEqual(['Test Hunter']);
  });
});

describe('CR 506.2, 508.4, 508.5: four players: the creature Hans Eriksson puts onto the battlefield attacks the player Hans attacks or a planeswalker of that player, nobody else (review)', () => {
  const HUNTER = card('Test Hunter', 'Creature — Human Scout', "Whenever Test Hunter attacks, reveal the top card of your library. If it's a creature card, put it onto the battlefield tapped and attacking defending player or a planeswalker they control. Otherwise, put that card into your hand. When you put a creature card onto the battlefield this way, it fights Test Hunter.", ['4', '4'], '{2}{G}');
  const walker = (name: string): ReturnType<typeof card> => card(name, 'Legendary Planeswalker — Test', '');
  const offered = (attackPlaneswalker: boolean): string[] => {
    let s = mpScenario({ defs: [HUNTER, BEAR, walker('Walker Two'), walker('Walker Three')], zones: { p1: { battlefield: [{ name: 'Test Hunter', since: 0 }], library: ['Test Bear', 'Test Bear'] }, p2: { battlefield: [{ name: 'Walker Two', counters: { loyalty: 3 } }] }, p3: { battlefield: [{ name: 'Walker Three', counters: { loyalty: 3 } }] } } });
    const hunter = find(s, 'Test Hunter', 'battlefield', 'p1');
    const w3 = find(s, 'Walker Three', 'battlefield', 'p3');
    for (let i = 0; i < 100 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: hunter, defender: attackPlaneswalker ? w3 : 'p3' }] } as DecisionAnswer);
    let labels: string[] = [];
    for (let i = 0; i < 100 && labels.length === 0 && s.pending; i++) {
      const p = s.pending;
      if (p.kind === 'chooseOption') labels = p.options.map((o) => o.label).sort();
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
      else s = pass(s);
    }
    return labels;
  };
  it('Hans attacks Carol: Carol or her planeswalker; never Bob, Dan, or Bob\'s planeswalker', () => {
    const o = offered(false);
    expect(o.length).toBe(2);
    expect(o.some((l) => l.includes('Walker Three'))).toBe(true);
    expect(o.some((l) => l.includes('Walker Two') || l.includes('Bob') || l.includes('Dan'))).toBe(false);
  });
  it('Hans attacks Carol\'s planeswalker: the same two', () => {
    const o = offered(true);
    expect(o.length).toBe(2);
    expect(o.some((l) => l.includes('Walker Two') || l.includes('Bob') || l.includes('Dan'))).toBe(false);
  });
});

describe('CR 608.2d, 202.3, 408.1, 603.7: "Enchant creature / When enchanted creature dies, you may put a creature card you own with lesser mana value from your hand or from the command zone onto the battlefield. If you do, return ~ to the battlefield attached to that creature at the beginning of the next end step."', () => {
  const KIN = card('Test Kinship', 'Enchantment — Aura', 'Enchant creature\nWhen enchanted creature dies, you may put a creature card you own with lesser mana value from your hand or from the command zone onto the battlefield. If you do, return Test Kinship to the battlefield attached to that creature at the beginning of the next end step.');
  const DOOM = card('Test Doom', 'Instant', 'Destroy target creature.');
  const run = (take: string[]): { s: GameState; offered: string[][] } => {
    const s0 = scenario([], { defs: [KIN, DOOM, BEAR, OGRE, IMP, GIANT], p1: { hand: ['Test Kinship', 'Test Doom', 'Test Imp', 'Test Bear', 'Test Giant', 'Test Ogre'], battlefield: ['Test Ogre'] } });
    const ogre: TargetChoice = { kind: 'object', id: find(s0, 'Test Ogre', 'battlefield', 'p1') } as TargetChoice;
    const s1 = drive(answer(castIt(s0, 'Test Kinship'), { kind: 'chooseTargets', targets: [ogre] }));
    const offered: string[][] = [];
    const s = drive(answer(castIt(s1, 'Test Doom'), { kind: 'chooseTargets', targets: [ogre] }), (p, g) => {
      if (p.kind !== 'chooseObjects') return undefined;
      offered.push(optionNames(g, p));
      return pick(g, p, take);
    });
    return { s, offered };
  };
  it('is full', () => expect(full(KIN)).toBe(true));
  it('the enchanted 4-drop dies: only creature cards in hand with mana value 3 or less are offered; the one put onto the battlefield gets the Aura back at the next end step', () => {
    const { s, offered } = run(['Test Bear']);
    expect(offered).toEqual([['Test Bear', 'Test Imp']]); // not the other Ogre (4) or the Giant (6)
    expect(field(s, 'p1')).toEqual(['Test Bear']);
    expect(zone(s, 'graveyard', 'p1')).toEqual(['Test Doom', 'Test Kinship', 'Test Ogre']);
    const end = drive(advanceTo(s, 1, 'end'));
    const aura = find(end, 'Test Kinship', 'battlefield', 'p1');
    expect(end.objects[aura]!.attachedTo).toBe(find(end, 'Test Bear', 'battlefield', 'p1'));
  });
  it('putting nothing: the Aura stays in the graveyard', () => {
    const { s } = run([]);
    const end = drive(advanceTo(s, 1, 'end'));
    expect(field(end, 'p1')).toEqual([]);
    expect(zone(end, 'graveyard', 'p1')).toContain('Test Kinship');
  });
});
