/**
 * edh-n-3 (Commander group E, part 3, 2026-11-11): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the cards' wordings, design 6.10), in four-player games. CR cites from memory, unverified. Scryfall rulings quoted at each group.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { getChars } from '../../../src/rules/characteristics';
import { landwalkApplies } from '../../../src/keywords/hooks/landwalk';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

interface Script { objects?: ((options: ObjectId[], s: GameState) => ObjectId[])[]; targets?: ObjectId[][]; yes?: boolean[]; divisions?: number[][]; players?: PlayerId[][]; numbers?: number[] }
function drive(s0: GameState, script: Script): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseObjects') { const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: pick ? pick(p.options, s) : p.options.slice(0, p.min) }); }
    else if (p.kind === 'chooseTargets') { const pl = script.players?.shift(); s = answer(s, { kind: 'chooseTargets', targets: (pl ? pl.map((id) => ({ kind: 'player', id })) : (script.targets?.shift() ?? []).map((id) => ({ kind: 'object', id }))) as never }); }
    else if (p.kind === 'chooseDivision') s = answer(s, { kind: 'chooseDivision', amounts: script.divisions?.shift() ?? p.targets.map((_t, i) => (i === 0 ? p.total - (p.targets.length - 1) : 1)) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: script.numbers?.shift() ?? p.min });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
const settle = (s0: GameState, script: Script = {}): GameState => { let s = drive(s0, script); for (let guard = 0; s.zones.stack.length > 0 && guard < 80; guard++) s = drive(pass(s), script); return s; };
/** Everyone passes until the top object of the stack has resolved (one object fewer on the stack). */
const settleTop = (s0: GameState, script: Script = {}): GameState => { const n = s0.zones.stack.length; let s = s0; for (let guard = 0; s.zones.stack.length >= n && guard < 40; guard++) s = drive(pass(s), script); return s; };
function castFree(s0: GameState, name: string, script: Script = {}, who: PlayerId = 'p1'): GameState {
  return settle(act(s0, { type: 'cast', player: who, card: find(s0, name, 'hand', who) }), script);
}
const mine = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const onBf = (s: GameState, id: ObjectId): boolean => s.zones.battlefield.includes(id);
const dmg = (s: GameState, id: ObjectId): number => s.objects[id]!.damage;
const powerOf = (s: GameState, id: ObjectId): number => Number(getChars(s, id).power);
void powerOf; void mine;

// ---- Barbarian Guides -------------------------------------------------------------------------------------------------------------------------------------------
// CR 702.14a (landwalk), 702.14c (can't be blocked while the defending player controls a land of that type), 205.4g/supertype snow, 607.2d (the chosen type).
const GUIDE = card('Test Guide', 'Creature — Human Barbarian', '{0}: Choose a land type. Target creature you control gains snow landwalk of the chosen type until end of turn. Return that creature to its owner\'s hand at the beginning of the next end step.', { pt: ['2', '2'] });
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });

describe('CR 702.14a, 607.2d: "Choose a land type. Target creature you control gains snow landwalk of the chosen type until end of turn. Return that creature to its owner\'s hand at the beginning of the next end step."', () => {
  const walks = (s: GameState, id: ObjectId): string[] => getChars(s, id).keywords.filter((k) => k.keyword === 'landwalk').map((k) => k.quality ?? '');
  it('is automated', () => { expect(full(GUIDE)).toBe(true); });
  it('snow landwalk of a land type needs a SNOW land of that type (CR 702.14c): a plain Swamp does not make the creature unblockable (the negative case)', () => {
    const s0 = mpScenario({ players: 4, cards: ['Swamp'], defs: [BEAR], zones: { p2: { battlefield: ['Swamp'] } } });
    expect(landwalkApplies(s0, 'p2', 'swamp')).toBe(true);
    expect(landwalkApplies(s0, 'p2', 'snow swamp')).toBe(false);
  });
  it('the creature gains snow landwalk of the type chosen (the words "snow swamp"), not plain swampwalk, until end of turn', () => {
    const s0 = mpScenario({ players: 4, defs: [GUIDE, BEAR], zones: { p1: { battlefield: ['Test Guide', 'Test Bear'] } } });
    const [guide, bear] = [find(s0, 'Test Guide', 'battlefield'), find(s0, 'Test Bear', 'battlefield')];
    let s = act(s0, { type: 'activate', player: 'p1', source: guide, ability: 'p:0:0' } as never);
    for (let guard = 0; guard < 40 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const p = s.pending!;
      s = p.kind === 'priority' ? pass(s) : p.kind === 'chooseName' ? answer(s, { kind: 'chooseName', name: 'Swamp' } as never) : p.kind === 'chooseTargets' ? answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bear }] } as never) : drive(s, {});
    }
    expect(walks(s, bear)).toEqual(['snow swamp']);
    expect(walks(s, guide)).toEqual([]);
    for (let guard = 0; guard < 400 && s.turn.number === 1; guard++) s = s.pending?.kind === 'priority' ? pass(s) : drive(s, {});
    expect(s.zones.battlefield.includes(bear)).toBe(false); // returned to its owner's hand at the next end step
    expect(find(s, 'Test Bear', 'hand', 'p1')).toBeDefined();
  });
});

// ---- Grenzo's Rebuttal ------------------------------------------------------------------------------------------------------------------------------------------
// Rulings (2014-05-29): "The choices are made in turn order starting with you. However, all chosen permanents are destroyed simultaneously."; "None of the chosen permanents are
// targeted."; "If a permanent has more than one of the listed types, it can be chosen for any of them ... you could choose it as the creature, the artifact, or both."; "The player on
// your right can choose the Ogre that Grenzo's Rebuttal creates."
const REB = card('Test Rebuttal', 'Sorcery', 'Create a 4/4 red Ogre creature token. Starting with you, each player chooses an artifact, a creature, and a land from among the permanents controlled by the player to their left. Destroy each permanent chosen this way.');
const REB_BAD = card('Test Rebuttal Right', 'Sorcery', 'Starting with you, each player chooses an artifact, a creature, and a land from among the permanents controlled by the player to their right. Destroy each permanent chosen this way.');
const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '', { pt: ['3', '3'] });
const WOLF = card('Test Wolf', 'Creature — Wolf', '', { pt: ['2', '2'] });
const RING = card('Test Ring', 'Artifact', '');
const FIELD = card('Test Field', 'Land', '');

describe('CR 101.4, 608.2d, 205.2a: "Starting with you, each player chooses an artifact, a creature, and a land from among the permanents controlled by the player to their left. Destroy each permanent chosen this way."', () => {
  const defs = [REB, REB_BAD, GOLEM, WOLF, RING, FIELD];
  it('is automated; "to their right" is another reading and stays manual (the negative case)', () => { expect(full(REB)).toBe(true); expect(full(REB_BAD)).toBe(false); });
  it('each player destroys one artifact, one creature and one land of the player on their left; a permanent of two types may be both (ruling); the rest stay', () => {
    const s0 = mpScenario({ players: 4, defs, zones: {
      p1: { hand: ['Test Rebuttal'], battlefield: ['Test Wolf', 'Test Field'] },
      p2: { battlefield: ['Test Golem', 'Test Wolf', 'Test Field', 'Test Field'] },
      p3: { battlefield: ['Test Ring', 'Test Wolf', 'Test Field'] },
      p4: { battlefield: ['Test Ring', 'Test Ring'] },
    } });
    const before = (n: string, who: PlayerId): ObjectId[] => mine(s0, n, who);
    const answers: ObjectId[][] = [];
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Rebuttal', 'hand', 'p1') });
    const seen: { player: string; options: ObjectId[] }[] = [];
    for (let guard = 0; guard < 60 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const p = s.pending!;
      if (p.kind === 'chooseObjects') { seen.push({ player: p.player, options: p.options as ObjectId[] }); const pick = p.options.slice(0, p.min) as ObjectId[]; answers.push(pick); s = answer(s, { kind: 'chooseObjects', ids: pick } as never); }
      else s = p.kind === 'priority' ? pass(s) : p.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true } as never) : drive(s, {});
    }
    // p1 chooses among p2's permanents (the golem is an artifact AND a creature: it is the only artifact, so no question; a creature is chosen between golem and wolf; a land between the two fields)
    expect(seen[0]!.player).toBe('p1');
    expect(seen[0]!.options.every((id) => s0.objects[id]?.controller === 'p2' || s.objects[id]?.controller === 'p2')).toBe(true);
    // all of p2's choosers' picks were destroyed at once: the golem (artifact, and creature when picked), one land of p2
    const golem = before('Test Golem', 'p2')[0]!;
    expect(onBf(s, golem)).toBe(false);
    expect(mine(s, 'Test Field', 'p2')).toHaveLength(1);
    // p2 chose among p3's permanents: the ring (the only artifact), a creature (the wolf), the field
    expect(mine(s, 'Test Ring', 'p3')).toHaveLength(0);
    expect(mine(s, 'Test Wolf', 'p3')).toHaveLength(0);
    expect(mine(s, 'Test Field', 'p3')).toHaveLength(0);
    // p4 chose among p1's: the Ogre token is a creature (the player on your right can choose the Ogre), the field is the land; p1 has no artifact
    expect(mine(s, 'Test Field', 'p1')).toHaveLength(0);
    // p3 chose among p4's permanents: only artifacts there: one ring destroyed, one stays (no creature or land to choose)
    expect(mine(s, 'Test Ring', 'p4')).toHaveLength(1);
    void answers;
  });
});

describe('CR 608.2d, 205.2a, 101.4 (rulings 2014-05-29): the artifact creature and the Ogre', () => {
  const defs = [REB, GOLEM, WOLF, RING, FIELD];
  const play = (pick: (who: PlayerId, options: ObjectId[], s: GameState) => ObjectId): GameState => {
    const s0 = mpScenario({ players: 4, defs, zones: {
      p1: { hand: ['Test Rebuttal'], battlefield: ['Test Wolf', 'Test Field'] },
      p2: { battlefield: ['Test Golem', 'Test Wolf', 'Test Field'] },
    } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Rebuttal', 'hand', 'p1') });
    for (let guard = 0; guard < 60 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const p = s.pending!;
      if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [pick(p.player as PlayerId, p.options as ObjectId[], s)] } as never);
      else s = p.kind === 'priority' ? pass(s) : p.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true } as never) : drive(s, {});
    }
    return s;
  };
  it('p1 may choose the artifact creature as the creature too: the Wolf of the same player is then left alone', () => {
    const s = play((_w, options, st) => options.find((id) => st.defs[st.objects[id]!.defId]?.name === 'Test Golem') ?? options[0]!);
    expect(mine(s, 'Test Golem', 'p2')).toHaveLength(0);
    expect(mine(s, 'Test Wolf', 'p2')).toHaveLength(1);
  });
  it('p1 may choose the Wolf as the creature: the Golem (the only artifact) and the Wolf are both destroyed', () => {
    const s = play((_w, options, st) => options.find((id) => st.defs[st.objects[id]!.defId]?.name === 'Test Wolf') ?? options[0]!);
    expect(mine(s, 'Test Golem', 'p2')).toHaveLength(0);
    expect(mine(s, 'Test Wolf', 'p2')).toHaveLength(0);
  });
  it('p4 chooses among the permanents of p1, and the Ogre token (created first) is one of them (ruling: the player on your right can choose it)', () => {
    let sawOgre = false;
    const s = play((who, options, st) => {
      const ogre = options.find((id) => st.objects[id]?.kind === 'token');
      if (who === 'p4' && ogre !== undefined) { sawOgre = true; return ogre; }
      return options[0]!;
    });
    expect(sawOgre).toBe(true);
    expect(mine(s, 'Test Wolf', 'p1')).toHaveLength(1);
  });
});
