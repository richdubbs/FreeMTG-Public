/**
 * edh-k-1: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10), in
 * four-player games. Each test is named after the rule it checks, with its negative case. CR cites are from memory unless marked.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const pl = (id: PlayerId): TargetChoice => ({ kind: 'player', id }) as TargetChoice;
const obj = (id: string): TargetChoice => ({ kind: 'object', id }) as TargetChoice;
const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const inZone = (s: GameState, name: string, zone: 'hand' | 'graveyard' | 'battlefield' | 'exile', p?: PlayerId): number =>
  (zone === 'battlefield' ? s.zones.battlefield : zone === 'exile' ? s.zones.exile : s.zones[zone][p!]!).filter((id) => nameOf(s, id) === name).length;

interface Script { numbers?: number[]; yes?: boolean[]; targets?: TargetChoice[][]; options?: string[][]; objects?: (string[] | ((options: string[], s: GameState) => string[]))[]; names?: string[] }
/** Answer the decisions that come up until someone has priority. */
function drive(s0: GameState, script: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 100 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: script.options?.shift() ?? p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'chooseObjects') { const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: typeof pick === 'function' ? pick(p.options as string[], s) : pick ?? (p.options as string[]).slice(0, p.min) }); }
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: script.names?.shift() ?? 'Plains' });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: script.numbers?.shift() ?? p.min });
    else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
/** Everyone passes until the stack is empty again, answering what comes up. */
function settle(s0: GameState, script: Script = {}): GameState {
  let s = drive(s0, script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 60; guard++) s = drive(act(s, { type: 'pass', player: s.pending.player }), script);
  return s;
}
const cast = (s: GameState, name: string, script: Script = {}, player: PlayerId = 'p1'): GameState => settle(drive(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), script), script);
const idOn = (s: GameState, name: string): string => s.zones.battlefield.find((x) => nameOf(s, x) === name)!;

// ---- Friendly Fire: "Target creature's controller reveals a card at random from their hand. ~ deals damage to that creature and that player equal to the revealed card's mana value." ----
const FIRE = card('Test Backfire', 'Instant', "Target creature's controller reveals a card at random from their hand. This spell deals damage to that creature and that player equal to the revealed card's mana value.");
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '5'] });
const THREE = card('Test Threecost', 'Sorcery', '', { cost: '{2}{R}' });
describe("CR 701.16a, 120.3, 202.3, 608.2c (Friendly Fire): the target creature's controller reveals a card at random; the creature and that player are dealt damage equal to its mana value", () => {
  const setup = (hand: string[]): GameState => mpScenario({ defs: [FIRE, BEAR, THREE], zones: { p1: { hand: ['Test Backfire'] }, p2: { battlefield: ['Test Bear'], hand } } });
  it('is automated', () => expect(full(FIRE)).toBe(true));
  it('the controller of the creature (p2) reveals the card and takes the damage, and the creature is dealt it too', () => {
    const s0 = setup(['Test Threecost']);
    const bear = idOn(s0, 'Test Bear');
    const s = cast(s0, 'Test Backfire', { targets: [[obj(bear)]] });
    expect(lifeOf(s, 'p2')).toBe(17);
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(s.objects[bear]!.damage).toBe(3);
    expect(inZone(s, 'Test Threecost', 'hand', 'p2')).toBe(1);
  });
  it('an empty hand reveals nothing: no damage to the creature or to its controller (the negative case)', () => {
    const s0 = setup([]);
    const bear = idOn(s0, 'Test Bear');
    const s = cast(s0, 'Test Backfire', { targets: [[obj(bear)]] });
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(s.objects[bear]!.damage).toBe(0);
  });
  it('a land with mana value 0 deals no damage (the negative case)', () => {
    const s0 = setup(['Plains']);
    const bear = idOn(s0, 'Test Bear');
    const s = cast(s0, 'Test Backfire', { targets: [[obj(bear)]] });
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(s.objects[bear]!.damage).toBe(0);
  });
  it('the caster takes no damage and the card stays in the hand (revealing is not discarding)', () => {
    const s0 = setup(['Test Threecost']);
    const s = cast(s0, 'Test Backfire', { targets: [[obj(idOn(s0, 'Test Bear'))]] });
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(s.zones.hand.p2!.length).toBe(1);
  });
});

// ---- Vexing Arcanix: "{3}, {T}: Target player chooses a card name, then reveals the top card of their library. If that card has the chosen name, that player puts it into their hand. Otherwise, they put it into their graveyard and this artifact deals 2 damage to them." ----
const ARCANIX = card('Test Guessbox', 'Artifact', '{0}, {T}: Target player chooses a card name, then reveals the top card of their library. If that card has the chosen name, that player puts it into their hand. Otherwise, they put it into their graveyard and this artifact deals 2 damage to them.');
const activateOn = (s: GameState, name: string, script: Script): GameState => {
  const id = idOn(s, name);
  const hit = legalActions(s, 'p1').find((l) => l.kind === 'activate' && l.object === id)!;
  return settle(drive(act(s, { type: 'activate', player: 'p1', source: id, ability: (hit.action as { ability: string }).ability } as never), script), script);
};
describe('CR 201.2, 701.20a, 608.2c, 120.3 (Vexing Arcanix): a right guess puts the revealed card into the hand, a wrong one into the graveyard and 2 damage', () => {
  const setup = (lib: string[]): GameState => mpScenario({ defs: [ARCANIX, THREE], zones: { p1: { battlefield: ['Test Guessbox'] }, p2: { library: lib } } });
  it('is automated', () => expect(full(ARCANIX)).toBe(true));
  it('the right name: the card goes into that player\'s hand and they take no damage', () => {
    const s = activateOn(setup(['Test Threecost', 'Plains']), 'Test Guessbox', { targets: [[pl('p2')]], names: ['Test Threecost'] });
    expect(inZone(s, 'Test Threecost', 'hand', 'p2')).toBe(1);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('a wrong name (the negative case): the card goes into the graveyard and that player is dealt 2 damage', () => {
    const s = activateOn(setup(['Test Threecost', 'Plains']), 'Test Guessbox', { targets: [[pl('p2')]], names: ['Plains'] });
    expect(inZone(s, 'Test Threecost', 'graveyard', 'p2')).toBe(1);
    expect(inZone(s, 'Test Threecost', 'hand', 'p2')).toBe(0);
    expect(lifeOf(s, 'p2')).toBe(18);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('an empty library reveals nothing: the effect does nothing and deals no damage (Scryfall ruling; the negative case)', () => {
    const s = activateOn(setup([]), 'Test Guessbox', { targets: [[pl('p2')]], names: ['Plains'] });
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('the player who chooses the name is the target (p3 chooses, p3 is dealt the damage)', () => {
    const s0 = mpScenario({ defs: [ARCANIX, THREE], zones: { p1: { battlefield: ['Test Guessbox'] }, p3: { library: ['Test Threecost'] } } });
    const s = activateOn(s0, 'Test Guessbox', { targets: [[pl('p3')]], names: ['Plains'] });
    expect(lifeOf(s, 'p3')).toBe(18);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
});

// ---- Wall of Caltrops: "Whenever this creature blocks a creature, if at least one other Wall creature is blocking that creature and no non-Wall creatures are blocking that creature, this creature gains banding until end of turn." ----
import { getChars } from '../../../src/rules/characteristics';
import { creature, declareAttackers, declareBlockers, scenario, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';

describe('CR 509.1g, 506.4, 603.4, 702.22 (Wall of Caltrops): banding only when another Wall and no non-Wall blocks the same creature', () => {
  const CALTROPS = creature('Test Spikewall', ['0', '5'], 'Defender\nWhenever this creature blocks a creature, if at least one other Wall creature is blocking that creature and no non-Wall creatures are blocking that creature, this creature gains banding until end of turn.', '{1}', 'Creature — Wall');
  const WALL2 = creature('Test Plainwall', ['0', '5'], 'Defender', '{1}', 'Creature — Wall');
  const GUARD = creature('Test Guardsman', ['1', '5'], '', '{1}', 'Creature — Soldier');
  const RAM = creature('Test Battering Ram', ['3', '3'], '');
  const defs = [CALTROPS, WALL2, GUARD, RAM];
  const play = (blockers: string[]): GameState => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Battering Ram'] }, p2: { battlefield: ['Test Spikewall', 'Test Plainwall', 'Test Guardsman'] } });
    let s = declareAttackers(toDeclareAttackers(s0), [[find(s0, 'Test Battering Ram', 'battlefield', 'p1'), 'p2']]);
    s = toDeclareBlockers(s);
    const ram = find(s, 'Test Battering Ram', 'battlefield', 'p1');
    s = declareBlockers(s, blockers.map((b) => [find(s, b, 'battlefield', 'p2'), ram] as [string, string]));
    for (let i = 0; i < 6 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = act(s, { type: 'pass', player: s.pending.player });
    return s;
  };
  const banding = (s: GameState): boolean => getChars(s, find(s, 'Test Spikewall', 'battlefield', 'p2'))!.keywords.some((k) => k.keyword === 'banding');
  it('is automated', () => expect(full(CALTROPS)).toBe(true));
  it('blocking together with another Wall gives banding', () => expect(banding(play(['Test Spikewall', 'Test Plainwall']))).toBe(true));
  it('blocking alone gives none (the negative case)', () => expect(banding(play(['Test Spikewall']))).toBe(false));
  it('a non-Wall creature blocking too gives none (the negative case)', () => expect(banding(play(['Test Spikewall', 'Test Plainwall', 'Test Guardsman']))).toBe(false));
  it('another Wall that blocks nothing does not count (the negative case)', () => expect(banding(play(['Test Spikewall', 'Test Guardsman']))).toBe(false));
});
