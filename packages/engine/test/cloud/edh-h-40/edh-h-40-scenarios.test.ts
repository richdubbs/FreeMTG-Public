/**
 * Commander group F, third wave, part 20, round edh-h-40 (2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default
 * compiler (invented names, the cards' wordings, design 6.10), three-player games, with their negative cases. CR cites from memory (unverified).
 *
 *   CR 122.1, 603.2, 608.2h          "When the last ore counter is removed from ~, destroy enchanted land and ~ deals 2 damage to that land's controller." (Orcish Mine)
 *   CR 609.7a, 615.1, 615.5, 406.1   "The next time a source of your choice would deal damage to you this turn, prevent that damage. Exile cards from the top of your library equal to
 *                                    the damage prevented this way." (Bone Mask)
 *   CR 201.2, 406.1, 110.2a, 608.2d  "Return an exiled card named <name> to the battlefield under its owner's control." (Sengir Nosferatu's Bat)
 *   CR 201.2, 601.2, 608.2c          "Each opponent who cast a spell this turn with the same name as that card loses 6 life." (Grim Reminder)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const ctr = (s: GameState, id: ObjectId, kind: string): number => s.objects[id]?.counters[kind] ?? 0;

interface Asked { kind: string; player: PlayerId; prompt: string }
/** Answer every decision until the stack is empty and a player has priority: `pick` answers a decision (undefined: the default below); the decisions asked are returned. */
function run(s0: GameState, pick: (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | undefined = () => undefined): { s: GameState; asked: Asked[] } {
  let s = s0;
  const asked: Asked[] = [];
  for (let guard = 0; guard < 80 && !s.result && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
    const d = s.pending!;
    if (d.kind === 'priority') { s = pass(s); continue; }
    asked.push({ kind: d.kind, player: d.player, prompt: (d as { prompt?: string }).prompt ?? '' });
    const a = pick(d, s);
    if (a !== undefined) s = answer(s, a);
    else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: d.options.filter((o) => !o.disabled).slice(0, d.min).map((o) => o.id) });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.min) });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((i) => i.id) });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [] });
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  return { s, asked };
}


describe('CR 122.1, 603.2, 608.2h: "When the last ore counter is removed from ~, destroy enchanted land and ~ deals 2 damage to that land\'s controller."', () => {
  const MINE = card('Test Mine', 'Enchantment — Aura', "Enchant land\nThis Aura enters with three ore counters on it.\n{0}: Remove an ore counter from this Aura.\nWhen the last ore counter is removed from this Aura, destroy enchanted land and this Aura deals 2 damage to that land's controller.");
  const game = (counters: number): GameState => mpScenario({ players: 3, defs: [MINE], zones: { p1: { battlefield: [{ name: 'Test Mine', counters: { ore: counters } }] }, p2: { battlefield: ['Plains'] } },
    setup: (s) => { const mine = findAll(s, 'Test Mine', 'battlefield')[0]!; const land = findAll(s, 'Plains', 'battlefield').find((id) => s.objects[id]!.controller === 'p2')!; s.objects[mine]!.attachedTo = land; } });
  const remove = (s: GameState) => run(act(s, legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === findAll(s, 'Test Mine', 'battlefield')[0])!.action as never));
  it('is automated: the trigger is the removal that leaves no ore counter on the Aura itself', () => {
    expect(full(MINE)).toBe(true);
    expect(JSON.stringify(MINE.faces[0]!.abilities)).toContain('{"ev":"counters","change":"removed","kind":"ore","last":true,"on":{"self":true}}');
  });
  it('removing the last ore counter destroys the enchanted land and deals 2 damage to that land\'s controller (not to the Aura\'s controller); the Aura goes to the graveyard', () => {
    const r = remove(game(1));
    expect(on(r.s, 'Plains', 'p2')).toEqual([]);
    expect(life(r.s, 'p2')).toBe(18);
    expect(life(r.s, 'p1')).toBe(20);
    expect(life(r.s, 'p3')).toBe(20);
    expect(findAll(r.s, 'Test Mine', 'battlefield')).toEqual([]);
  });
  it('negative: removing a counter that is not the last one does nothing; the second removal then triggers', () => {
    const a = remove(game(2));
    expect(on(a.s, 'Plains', 'p2').length).toBe(1);
    expect(life(a.s, 'p2')).toBe(20);
    expect(ctr(a.s, findAll(a.s, 'Test Mine', 'battlefield')[0]!, 'ore')).toBe(1);
    const b = remove(a.s);
    expect(on(b.s, 'Plains', 'p2')).toEqual([]);
    expect(life(b.s, 'p2')).toBe(18);
  });
});

describe('CR 609.7a, 615.1, 615.5, 406.1: "The next time a source of your choice would deal damage to you this turn, prevent that damage. Exile cards from the top of your library equal to the damage prevented this way."', () => {
  const MASK = card('Test Mask', 'Artifact', '{0}: The next time a source of your choice would deal damage to you this turn, prevent that damage. Exile cards from the top of your library equal to the damage prevented this way.');
  const GIANT = card('Test Giant', 'Creature — Giant', '{0}: This creature deals 3 damage to target player.', ['3', '3']);
  const OGRE = card('Test Ogre', 'Creature — Ogre', '{0}: This creature deals 2 damage to target player.', ['2', '2']);
  const game = (): GameState => mpScenario({ players: 3, defs: [MASK, GIANT, OGRE], zones: { p1: { battlefield: ['Test Mask'] }, p2: { battlefield: ['Test Giant', 'Test Ogre'] } } });
  /** p1 activates the Mask choosing `source`; then p2's `shooter` deals its damage to p1. */
  const play = (source: string | null, shooter: string) => {
    let s = game();
    if (source !== null) {
      const src = on(s, source, 'p2')[0]!;
      s = run(act(s, legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === on(s, 'Test Mask', 'p1')[0])!.action as never), (d) => (d.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: [src] } : undefined)).s;
    }
    for (let i = 0; i < 6 && s.pending?.kind === 'priority' && s.pending.player !== 'p2'; i++) s = pass(s);
    const lib = s.zones.library.p1!.length;
    const r = run(act(s, legalActions(s, 'p2').find((a) => a.kind === 'activate' && a.object === on(s, shooter, 'p2')[0])!.action as never), (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] } : undefined));
    return { s: r.s, exiled: r.s.zones.exile.length, milled: lib - r.s.zones.library.p1!.length };
  };
  it('is automated', () => expect(full(MASK)).toBe(true));
  it('the chosen source\'s 3 damage is prevented and three cards are exiled from the top of your library', () => {
    const r = play('Test Giant', 'Test Giant');
    expect(life(r.s, 'p1')).toBe(20);
    expect(r.exiled).toBe(3);
    expect(r.milled).toBe(3);
    expect(r.s.zones.exile.every((id) => r.s.objects[id]!.owner === 'p1')).toBe(true);
  });
  it('negative: damage from another source is not prevented and nothing is exiled; without the Mask the damage is dealt', () => {
    const other = play('Test Giant', 'Test Ogre');
    expect(life(other.s, 'p1')).toBe(18);
    expect(other.exiled).toBe(0);
    const none = play(null, 'Test Giant');
    expect(life(none.s, 'p1')).toBe(17);
    expect(none.exiled).toBe(0);
  });
  it('only the next time: a second hit from the chosen source is dealt (the shield is used up)', () => {
    const first = play('Test Giant', 'Test Giant');
    let s = first.s;
    for (let i = 0; i < 6 && s.pending?.kind === 'priority' && s.pending.player !== 'p2'; i++) s = pass(s);
    const r = run(act(s, legalActions(s, 'p2').find((a) => a.kind === 'activate' && a.object === on(s, 'Test Giant', 'p2')[0])!.action as never), (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] } : undefined));
    expect(life(r.s, 'p1')).toBe(17);
    expect(r.s.zones.exile.length).toBe(3);
  });
});

describe('CR 201.2, 406.1, 110.2a, 608.2d: "{0}, Sacrifice ~: Return an exiled card named <name> to the battlefield under its owner\'s control."', () => {
  const BAT = card('Test Bat', 'Creature — Bat', "{0}, Sacrifice this creature: Return an exiled card named Test Count to the battlefield under its owner's control.", ['1', '2']);
  const COUNT = card('Test Count', 'Creature — Vampire', 'Flying', ['4', '4']);
  const OX = card('Test Ox', 'Creature — Ox', '', ['3', '3']);
  const game = (z: { p1?: string[]; p2?: string[] }): GameState => mpScenario({ players: 3, defs: [BAT, COUNT, OX], zones: { p1: { battlefield: ['Test Bat'], exile: z.p1 ?? [] }, p2: { exile: z.p2 ?? [] } } });
  const fire = (s: GameState, pick?: PlayerId) => run(act(s, legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === on(s, 'Test Bat', 'p1')[0])!.action as never),
    (d, t) => (d.kind === 'chooseObjects' && pick !== undefined ? { kind: 'chooseObjects', ids: [d.options.find((id) => t.objects[id]!.owner === pick)!] } : undefined));
  it('is automated: a choice among the cards in exile with that name, made on resolution (no target)', () => {
    expect(full(BAT)).toBe(true);
    const json = JSON.stringify(BAT.faces[0]!.abilities);
    expect(json).toContain('"from":{"ref":"each","filter":{"zone":"exile","isCard":true,"name":"Test Count"}}');
    expect(json).toContain('"targets":[]');
  });
  it('the exiled card with that name returns to the battlefield under its owner\'s control; a card with another name stays in exile', () => {
    const r = fire(game({ p1: ['Test Count', 'Test Ox'] }));
    expect(on(r.s, 'Test Count', 'p1').length).toBe(1);
    expect(r.s.zones.exile.map((id) => r.s.objects[id]!.defId)).toEqual(['Test Ox']);
    expect(on(r.s, 'Test Bat', 'p1')).toEqual([]);
  });
  it('an opponent\'s exiled card of that name may be chosen: it returns under ITS OWNER\'s control', () => {
    const r = fire(game({ p1: ['Test Count'], p2: ['Test Count'] }), 'p2');
    expect(on(r.s, 'Test Count', 'p2').length).toBe(1);
    expect(on(r.s, 'Test Count', 'p1')).toEqual([]);
    expect(r.s.zones.exile.length).toBe(1);
  });
  it('negative: with no exiled card of that name nothing returns (the Bat is still sacrificed)', () => {
    const r = fire(game({ p1: ['Test Ox'] }));
    expect(findAll(r.s, 'Test Count', 'battlefield')).toEqual([]);
    expect(findAll(r.s, 'Test Ox', 'battlefield')).toEqual([]);
    expect(on(r.s, 'Test Bat', 'p1')).toEqual([]);
  });
});

describe('CR 201.2, 601.2, 608.2c: "Search your library for a nonland card and reveal it. Each opponent who cast a spell this turn with the same name as that card loses 6 life. Then shuffle."', () => {
  const GRIM = card('Test Reminder', 'Instant', 'Search your library for a nonland card and reveal it. Each opponent who cast a spell this turn with the same name as that card loses 6 life. Then shuffle.');
  const ZAP = card('Test Zap', 'Instant', 'You gain 1 life.');
  const JOLT = card('Test Jolt', 'Instant', 'You gain 1 life.');
  /** p2 casts Test Zap, p3 casts Test Jolt (both resolve), then p1 casts the Reminder and finds `found` in their library (a Plains on each end of it: the first player of a multiplayer game draws). */
  const play = (found: string | null, casters: Partial<Record<PlayerId, string>> = { p2: 'Test Zap', p3: 'Test Jolt' }) => {
    let s = mpScenario({ players: 3, defs: [GRIM, ZAP, JOLT], zones: { p1: { hand: ['Test Reminder', 'Test Zap'], library: ['Plains', 'Test Zap', 'Test Jolt', 'Plains'] }, p2: { hand: ['Test Zap', 'Test Jolt'] }, p3: { hand: ['Test Zap', 'Test Jolt'] } } });
    if (casters.p1) s = run(act(s, { type: 'cast', player: 'p1', card: find(s, casters.p1, 'hand', 'p1') })).s;
    for (const p of ['p2', 'p3'] as PlayerId[]) {
      const name = casters[p];
      if (name === undefined) continue;
      for (let i = 0; i < 6 && s.pending?.kind === 'priority' && s.pending.player !== p; i++) s = pass(s);
      s = run(act(s, { type: 'cast', player: p, card: find(s, name, 'hand', p) })).s;
    }
    for (let i = 0; i < 6 && s.pending?.kind === 'priority' && s.pending.player !== 'p1'; i++) s = pass(s);
    const before = { p1: life(s, 'p1'), p2: life(s, 'p2'), p3: life(s, 'p3') };
    const r = run(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Reminder', 'hand', 'p1') }), (d, t) => {
      if (d.kind !== 'chooseObjects') return undefined;
      const id = found === null ? undefined : d.options.find((x) => t.objects[x]!.defId === found);
      return { kind: 'chooseObjects', ids: id === undefined ? [] : [id] };
    });
    return { lost: { p1: before.p1 - life(r.s, 'p1'), p2: before.p2 - life(r.s, 'p2'), p3: before.p3 - life(r.s, 'p3') } };
  };
  it('is automated: the opponents are those whose cast this turn shares a name with the card found', () => {
    expect(full(GRIM)).toBe(true);
    expect(JSON.stringify(GRIM.faces[0]!.abilities)).toContain('"who":{"ref":"eachWho","who":"opponent","did":{"ev":"cast"},"scope":"turn","spellNamedAs":{"ref":"bound","name":"search"}}');
  });
  it('the opponent who cast a spell with the found card\'s name loses 6 life; the opponent who cast a spell with another name loses nothing', () => {
    expect(play('Test Zap').lost).toEqual({ p1: 0, p2: 6, p3: 0 });
    expect(play('Test Jolt').lost).toEqual({ p1: 0, p2: 0, p3: 6 });
  });
  it('both opponents cast it: each loses 6; you never do, though you cast one too (each OPPONENT)', () => {
    expect(play('Test Zap', { p1: 'Test Zap', p2: 'Test Zap', p3: 'Test Zap' }).lost).toEqual({ p1: 0, p2: 6, p3: 6 });
  });
  it('negative: no card found, or nobody cast a spell of that name this turn: nobody loses life', () => {
    expect(play(null).lost).toEqual({ p1: 0, p2: 0, p3: 0 });
    expect(play('Test Zap', {}).lost).toEqual({ p1: 0, p2: 0, p3: 0 });
  });
});
