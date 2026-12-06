/**
 * Steps resolved by hand: the prompt's text and reason, and the adjustments that carry a card's sentence out (CR 608.2, 701.21a, 309.4c, 800.4a).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, legalActions, noAbilityCompiler, viewFor, type GameState } from '../../../src/index';
import { compiledDef } from '../../fixtures';
import { act, answer, castAuto, find, pass, passBoth, scenario } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { target } from '../../m5/cr-examples/helpers';

const LANDS = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'].flatMap((b) => Array(6).fill(b) as string[]);
const DELVER = 'Delver of Secrets // Insectile Aberration';

// a modal double-faced creature: its token copy with exceptions is still made by hand (a transforming one is made by the engine, CR 707.8a)
const PUG = 'Augmenter Pugilist // Echoing Equation';
const echoingAssault = (): { s: GameState; delver: string } => {
  let s = scenario(['Echoing Assault', PUG, 'Plains'], { p1: { battlefield: ['Echoing Assault', { name: PUG, since: 0 }] } });
  const delver = find(s, PUG, 'battlefield');
  for (let i = 0; i < 60 && s.pending?.kind !== 'manualResolve'; i++) {
    const d = s.pending as { kind: string };
    if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: delver, defender: 'p2' }] });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: delver }] });
    else s = pass(s);
  }
  return { s, delver };
};

/** Acererak the Archlich, cast and resolved until the venture's room asks to be resolved by hand (or nothing is left to do). */
const settleAcererak = (st: GameState, dungeon: RegExp): GameState => {
  for (let i = 0; i < 80 && st.pending && st.pending.kind !== 'manualResolve'; i++) {
    const d = st.pending as { kind: string; options?: { id: string; label: string }[] };
    if (d.kind === 'priority') { if (st.zones.stack.length === 0) return st; st = pass(st); }
    else if (d.kind === 'payCost') st = answer(st, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseOption') st = answer(st, { kind: 'chooseOption', ids: [(d.options!.find((o) => dungeon.test(o.label)) ?? d.options![0]!).id] });
    else st = pass(st);
  }
  return st;
};
const castAcererak = (st: GameState, dungeon: RegExp): GameState => settleAcererak(act(st, legalActions(st, 'p1').find((a) => a.label === 'Cast Acererak the Archlich')!.action), dungeon);

describe('the sentence of a step resolved by hand', () => {
  it("Echoing Assault's copy by hand names its sentence", () => {
    const { s } = echoingAssault();
    expect(s.pending).toMatchObject({ kind: 'manualResolve', sourceName: 'Echoing Assault' });
    expect((s.pending as { text: string }).text).toMatch(/tapped and attacking/);
  });
});

describe('a token made by hand', () => {
  it('can enter tapped and attacking the player the card names (CR 508.4)', () => {
    let { s } = echoingAssault();
    s = answer(s, { kind: 'manualResolve', ops: [{ op: 'token', player: 'p1', name: 'Delver of Secrets', typeLine: 'Token Creature — Human Wizard', power: '1', toughness: '1', colors: ['U'], tapped: true, attacking: 'p2' }] });
    const token = s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token')!;
    expect(s.objects[token]!.tapped).toBe(true);
    expect(s.combat!.attackers.find((a) => a.id === token)).toMatchObject({ defender: 'p2' });
  });

  it('outside combat a token told to attack only enters (CR 506.3a, 508.4)', () => {
    let s = scenario(['Lightning Bolt', 'Mountain'], { manual: ['Lightning Bolt'], p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] } });
    s = passBoth(castAuto(s, 'Lightning Bolt'));
    s = answer(s, { kind: 'manualResolve', ops: [{ op: 'token', player: 'p1', name: 'Goblin', typeLine: 'Token Creature — Goblin', power: '1', toughness: '1', attacking: 'p2' }] });
    expect(s.zones.battlefield.some((id) => s.objects[id]!.kind === 'token')).toBe(true);
    expect(s.combat?.attackers ?? []).toEqual([]);
  });

  it('a token told to attack its own controller is refused', () => {
    let s = scenario(['Lightning Bolt', 'Mountain'], { manual: ['Lightning Bolt'], p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] } });
    s = passBoth(castAuto(s, 'Lightning Bolt'));
    const r = applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'manualResolve', ops: [{ op: 'token', player: 'p1', name: 'Goblin', typeLine: 'Token Creature — Goblin', power: '1', toughness: '1', attacking: 'p1' }] } });
    expect(r.error).toBeDefined();
  });
});

describe('the log of a card moved by hand', () => {
  it('names the zones in plain words', () => {
    let s = scenario(['Lightning Bolt', 'Mountain', 'Grizzly Bears'], { manual: ['Lightning Bolt'], p1: { hand: ['Lightning Bolt', 'Grizzly Bears', 'Mountain'], battlefield: ['Mountain'] } });
    s = passBoth(castAuto(s, 'Lightning Bolt'));
    s = answer(s, { kind: 'manualResolve', ops: [{ op: 'move', object: find(s, 'Mountain', 'hand'), to: 'libraryTop' }, { op: 'move', object: find(s, 'Grizzly Bears', 'hand'), to: 'battlefield' }] });
    const bob = viewFor(s, 'p2').log.map((e) => e.text).filter((t) => / by hand\./.test(t));
    const alice = viewFor(s, 'p1').log.map((e) => e.text).filter((t) => / by hand\./.test(t));
    expect(bob.join(' ')).not.toMatch(/libraryTop| to battlefield /);
    expect(bob).toContain("Alice moves a card to the top of Alice's library by hand.");
    expect(alice).toContain("Alice moves Mountain to the top of Alice's library by hand.");
    expect(alice).toContain('Alice moves Grizzly Bears onto the battlefield by hand.');
  });
});

describe('a sacrifice made by hand', () => {
  it('triggers "whenever you sacrifice" (CR 701.21a)', () => {
    let s = scenario(['Lightning Bolt', 'Vito, Fanatic of Aclazotz', 'Ornithopter', 'Grizzly Bears', 'Swamp', 'Mountain'], { manual: ['Lightning Bolt'],
      p1: { hand: ['Lightning Bolt', 'Grizzly Bears'], battlefield: ['Mountain', 'Swamp', 'Ornithopter', 'Grizzly Bears', 'Vito, Fanatic of Aclazotz'] } });
    s = passBoth(castAuto(s, 'Lightning Bolt'));
    expect(s.pending).toMatchObject({ kind: 'manualResolve', sourceName: 'Lightning Bolt' });
    s = answer(s, { kind: 'manualResolve', ops: [
      { op: 'discard', object: find(s, 'Grizzly Bears', 'hand') },
      { op: 'sacrifice', object: find(s, 'Grizzly Bears', 'battlefield') },
      { op: 'sacrifice', object: find(s, 'Ornithopter', 'battlefield') },
      { op: 'sacrifice', object: find(s, 'Swamp', 'battlefield') },
    ] });
    if (s.pending?.kind === 'order') s = answer(s, { kind: 'order', ids: (s.pending as unknown as { items: { id: string }[] }).items.map((x) => x.id) });
    expect(s.zones.stack.length).toBe(3);
    expect(s.objects[s.zones.stack[0]!]!.stack?.sourceName).toMatch(/Vito/);
    expect(s.zones.graveyard.p1!.map((id) => s.objects[id]!.defId)).toEqual(expect.arrayContaining(['Grizzly Bears', 'Ornithopter', 'Swamp']));
  });

  it("another player's permanent is sacrificed by its controller (CR 701.21a: \"each opponent sacrifices a creature\")", () => {
    let s = scenario(['Lightning Bolt', 'Mountain', 'Grizzly Bears'], { manual: ['Lightning Bolt'], p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = passBoth(castAuto(s, 'Lightning Bolt'));
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    const n = s.log.length;
    const t = answer(s, { kind: 'manualResolve', ops: [{ op: 'sacrifice', object: bears }] });
    expect(t.zones.graveyard.p2!.some((id) => t.objects[id]!.defId === 'Grizzly Bears')).toBe(true);
    expect(t.log.slice(n).map((e) => e.text)).toContain('Bob sacrifices Grizzly Bears.');
    const hand = find(s, 'Lightning Bolt', 'stack');
    expect(applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'manualResolve', ops: [{ op: 'sacrifice', object: hand }] } }).error).toBeDefined();
  });

  it('a token can not be an instant or a sorcery on the battlefield (CR 304.4, 307.4)', () => {
    let s = scenario(['Lightning Bolt', 'Mountain'], { manual: ['Lightning Bolt'], p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] } });
    s = passBoth(castAuto(s, 'Lightning Bolt'));
    expect(applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'manualResolve', ops: [{ op: 'token', player: 'p1', name: 'Odd', typeLine: 'Token Instant' }] } }).error).toBeDefined();
  });

  it("a failed cast by hand does not name the hidden card (CR 400.2), and a card in another player's hand can't be cast", () => {
    let s = scenario(['Lightning Bolt', 'Mountain', 'Forest', 'Shock'], { manual: ['Lightning Bolt'], p1: { hand: ['Lightning Bolt', 'Forest'], battlefield: ['Mountain'] }, p2: { hand: ['Shock'] } });
    s = passBoth(castAuto(s, 'Lightning Bolt'));
    const n = s.log.length;
    const t = answer(s, { kind: 'manualResolve', ops: [{ op: 'cast', object: find(s, 'Forest', 'hand') }] });
    expect(viewFor(t, 'p2').log.slice(n).map((e) => e.text).join(' ')).not.toMatch(/casts Forest|cast Forest by hand/);
    const r = applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'manualResolve', ops: [{ op: 'cast', object: find(s, 'Shock', 'hand', 'p2'), free: true }] } });
    expect(r.error).toBeDefined();
  });
});

describe('the tools of the by-hand dungeon rooms', () => {
  it('looking at the top cards of a library shows them to that player only (CR 701.20e), revealing them to everyone (CR 701.20a)', () => {
    let s = scenario(['Lightning Bolt', 'Mountain', 'Serra Angel', 'Plains'], { manual: ['Lightning Bolt'], p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'], library: ['Plains', 'Plains', 'Serra Angel', 'Plains'] } });
    s = passBoth(castAuto(s, 'Lightning Bolt'));
    const lib = [...s.zones.library.p1!];
    const looked = answer(s, { kind: 'manualResolve', ops: [{ op: 'look', player: 'p1', count: 3 }], continue: true });
    expect(lib.slice(0, 3).every((id) => viewFor(looked, 'p1').objects[id]?.defId !== '__hidden__')).toBe(true);
    expect(viewFor(looked, 'p1').objects[lib[3]!]?.defId).toBe('__hidden__');
    expect(lib.slice(0, 3).every((id) => viewFor(looked, 'p2').objects[id]?.defId === '__hidden__')).toBe(true);
    const revealed = answer(s, { kind: 'manualResolve', ops: [{ op: 'look', player: 'p1', count: 3, reveal: true }], continue: true });
    expect(lib.slice(0, 3).every((id) => viewFor(revealed, 'p2').objects[id]?.defId !== '__hidden__')).toBe(true);
  });

  it('a card exiled by hand can be given "you may play it" and then played', () => {
    let s = scenario(['Lightning Bolt', 'Mountain', 'Grizzly Bears', 'Forest'], { manual: ['Lightning Bolt'], p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain', 'Forest', 'Forest'], library: ['Grizzly Bears', 'Forest'] } });
    s = passBoth(castAuto(s, 'Lightning Bolt'));
    s = answer(s, { kind: 'manualResolve', ops: [{ op: 'move', object: s.zones.library.p1![0]!, to: 'exile' }], continue: true });
    const bears = find(s, 'Grizzly Bears', 'exile');
    s = answer(s, { kind: 'manualResolve', ops: [{ op: 'mayPlay', object: bears, player: 'p1', until: 'endOfTurn' }] });
    while (s.zones.stack.length > 0) s = pass(s);
    const cast = legalActions(s, 'p1').find((a) => a.label === 'Cast Grizzly Bears from exile');
    expect(cast).toBeDefined();
  });

  it('a card can be cast without paying its mana cost by hand (CR 118.9)', () => {
    let s = scenario(['Lightning Bolt', 'Mountain', 'Shock'], { manual: ['Lightning Bolt'], p1: { hand: ['Lightning Bolt', 'Shock'], battlefield: ['Mountain'] } });
    s = passBoth(castAuto(s, 'Lightning Bolt'));
    const shock = find(s, 'Shock', 'hand');
    s = answer(s, { kind: 'manualResolve', ops: [{ op: 'cast', object: shock, free: true }] });
    for (let i = 0; i < 10 && s.pending?.kind !== 'priority'; i++) {
      const d = s.pending as { kind: string };
      if (d.kind === 'chooseTargets') s = answer(s, target('p2'));
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else break;
    }
    expect(s.zones.stack.map((id) => s.objects[id]!.defId)).toContain('Shock');
    while (s.zones.stack.length > 0) s = pass(s);
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(18);
  });
});

describe('a by-hand answer and a player who left the game (CR 800.4a)', () => {
  it('can not name that player', () => {
    let s: GameState = mpScenario({ players: 3, cards: ['Island', 'Swamp', 'Mountain', 'Forest'], defs: [compiledDef('Lightning Bolt', noAbilityCompiler)],
      zones: { p1: { hand: ['Lightning Bolt'], battlefield: LANDS } } });
    s = castAuto(s, 'Lightning Bolt');
    for (let i = 0; i < 6 && s.pending?.kind !== 'manualResolve'; i++) s = pass(s);
    s = applyAction(s, { type: 'concede', player: 'p2' }).state;
    expect(s.pending).toMatchObject({ kind: 'manualResolve', player: 'p1' });
    const land = s.zones.battlefield.find((id) => s.objects[id]!.controller === 'p1')!;
    const tryOps = (ops: unknown[]) => applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'manualResolve', ops } as never });
    expect(tryOps([{ op: 'control', object: land, player: 'p2' }]).error).toBeDefined();
    expect(tryOps([{ op: 'damage', target: 'p2', amount: 2 }]).error).toBeDefined();
    expect(tryOps([{ op: 'life', player: 'p2', delta: 5 }]).error).toBeDefined();
    expect(tryOps([{ op: 'draw', player: 'p2', count: 1 }]).error).toBeDefined();
    expect(tryOps([{ op: 'mana', player: 'p2', types: ['R'] }]).error).toBeDefined();
    expect(tryOps([{ op: 'token', player: 'p2', name: 'Soldier', typeLine: 'Token Creature — Soldier', power: '1', toughness: '1' }]).error).toBeDefined();
    expect(tryOps([{ op: 'damage', target: 'p3', amount: 2 }]).error).toBeUndefined();
  });
});

describe('why a step goes by hand', () => {
  it('a step that is still by hand (a token copy of a modal double-faced creature) gives a reason a player can read', () => {
    const { s } = echoingAssault();
    expect(s.pending).toMatchObject({ kind: 'manualResolve', sourceName: 'Echoing Assault' });
    const reason = (s.pending as { reason: string }).reason;
    expect(reason).not.toMatch(/template|antecedent|design \d|needs-engine/);
    expect(reason.length).toBeGreaterThan(0);
  });

  it("Mad Wizard's Lair is no longer by hand: it resolves with no by-hand step (CR 309.4c)", () => {
    let s: GameState = scenario(['Acererak the Archlich', 'Swamp'], { p1: { hand: ['Acererak the Archlich'], battlefield: Array(8).fill('Swamp') } });
    s = castAcererak(s, /Mad Mage/);
    (s.objects[s.zones.command.find((id) => /Mad Mage/.test(s.objects[id]!.defId))!] as unknown as { ventureRoom: number }).ventureRoom = 7; // Deep Mines
    s = castAcererak(s, /Mad Mage/);
    expect(s.pending?.kind).not.toBe('manualResolve');
    const texts = s.log.map((l) => l.text);
    expect(texts).toContain('Alice draws three cards.');
    expect(texts).toContain('Alice completes Dungeon of the Mad Mage.');
    expect(texts.some((l) => /by hand/.test(l))).toBe(false);
  });
});

describe('a card moved by hand onto the battlefield', () => {
  it('an instant card does not enter the battlefield (CR 304.4, 307.4)', () => {
    let s = scenario(['Lightning Bolt', 'Mountain', 'Shock'], { manual: ['Lightning Bolt'], p1: { hand: ['Lightning Bolt', 'Shock'], battlefield: ['Mountain'] } });
    s = pass(pass(castAuto(s, 'Lightning Bolt')));
    const shock = s.zones.hand.p1!.find((id) => s.objects[id]!.defId === 'Shock')!;
    const r = applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'manualResolve', ops: [{ op: 'move', object: shock, to: 'battlefield' }] } });
    expect(r.error).toBeDefined();
    expect(applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'manualResolve', ops: [{ op: 'move', object: shock, to: 'graveyard' }] } }).error).toBeUndefined();
  });
});
