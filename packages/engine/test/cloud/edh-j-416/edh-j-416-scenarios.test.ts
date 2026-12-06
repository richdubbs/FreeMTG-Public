/**
 * edh-j-416 (Commander replacement worker, round 416; code edhj416): played through the engine with synthetic cards compiled by the game's default compiler (invented names, the
 * cards' wordings, design 6.10). CR cites written from memory: unverified.
 *
 *   CR 701.26a, 608.2d, 603.12   "When ~ enters, for each opponent, tap up to one untapped creature you control. When you do, gain control of target creature that player controls with power
 *                                less than or equal to the tapped creature's power for as long as you control ~." (Nihiloor): one choice and one reflexive trigger for each opponent
 *   CR 508.1, 603.2, 108.3       "Whenever you attack with a creature an opponent owns, you gain 2 life and that player loses 2 life." (Nihiloor): the owner of the attacker loses the life
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario, passUntil } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, o: { cost?: string; pt?: [string, string] } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}),
  } as unknown as OracleCard);
}
const NIH_TEXT = 'When Test Horror enters, for each opponent, tap up to one untapped creature you control. When you do, gain control of target creature that player controls with power less than or equal to the tapped creature\'s power for as long as you control Test Horror.\nWhenever you attack with a creature an opponent owns, you gain 2 life and that player loses 2 life.';
const HORROR = card('Test Horror', 'Legendary Creature — Horror', NIH_TEXT, { pt: ['3', '3'] });
const ALL = [HORROR,
  card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] }), card('Test Giant', 'Creature — Giant', '', { pt: ['5', '5'] }),
  card('Test Rat', 'Creature — Rat', '', { pt: ['1', '1'] }), card('Test Ogre', 'Creature — Ogre', '', { pt: ['4', '4'] }),
  card('Test Mouse', 'Creature — Mouse', '', { pt: ['1', '1'] }), card('Test Troll', 'Creature — Troll', '', { pt: ['6', '6'] }),
  card('Test Pair', 'Creature — Rat', '', { pt: ['2', '2'] }), card('Test Smite', 'Instant', 'Destroy target creature.'),
];
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const ctl = (s: GameState, name: string): PlayerId | undefined => { const id = findAll(s, name, 'battlefield')[0]; return id === undefined ? undefined : (s.objects[id] as { controller: PlayerId }).controller; };
const tapped = (s: GameState, name: string): boolean => (s.objects[findAll(s, name, 'battlefield')[0]!] as { tapped: boolean }).tapped;

type Pend = { kind: string; player: PlayerId; prompt?: string; objects?: ObjectId[]; items?: { id: string }[]; candidates?: ObjectId[]; ids?: ObjectId[] };
/** Drive decisions: `taps[player-order]` names the creature to tap per chooseObjects (null: none), `grab` is the name of the creature each trigger targets. */
function drive(s0: GameState, o: { tap: (string | null)[]; grab: (string | null)[] }): GameState {
  let s = s0;
  let ti = 0;
  let gi = 0;
  for (let g = 0; g < 80 && !s.result; g++) {
    const d = s.pending as Pend | undefined;
    if (!d) break;
    if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); continue; }
    let a: DecisionAnswer;
    if (d.kind === 'chooseObjects') {
      const want = o.tap[ti++] ?? null;
      const pool = ((d as unknown as { options: ObjectId[] }).options ?? []) as ObjectId[];
      const pick = want === null ? undefined : pool.find((id) => nameOf(s, id) === want);
      if (want !== null && pick === undefined) throw new Error(`no ${want} among ${pool.map((id) => nameOf(s, id))}`);
      a = { kind: 'chooseObjects', ids: pick === undefined ? [] : [pick] } as DecisionAnswer;
    } else if (d.kind === 'chooseTargets') {
      const want = o.grab[gi++] ?? null;
      const pool = (d.objects ?? []) as ObjectId[];
      const pick = want === null ? undefined : pool.find((id) => nameOf(s, id) === want);
      if (want !== null && pick === undefined) throw new Error(`no target ${want} among ${pool.map((id) => nameOf(s, id))}`);
      a = { kind: 'chooseTargets', targets: pick === undefined ? [] : [{ kind: 'object', id: pick }] } as DecisionAnswer;
    } else if (d.kind === 'order') a = { kind: 'order', ids: (d.items ?? []).map((i) => i.id) } as DecisionAnswer;
    else if (d.kind === 'payCost') a = { kind: 'payCost', auto: true };
    else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
    s = answer(s, a);
  }
  return s;
}
const base = (): GameState => mpScenario({
  players: 3, defs: ALL,
  zones: {
    p1: { hand: ['Test Horror', 'Test Smite'], battlefield: ['Test Bear', 'Test Giant'] },
    p2: { battlefield: ['Test Rat', 'Test Ogre', 'Test Pair'] },
    p3: { battlefield: ['Test Mouse', 'Test Troll'] },
  },
});


const enter = (taps: (string | null)[], grabs: (string | null)[]): GameState => {
  let s = base();
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Horror', 'hand', 'p1') });
  return drive(s, { tap: taps, grab: grabs });
};

describe('Nihiloor: "When ~ enters, for each opponent, tap up to one untapped creature you control. When you do, gain control of target creature that player controls with power less than or equal to the tapped creature\'s power for as long as you control ~." (CR 701.26a, 603.12, 608.2d)', () => {
  it('is automated, with one reflexive trigger inside the loop over the opponents', () => {
    expect(full(HORROR)).toBe(true);
    const json = JSON.stringify(HORROR.faces[0]!.abilities[0]);
    expect(json).toContain('"op":"forEach"');
    expect(json.indexOf('"op":"reflexive"')).toBeGreaterThan(json.indexOf('"op":"forEach"'));
  });
  it('taps one creature for each opponent and takes one creature of that opponent with power at most the tapped creature\'s (ruling 2021-07-23)', () => {
    const s = enter(['Test Giant', 'Test Bear'], ['Test Ogre', 'Test Mouse']);
    expect(tapped(s, 'Test Giant')).toBe(true);
    expect(tapped(s, 'Test Bear')).toBe(true);
    expect(ctl(s, 'Test Ogre')).toBe('p1'); // 4 <= 5, taken from the first opponent
    expect(ctl(s, 'Test Mouse')).toBe('p1'); // 1 <= 2, taken from the second
    expect(ctl(s, 'Test Troll')).toBe('p3'); // 6 > 2: never a legal target for the Bear's trigger
    expect(ctl(s, 'Test Rat')).toBe('p2');
  });
  it('each trigger offers only its own opponent\'s creatures with power at most the tapped creature\'s: the Bear (2) for p2 offers the Rat and Pair, not the Ogre (4); the Giant (5) for p3 offers the Mouse only, not the Troll (6)', () => {
    let s = base();
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Horror', 'hand', 'p1') });
    const seen: string[][] = [];
    const taps = ['Test Bear', 'Test Giant'];
    for (let g = 0; g < 80; g++) {
      const d = s.pending as Pend | undefined;
      if (!d || (d.kind === 'priority' && s.zones.stack.length === 0)) break;
      if (d.kind === 'priority') { s = pass(s); continue; }
      if (d.kind === 'chooseObjects') { const opts = (d as unknown as { options: ObjectId[] }).options; s = answer(s, { kind: 'chooseObjects', ids: [opts.find((id) => nameOf(s, id) === taps.shift())!] } as DecisionAnswer); continue; }
      if (d.kind === 'chooseTargets') { seen.push((d.objects ?? []).map((id) => nameOf(s, id)).sort()); s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: d.objects![0]! }] } as DecisionAnswer); continue; }
      if (d.kind === 'order') { s = answer(s, { kind: 'order', ids: (d.items ?? []).map((i) => i.id) } as DecisionAnswer); continue; }
      throw new Error(`unexpected ${d.kind}`);
    }
    expect(seen).toHaveLength(2);
    expect(seen).toContainEqual(['Test Pair', 'Test Rat']);
    expect(seen).toContainEqual(['Test Mouse']); // the Troll (6) is above the Giant (5)
  });
  it('choosing no creature for an opponent gives no trigger for that opponent (the tap "up to one" did nothing, "when you do" waits for it)', () => {
    const s = enter(['Test Giant', null], ['Test Ogre']);
    expect(ctl(s, 'Test Ogre')).toBe('p1');
    expect(ctl(s, 'Test Mouse')).toBe('p3');
    expect(ctl(s, 'Test Troll')).toBe('p3');
    expect(tapped(s, 'Test Bear')).toBe(false);
  });
  it('choosing no creature at all takes nothing', () => {
    const s = enter([null, null], []);
    for (const n of ['Test Rat', 'Test Ogre', 'Test Pair']) expect(ctl(s, n)).toBe('p2');
    for (const n of ['Test Mouse', 'Test Troll']) expect(ctl(s, n)).toBe('p3');
  });
  it('power equal to the tapped creature\'s is allowed (less than OR EQUAL): the Bear (2) takes the 2/2 Pair', () => {
    const s = enter(['Test Bear', null], ['Test Pair']);
    expect(ctl(s, 'Test Pair')).toBe('p1');
    expect(ctl(s, 'Test Ogre')).toBe('p2');
  });
  it('control lasts for as long as you control ~: when Test Horror dies, the creatures go back (CR 611.2b, ruling 2021-07-23)', () => {
    let s = enter(['Test Giant', 'Test Bear'], ['Test Ogre', 'Test Mouse']);
    expect(ctl(s, 'Test Ogre')).toBe('p1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Smite', 'hand', 'p1') });
    const d = s.pending as Pend;
    expect(d.kind).toBe('chooseTargets');
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: findAll(s, 'Test Horror', 'battlefield')[0]! }] } as DecisionAnswer);
    s = drive(s, { tap: [], grab: [] });
    expect(findAll(s, 'Test Horror', 'battlefield')).toHaveLength(0);
    expect(ctl(s, 'Test Ogre')).toBe('p2');
    expect(ctl(s, 'Test Mouse')).toBe('p3');
  });
});

describe('Nihiloor: "Whenever you attack with a creature an opponent owns, you gain 2 life and that player loses 2 life." (CR 508.1, 603.2, 108.3)', () => {
  /** A game where p1 controls p2's Ogre (owned by p2) and p3's Troll, ready to attack. */
  function stolen(): GameState {
    let s = mpScenario({
      players: 3, defs: ALL,
      zones: { p1: { battlefield: ['Test Horror', 'Test Bear', 'Test Ogre', 'Test Troll'] }, p2: { battlefield: ['Test Rat'] }, p3: { battlefield: ['Test Mouse'] } },
      setup: (x) => {
        for (const [n, owner] of [['Test Ogre', 'p2'], ['Test Troll', 'p3']] as const) {
          const id = x.zones.battlefield.find((o) => x.defs[x.objects[o]!.defId]!.name === n)!;
          x.objects[id] = { ...x.objects[id]!, owner, controller: 'p1', controlledSinceTurn: 0 } as typeof x.objects[string];
        }
        for (const n of ['Test Horror', 'Test Bear']) {
          const id = x.zones.battlefield.find((o) => x.defs[x.objects[o]!.defId]!.name === n)!;
          x.objects[id] = { ...x.objects[id]!, controlledSinceTurn: 0 } as typeof x.objects[string];
        }
      },
    });
    s = passUntil(s, (x) => x.pending?.kind === 'declareAttackers', 'the attack');
    return s;
  }
  const attack = (s: GameState, names: string[], defender: PlayerId): GameState => {
    const atk = names.map((n) => ({ attacker: findAll(s, n, 'battlefield')[0]!, defender }));
    s = answer(s, { kind: 'declareAttackers', attacks: atk } as DecisionAnswer);
    for (let g = 0; g < 20 && s.pending?.kind !== undefined && s.pending.kind !== 'declareBlockers'; g++) {
      if (s.pending.kind === 'priority') s = pass(s); else s = answer(s, { kind: 'order', ids: ((s.pending as Pend).items ?? []).map((i) => i.id) } as DecisionAnswer);
    }
    return s;
  };
  it('is automated', () => expect(full(HORROR)).toBe(true));
  it('attacking with a creature p2 owns: you gain 2 life and p2 (its owner, not the player attacked) loses 2 life', () => {
    let s = stolen();
    const [l1, l2, l3] = [life(s, 'p1'), life(s, 'p2'), life(s, 'p3')];
    s = attack(s, ['Test Ogre'], 'p3');
    expect(life(s, 'p1')).toBe(l1 + 2);
    expect(life(s, 'p2')).toBe(l2 - 2);
    expect(life(s, 'p3')).toBe(l3);
  });
  it('one trigger for each such creature: attacking with p2\'s Ogre and p3\'s Troll drains each owner', () => {
    let s = stolen();
    const [l1, l2, l3] = [life(s, 'p1'), life(s, 'p2'), life(s, 'p3')];
    s = attack(s, ['Test Ogre', 'Test Troll'], 'p2');
    expect(life(s, 'p1')).toBe(l1 + 4);
    expect(life(s, 'p2')).toBe(l2 - 2);
    expect(life(s, 'p3')).toBe(l3 - 2);
  });
  it('attacking with a creature you own does nothing', () => {
    let s = stolen();
    const [l1, l2, l3] = [life(s, 'p1'), life(s, 'p2'), life(s, 'p3')];
    s = attack(s, ['Test Bear'], 'p2');
    expect([life(s, 'p1'), life(s, 'p2'), life(s, 'p3')]).toEqual([l1, l2, l3]);
  });
});

describe('Nihiloor: the tapped creature leaves before the reflexive trigger resolves (ruling 2021-07-23, CR 608.2h)', () => {
  it('its last existence on the battlefield decides whether the target is legal: the Giant (5) destroyed in response still lets the trigger take the Ogre (4)', () => {
    let s = base();
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Horror', 'hand', 'p1') });
    // resolve the creature spell, then the enters trigger (it asks the choices), until the reflexive trigger is on the stack
    const taps: (string | null)[] = ['Test Giant', null];
    const hasTrigger = (): boolean => s.zones.stack.length > 0 && s.pending?.kind === 'priority';
    const trace: string[] = [];
    for (let g = 0; g < 60 && !(hasTrigger() && taps.length === 0 && s.pending?.kind === 'priority'); g++) {
      const d = s.pending as Pend;
      trace.push(`${d.kind}:${s.zones.stack.length}:${taps.length}`);
      if (d.kind === 'priority') { s = pass(s); continue; }
      if (d.kind === 'chooseObjects') { const opts = (d as unknown as { options: ObjectId[] }).options; const w = taps.shift() ?? null; s = answer(s, { kind: 'chooseObjects', ids: w === null ? [] : [opts.find((id) => nameOf(s, id) === w)!] } as DecisionAnswer); continue; }
      if (d.kind === 'chooseTargets') { s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: d.objects!.find((id) => nameOf(s, id) === 'Test Ogre')! }] } as DecisionAnswer); continue; }
      if (d.kind === 'order') { s = answer(s, { kind: 'order', ids: (d.items ?? []).map((i) => i.id) } as DecisionAnswer); continue; }
      throw new Error(`unexpected ${d.kind} ${trace.join(' ')}`);
    }
    expect(s.pending?.kind).toBe('priority');
    expect(s.zones.stack.length).toBeGreaterThan(0);
    // in response, destroy the tapped Giant
    s = act(s, { type: 'cast', player: s.pending!.player, card: find(s, 'Test Smite', 'hand', 'p1') });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: findAll(s, 'Test Giant', 'battlefield')[0]! }] } as DecisionAnswer);
    s = drive(s, { tap: [], grab: [] });
    expect(findAll(s, 'Test Giant', 'battlefield')).toHaveLength(0);
    expect(ctl(s, 'Test Ogre')).toBe('p1');
  });
});
