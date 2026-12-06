/**
 * edh-d-118 (Commander group D, own round 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names,
 * the cards' wordings, design 6.10), in four-player games. CR cites from memory (unverified).
 *
 *   CR 701.21a, 608.2c, 400.7   "When a nonblack creature enters, sacrifice ~. If you do, destroy that creature."
 *   CR 701.41a, 115.1, 120.3    "Support 2. Choose up to one target creature an opponent controls. Each creature you control with a +1/+1 counter on it deals damage equal to its
 *                               power to that creature."
 *   CR 602.5b, 511.1, 603.7    "{T}: Choose target attacking or blocking creature whose controller controls an Island. ~ deals 2 damage to that creature at end of combat.
 *                               Activate only before the end of combat step."
 *   CR 603.7c, 120.3, 506.4     "Choose target Wall creature. Whenever that creature is dealt damage by an attacking creature this turn, you gain that much life."
 *   CR 603.7c, 510.2, 602.5b    "{4}, {T}: Whenever target creature deals combat damage to a non-Wall creature this turn, destroy that non-Wall creature. When the targeted
 *                               creature leaves the battlefield this turn, sacrifice ~. Activate only before blockers are declared."
 *   CR 208.1, 603.4, 613.4c     "When this Aura enters, if enchanted permanent is a creature with the greatest power among creatures on the battlefield, draw a card."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; colors?: string[]; keywords?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: opts.keywords ?? [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);

function settle(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; guard < 200; guard++) {
    const p = s.pending;
    if (!p) break;
    if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); continue; }
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
const cast = (s: GameState, name: string): GameState => settle(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }));

// ---- Grave Peril ------------------------------------------------------------------------------------------------------------------------------------------------

const PERIL = card('Test Peril', 'Enchantment', 'When a nonblack creature enters, sacrifice ~. If you do, destroy that creature.');
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'], colors: ['G'] });
const GHOUL = card('Test Ghoul', 'Creature — Zombie', '', { pt: ['2', '2'], colors: ['B'] });

describe('CR 701.21a, 608.2c, 400.7: "When a nonblack creature enters, sacrifice ~. If you do, destroy that creature."', () => {
  const defs = [PERIL, BEAR, GHOUL];
  const setup = (hand: string[]): GameState => mpScenario({ players: 4, defs, zones: { p1: { hand, battlefield: ['Test Peril'] } } });
  it('is automated', () => expect(full(PERIL)).toBe(true));
  it('a nonblack creature enters: the enchantment is sacrificed and THAT creature is destroyed', () => {
    const s = cast(setup(['Test Bear']), 'Test Bear');
    expect(on(s, 'Test Peril', 'p1')).toHaveLength(0);
    expect(on(s, 'Test Bear', 'p1')).toHaveLength(0);
    expect(s.zones.graveyard['p1']!.map((id) => s.defs[s.objects[id]!.defId]!.name).sort()).toEqual(['Test Bear', 'Test Peril']);
  });
  it('a black creature enters (the negative case): nothing happens', () => {
    const s = cast(setup(['Test Ghoul']), 'Test Ghoul');
    expect(on(s, 'Test Peril', 'p1')).toHaveLength(1);
    expect(on(s, 'Test Ghoul', 'p1')).toHaveLength(1);
  });
});

// ---- Nissa's Judgment -------------------------------------------------------------------------------------------------------------------------------------------

const VERDICT = card('Test Verdict', 'Sorcery', 'Support 2.\nChoose up to one target creature an opponent controls. Each creature you control with a +1/+1 counter on it deals damage equal to its power to that creature.');
const GIANT = card('Test Giant', 'Creature — Giant', '', { pt: ['7', '7'], colors: ['R'] });
const ELK = card('Test Elk', 'Creature — Elk', '', { pt: ['3', '3'], colors: ['G'] });

describe('CR 701.41a, 115.1, 120.3: "Support 2. Choose up to one target creature an opponent controls. Each creature you control with a +1/+1 counter on it deals damage equal to its power to that creature."', () => {
  const defs = [VERDICT, BEAR, GIANT, ELK];
  const play = (foe: string): GameState => {
    let s = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Verdict'], battlefield: ['Test Bear', 'Test Bear', 'Test Elk'] }, p2: { battlefield: [foe] } } });
    const bears = on(s, 'Test Bear', 'p1');
    const [enemy] = on(s, foe, 'p2');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Verdict', 'hand', 'p1') });
    // one decision for each target description, in the order of the text: the creatures supported, then the chosen creature
    for (const ids of [bears, [enemy!]]) {
      if (s.pending?.kind !== 'chooseTargets') throw new Error(`expected a target choice, got ${s.pending?.kind}`);
      s = answer(s, { kind: 'chooseTargets', targets: ids.map((id) => ({ kind: 'object', id })) as never });
    }
    return settle(s);
  };
  it('is automated', () => expect(full(VERDICT)).toBe(true));
  it('the two supported creatures get a counter and each deals damage equal to its power; the creature without a counter deals none', () => {
    const s = play('Test Giant');
    for (const b of on(s, 'Test Bear', 'p1')) expect(s.objects[b]!.counters['+1/+1']).toBe(1);
    expect(s.objects[on(s, 'Test Elk', 'p1')[0]!]!.counters['+1/+1'] ?? 0).toBe(0);
    const [giant] = on(s, 'Test Giant', 'p2');
    expect(giant).toBeDefined();
    expect(s.objects[giant!]!.damage).toBe(6); // two 3/3 Bears; the 3/3 Elk has no counter (the negative case)
  });
  it('enough damage destroys the chosen creature', () => {
    const s = play('Test Elk');
    expect(on(s, 'Test Elk', 'p2')).toHaveLength(0);
    expect(on(s, 'Test Elk', 'p1')).toHaveLength(1);
  });
});

// ---- Historian's Wisdom -----------------------------------------------------------------------------------------------------------------------------------------

const WISDOM = card('Test Wisdom', 'Enchantment — Aura', 'Enchant artifact or creature\nWhen this Aura enters, if enchanted permanent is a creature with the greatest power among creatures on the battlefield, draw a card.\nAs long as enchanted permanent is a creature, it gets +2/+1.', { keywords: ['Enchant'] });
const RELIC = card('Test Relic', 'Artifact', '');

describe('CR 208.1, 603.4, 613.4c: "When this Aura enters, if enchanted permanent is a creature with the greatest power among creatures on the battlefield, draw a card."', () => {
  const defs = [WISDOM, BEAR, GIANT, ELK, RELIC];
  const play = (mine: string, theirs: string[]): { s: GameState; drew: number; host: ObjectId } => {
    let s = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Wisdom'], battlefield: [mine], library: ['Test Bear', 'Test Bear', 'Test Bear'] }, p3: { battlefield: theirs } } });
    const [host] = on(s, mine, 'p1');
    const before = s.zones.hand['p1']!.length;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Wisdom', 'hand', 'p1') });
    if (s.pending?.kind !== 'chooseTargets') throw new Error(`expected the target choice, got ${s.pending?.kind}`);
    s = settle(answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: host! }] as never }));
    expect(s.objects[on(s, 'Test Wisdom', 'p1')[0]!]!.attachedTo).toBe(host);
    return { s, drew: s.zones.hand['p1']!.length - (before - 1), host: host! };
  };
  it('is automated', () => expect(full(WISDOM)).toBe(true));
  it('the enchanted creature has the greatest power (with the +2/+1): you draw a card', () => {
    const { s, drew, host } = play('Test Elk', ['Test Bear', 'Test Elk']);
    expect(drew).toBe(1);
    expect(Number(getChars(s, host).power)).toBe(5);
    expect(Number(getChars(s, host).toughness)).toBe(4);
  });
  it('a tie for the greatest power counts: a 2/2 that becomes 4/3 beside nothing bigger than 4', () => {
    expect(play('Test Bear', ['Test Elk']).drew).toBe(1);
  });
  it('another creature has greater power (the negative case): no card', () => {
    expect(play('Test Bear', ['Test Giant']).drew).toBe(0);
  });
  it('the enchanted permanent is an artifact that is no creature (the negative case): no card, no bonus', () => {
    const { s, drew, host } = play('Test Relic', ['Test Bear']);
    expect(drew).toBe(0);
    expect(getChars(s, host).power).toBeUndefined();
  });
});

// ---- the same reading with damage (Flame-Kin War Scout's wording) -----------------------------------------------------------------------------------------------

const SCOUT = card('Test Scout', 'Creature — Elemental', 'When another creature enters, sacrifice ~. If you do, ~ deals 4 damage to that creature.', { pt: ['2', '4'], colors: ['R'] });

describe('CR 701.21a, 608.2c, 120.3: "When another creature enters, sacrifice ~. If you do, ~ deals 4 damage to that creature."', () => {
  const defs = [SCOUT, BEAR, GIANT];
  it('is automated', () => expect(full(SCOUT)).toBe(true));
  it('another creature enters: the Scout is sacrificed and deals 4 damage to THAT creature', () => {
    const s = cast(mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Giant'], battlefield: ['Test Scout'] } } }), 'Test Giant');
    expect(on(s, 'Test Scout', 'p1')).toHaveLength(0);
    expect(s.objects[on(s, 'Test Giant', 'p1')[0]!]!.damage).toBe(4);
  });
  it('a 2/2 that enters is destroyed by the 4 damage', () => {
    const s = cast(mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Bear'], battlefield: ['Test Scout'] } } }), 'Test Bear');
    expect(on(s, 'Test Bear', 'p1')).toHaveLength(0);
    expect(on(s, 'Test Scout', 'p1')).toHaveLength(0);
  });
});

// ---- Dwarven Sea Clan -------------------------------------------------------------------------------------------------------------------------------------------

const CLAN = card('Test Clan', 'Creature — Dwarf', '{T}: Choose target attacking or blocking creature whose controller controls an Island. ~ deals 2 damage to that creature at end of combat. Activate only before the end of combat step.', { pt: ['1', '1'], colors: ['R'] });

describe('CR 602.5b, 511.1, 603.7: "{T}: Choose target attacking or blocking creature whose controller controls an Island. ~ deals 2 damage to that creature at end of combat. Activate only before the end of combat step."', () => {
  const defs = [CLAN, BEAR, ELK];
  /** p1 attacks p2 with the Bear; p1 activates the Clan on it in the declare attackers step when `use`. Returns what was seen on the way to turn 2. */
  const life = (s: GameState): number => s.players.find((x) => x.id === 'p2')!.life;
  const turn = (island: boolean, use: boolean): { s: GameState; offered: Record<string, boolean>; damageAt: string[]; lost: number } => {
    let s = mpScenario({ players: 3, defs, cards: ['Island'], zones: { p1: { battlefield: ['Test Clan', 'Test Bear', ...(island ? ['Island'] : ['Plains'])] }, p2: { battlefield: ['Test Elk'] } } });
    const clan = on(s, 'Test Clan', 'p1')[0]!;
    const bear = on(s, 'Test Bear', 'p1')[0]!;
    const start = life(s);
    const offered: Record<string, boolean> = {};
    const damageAt: string[] = [];
    let used = false;
    for (let guard = 0; guard < 400; guard++) {
      const p = s.pending;
      if (!p || s.turn.number > 1) break;
      if ((s.objects[bear]?.damage ?? 0) > 0 && s.objects[bear]!.zone === 'battlefield') damageAt.push(s.turn.step);
      if (p.kind === 'priority' && p.player === 'p1' && s.zones.stack.length === 0) {
        const a = legalActions(s, 'p1').find((x) => x.kind === 'activate' && x.object === clan);
        offered[s.turn.step] = a !== undefined;
        if (a !== undefined && use && !used && s.turn.step === 'declareAttackers') { used = true; s = act(s, a.action); continue; }
      }
      if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bear }] as never });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: bear, defender: 'p2' }] });
      else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
      else s = pass(s);
    }
    expect(s.turn.number).toBe(2);
    return { s, offered, damageAt, lost: start - life(s) };
  };
  it('is automated', () => expect(full(CLAN)).toBe(true));
  it('activated on an attacking creature: it deals its combat damage first, then is dealt 2 damage at end of combat', () => {
    const { s, damageAt, lost } = turn(true, true);
    expect(lost).toBe(2); // the Bear's combat damage was dealt before the delayed damage
    expect(on(s, 'Test Bear', 'p1')).toHaveLength(0); // 2 damage destroyed the 2/2
    expect(damageAt.every((st) => st === 'endCombat')).toBe(true);
  });
  it('before combat no creature is attacking and after the combat damage step it is too late (the negative cases): not offered', () => {
    const { s, offered } = turn(true, false);
    expect(offered['main1']).toBe(false); // no legal target yet
    expect(offered['declareAttackers']).toBe(true);
    expect(offered['endCombat'] ?? false).toBe(false);
    expect(offered['main2'] ?? false).toBe(false);
    expect(on(s, 'Test Bear', 'p1')).toHaveLength(1);
  });
  it('the attacking creature\'s controller controls no Island (the negative case): no legal target, not offered', () => {
    const { offered } = turn(false, false);
    expect(offered['declareAttackers']).toBe(false);
  });
});

// ---- Glyph of Life ----------------------------------------------------------------------------------------------------------------------------------------------

const GLYPH = card('Test Glyph', 'Instant', 'Choose target Wall creature. Whenever that creature is dealt damage by an attacking creature this turn, you gain that much life.');
const RAMPART = card('Test Rampart', 'Creature — Wall', 'Defender', { pt: ['0', '6'], keywords: ['Defender'] });

describe('CR 603.7c, 120.3, 506.4: "Choose target Wall creature. Whenever that creature is dealt damage by an attacking creature this turn, you gain that much life."', () => {
  const defs = [GLYPH, RAMPART, ELK, BEAR];
  const lifeOf = (s: GameState, who: PlayerId): number => s.players.find((x) => x.id === who)!.life;
  /** p1 attacks p2 with the Elk and casts the Glyph on p2's Wall in the declare attackers step; p2 blocks with the Wall or not. Returns the life p1 gained by the end of the turn. */
  const turn = (block: boolean): { gained: number; s: GameState } => {
    let s = mpScenario({ players: 3, defs, zones: { p1: { hand: ['Test Glyph'], battlefield: ['Test Elk'] }, p2: { battlefield: ['Test Rampart'] } } });
    const elk = on(s, 'Test Elk', 'p1')[0]!;
    const wall = on(s, 'Test Rampart', 'p2')[0]!;
    const start = lifeOf(s, 'p1');
    let cast = false;
    for (let guard = 0; guard < 400; guard++) {
      const p = s.pending;
      if (!p || s.turn.number > 1) break;
      if (p.kind === 'priority' && p.player === 'p1' && s.zones.stack.length === 0 && s.turn.step === 'declareAttackers' && !cast) {
        cast = true;
        s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Glyph', 'hand', 'p1') });
        continue;
      }
      if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: wall }] as never });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: elk, defender: 'p2' }] });
      else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: block && p.player === 'p2' ? [{ blocker: wall, attacker: elk }] : [] });
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
      else s = pass(s);
    }
    expect(cast).toBe(true);
    expect(s.turn.number).toBe(2);
    return { gained: lifeOf(s, 'p1') - start, s };
  };
  it('is automated', () => expect(full(GLYPH)).toBe(true));
  it('the Wall blocks and is dealt 3 damage by the attacking creature: you gain 3 life', () => {
    expect(turn(true).gained).toBe(3);
  });
  it('the Wall is dealt no damage (it did not block, the negative case): no life', () => {
    expect(turn(false).gained).toBe(0);
  });
  it('only a Wall can be chosen (the negative case)', () => {
    const s0 = mpScenario({ players: 3, defs, zones: { p1: { hand: ['Test Glyph'], battlefield: ['Test Elk'] }, p2: { battlefield: ['Test Bear'] } } });
    expect(legalActions(s0, 'p1').some((x) => x.kind === 'cast' && x.object === find(s0, 'Test Glyph', 'hand', 'p1'))).toBe(false);
  });
});

// ---- Acidic Dagger ----------------------------------------------------------------------------------------------------------------------------------------------

const DAGGER = card('Test Dagger', 'Artifact', '{4}, {T}: Whenever target creature deals combat damage to a non-Wall creature this turn, destroy that non-Wall creature. When the targeted creature leaves the battlefield this turn, sacrifice ~. Activate only before blockers are declared.');

describe('CR 603.7c, 510.2, 602.5b: "{4}, {T}: Whenever target creature deals combat damage to a non-Wall creature this turn, destroy that non-Wall creature. When the targeted creature leaves the battlefield this turn, sacrifice ~. Activate only before blockers are declared."', () => {
  const defs = [DAGGER, ELK, GIANT, RAMPART];
  /** p1 activates the Dagger on its Elk in the first main phase, attacks p2 with it, and p2 blocks with `blocker`. */
  const turn = (blocker: string): { s: GameState; offered: Record<string, boolean> } => {
    let s = mpScenario({ players: 3, defs, zones: { p1: { battlefield: ['Test Dagger', 'Test Elk', 'Plains', 'Plains', 'Plains', 'Plains'] }, p2: { battlefield: [blocker] } } });
    const dagger = on(s, 'Test Dagger', 'p1')[0]!;
    const elk = on(s, 'Test Elk', 'p1')[0]!;
    const wall = on(s, blocker, 'p2')[0]!;
    const offered: Record<string, boolean> = {};
    let used = false;
    for (let guard = 0; guard < 400; guard++) {
      const p = s.pending;
      if (!p || s.turn.number > 1) break;
      if (p.kind === 'priority' && p.player === 'p1' && s.zones.stack.length === 0) {
        const a = legalActions(s, 'p1').find((x) => x.kind === 'activate' && x.object === dagger);
        if (!used) offered[s.turn.step] = a !== undefined;
        if (a !== undefined && !used && s.turn.step === 'main1') { used = true; s = act(s, a.action); continue; }
      }
      if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: elk }] as never });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: elk, defender: 'p2' }] });
      else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: p.player === 'p2' ? [{ blocker: wall, attacker: elk }] : [] });
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
      else s = pass(s);
    }
    expect(used).toBe(true);
    expect(s.turn.number).toBe(2);
    return { s, offered };
  };
  it('is automated', () => expect(full(DAGGER)).toBe(true));
  it('the creature deals combat damage to a non-Wall creature: THAT creature is destroyed; the targeted creature dies in the same combat, so the Dagger is sacrificed', () => {
    const { s } = turn('Test Giant');
    expect(on(s, 'Test Giant', 'p2')).toHaveLength(0); // 3 damage would not destroy a 7/7: the Dagger's trigger did
    expect(on(s, 'Test Elk', 'p1')).toHaveLength(0); // the 7/7 dealt it lethal damage
    expect(on(s, 'Test Dagger', 'p1')).toHaveLength(0);
  });
  it('the creature deals combat damage to a Wall (the negative case): nothing is destroyed and the Dagger stays', () => {
    const { s } = turn('Test Rampart');
    expect(on(s, 'Test Rampart', 'p2')).toHaveLength(1);
    expect(on(s, 'Test Elk', 'p1')).toHaveLength(1);
    expect(on(s, 'Test Dagger', 'p1')).toHaveLength(1);
  });
  it('once blockers are declared it cannot be activated (the negative case)', () => {
    let s = mpScenario({ players: 3, defs, zones: { p1: { battlefield: ['Test Dagger', 'Test Elk', 'Plains', 'Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Test Rampart'] } } });
    const dagger = on(s, 'Test Dagger', 'p1')[0]!;
    const elk = on(s, 'Test Elk', 'p1')[0]!;
    const seen: Record<string, boolean> = {};
    for (let guard = 0; guard < 400; guard++) {
      const p = s.pending;
      if (!p || s.turn.number > 1) break;
      if (p.kind === 'priority' && p.player === 'p1' && s.zones.stack.length === 0) seen[s.turn.step] = legalActions(s, 'p1').some((x) => x.kind === 'activate' && x.object === dagger);
      if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: elk, defender: 'p2' }] });
      else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
      else s = pass(s);
    }
    expect(seen['main1']).toBe(true);
    expect(seen['declareAttackers']).toBe(true);
    expect(seen['declareBlockers'] ?? false).toBe(false);
    expect(seen['main2'] ?? false).toBe(false);
  });
  it('in a second combat phase of the turn it cannot be activated: only before the FIRST declare blockers step (ruling)', () => {
    const AGAIN = card('Test Again', 'Sorcery', 'After this main phase, there is an additional combat phase followed by an additional main phase.');
    let s = mpScenario({ players: 3, defs: [...defs, AGAIN], zones: { p1: { hand: ['Test Again'], battlefield: ['Test Dagger', 'Test Elk', 'Plains', 'Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Test Rampart'] } } });
    const dagger = on(s, 'Test Dagger', 'p1')[0]!;
    const elk = on(s, 'Test Elk', 'p1')[0]!;
    const first: Record<string, boolean> = {};
    const second: Record<string, boolean> = {};
    let cast = false;
    let declared = 0;
    let blocked = false;
    let combats = 0;
    for (let guard = 0; guard < 600; guard++) {
      const p = s.pending;
      if (!p || s.turn.number > 1) break;
      if (s.turn.step === 'declareBlockers') blocked = true;
      combats = Math.max(combats, s.turn.combats ?? 0);
      if (p.kind === 'priority' && p.player === 'p1' && s.zones.stack.length === 0) {
        (blocked ? second : first)[s.turn.step] = legalActions(s, 'p1').some((x) => x.kind === 'activate' && x.object === dagger);
        if (!cast && s.turn.step === 'main1') { cast = true; s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Again', 'hand', 'p1') }); continue; }
      }
      if (p.kind === 'declareAttackers') { declared++; s = answer(s, { kind: 'declareAttackers', attacks: declared === 1 ? [{ attacker: elk, defender: 'p2' }] : [] }); }
      else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
      else s = pass(s);
    }
    expect(cast).toBe(true);
    expect(combats).toBe(2); // a second combat phase happened
    expect(first['main1']).toBe(true);
    expect(first['beginCombat']).toBe(true);
    expect(second['beginCombat']).toBe(false);
  });
});
