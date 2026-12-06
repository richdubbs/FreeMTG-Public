/**
 * Commander group B/D, part 11, round edh-g-11 (2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names, the card's wording, design 6.10), four-player games, each with its negative cases. CR cites from memory (unverified).
 *
 *   CR 702.24a, 118.3, 111.2  "Cumulative upkeep--Have an opponent create a 1/1 red Survivor creature token."  (Varchild's War-Riders; ruling 2004-10-04: the tokens may go to different players)
 *   CR 205.2a, 608.2c, 701.12a, 701.12b  "Exchange control of target artifact or creature and another target permanent that shares one of those types with it."  (Legerdemain)
 *   CR 508.1b, 303.4, 601.2c, 603.3d, 701.26a  "Whenever a player attacks enchanted player with one or more creatures, that attacking player may tap or untap target permanent of their choice."  (Curse of Inertia)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, mpScenario, pass, passUntil } from '../../m12/rules/helpers';
import { advanceTo } from '../../m3/scenario';
import { getChars } from '../../../src/rules/characteristics';

const card = (name: string, type: string, text: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', type_line: type, mana_cost: '{0}', oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

const CURSE = card('Test Curse of Stillness', 'Enchantment — Aura Curse', 'Enchant player\nWhenever a player attacks enchanted player with one or more creatures, that attacking player may tap or untap target permanent of their choice.');
const RAIDER = card('Test Hill Raider', 'Creature — Goblin', '', ['1', '1']);
const RELIC = card('Test Relic', 'Artifact', '');
const SWAP = card('Test Switcheroo', 'Sorcery', 'Exchange control of target artifact or creature and another target permanent that shares one of those types with it.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '', ['1', '1']);
const WELL = card('Test Well', 'Artifact Land', '');
const DRYAD = card('Test Dryad', 'Land Creature — Dryad', '', ['1', '1']);
const GROVE = card('Test Grove', 'Enchantment Land', '');
const SHRINE = card('Test Shrine', 'Enchantment', '');
const DEFS = [CURSE, RAIDER, RELIC, SWAP, BEAR, GOLEM, WELL, DRYAD, GROVE, SHRINE];

describe('the synthetic card is automated', () => {
  it('Test Curse of Stillness plays fully', () => expect(full(CURSE), JSON.stringify(CURSE.automation)).toBe(true));
});

const onBattlefield = (s: GameState, name: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === name && (p === undefined || s.objects[id]!.controller === p));

/** A four-player game on p2's first turn (p2 attacks), p1's Curse attached to `enchanted`; the raiders are p2's, the relics given per player. */
function game(enchanted: PlayerId, relics: Partial<Record<PlayerId, { n: number; tapped?: boolean }>> = {}): GameState {
  const bf = (p: PlayerId): string[] => Array(relics[p]?.n ?? 0).fill('Test Relic') as string[];
  return mpScenario({
    defs: DEFS, options: { startingPlayer: 'p2' },
    zones: { p1: { battlefield: ['Test Curse of Stillness', ...bf('p1')] }, p2: { battlefield: ['Test Hill Raider', 'Test Hill Raider', ...bf('p2')] }, p3: { battlefield: bf('p3') }, p4: { battlefield: bf('p4') } },
    setup: (x) => {
      x.objects[find(x, 'Test Curse of Stillness', 'battlefield', 'p1')]!.attachedTo = enchanted;
      for (const p of ['p1', 'p2', 'p3', 'p4'] as PlayerId[]) if (relics[p]?.tapped) for (const id of onBattlefield(x, 'Test Relic', p)) x.objects[id]!.tapped = true;
    },
  });
}

/** Declare the attack and resolve the stack. `pick` answers the target choice (who is asked is recorded in `asked`), `yes` the "may" questions. */
function attack(s0: GameState, attacks: { attacker: ObjectId; defender: PlayerId }[], pick: (options: ObjectId[]) => ObjectId | undefined, yes: (prompt: string) => boolean = () => true): { s: GameState; asked: { kind: string; player: PlayerId; prompt: string }[] } {
  const asked: { kind: string; player: PlayerId; prompt: string }[] = [];
  let s = passUntil(s0, (x) => x.pending?.kind === 'declareAttackers' && x.pending.player === x.turn.activePlayer, 'the attack');
  s = answer(s, { kind: 'declareAttackers', attacks });
  for (let i = 0; i < 100 && (s.zones.stack.length > 0 || s.pending?.kind === 'order' || (s.pending && s.pending.kind !== 'priority')); i++) {
    const d = s.pending!;
    if (d.kind !== 'priority') asked.push({ kind: d.kind, player: d.player, prompt: d.prompt });
    if (d.kind === 'chooseTargets') {
      const chosen = pick(d.objects);
      s = answer(s, { kind: 'chooseTargets', targets: chosen === undefined ? [] : [{ kind: 'object', id: chosen }] });
    } else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: yes(d.prompt) });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) });
    else if (d.kind === 'priority') s = pass(s);
    else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
  }
  return { s, asked };
}

describe('CR 508.1b, 303.4, 601.2c, 603.3d: "Whenever a player attacks enchanted player with one or more creatures, that attacking player may tap or untap target permanent of their choice."', () => {
  it('p2 attacks the enchanted p3 with two creatures: one trigger; p2 (the attacking player, not the Aura\'s controller p1) chooses the target and taps a permanent', () => {
    const s0 = game('p3', { p3: { n: 1 } });
    const [a, b] = onBattlefield(s0, 'Test Hill Raider', 'p2') as [ObjectId, ObjectId];
    const relic = onBattlefield(s0, 'Test Relic', 'p3')[0]!;
    const r = attack(s0, [{ attacker: a, defender: 'p3' }, { attacker: b, defender: 'p3' }], (o) => (o.includes(relic) ? relic : o[0]));
    const targeting = r.asked.filter((q) => q.kind === 'chooseTargets');
    expect(targeting.length).toBe(1);
    expect(targeting[0]!.player).toBe('p2');
    expect(r.s.objects[relic]!.tapped).toBe(true);
  });
  it('the chooser may pick a permanent of any player, including one the Aura\'s controller or the attacker controls: p2 untaps its own tapped relic', () => {
    const s0 = game('p3', { p2: { n: 1, tapped: true } });
    const [a] = onBattlefield(s0, 'Test Hill Raider', 'p2') as [ObjectId];
    const relic = onBattlefield(s0, 'Test Relic', 'p2')[0]!;
    expect(s0.objects[relic]!.tapped).toBe(true);
    const r = attack(s0, [{ attacker: a, defender: 'p3' }], (o) => (o.includes(relic) ? relic : o[0]), () => true);
    expect(r.asked.filter((q) => q.kind === 'chooseTargets').map((q) => q.player)).toEqual(['p2']);
    expect(r.asked.find((q) => q.kind === 'yesNo')).toMatchObject({ player: 'p2', prompt: expect.stringMatching(/untap/) });
    expect(r.s.objects[relic]!.tapped).toBe(false);
  });
  it('negative: attacking a player the Curse does not enchant does not trigger it', () => {
    const s0 = game('p3', { p4: { n: 1 } });
    const [a] = onBattlefield(s0, 'Test Hill Raider', 'p2') as [ObjectId];
    const r = attack(s0, [{ attacker: a, defender: 'p4' }], (o) => o[0]);
    expect(r.asked.filter((q) => q.kind === 'chooseTargets')).toEqual([]);
    expect(r.s.objects[onBattlefield(s0, 'Test Relic', 'p4')[0]!]!.tapped).toBe(false);
  });
  it('negative: the attacking player may decline, and then nothing is tapped', () => {
    const s0 = game('p3', { p3: { n: 1 } });
    const [a] = onBattlefield(s0, 'Test Hill Raider', 'p2') as [ObjectId];
    const relic = onBattlefield(s0, 'Test Relic', 'p3')[0]!;
    const r = attack(s0, [{ attacker: a, defender: 'p3' }], (o) => (o.includes(relic) ? relic : o[0]), () => false);
    expect(r.s.objects[relic]!.tapped).toBe(false);
  });
});


/** p1 casts Test Switcheroo with `first` as the first target; the options offered for the second target are returned (and `second` is chosen when given), then the stack resolves. */
function swap(s0: GameState, first: ObjectId, second?: ObjectId): { s: GameState; firstOptions: ObjectId[]; secondOptions: ObjectId[] } {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Switcheroo', 'hand', 'p1') });
  const seen: ObjectId[][] = [];
  for (let i = 0; i < 20 && s.pending?.kind === 'chooseTargets'; i++) {
    const d = s.pending;
    seen.push([...d.objects]);
    const pick = seen.length === 1 ? first : second;
    if (pick === undefined) return { s, firstOptions: seen[0] ?? [], secondOptions: seen[1] ?? [] };
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: pick }] });
  }
  for (let i = 0; i < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); i++) s = s.pending?.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : pass(s);
  return { s, firstOptions: seen[0] ?? [], secondOptions: seen[1] ?? [] };
}
const swapGame = (p1: string[], p2: string[]): GameState => mpScenario({ defs: DEFS, zones: { p1: { hand: ['Test Switcheroo'], battlefield: p1 }, p2: { battlefield: p2 } } });
const ctl = (s: GameState, id: ObjectId): PlayerId => s.objects[id]!.controller;

describe('the synthetic exchange card is automated', () => {
  it('Test Switcheroo plays fully', () => expect(full(SWAP), JSON.stringify(SWAP.automation)).toBe(true));
});

describe('CR 205.2a, 608.2c, 701.12a: "Exchange control of target artifact or creature and another target permanent that shares one of those types with it."', () => {
  it('two artifacts: control is exchanged (p1\'s relic goes to p2, p2\'s relic to p1)', () => {
    const s0 = swapGame(['Test Relic'], ['Test Relic']);
    const [mine] = onBattlefield(s0, 'Test Relic', 'p1') as [ObjectId];
    const [theirs] = onBattlefield(s0, 'Test Relic', 'p2') as [ObjectId];
    const r = swap(s0, mine, theirs);
    expect(ctl(r.s, mine)).toBe('p2');
    expect(ctl(r.s, theirs)).toBe('p1');
  });
  it('two creatures: control is exchanged', () => {
    const s0 = swapGame(['Test Bear'], ['Test Hill Raider']);
    const [mine] = onBattlefield(s0, 'Test Bear', 'p1') as [ObjectId];
    const [theirs] = onBattlefield(s0, 'Test Hill Raider', 'p2') as [ObjectId];
    const r = swap(s0, mine, theirs);
    expect(ctl(r.s, mine)).toBe('p2');
    expect(ctl(r.s, theirs)).toBe('p1');
  });
  it('negative: an artifact that is no creature does not pair with a creature that is no artifact, or with an enchantment (they share neither type)', () => {
    const s0 = swapGame(['Test Relic'], ['Test Bear', 'Test Shrine', 'Test Relic']);
    const [relic] = onBattlefield(s0, 'Test Relic', 'p1') as [ObjectId];
    const r = swap(s0, relic);
    expect(r.secondOptions).toContain(onBattlefield(s0, 'Test Relic', 'p2')[0]);
    expect(r.secondOptions).not.toContain(onBattlefield(s0, 'Test Bear', 'p2')[0]);
    expect(r.secondOptions).not.toContain(onBattlefield(s0, 'Test Shrine', 'p2')[0]);
    expect(r.secondOptions).not.toContain(relic); // "another"
  });
  it('an artifact creature pairs with an artifact that is no creature and with a creature that is no artifact (it shares one of the types with each)', () => {
    const s0 = swapGame(['Test Golem'], ['Test Bear', 'Test Relic', 'Test Shrine']);
    const [golem] = onBattlefield(s0, 'Test Golem', 'p1') as [ObjectId];
    const r = swap(s0, golem);
    expect(r.secondOptions).toContain(onBattlefield(s0, 'Test Bear', 'p2')[0]);
    expect(r.secondOptions).toContain(onBattlefield(s0, 'Test Relic', 'p2')[0]);
    expect(r.secondOptions).not.toContain(onBattlefield(s0, 'Test Shrine', 'p2')[0]);
  });
  it('negative (only "one of those types" counts): an artifact land does not pair with a creature land or an enchantment land, which share only the land type with it; it pairs with another artifact', () => {
    const s0 = swapGame(['Test Well'], ['Test Dryad', 'Test Grove', 'Test Relic']);
    const [well] = onBattlefield(s0, 'Test Well', 'p1') as [ObjectId];
    const r = swap(s0, well);
    expect(r.secondOptions).toContain(onBattlefield(s0, 'Test Relic', 'p2')[0]);
    expect(r.secondOptions).not.toContain(onBattlefield(s0, 'Test Dryad', 'p2')[0]);
    expect(r.secondOptions).not.toContain(onBattlefield(s0, 'Test Grove', 'p2')[0]);
    expect(r.firstOptions).not.toContain(onBattlefield(s0, 'Test Grove', 'p2')[0]); // an enchantment land is neither an artifact nor a creature
    expect(getChars(s0, well)!.types).toContain('Land');
  });
});


describe('CR 702.24a, 118.3, 111.2: "Cumulative upkeep--Have an opponent create a 1/1 red Survivor creature token." (Varchild\'s War-Riders)', () => {
  const RIDERS = card('Test Rampart Riders', 'Creature — Human Warrior', 'Cumulative upkeep--Have an opponent create a 1/1 red Survivor creature token.\nTrample', ['2', '2']);
  const board = (): GameState => mpScenario({ defs: [RIDERS], zones: { p1: { battlefield: ['Test Rampart Riders'] } } });
  const tokensOf = (s: GameState, p: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === p && s.defs[s.objects[id]!.defId]!.name === 'Survivor Token');
  /** Resolve p1's upkeep: the optional payment is answered by `yes`, the opponent chosen by `options` in turn. */
  function upkeep(s0: GameState, turn: number, yes: boolean, options: string[]): GameState {
    let s = advanceTo(s0, turn, 'upkeep');
    const opts = [...options];
    for (let i = 0; i < 80 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); i++) {
      const d = s.pending!;
      if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes });
      else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [opts.shift() ?? d.options[0]!.id] });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) });
      else if (d.kind === 'priority') s = pass(s);
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    return s;
  }
  it('is automated', () => expect(full(RIDERS), JSON.stringify(RIDERS.automation)).toBe(true));
  it('first upkeep: one age counter; the payer chooses an opponent (p3), who creates and controls the Survivor token; the permanent stays', () => {
    const s = upkeep(board(), 5, true, ['p3']);
    expect(findAll(s, 'Test Rampart Riders', 'battlefield', 'p1').length).toBe(1);
    expect(tokensOf(s, 'p3').length).toBe(1);
    expect(tokensOf(s, 'p1').length + tokensOf(s, 'p2').length + tokensOf(s, 'p4').length).toBe(0);
    const t = s.objects[tokensOf(s, 'p3')[0]!]!;
    expect(getChars(s, t.id)).toMatchObject({ power: '1', toughness: '1', colors: ['R'] });
    expect(t.owner).toBe('p3');
  });
  it('ruling 2004-10-04: with two age counters the cost is paid twice, the tokens going to different opponents (here p2 and p4)', () => {
    const s1 = upkeep(board(), 5, true, ['p2']);
    const s2 = upkeep(s1, 9, true, ['p2', 'p4']);
    expect(findAll(s2, 'Test Rampart Riders', 'battlefield', 'p1').length).toBe(1);
    expect(tokensOf(s2, 'p2').length).toBe(2);
    expect(tokensOf(s2, 'p4').length).toBe(1);
    expect(tokensOf(s2, 'p3').length).toBe(0);
  });
  it('negative: not paying sacrifices the Riders and nobody gets a token', () => {
    const s = upkeep(board(), 5, false, []);
    expect(findAll(s, 'Test Rampart Riders', 'battlefield', 'p1')).toEqual([]);
    for (const p of ['p1', 'p2', 'p3', 'p4'] as PlayerId[]) expect(tokensOf(s, p)).toEqual([]);
  });
  it('negative: an opponent\'s upkeep does not trigger it', () => {
    const s = upkeep(board(), 2, true, []);
    for (const p of ['p1', 'p2', 'p3', 'p4'] as PlayerId[]) expect(tokensOf(s, p)).toEqual([]);
  });
});
