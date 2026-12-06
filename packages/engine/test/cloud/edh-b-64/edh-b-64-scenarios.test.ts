/**
 * edh-b-64 (Commander group B, EDHREC ranks 10,001-30,000): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names, the cards' wordings, design 6.10), in four-player games. Scryfall rulings fetched 2026-11-10.
 *
 *   CR 305.7, 611.2b, 601.7, 603.4   "At the beginning of each player's upkeep, that player puts a flood counter on target non-Island land they control of their choice. That land is an
 *                                    Island for as long as it has a flood counter on it. / At the beginning of each end step, if all lands on the battlefield are Islands, remove all
 *                                    flood counters from them." (Quicksilver Fountain; rulings 2004-12-01: the land stays an Island until the counter is removed, even if the
 *                                    Fountain leaves the battlefield; each land's effect has its own timestamp)
 *   CR 115.1, 608.2c, 101.4, 121.1   "For each opponent, choose up to one target creature that player controls, then return that creature to its owner's hand unless its controller
 *                                    has you draw a card." (Decoy Gambit; rulings 2020-04-17: the opponents choose in turn order, then you draw, then the creatures return together; no
 *                                    target for an opponent, no choice for that opponent)
 *   CR 608.2d, 101.4, 701.8a          "Each player secretly chooses a creature they control and a creature they don't control. Then those choices are revealed. Destroy each creature
 *                                    chosen this way." (Call to the Void; rulings 2022-06-10: nobody learns a choice before all are made; a creature chosen twice is destroyed once)
 *   CR 701.20e, 118.12a, 119.4       "Look at the top five cards of your library. For each card, put that card into your graveyard unless you pay 2 life. Then put the rest into your
 *                                    hand." (Moonlight Bargain: no rulings; the payment is asked card by card, naming the card to you only)
 *   CR 701.23a, 201.2a, 608.2c       "For each creature you control, you may search your library for a creature card with the same name as that creature. Put those cards onto the
 *                                    battlefield, then shuffle." (Doubling Chant; rulings 2011-09-22: only creature cards; with no creature you still shuffle)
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



const FOUNTAIN = card('Test Fountain', 'Artifact', "At the beginning of each player's upkeep, that player puts a flood counter on target non-Island land they control of their choice. That land is an Island for as long as it has a flood counter on it.\nAt the beginning of each end step, if all lands on the battlefield are Islands, remove all flood counters from them.");
const FOREST = card('Forest', 'Basic Land — Forest', '');
const ISLAND = card('Island', 'Basic Land — Island', '');
const SMASH = card('Test Smash', 'Instant', 'Destroy target artifact.');

describe('CR 305.7, 611.2b, 603.4 (Quicksilver Fountain): each upkeep its player floods one of their non-Island lands, which is an Island while flooded; all lands Islands at an end step dries them', () => {
  const subtypesOf = (s: GameState, id: ObjectId): string[] => [...charsOfObject(s, s.objects[id]!).subtypes].sort();
  /** Play on to turn `turn`, step `step`; a target question is answered by its chooser with the first legal land (recorded). */
  const to = (s0: GameState, turn: number, step: GameState['turn']['step'], asked: PlayerId[]): GameState => {
    let s = s0;
    for (let guard = 0; guard < 600 && !(s.turn.number === turn && s.turn.step === step && s.pending?.kind === 'priority' && s.zones.stack.length === 0); guard++) {
      const p = s.pending!;
      if (p.kind === 'chooseTargets') { asked.push(p.player); s = answer(s, { kind: 'chooseTargets', targets: p.objects.slice(0, 1).map((id) => ({ kind: 'object' as const, id })) }); }
      else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else s = pass(s);
    }
    return s;
  };
  it('is automated', () => expect(full(FOUNTAIN)).toBe(true));
  it('the player whose upkeep it is chooses the target among their own non-Island lands; the flooded land is an Island (only) until an end step finds every land an Island', () => {
    const s0 = mpScenario({ players: 4, defs: [FOUNTAIN, FOREST, ISLAND], zones: { p1: { battlefield: ['Test Fountain'] }, p2: { battlefield: ['Forest', 'Island'] } } });
    const forest = find(s0, 'Forest', 'battlefield', 'p2');
    const asked: PlayerId[] = [];
    const main2 = to(s0, 2, 'main1', asked);
    expect(asked).toEqual(['p2']); // p1 controls no land: its upkeep trigger of turn 1 was already past, and p2 chooses on p2's upkeep
    expect(main2.objects[forest]!.counters['flood']).toBe(1);
    expect(subtypesOf(main2, forest)).toEqual(['Island']);
    const next = to(main2, 3, 'upkeep', asked); // the end step of turn 2: every land is an Island, the counters go
    expect(next.objects[forest]!.counters['flood'] ?? 0).toBe(0);
    expect(subtypesOf(next, forest)).toEqual(['Forest']);
  });
  it('negative: while another land is no Island the counters stay through the end step', () => {
    const s0 = mpScenario({ players: 4, defs: [FOUNTAIN, FOREST, ISLAND], zones: { p1: { battlefield: ['Test Fountain'] }, p2: { battlefield: ['Forest'] }, p4: { battlefield: ['Forest'] } } });
    const forest = find(s0, 'Forest', 'battlefield', 'p2');
    const s = to(s0, 3, 'main1', []);
    expect(s.objects[forest]!.counters['flood']).toBe(1);
    expect(subtypesOf(s, forest)).toEqual(['Island']);
  });
  it('ruling 2004-12-01: the land stays an Island after the Fountain has left the battlefield', () => {
    let s = mpScenario({ players: 4, defs: [FOUNTAIN, FOREST, SMASH], zones: { p1: { battlefield: ['Test Fountain'] }, p2: { battlefield: ['Forest'], hand: ['Test Smash'] }, p4: { battlefield: ['Forest'] } } });
    const forest = find(s, 'Forest', 'battlefield', 'p2');
    s = to(s, 2, 'main1', []);
    s = answer(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Smash', 'hand', 'p2') }), { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Test Fountain', 'battlefield', 'p1') }] } as unknown as DecisionAnswer);
    for (let g = 0; g < 12 && s.zones.stack.length > 0 && s.pending; g++) s = s.pending.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : pass(s);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Fountain')).toBe(false);
    expect(subtypesOf(s, forest)).toEqual(['Island']);
  });
});

const GAMBIT = card('Test Gambit', 'Instant', "For each opponent, choose up to one target creature that player controls, then return that creature to its owner's hand unless its controller has you draw a card.");
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const ELK = card('Test Elk', 'Creature — Elk', '', { pt: ['3', '3'] });

describe('CR 115.1, 608.2c, 101.4 (Decoy Gambit): each opponent with a targeted creature has you draw a card or the creature returns to its owner\'s hand', () => {
  const start = (): { s: GameState; bear: ObjectId; elk: ObjectId } => {
    let s = mpScenario({ players: 4, defs: [GAMBIT, BEAR, ELK], zones: { p1: { hand: ['Test Gambit'], library: ['Test Bear', 'Test Bear', 'Test Bear'] }, p2: { battlefield: ['Test Bear'] }, p3: { battlefield: ['Test Elk'] } } });
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    const elk = find(s, 'Test Elk', 'battlefield', 'p3');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Gambit', 'hand', 'p1') });
    return { s, bear, elk };
  };
  /** Answer the announcement (targets per opponent, as given) and pass until the spell asks or is gone. */
  const run = (s0: GameState, targets: ObjectId[], picks: Record<string, boolean>, asked: PlayerId[]): GameState => {
    let s = s0;
    for (let g = 0; g < 40 && s.pending && !(s.pending.kind === 'priority' && s.zones.stack.length === 0); g++) {
      const p = s.pending;
      if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: p.objects.filter((id) => targets.includes(id)).map((id) => ({ kind: 'object' as const, id })) });
      else if (p.kind === 'chooseObjects') { asked.push(p.player); s = answer(s, { kind: 'chooseObjects', ids: picks[p.player] ? [...p.options] : [] }); }
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else s = pass(s);
    }
    return s;
  };
  it('is automated', () => expect(full(GAMBIT)).toBe(true));
  it('the opponents choose in turn order; you draw for each "draw", then the other creatures return', () => {
    const { s: s0, bear, elk } = start();
    const asked: PlayerId[] = [];
    const hand0 = s0.zones.hand['p1']!.length;
    const s = run(s0, [bear, elk], { p2: true, p3: false }, asked);
    expect(asked).toEqual(['p2', 'p3']);
    expect(s.zones.hand['p1']!.length).toBe(hand0 + 1);
    expect(s.zones.battlefield.includes(bear)).toBe(true);
    expect(s.zones.battlefield.includes(elk)).toBe(false);
    expect(s.zones.hand['p3']!.some((id) => s.objects[id]!.defId === 'Test Elk')).toBe(true);
  });
  it('both have you draw: two cards, nothing returns; neither: no card, both return', () => {
    const a = start();
    const h = a.s.zones.hand['p1']!.length;
    const both = run(a.s, [a.bear, a.elk], { p2: true, p3: true }, []);
    expect(both.zones.hand['p1']!.length).toBe(h + 2);
    expect(both.zones.battlefield.includes(a.bear) && both.zones.battlefield.includes(a.elk)).toBe(true);
    const b = start();
    const none = run(b.s, [b.bear, b.elk], { p2: false, p3: false }, []);
    expect(none.zones.hand['p1']!.length).toBe(h);
    expect(none.zones.battlefield.includes(b.bear) || none.zones.battlefield.includes(b.elk)).toBe(false);
  });
  it('ruling 2020-04-17: an opponent with no targeted creature is not asked and cannot have you draw', () => {
    const { s: s0, bear, elk } = start();
    const asked: PlayerId[] = [];
    const h = s0.zones.hand['p1']!.length;
    const s = run(s0, [elk], { p2: true, p3: true, p4: true }, asked);
    expect(asked.filter((p) => p !== 'p3')).toEqual([]);
    expect(s.zones.hand['p1']!.length).toBe(h + 1);
    expect(s.zones.battlefield.includes(bear)).toBe(true);
  });
});

const VOID = card('Test Void', 'Sorcery', "Each player secretly chooses a creature they control and a creature they don't control. Then those choices are revealed. Destroy each creature chosen this way.");
const WOLF = card('Test Wolf', 'Creature — Wolf', '', { pt: ['2', '2'] });

describe('CR 608.2d, 701.8a (Call to the Void): every player chooses a creature they control and one they don\'t; all chosen creatures are destroyed together', () => {
  it('is automated', () => expect(full(VOID)).toBe(true));
  it('each player picks one of their own and one of another player\'s; a player with no creature picks only another\'s; nothing is said before the destruction; the unchosen survive', () => {
    let s = mpScenario({ players: 4, defs: [VOID, BEAR, ELK, WOLF], zones: { p1: { hand: ['Test Void'], battlefield: ['Test Bear', 'Test Wolf'] }, p2: { battlefield: ['Test Elk', 'Test Wolf'] }, p4: { battlefield: ['Test Bear'] } } });
    const bear1 = find(s, 'Test Bear', 'battlefield', 'p1');
    const wolf1 = find(s, 'Test Wolf', 'battlefield', 'p1');
    const elk2 = find(s, 'Test Elk', 'battlefield', 'p2');
    const wolf2 = find(s, 'Test Wolf', 'battlefield', 'p2');
    const bear4 = find(s, 'Test Bear', 'battlefield', 'p4');
    // own: p1 its Bear, p2 its Elk, p4 its Bear; other: p1 and p3 and p4 the Elk of p2 (chosen four times), p2 the Bear of p1
    const want: Record<string, ObjectId[]> = { p1: [bear1, elk2], p2: [elk2, bear1], p3: [elk2], p4: [elk2] }; // (p4's own creature is its only one: no question)
    const asked: [PlayerId, number][] = [];
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Void', 'hand', 'p1') });
    let logAtFirstChoice = -1;
    for (let g = 0; g < 60 && s.pending && !(s.pending.kind === 'priority' && s.zones.stack.length === 0); g++) {
      const p = s.pending;
      if (p.kind === 'chooseObjects') {
        if (logAtFirstChoice < 0) logAtFirstChoice = s.log.length;
        expect(s.log.slice(logAtFirstChoice).every((l) => l.text.endsWith("secretly chooses."))).toBe(true); // no choice is said while the others still choose
        expect(p.options.every((id) => (s.objects[id]!.controller === p.player) === (asked.length < 2))).toBe(true); // first each player's own creatures, then the others'
        asked.push([p.player, p.options.length]);
        s = answer(s, { kind: 'chooseObjects', ids: [want[p.player]!.shift()!] });
      } else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else s = pass(s);
    }
    expect(asked.map(([q]) => q)).toEqual(['p1', 'p2', 'p1', 'p2', 'p3', 'p4']);
    expect(s.log.filter((l) => l.text.includes('reveals their choice')).map((l) => l.text)).toEqual(['Alice reveals their choice: Test Bear, Test Elk.', 'Bob reveals their choice: Test Elk, Test Bear.', 'Carol reveals their choice: Test Elk.', 'Dan reveals their choice: Test Bear, Test Elk.']);
    for (const gone of [bear1, elk2, bear4]) expect(s.zones.battlefield.includes(gone)).toBe(false);
    for (const kept of [wolf1, wolf2]) expect(s.zones.battlefield.includes(kept)).toBe(true);
    expect(s.zones.graveyard['p2']!.filter((id) => s.objects[id]!.defId === 'Test Elk').length).toBe(1);
  });
});

const BARGAIN = card('Test Bargain', 'Instant', 'Look at the top five cards of your library. For each card, put that card into your graveyard unless you pay 2 life. Then put the rest into your hand.');

describe('CR 701.20e, 118.12a (Moonlight Bargain): each of the top five cards goes to your graveyard unless you pay 2 life; the rest go to your hand', () => {
  it('is automated', () => expect(full(BARGAIN)).toBe(true));
  it('pay for two of five: 4 life, two cards in hand, three in the graveyard; the question names the card to you only', () => {
    let s = mpScenario({ players: 4, defs: [BARGAIN, BEAR, ELK, WOLF, FOREST, ISLAND], zones: { p1: { hand: ['Test Bargain'], library: ['Test Bear', 'Test Elk', 'Test Wolf', 'Forest', 'Island', 'Forest'] } } });
    const life = s.players.find((p) => p.id === 'p1')!.life;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Bargain', 'hand', 'p1') });
    const top = s.zones.library['p1']!.slice(0, 5).map((id) => s.objects[id]!.defId);
    let asked = 0;
    for (let g = 0; g < 60 && s.pending && !(s.pending.kind === 'priority' && s.zones.stack.length === 0); g++) {
      const p = s.pending;
      if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
      else if (p.kind === 'yesNo') {
        expect(p.player).toBe('p1');
        const line = s.log[s.log.length - 1]!;
        expect(line.text).toBe('Test Bargain: next, a card.'); // what the others read
        expect(line.privateText).toEqual({ players: ['p1'], text: `Test Bargain: next, ${top[asked]}.` });
        s = answer(s, { kind: 'yesNo', yes: asked === 0 || asked === 2 });
        asked++;
      } else throw new Error(`unexpected ${p.kind}`);
    }
    expect(asked).toBe(5);
    const names = (ids: readonly ObjectId[]): string[] => ids.map((id) => s.objects[id]!.defId).sort();
    expect(names(s.zones.hand['p1']!)).toEqual(expect.arrayContaining([top[0]!, top[2]!]));
    expect(names(s.zones.graveyard['p1']!.filter((id) => s.objects[id]!.defId !== 'Test Bargain'))).toEqual([top[1]!, top[3]!, top[4]!].sort());
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(life - 4);
  });
});

describe('CR 119.4, 118.3 (Moonlight Bargain): life you do not have cannot be paid', () => {
  it('at 3 life you can pay for one card only: the second offer is not made (or is refused), the cards go to the graveyard', () => {
    let s = mpScenario({ players: 4, defs: [BARGAIN, BEAR, ELK, WOLF, FOREST, ISLAND], zones: { p1: { hand: ['Test Bargain'], library: ['Test Bear', 'Test Elk', 'Test Wolf', 'Forest', 'Island', 'Forest'] } }, setup: (st: GameState) => { st.players.find((p) => p.id === 'p1')!.life = 3; } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Bargain', 'hand', 'p1') });
    const hand0 = s.zones.hand['p1']!.length;
    for (let g = 0; g < 60 && s.pending && !(s.pending.kind === 'priority' && s.zones.stack.length === 0); g++) {
      const p = s.pending;
      if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else throw new Error(`unexpected ${p.kind}`);
    }
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(1);
    expect(s.zones.hand['p1']!.length).toBe(hand0 + 1);
    expect(s.zones.graveyard['p1']!.length).toBe(5); // four of the five, and the spell
  });
});

const CHANT = card('Test Chant', 'Sorcery', 'For each creature you control, you may search your library for a creature card with the same name as that creature. Put those cards onto the battlefield, then shuffle.');

describe('CR 701.23a, 201.2a (Doubling Chant): one optional search; one card of the same name for each creature you control, all put onto the battlefield together', () => {
  it('is automated', () => expect(full(CHANT)).toBe(true));
  const SPY = card('Test Spy', 'Enchantment', 'Whenever an opponent searches their library, you gain 1 life.');
  const play = (battlefield: string[], library: string[], search: boolean, take: (options: string[]) => boolean): { s: GameState; offers: string[][]; asked: number } => {
    let s = mpScenario({ players: 4, defs: [CHANT, BEAR, ELK, WOLF, FOREST, SPY], zones: { p1: { hand: ['Test Chant'], battlefield, library }, p2: { battlefield: ['Test Wolf', 'Test Spy'] } } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Chant', 'hand', 'p1') });
    const offers: string[][] = [];
    let asked = 0;
    for (let g = 0; g < 80 && s.pending && !(s.pending.kind === 'priority' && s.zones.stack.length === 0); g++) {
      const p = s.pending;
      if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
      else if (p.kind === 'yesNo') { asked++; s = answer(s, { kind: 'yesNo', yes: search }); }
      else if (p.kind === 'chooseObjects') {
        const names = p.options.map((id) => s.objects[id]!.defId);
        offers.push(names);
        s = answer(s, { kind: 'chooseObjects', ids: take(names) ? p.options.slice(0, 1) : [] });
      } else throw new Error(`unexpected ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
    }
    return { s, offers, asked };
  };
  const mine = (s: GameState): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1').map((id) => s.objects[id]!.defId).sort();
  const searches = (s: GameState): number => s.log.filter((l) => /^\w+ searches their library and finds/.test(l.text)).length;
  it('two Bears and an Elk with one Bear, one Elk and a Wolf in the library: ONE search finds the Bear and the Elk; the one Bear card is not offered twice; the Wolf (an opponent has one) never', () => {
    const { s, offers, asked } = play(['Test Bear', 'Test Bear', 'Test Elk'], ['Forest', 'Test Bear', 'Test Elk', 'Test Wolf', 'Forest'], true, () => true); // (the top card is drawn before the spell)
    expect(asked).toBe(1);
    expect(offers.flat().includes('Test Wolf')).toBe(false);
    expect(offers).toEqual([['Test Bear', 'Test Elk'], ['Test Elk']]);
    expect(mine(s)).toEqual(['Test Bear', 'Test Bear', 'Test Bear', 'Test Elk', 'Test Elk']);
    expect(searches(s)).toBe(1);
    expect(lifeOf(s, 'p2')).toBe(21); // "whenever an opponent searches their library" saw one search
  });
  it('two Bears and two Bear cards: both are found (one for each creature); a third is not offered', () => {
    const { s, offers } = play(['Test Bear', 'Test Bear'], ['Forest', 'Test Bear', 'Test Bear', 'Test Bear', 'Forest'], true, () => true);
    expect(offers.length).toBe(2);
    expect(mine(s).filter((n) => n === 'Test Bear').length).toBe(4);
  });
  it('"may": declining is no search at all (nothing triggers on a search), and the library is still shuffled', () => {
    const { s, offers } = play(['Test Bear'], ['Forest', 'Test Bear', 'Test Elk', 'Forest'], false, () => true);
    expect(offers).toEqual([]);
    expect(mine(s)).toEqual(['Test Bear']);
    expect(searches(s)).toBe(0);
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(s.log.some((l) => /shuffles/.test(l.text))).toBe(true);
  });
  it('searching and taking nothing: one search, nothing put onto the battlefield', () => {
    const { s, offers } = play(['Test Bear'], ['Forest', 'Test Bear', 'Test Elk', 'Forest'], true, () => false);
    expect(offers).toEqual([['Test Bear']]);
    expect(mine(s)).toEqual(['Test Bear']);
    expect(searches(s)).toBe(1);
  });
  it('ruling 2011-09-22: with no creature you may still search (nothing can be found) and you shuffle', () => {
    const { s, offers } = play([], ['Forest', 'Test Bear', 'Test Elk', 'Forest'], true, () => true);
    expect(offers).toEqual([]);
    expect(mine(s)).toEqual([]);
    expect(searches(s)).toBe(1);
    expect(s.log.some((l) => /shuffles/.test(l.text))).toBe(true);
  });
});
