/**
 * edh-b-59 (Commander group B, EDHREC ranks 10,001-30,000): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names, the cards' wordings, design 6.10), in four-player games. Scryfall rulings fetched 2026-11-10.
 *
 *   CR 608.2d, 701.21a, 119.3   "Target opponent chooses a number. You may have that player lose that much life. If you don't, that player sacrifices all but that many permanents of
 *                               their choice." (Choice of Damnations; rulings 2005-06-01: after the opponent chooses, you choose between the two; the opponent chooses that many
 *                               permanents and sacrifices the rest; a number greater than the permanents they control: they sacrifice nothing)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, advanceTo, answer, find, findAll, legal, pass } from '../../m3/scenario';
import { lifeOf, mpScenario } from '../../m12/rules/helpers';
import { charsOfObject } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

type Target = { kind: 'object'; id: ObjectId } | { kind: 'player'; id: PlayerId };
interface Script { targets?: Target[][]; objects?: ((options: ObjectId[], s: GameState) => ObjectId[])[]; names?: string[]; colors?: string[]; options?: string[]; numbers?: number[]; yes?: boolean[]; seen?: { names: string[][]; objects: { player: PlayerId; options: ObjectId[] }[] } }
/** Answer every decision that is not a priority decision: targets, object choices and option choices from the script (in order), costs paid automatically. */
function drive(s0: GameState, script: Script): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] } as unknown as DecisionAnswer);
    else if (p.kind === 'chooseObjects') { script.seen?.objects.push({ player: p.player, options: [...p.options] }); const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: pick ? pick(p.options, s) : p.options.slice(0, p.min) }); }
    else if (p.kind === 'chooseName') { script.seen?.names.push([...(p.options ?? [])]); s = answer(s, { kind: 'chooseName', name: script.names?.shift() ?? p.options![0]! } as unknown as DecisionAnswer); }
    else if (p.kind === 'chooseOption') { const opts = p.options as { id: string; label: string }[]; const want = script.options?.shift(); const pick = want === undefined ? opts[0] : opts.find((o) => o.label === want); if (pick === undefined) throw new Error(`no option ${want} among ${JSON.stringify(opts)}`); s = answer(s, { kind: 'chooseOption', ids: [pick.id] } as unknown as DecisionAnswer); }
    else if (p.kind === 'chooseColor') s = answer(s, { kind: 'chooseColor', color: (script.colors?.shift() ?? 'W') as never });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: script.numbers?.shift() ?? p.min });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
/** Everyone passes until the stack is empty. */
function settle(s0: GameState, script: Script = {}): GameState {
  let s = drive(s0, script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 120; guard++) s = drive(pass(s), script);
  return s;
}
/** `player` casts `name` as soon as they have priority (the players before them pass, CR 117.3d), and everything resolves. */
function cast(s0: GameState, name: string, script: Script = {}, player: PlayerId = 'p1'): GameState {
  let s = s0;
  for (let g = 0; g < 4 && s.pending?.kind === 'priority' && s.pending.player !== player; g++) s = pass(s);
  return settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), script);
}
const mine = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const toPlayer = (id: PlayerId): Target[] => [{ kind: 'player', id }];

// ---- Faith's Shield ---------------------------------------------------------------------------------------------------------------------------------------------



const CHOICE = card('Test Choice', 'Sorcery', "Target opponent chooses a number. You may have that player lose that much life. If you don't, that player sacrifices all but that many permanents of their choice.");
const RELIC = card('Test Relic', 'Artifact', '');

describe('CR 608.2d, 701.21a (Choice of Damnations): the opponent names a number; you have them lose that much life, or they keep that many permanents and sacrifice the rest', () => {
  /** p1 casts it at p2, who controls `permanents` Relics; p2 names `n`; p1 answers `takeLife`. The players asked, in order. */
  const play = (permanents: number, n: number, takeLife: boolean): { s: GameState; asked: string[] } => {
    let s = mpScenario({ players: 4, defs: [CHOICE, RELIC], zones: { p1: { hand: ['Test Choice'], battlefield: ['Test Relic'] }, p2: { battlefield: Array.from({ length: permanents }, () => 'Test Relic') }, p3: { battlefield: ['Test Relic'] } } });
    s = answer(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Choice', 'hand', 'p1') }), { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as unknown as DecisionAnswer);
    const asked: string[] = [];
    for (let guard = 0; guard < 60 && s.pending; guard++) {
      const p = s.pending;
      if (p.kind === 'chooseNumber') { asked.push(`${p.player}:number`); s = answer(s, { kind: 'chooseNumber', n }); }
      else if (p.kind === 'yesNo') { asked.push(`${p.player}:yesNo`); s = answer(s, { kind: 'yesNo', yes: takeLife }); }
      else if (p.kind === 'chooseObjects') { asked.push(`${p.player}:objects:${p.min}-${p.max}of${p.options.length}`); s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) }); }
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
      else break;
    }
    return { s, asked };
  };
  const relics = (s: GameState, p: PlayerId): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).length;
  it('is automated', () => expect(full(CHOICE)).toBe(true));
  it('ruling 2005-06-01: the opponent names the number first, then you decide; you take the life: they lose that much and keep everything', () => {
    const { s, asked } = play(5, 7, true);
    expect(asked).toEqual(['p2:number', 'p1:yesNo']);
    expect(lifeOf(s, 'p2')).toBe(13);
    expect(relics(s, 'p2')).toBe(5);
  });
  it('you decline: they keep that many permanents of their choice and sacrifice the rest; nobody else sacrifices and no life is lost', () => {
    const { s, asked } = play(5, 2, false);
    expect(asked).toEqual(['p2:number', 'p1:yesNo', 'p2:objects:3-3of5']);
    expect(relics(s, 'p2')).toBe(2);
    expect([relics(s, 'p1'), relics(s, 'p3'), lifeOf(s, 'p2')]).toEqual([1, 1, 20]);
  });
  it('ruling 2005-06-01: a number greater than the permanents they control: nothing is sacrificed; the number 0: everything is', () => {
    expect(relics(play(3, 9, false).s, 'p2')).toBe(0 + 3);
    expect(relics(play(3, 3, false).s, 'p2')).toBe(3);
    expect(relics(play(3, 0, false).s, 'p2')).toBe(0);
  });
});

// ---- Stumpsquall Hydra ------------------------------------------------------------------------------------------------------------------------------------------

import { commanderOptions } from '../../../src/index';
const HYDRA = card('Test Hydra', 'Creature — Hydra', 'When ~ enters, distribute X +1/+1 counters among it and any number of commanders.', { cost: '{X}', pt: ['1', '1'] });
const chief = (name: string): CardDef => card(name, 'Legendary Creature — Human', '', { pt: ['2', '2'] });
const [BOSS, RIVAL] = [chief('Test Boss'), chief('Test Rival')];
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });

describe('CR 608.2d, 122.1 (Stumpsquall Hydra): "distribute X +1/+1 counters among it and any number of commanders" (rulings 2020-11-10: chosen as it resolves; only commanders on the battlefield)', () => {
  /** A Commander game; p1's and p2's commanders are on the battlefield, p3's is in the command zone. p1 casts the Hydra with X = 4 and chooses `picks` (names), dividing as `amounts`. */
  const play = (picks: string[], amounts: number[]): { s: GameState; offered: string[] } => {
    let s = mpScenario({ players: 4, defs: [HYDRA, BEAR], commanders: { p1: [BOSS], p2: [RIVAL], p3: [chief('Test Third')], p4: [chief('Test Fourth')] }, options: { commander: commanderOptions('commander') },
      zones: { p1: { hand: ['Test Hydra'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Test Bear'] } },
      setup: (g) => { for (const n of ['Test Boss', 'Test Rival']) { const id = g.zones.command.find((o) => g.objects[o]!.defId === n)!; g.zones.command = g.zones.command.filter((o) => o !== id); g.zones.battlefield.push(id); g.objects[id] = { ...g.objects[id]!, zone: 'battlefield', controlledSinceTurn: 0 }; } } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Hydra', 'hand', 'p1'), x: 4 } as never);
    let offered: string[] = [];
    for (let guard = 0; guard < 80 && s.pending; guard++) {
      const p = s.pending;
      if (p.kind === 'chooseObjects') { offered = p.options.map((id) => s.objects[id]!.defId).sort(); s = answer(s, { kind: 'chooseObjects', ids: p.options.filter((id) => picks.includes(s.objects[id]!.defId)) }); }
      else if (p.kind === 'chooseDivision') s = answer(s, { kind: 'chooseDivision', amounts } as unknown as DecisionAnswer);
      else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: 4 });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
      else break;
    }
    return { s, offered };
  };
  const plus = (s: GameState, name: string): number => Object.values(s.objects).find((o) => o.defId === name && o.zone === 'battlefield')?.counters['+1/+1'] ?? 0;
  it('is automated', () => expect(full(HYDRA)).toBe(true));
  it('the commanders on the battlefield (any player\'s) are offered beside the Hydra itself, never another creature or a commander in the command zone; with none chosen all four counters go on the Hydra', () => {
    const { s, offered } = play([], []);
    expect(offered).toEqual(['Test Boss', 'Test Rival']);
    expect(plus(s, 'Test Hydra')).toBe(4);
  });
  it('(review) the Hydra is always one of the recipients while it is on the battlefield: choosing one commander still leaves it at least one counter', () => {
    const { s } = play(['Test Rival'], [1, 3]);
    expect(plus(s, 'Test Hydra')).toBeGreaterThanOrEqual(1);
    expect(plus(s, 'Test Hydra') + plus(s, 'Test Rival')).toBe(4);
    expect(plus(s, 'Test Boss')).toBe(0);
  });
  it('divided among it and two commanders as you choose', () => {
    const { s } = play(['Test Boss', 'Test Rival'], [1, 1, 2].slice());
    expect(plus(s, 'Test Hydra') + plus(s, 'Test Boss') + plus(s, 'Test Rival')).toBe(4);
    expect([plus(s, 'Test Hydra'), plus(s, 'Test Boss'), plus(s, 'Test Rival')].every((n) => n >= 1)).toBe(true);
    expect(plus(s, 'Test Bear')).toBe(0);
  });
});

// ---- Rescue from the Underworld ---------------------------------------------------------------------------------------------------------------------------------

const RESCUE = card('Test Rescue', 'Instant', 'As an additional cost to cast this spell, sacrifice a creature.\nChoose target creature card in your graveyard. Return that card and the sacrificed card to the battlefield under your control at the beginning of your next upkeep. Exile ~.');
const WOLF = card('Test Wolf', 'Creature — Wolf', '', { pt: ['2', '2'] });
const PURGE = card('Test Purge', 'Instant', 'Exile target card from a graveyard.');

describe('CR 400.7j, 601.2h, 603.7 (Rescue from the Underworld): the target card and the card the sacrificed creature became return at the beginning of your next upkeep', () => {
  // rulings 2013-09-15: a sacrificed token does not return (the target does); a card that left the graveyard before the upkeep does not return; the spell is exiled as it resolves
  const cast = (extraHand: string[] = []): { s: GameState; bear: ObjectId } => {
    let s = mpScenario({ players: 4, defs: [RESCUE, BEAR, WOLF, PURGE], zones: { p1: { hand: ['Test Rescue', ...extraHand], battlefield: ['Test Bear'], graveyard: ['Test Wolf'] } } });
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Rescue', 'hand', 'p1') });
    for (let guard = 0; guard < 60 && s.pending; guard++) {
      const p = s.pending;
      if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Test Wolf', 'graveyard', 'p1') }] } as unknown as DecisionAnswer);
      else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [bear] });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
      else break;
    }
    return { s, bear };
  };
  const zones = (s: GameState, name: string): string[] => Object.values(s.objects).filter((o) => o.defId === name).map((o) => `${o.zone}:${o.controller}`).sort();
  const toUpkeep = (s0: GameState): GameState => { let s = advanceTo(s0, 5, 'upkeep'); for (let g = 0; g < 12 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; g++) s = pass(s); return s; };
  it('is automated', () => expect(full(RESCUE)).toBe(true));
  it('the creature is sacrificed as the spell is cast, the spell is exiled as it resolves, and both cards come back under your control at the beginning of your next upkeep (not before)', () => {
    const { s } = cast();
    expect(zones(s, 'Test Bear')).toEqual(['graveyard:p1']);
    expect(zones(s, 'Test Wolf')).toEqual(['graveyard:p1']);
    expect(zones(s, 'Test Rescue')).toEqual(['exile:p1']);
    expect(zones(advanceTo(s, 4, 'end'), 'Test Bear')).toEqual(['graveyard:p1']);
    const up = toUpkeep(s);
    expect(zones(up, 'Test Bear')).toEqual(['battlefield:p1']);
    expect(zones(up, 'Test Wolf')).toEqual(['battlefield:p1']);
  });
  it('ruling 2013-09-15: a card that left the graveyard before the upkeep does not return; the other one does', () => {
    const { s } = cast(['Test Purge']);
    let t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Purge', 'hand', 'p1') });
    t = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(t, 'Test Bear', 'graveyard', 'p1') }] } as unknown as DecisionAnswer);
    for (let g = 0; g < 12 && t.zones.stack.length > 0 && t.pending; g++) t = t.pending.kind === 'payCost' ? answer(t, { kind: 'payCost', auto: true }) : pass(t);
    const up = toUpkeep(t);
    expect(zones(up, 'Test Bear')).toEqual(['exile:p1']);
    expect(zones(up, 'Test Wolf')).toEqual(['battlefield:p1']);
  });
});
