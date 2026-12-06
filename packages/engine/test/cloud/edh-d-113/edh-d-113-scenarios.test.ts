/**
 * edh-d-113 (Commander group D, own round 2026-11-08): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names,
 * the Mastery cycle's wordings, design 6.10), in four-player games. Scryfall rulings of the three cards (2021-04-16): "In a multiplayer game, you choose which opponent takes the prescribed
 * action as the spell resolves"; "If you copy a 'Mastery' spell and the alternative cost was paid, the copy will resolve as though the cost was paid"; the mana value is the mana cost's.
 *
 *   CR 118.9, 608.2c, 109.5       "If the {2}{U} cost was paid, you draw three cards, then an opponent creates two Treasure tokens and they scry 2. If that cost wasn't paid, you draw X cards."
 *   CR 118.9, 608.2d, 400.3       "If the {2}{W}{W} cost was paid, an opponent chooses up to two nonland permanents they control and returns them to their owner's hand. Destroy all nonland permanents."
 *   CR 701.23a, 118.9, 110.2a     "Search ... up to four basic land cards ... Put one of them onto the battlefield tapped under an opponent's control if the {3}{G} cost was paid. Put two ... and the rest into your hand."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const LANDS = ['Island', 'Forest', 'Swamp', 'Mountain']; // the fixture basic lands (real cards, test/fixtures)
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

interface Script { options?: string[][]; objects?: ((options: ObjectId[], s: GameState, player: PlayerId) => ObjectId[])[]; xValue?: number }
/** Answer the decisions that come up until a player has priority; every decision asked is listed in `asked` as kind:player. */
function drive(s0: GameState, script: Script, asked: string[]): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    asked.push(`${p.kind}:${p.player}`);
    if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: script.options?.shift() ?? p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'chooseObjects') { const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: pick ? pick(p.options, s, p.player) : p.options.slice(0, p.min) }); }
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: script.xValue ?? 0 });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
function cast(s0: GameState, name: string, method: string | undefined, script: Script = {}, asked: string[] = []): GameState {
  let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1'), ...(method ? { method } : {}) } as never), script, asked);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 120; guard++) s = drive(pass(s), script, asked);
  return s;
}
const handOf = (s: GameState, p: PlayerId): number => s.zones.hand[p]!.length;
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const named = (s: GameState, name: string) => (ids: ObjectId[]): ObjectId[] => ids.filter((id) => nameOf(s, id) === name);
const ownedOn = (s: GameState, name: string, controller: PlayerId): number => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === controller).length;

// ---- Ingenious Mastery ---------------------------------------------------------------------------------------------------------------------------------------------

const INGENIOUS = card('Test Ingenuity', 'Sorcery', "You may pay {2}{U} rather than pay this spell's mana cost.\nIf the {2}{U} cost was paid, you draw three cards, then an opponent creates two Treasure tokens and they scry 2. If that cost wasn't paid, you draw X cards.", { cost: '{X}{2}{U}' });

describe("CR 118.9, 608.2c, 109.5: 'If the {2}{U} cost was paid, you draw three cards, then an opponent creates two Treasure tokens and they scry 2. If that cost wasn't paid, you draw X cards.'", () => {
  const setup = (): GameState => mpScenario({ players: 4, defs: [INGENIOUS], cards: LANDS, zones: { p1: { hand: ['Test Ingenuity'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Island'] } } });
  it('is automated', () => expect(full(INGENIOUS)).toBe(true));
  it('the alternative cost paid: you draw three, the ONE opponent you choose creates two Treasures and that same player scries 2; the other opponents get nothing', () => {
    const s0 = setup();
    const asked: string[] = [];
    const s = cast(s0, 'Test Ingenuity', 'alternative', { options: [['p3']] }, asked);
    expect(handOf(s, 'p1')).toBe(handOf(s0, 'p1') - 1 + 3);
    expect(ownedOn(s, 'Treasure Token', 'p3')).toBe(2);
    expect(ownedOn(s, 'Treasure Token', 'p2') + ownedOn(s, 'Treasure Token', 'p4') + ownedOn(s, 'Treasure Token', 'p1')).toBe(0);
    expect(asked.filter((a) => a.startsWith('chooseOption'))).toEqual(['chooseOption:p1']); // the opponent is chosen once, by the caster (ruling)
    expect(asked).toContain('chooseObjects:p3'); // they scry: the scry is p3's
    expect(asked.filter((a) => a.startsWith('chooseObjects') && a !== 'chooseObjects:p3')).toEqual([]);
  });
  it('the mana cost paid with X = 2: you draw two and nobody creates Treasures or scries (the negative case)', () => {
    const s0 = setup();
    const asked: string[] = [];
    const s = cast(s0, 'Test Ingenuity', undefined, { xValue: 2 }, asked);
    expect(handOf(s, 'p1')).toBe(handOf(s0, 'p1') - 1 + 2);
    expect(findAll(s, 'Treasure Token', 'battlefield')).toHaveLength(0);
    expect(asked.filter((a) => a.startsWith('chooseOption') || a.startsWith('chooseObjects'))).toEqual([]);
  });
});

// ---- Devastating Mastery -------------------------------------------------------------------------------------------------------------------------------------------

const DEVASTATING = card('Test Devastation', 'Sorcery', "You may pay {2}{W}{W} rather than pay this spell's mana cost.\nIf the {2}{W}{W} cost was paid, an opponent chooses up to two nonland permanents they control and returns them to their owner's hand.\nDestroy all nonland permanents.", { cost: '{2}{W}{W}{W}{W}' });
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const RELIC = card('Test Relic', 'Artifact', '');

describe("CR 118.9, 608.2d, 400.3: 'If the {2}{W}{W} cost was paid, an opponent chooses up to two nonland permanents they control and returns them to their owner's hand. Destroy all nonland permanents.'", () => {
  const setup = (): GameState => mpScenario({
    players: 4, defs: [DEVASTATING, BEAR, RELIC],
    zones: { p1: { hand: ['Test Devastation'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Test Bear'] }, p2: { battlefield: ['Test Bear', 'Test Relic'] }, p3: { battlefield: ['Test Bear', 'Test Bear', 'Test Relic', 'Plains'] }, p4: { battlefield: ['Test Relic'] } },
  });
  it('is automated', () => expect(full(DEVASTATING)).toBe(true));
  it('the alternative cost paid: the chosen opponent picks two of ITS OWN nonland permanents (never another player\'s, never a land), they go to its hand, everything else nonland is destroyed', () => {
    const s0 = setup();
    const asked: string[] = [];
    let offered: ObjectId[] = [];
    const s = cast(s0, 'Test Devastation', 'alternative', { options: [['p3']], objects: [(ids, st, who) => { offered = ids; expect(who).toBe('p3'); return [...named(st, 'Test Bear')(ids).slice(0, 1), ...named(st, 'Test Relic')(ids)]; }] }, asked);
    expect(offered.every((id) => s0.objects[id]!.controller === 'p3')).toBe(true);
    expect(offered.map((id) => nameOf(s0, id)).sort()).toEqual(['Test Bear', 'Test Bear', 'Test Relic']); // its three nonland permanents; its Plains is not offered
    expect(s.zones.hand['p3']!.map((id) => nameOf(s, id)).sort()).toEqual(['Test Bear', 'Test Relic']);
    expect(findAll(s, 'Test Bear', 'battlefield')).toHaveLength(0);
    expect(findAll(s, 'Test Relic', 'battlefield')).toHaveLength(0);
    expect(findAll(s, 'Plains', 'battlefield')).toHaveLength(7); // lands stay
    expect(asked.filter((a) => a.startsWith('chooseOption') || a.startsWith('chooseObjects'))).toEqual(['chooseOption:p1', 'chooseObjects:p3']);
  });
  it('"up to": the opponent may return nothing, and then everything nonland is destroyed', () => {
    const s = cast(setup(), 'Test Devastation', 'alternative', { options: [['p2']], objects: [() => []] });
    expect(handOf(s, 'p2')).toBe(0);
    expect(findAll(s, 'Test Bear', 'battlefield').length + findAll(s, 'Test Relic', 'battlefield').length).toBe(0);
  });
  it('the mana cost paid: nobody chooses anything and every nonland permanent is destroyed (the negative case)', () => {
    const s0 = setup();
    const asked: string[] = [];
    const s = cast(s0, 'Test Devastation', undefined, {}, asked);
    expect(asked.filter((a) => a.startsWith('chooseOption') || a.startsWith('chooseObjects'))).toEqual([]);
    expect(findAll(s, 'Test Bear', 'battlefield').length + findAll(s, 'Test Relic', 'battlefield').length).toBe(0);
    expect([handOf(s, 'p2'), handOf(s, 'p3'), handOf(s, 'p4')]).toEqual([0, 0, 0]);
  });
});

// ---- Verdant Mastery -----------------------------------------------------------------------------------------------------------------------------------------------

const VERDANT = card('Test Verdance', 'Sorcery', "You may pay {3}{G} rather than pay this spell's mana cost.\nSearch your library for up to four basic land cards and reveal them. Put one of them onto the battlefield tapped under an opponent's control if the {3}{G} cost was paid. Put two of them onto the battlefield tapped under your control and the rest into your hand. Then shuffle.", { cost: '{5}{G}' });

describe("CR 701.23a, 118.9, 110.2a: 'Search ... up to four basic land cards and reveal them. Put one of them onto the battlefield tapped under an opponent's control if the {3}{G} cost was paid. Put two ... and the rest into your hand.'", () => {
  const setup = (): GameState => mpScenario({ players: 4, defs: [VERDANT], cards: LANDS, zones: { p1: { hand: ['Test Verdance'], battlefield: ['Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest'], library: ['Plains', 'Forest', 'Island', 'Swamp', 'Mountain'] } } }); // the Plains on top is the first player's draw of the turn (CR 103.8c)
  const fourKinds = (ids: ObjectId[], s: GameState): ObjectId[] => ['Forest', 'Island', 'Swamp', 'Mountain'].map((n) => named(s, n)(ids)[0]!);
  it('is automated', () => expect(full(VERDANT)).toBe(true));
  it('the alternative cost paid: one found land enters tapped under the chosen opponent\'s control, two enter tapped under yours, the fourth goes to your hand', () => {
    const s0 = setup();
    const asked: string[] = [];
    const s = cast(s0, 'Test Verdance', 'alternative', { options: [['p4']], objects: [fourKinds, (ids, st) => named(st, 'Mountain')(ids), (ids, st) => [...named(st, 'Forest')(ids), ...named(st, 'Island')(ids)]] }, asked);
    const mountain = findAll(s, 'Mountain', 'battlefield');
    expect(mountain).toHaveLength(1);
    expect(s.objects[mountain[0]!]!.controller).toBe('p4');
    expect(s.objects[mountain[0]!]!.tapped).toBe(true);
    const mine = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && (nameOf(s, id) === 'Island' || (nameOf(s, id) === 'Forest' && s.objects[id]!.tapped && !s0.zones.battlefield.includes(id))));
    expect(mine.map((id) => nameOf(s, id)).sort()).toEqual(['Forest', 'Island']);
    expect(mine.every((id) => s.objects[id]!.tapped)).toBe(true);
    expect(s.zones.hand['p1']!.map((id) => nameOf(s, id)).filter((n) => n !== 'Plains')).toEqual(['Swamp']);
    expect(asked.filter((a) => a.startsWith('chooseOption'))).toEqual(['chooseOption:p1']); // the caster chooses the opponent (ruling)
  });
  it('the mana cost paid: no opponent gets a land; two enter tapped under your control and the other two go to your hand (the negative case)', () => {
    const s0 = setup();
    const asked: string[] = [];
    const s = cast(s0, 'Test Verdance', undefined, { objects: [fourKinds, (ids, st) => [...named(st, 'Swamp')(ids), ...named(st, 'Mountain')(ids)]] }, asked);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller !== 'p1' && ['Forest', 'Island', 'Swamp', 'Mountain'].includes(nameOf(s, id)))).toHaveLength(0);
    expect(ownedOn(s, 'Swamp', 'p1') + ownedOn(s, 'Mountain', 'p1')).toBe(2);
    expect(s.zones.hand['p1']!.map((id) => nameOf(s, id)).filter((n) => n !== 'Plains').sort()).toEqual(['Forest', 'Island']);
    expect(asked.filter((a) => a.startsWith('chooseOption'))).toEqual([]);
  });
  it('the alternative cost paid but only two basic lands found: one goes to the opponent, the other enters under your control, nothing to your hand', () => {
    const s0 = mpScenario({ players: 4, defs: [VERDANT], cards: LANDS, zones: { p1: { hand: ['Test Verdance'], battlefield: ['Forest', 'Forest', 'Forest', 'Forest'], library: ['Plains', 'Swamp', 'Mountain'] } } });
    const s = cast(s0, 'Test Verdance', 'alternative', { options: [['p2']], objects: [(ids, st) => [...named(st, 'Swamp')(ids), ...named(st, 'Mountain')(ids)], (ids, st) => named(st, 'Swamp')(ids)] });
    expect(ownedOn(s, 'Swamp', 'p2')).toBe(1);
    expect(ownedOn(s, 'Mountain', 'p1')).toBe(1);
    expect(s.zones.hand['p1']!.map((id) => nameOf(s, id))).toEqual(['Plains']); // only the card drawn this turn
  });
});
