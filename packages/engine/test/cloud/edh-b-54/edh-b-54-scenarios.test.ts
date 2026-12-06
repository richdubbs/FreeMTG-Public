/**
 * edh-b-54 (Commander group B, EDHREC ranks 10,001-30,000): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names, the cards' wordings, design 6.10), in four-player games. Scryfall rulings fetched 2026-11-10.
 *
 *   CR 101.4, 608.2c, 110.2a, 303.4f  "Starting with you, each player may put a permanent card from their hand onto the battlefield. Repeat this process until no one puts a card onto
 *                                     the battlefield." (Eureka; rulings 2004-10-04: the process ends when all players in sequence, starting with you, choose not to put a card, not
 *                                     the first time one declines; a player who declined may put a card the next time round; the cards are put, not cast; 2007-09-16: a permanent
 *                                     card is an artifact, creature, enchantment, land or planeswalker card. Hypergenesis, ruling 2021-03-19: the permanents enter one after another)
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


const EUREKA = card('Test Eureka', 'Sorcery', 'Starting with you, each player may put a permanent card from their hand onto the battlefield. Repeat this process until no one puts a card onto the battlefield.');
const GENESIS = card('Test Genesis', 'Sorcery', 'Starting with you, each player may put an artifact, creature, enchantment, or land card from their hand onto the battlefield. Repeat this process until no one puts a card onto the battlefield.');
const WOLF = card('Test Wolf', 'Creature — Wolf', '', { pt: ['2', '2'] });
const RELIC = card('Test Relic', 'Artifact', '');
const BOLT = card('Test Bolt', 'Instant', '~ deals 3 damage to target player.');
const BOND = card('Test Bond', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.');
const GREETER = card('Test Greeter', 'Creature — Human', 'Whenever another creature enters, you gain 1 life.', { pt: ['1', '1'] });
const WALKER = compileCard({ name: 'Test Walker', layout: 'normal', mana_cost: '{0}', type_line: 'Legendary Planeswalker — Testy', oracle_text: '+1: You gain 1 life.', colors: [], keywords: [], loyalty: '3' } as unknown as OracleCard);

/** p1 casts `spell`; every "you may put a card" question is answered from `picks` in order (a card name, or null to decline). */
function play(spell: string, zones: Parameters<typeof mpScenario>[0] extends infer O ? (O extends { zones?: infer Z } ? Z : never) : never, picks: (string | null)[]): { s: GameState; asked: { player: PlayerId; options: string[] }[] } {
  let s = mpScenario({ players: 4, defs: [EUREKA, GENESIS, WOLF, RELIC, BOLT, BOND, GREETER, WALKER], zones });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') });
  const asked: { player: PlayerId; options: string[] }[] = [];
  for (let guard = 0; guard < 200 && s.pending; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseObjects' && p.min === 0 && p.max === 1) {
      const names = p.options.map((id) => s.objects[id]!.defId);
      // the first player drew a Plains for the turn, and a land card is a permanent card too: a question about that Plains alone is declined and not recorded
      const mine = names.filter((n) => n !== 'Plains');
      if (mine.length === 0) { s = answer(s, { kind: 'chooseObjects', ids: [] }); continue; }
      asked.push({ player: p.player, options: [...mine].sort() });
      const want = picks.shift() ?? null;
      s = answer(s, { kind: 'chooseObjects', ids: want === null ? [] : [p.options[names.indexOf(want)]!] });
    } else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
    else break;
  }
  return { s, asked };
}
const field = (s: GameState, p: PlayerId): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => s.objects[id]!.defId).sort();

describe('CR 101.4, 608.2c (Eureka): starting with you, each player may put a permanent card from their hand onto the battlefield, again and again until nobody does', () => {
  it('is automated (and so is the list of card types of Hypergenesis)', () => {
    expect(full(EUREKA)).toBe(true);
    expect(full(GENESIS)).toBe(true);
  });
  it('rulings 2004-10-04: a player who declined may put a card the next time round; it ends only after a whole round of declines; an instant is no permanent card', () => {
    const { s, asked } = play('Test Eureka', { p1: { hand: ['Test Eureka', 'Test Wolf', 'Test Relic', 'Test Bolt'] }, p2: { hand: ['Test Wolf'] }, p3: { hand: ['Test Bolt'] } },
      ['Test Wolf', null, /* round 2 */ 'Test Relic', 'Test Wolf' /* round 3: nobody has a card left */]);
    // p3 (only an instant) and p4 (no card) are never asked; p2 declined in the first round and is asked again in the second
    expect(asked).toEqual([
      { player: 'p1', options: ['Test Relic', 'Test Wolf'] }, { player: 'p2', options: ['Test Wolf'] },
      { player: 'p1', options: ['Test Relic'] }, { player: 'p2', options: ['Test Wolf'] },
    ]);
    expect(field(s, 'p1')).toEqual(['Test Relic', 'Test Wolf']);
    expect(field(s, 'p2')).toEqual(['Test Wolf']);
    expect(s.zones.hand.p1!.map((id) => s.objects[id]!.defId).filter((n) => n !== 'Plains')).toEqual(['Test Bolt']);
  });
  it('everyone declines at once: nothing is put and each player with a permanent card was asked exactly once', () => {
    const { s, asked } = play('Test Eureka', { p1: { hand: ['Test Eureka', 'Test Wolf'] }, p3: { hand: ['Test Relic'] } }, [null, null]);
    expect(asked.map((a) => a.player)).toEqual(['p1', 'p3']);
    expect(s.zones.battlefield.length).toBe(0);
  });
  it('ruling 2007-09-16: a planeswalker card is a permanent card for Eureka, but not one of the four types Hypergenesis lists', () => {
    const eureka = play('Test Eureka', { p1: { hand: ['Test Eureka', 'Test Walker'] } }, ['Test Walker']);
    expect(field(eureka.s, 'p1')).toEqual(['Test Walker']);
    const genesis = play('Test Genesis', { p1: { hand: ['Test Genesis', 'Test Walker', 'Test Relic'] } }, ['Test Relic']);
    expect(genesis.asked[0]!.options).toEqual(['Test Relic']);
    expect(field(genesis.s, 'p1')).toEqual(['Test Relic']);
  });
  it('ruling 2021-03-19: the cards enter one after another, so an earlier one sees a later one enter (its ability triggers once the spell has resolved)', () => {
    const { s } = play('Test Eureka', { p1: { hand: ['Test Eureka', 'Test Greeter'] }, p2: { hand: ['Test Wolf'] } }, ['Test Greeter', 'Test Wolf']);
    expect(lifeOf(s, 'p1')).toBe(21);
  });
  it('(review) CR 303.4f: an Aura with enchant player is put attached to a player its controller chooses, and the process goes on', () => {
    const CURSE = card('Test Curse', 'Enchantment — Aura Curse', 'Enchant player');
    let s = mpScenario({ players: 4, defs: [EUREKA, WOLF, CURSE], zones: { p1: { hand: ['Test Eureka', 'Test Curse'] }, p2: { hand: ['Test Wolf'] } } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Eureka', 'hand', 'p1') });
    for (let guard = 0; guard < 80 && s.pending; guard++) {
      const p = s.pending;
      if (p.kind === 'chooseObjects') { const want = p.options.find((id) => s.objects[id]!.defId !== 'Plains'); s = answer(s, { kind: 'chooseObjects', ids: want === undefined ? [] : [want] }); }
      else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: ['p3'] });
      else if (p.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
      else break;
    }
    expect(s.pending?.kind).toBe('priority');
    const curse = Object.values(s.objects).find((o) => o.defId === 'Test Curse')!;
    expect(curse.zone).toBe('battlefield');
    expect(curse.attachedTo).toBe('p3');
    expect(field(s, 'p2')).toEqual(['Test Wolf']);
  });
  it('CR 303.4f: an Aura is put attached to a creature; with no creature it can\'t be put and stays in the hand', () => {
    const withHost = play('Test Eureka', { p1: { hand: ['Test Eureka', 'Test Bond'], battlefield: ['Test Wolf'] } }, ['Test Bond']);
    const bond = Object.values(withHost.s.objects).find((o) => o.defId === 'Test Bond')!;
    expect(bond.zone).toBe('battlefield');
    expect(bond.attachedTo).toBe(find(withHost.s, 'Test Wolf', 'battlefield', 'p1'));
    const alone = play('Test Eureka', { p1: { hand: ['Test Eureka', 'Test Bond'] } }, ['Test Bond']);
    expect(alone.asked.length).toBe(1); // not offered again in that round, and the round put nothing: the process ends
    expect(Object.values(alone.s.objects).find((o) => o.defId === 'Test Bond')!.zone).toBe('hand');
  });
});

// ---- Mana Web ---------------------------------------------------------------------------------------------------------------------------------------------------

const WEB = card('Test Web', 'Artifact', 'Whenever a land an opponent controls is tapped for mana, tap all lands that player controls that could produce any type of mana that land could produce.');
const GROVE = card('Test Grove', 'Land', '{T}: Add {G} or {W}.');
const WASTE = card('Test Waste', 'Land', '{T}: Add {C}.');
const FOREST = card('Forest', 'Basic Land — Forest', '');
const ISLAND = card('Island', 'Basic Land — Island', '');

describe('CR 106.7, 605.1a (Mana Web): a land an opponent taps for mana taps every land of that player that could produce a type that land could produce', () => {
  // ruling 2008-04-01: every type any of the land's mana abilities could produce counts, not only the one just used; the lands tapped this way produce no mana
  const start = (): GameState => pass(mpScenario({ players: 4, defs: [WEB, GROVE, WASTE, FOREST, ISLAND], zones: {
    p1: { battlefield: ['Test Web', 'Forest'] }, p2: { battlefield: ['Forest', 'Forest', 'Island', 'Plains', 'Test Grove', 'Test Waste'] }, p3: { battlefield: ['Forest'] } } }));
  const tappedOf = (s: GameState, p: PlayerId): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && s.objects[id]!.tapped).map((id) => s.objects[id]!.defId).sort();
  const settleAll = (s0: GameState): GameState => { let s = s0; for (let g = 0; g < 40 && s.pending && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); g++) s = s.pending.kind === 'priority' ? pass(s) : s.pending.kind === 'chooseOption' ? answer(s, { kind: 'chooseOption', ids: [(s.pending.options as { id: string }[])[0]!.id] }) : s.pending.kind === 'chooseColor' ? answer(s, { kind: 'chooseColor', color: 'W' as never }) : s; return s; };
  it('is automated', () => expect(full(WEB)).toBe(true));
  it('an opponent taps a Forest: their other Forest and their green-or-white land are tapped too; their Island, Plains and colorless land, and other players\' lands, are not', () => {
    const s0 = start();
    expect(s0.pending?.kind === 'priority' && s0.pending.player).toBe('p2');
    const s = settleAll(act(s0, { type: 'activate', player: 'p2', source: find(s0, 'Forest', 'battlefield', 'p2'), ability: 'r:basic:G' } as never));
    expect(tappedOf(s, 'p2')).toEqual(['Forest', 'Forest', 'Test Grove']);
    expect(tappedOf(s, 'p3')).toEqual([]);
    expect(tappedOf(s, 'p1')).toEqual([]);
  });
  it('ruling 2008-04-01: the green-or-white land tapped for white counts for green too: Forests and the Plains are tapped', () => {
    const s0 = start();
    const s = settleAll(act(s0, { type: 'activate', player: 'p2', source: find(s0, 'Test Grove', 'battlefield', 'p2'), ability: 'p:0:0' } as never));
    expect(tappedOf(s, 'p2')).toEqual(['Forest', 'Forest', 'Plains', 'Test Grove']);
  });
  it('(review) CR 608.2h: a land sacrificed for the mana is read as it last existed: the other colorless land is tapped', () => {
    const VEIN = card('Test Vein', 'Land', '{T}: Add {C}.\n{T}, Sacrifice ~: Add {C}{C}.');
    const s0 = pass(mpScenario({ players: 4, defs: [WEB, WASTE, VEIN, FOREST], zones: { p1: { battlefield: ['Test Web'] }, p2: { battlefield: ['Test Vein', 'Test Waste', 'Forest'] } } }));
    const s = settleAll(act(s0, { type: 'activate', player: 'p2', source: find(s0, 'Test Vein', 'battlefield', 'p2'), ability: 'p:0:1' } as never));
    expect(Object.values(s.objects).some((o) => o.defId === 'Test Vein' && o.zone === 'battlefield')).toBe(false);
    expect(tappedOf(s, 'p2')).toEqual(['Test Waste']);
  });
  it('(review) CR 106.7: a mana ability the engine cannot read (devotion) leaves the tapping to the players instead of tapping too few lands', () => {
    const NYK = card('Test Nyk', 'Legendary Land', '{T}: Add {C}.\n{2}, {T}: Choose a color. Add an amount of mana of that color equal to your devotion to that color.');
    const s0 = pass(mpScenario({ players: 4, defs: [WEB, NYK, FOREST], zones: { p1: { battlefield: ['Test Web'] }, p2: { battlefield: ['Test Nyk', 'Forest'] } } }));
    let s = act(s0, { type: 'activate', player: 'p2', source: find(s0, 'Test Nyk', 'battlefield', 'p2'), ability: 'p:0:0' } as never);
    for (let g = 0; g < 12 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; g++) s = pass(s);
    expect(s.pending?.kind).toBe('manualResolve');
    expect(tappedOf(s, 'p2')).toEqual(['Test Nyk']); // nothing was guessed
  });
  it('a colorless land taps only lands that could produce colorless mana; your own land tapped for mana triggers nothing', () => {
    const s0 = start();
    expect(tappedOf(settleAll(act(s0, { type: 'activate', player: 'p2', source: find(s0, 'Test Waste', 'battlefield', 'p2'), ability: 'p:0:0' } as never)), 'p2')).toEqual(['Test Waste']);
    const mine = mpScenario({ players: 4, defs: [WEB, FOREST], zones: { p1: { battlefield: ['Test Web', 'Forest', 'Forest'] } } });
    const s = settleAll(act(mine, { type: 'activate', player: 'p1', source: find(mine, 'Forest', 'battlefield', 'p1'), ability: 'r:basic:G' } as never));
    expect(tappedOf(s, 'p1')).toEqual(['Forest']);
    expect(s.zones.stack.length).toBe(0);
  });
});

// ---- Spiteful Repossession --------------------------------------------------------------------------------------------------------------------------------------

const SPITE = card('Test Spite', 'Sorcery', '~ deals damage to each opponent who controls more lands than you equal to the difference. Then create a number of Treasure tokens equal to the damage dealt this way.');

describe('CR 120.3, 608.2h (Spiteful Repossession): each opponent with more lands than you is dealt the difference; you create that many Treasures in all', () => {
  const lands = (n: number): string[] => Array.from({ length: n }, () => 'Forest');
  const run = (mine: number, theirs: [number, number, number]): GameState => {
    let s = mpScenario({ players: 4, defs: [SPITE, FOREST], zones: { p1: { hand: ['Test Spite'], battlefield: lands(mine) }, p2: { battlefield: lands(theirs[0]) }, p3: { battlefield: lands(theirs[1]) }, p4: { battlefield: lands(theirs[2]) } } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Spite', 'hand', 'p1') });
    for (let g = 0; g < 40 && s.pending && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); g++) s = s.pending.kind === 'priority' ? pass(s) : s.pending.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : s;
    return s;
  };
  const treasures = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && charsOfObject(s, s.objects[id]!).subtypes.includes('Treasure')).length;
  it('is automated', () => expect(full(SPITE)).toBe(true));
  it('two lands against five, four and one: 3 and 2 damage, none to the opponent with fewer; five Treasures', () => {
    const s = run(2, [5, 4, 1]);
    expect([lifeOf(s, 'p1'), lifeOf(s, 'p2'), lifeOf(s, 'p3'), lifeOf(s, 'p4')]).toEqual([20, 17, 18, 20]);
    expect(treasures(s)).toBe(5);
  });
  it('negative cases: an opponent with as many lands as you is dealt nothing; with no opponent ahead, no damage and no Treasure', () => {
    const s = run(3, [3, 2, 0]);
    expect([lifeOf(s, 'p2'), lifeOf(s, 'p3'), lifeOf(s, 'p4')]).toEqual([20, 20, 20]);
    expect(treasures(s)).toBe(0);
  });
});

// ---- Halls of Mist ----------------------------------------------------------------------------------------------------------------------------------------------

import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';
const HALLS = card('Test Halls', 'Enchantment', "Creatures that attacked during their controller's last turn can't attack.");

describe('CR 508.1, 500.1 (Halls of Mist): "Creatures that attacked during their controller\'s last turn can\'t attack."', () => {
  /** Whether p1 may declare `id` as an attacker of p2 in p1's turn `turn` (the declaration is then made). */
  const tryAttack = (s0: GameState, turn: number, id: ObjectId): { ok: boolean; s: GameState } => {
    const s = toDeclareAttackers(s0.turn.number === turn ? s0 : advanceTo(s0, turn, 'beginCombat'));
    try { return { ok: true, s: declareAttackers(s, [[id, 'p2']]) }; } catch { return { ok: false, s: answer(s, { kind: 'declareAttackers', attacks: [] }) }; }
  };
  it('is automated', () => expect(full(card('Test Halls Two', 'Enchantment', "Cumulative upkeep {1}\nCreatures that attacked during their controller's last turn can't attack."))).toBe(true));
  it('a creature that attacked on your turn can\'t attack on your next turn, and can again on the turn after; one that stayed home may attack', () => {
    const s0 = mpScenario({ players: 4, defs: [HALLS, WOLF, GREETER], zones: { p3: { battlefield: ['Test Halls'] }, p1: { battlefield: ['Test Wolf', 'Test Greeter'] } } });
    const [wolf, other] = [find(s0, 'Test Wolf', 'battlefield', 'p1'), find(s0, 'Test Greeter', 'battlefield', 'p1')];
    const t1 = tryAttack(s0, 1, wolf);
    expect(t1.ok).toBe(true);
    const t5 = tryAttack(t1.s, 5, wolf); // p1's next turn (four players)
    expect(t5.ok).toBe(false);
    const t5b = tryAttack(advanceTo(t1.s, 5, 'beginCombat'), 5, other);
    expect(t5b.ok).toBe(true);
    const t9 = tryAttack(t5.s, 9, wolf); // it did not attack on turn 5
    expect(t9.ok).toBe(true);
  });
  it('negative: without the enchantment the same creature attacks turn after turn', () => {
    const s0 = mpScenario({ players: 4, defs: [HALLS, WOLF], zones: { p1: { battlefield: ['Test Wolf'] } } });
    const wolf = find(s0, 'Test Wolf', 'battlefield', 'p1');
    expect(tryAttack(tryAttack(s0, 1, wolf).s, 5, wolf).ok).toBe(true);
  });
});
