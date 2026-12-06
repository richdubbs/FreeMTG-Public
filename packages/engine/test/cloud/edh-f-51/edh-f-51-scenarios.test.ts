/**
 * edh-f-51 (Commander group F, round edh-f-51): the round's reading played through the engine with a synthetic card compiled by the game's default compiler (invented name and
 * wording, design 6.10). Alice (p1) controls the card under test, Bob (p2) is the target player. CR cites: Comprehensive Rules of 2026-09-25 (cited from memory: unverified).
 *
 *   CR 608.2d, 608.2c, 702.26a   "For each land target player controls in excess of the number you control, choose a land that player controls, then the chosen permanents phase
 *                                 out. Repeat this process for artifacts and creatures." (Equipoise)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, TargetChoice } from '../../../src/index';
import { activatedAbilities } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { card, full } from '../cmd3/helpers';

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
const LOG = process.env['EDHF51_LOG'] === '1';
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


describe('CR 608.2d, 608.2c, 702.26a: "{T}: For each land target player controls in excess of the number you control, choose a land that player controls, then the chosen permanents phase out. Repeat this process for artifacts and creatures."', () => {
  const SCALE = card('Test Scale', 'Artifact', '{T}: For each land target player controls in excess of the number you control, choose a land that player controls, then the chosen permanents phase out. Repeat this process for artifacts and creatures.');
  const LOOM = card('Test Loom', 'Artifact Land', '{T}: Add {C}.');
  const DRYAD = card('Test Dryad', 'Land Creature — Forest Dryad', '', ['1', '1']);
  const run = (mine: string[], theirs: string[]): { s: GameState; asked: { min: number; max: number; names: string[] }[] } => {
    const s0 = scenario([], { defs: [SCALE, LOOM, DRYAD, BEAR, OGRE, TRINKET], p1: { battlefield: ['Test Scale', ...mine] }, p2: { battlefield: theirs } });
    const asked: { min: number; max: number; names: string[] }[] = [];
    const id = find(s0, 'Test Scale', 'battlefield', 'p1');
    const s = drive(answer(act(s0, { type: 'activate', player: 'p1', source: id, ability: activatedAbilities(s0, s0.objects[id]!)[0]!.key }), { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] as TargetChoice[] }), (p, g) => {
      if (p.kind !== 'chooseObjects') return undefined;
      asked.push({ min: p.min, max: p.max, names: optionNames(g, p) });
      return { kind: 'chooseObjects', ids: p.options.slice(0, p.min) };
    });
    return { s, asked };
  };
  const phased = (s: GameState): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.phasedOut).map((id) => defOf(s, id)).sort();
  it('is full', () => expect(full(SCALE)).toBe(true));
  it('three lands against one, two artifacts against one (the source), two creatures against none: two lands, one artifact and both creatures phase out; you make the choices', () => {
    const { s, asked } = run(['Plains'], ['Plains', 'Plains', 'Plains', 'Test Trinket', 'Test Trinket', 'Test Bear', 'Test Ogre']);
    expect(asked).toEqual([{ min: 2, max: 2, names: ['Plains', 'Plains', 'Plains'] }, { min: 1, max: 1, names: ['Test Trinket', 'Test Trinket'] }]); // both creatures: no choice to make
    expect(phased(s)).toEqual(['Plains', 'Plains', 'Test Bear', 'Test Ogre', 'Test Trinket']);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && s.objects[id]!.phasedOut)).toEqual([]);
  });
  it('no excess: nothing phases out; an artifact land that phased out as a land is no longer counted as an artifact', () => {
    const none = run(['Plains', 'Plains', 'Test Bear'], ['Plains', 'Test Bear', 'Test Trinket']);
    expect(phased(none.s)).toEqual([]);
    expect(none.asked).toEqual([]);
    const loom = run([], ['Test Loom', 'Test Trinket']); // one land in excess: the Loom; then artifacts: one against one
    expect(phased(loom.s)).toEqual(['Test Loom']);
    // a land creature that phased out as a land is gone for the creature count: two Bears against your one leave one to choose (review)
    const dryad = run(['Test Bear'], ['Test Dryad', 'Test Bear', 'Test Bear']);
    expect(dryad.asked).toEqual([{ min: 1, max: 1, names: ['Test Bear', 'Test Bear'] }]);
    expect(phased(dryad.s)).toEqual(['Test Bear', 'Test Dryad']);
  });
});
