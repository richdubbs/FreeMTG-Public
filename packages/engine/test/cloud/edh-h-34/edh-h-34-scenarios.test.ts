/**
 * edh-h-34 (Commander group F, round edh-h-34): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test, Bob (p2) is the opponent. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (cited
 * from memory: unverified).
 *
 *   CR 702.138c, 614.1c, 122.1b   "~ escapes with your choice of a +1/+1 counter or a flying counter on it." (Tizerus Charger)
 *   CR 707.9b, 707.9a, 611.2a     "~ becomes a copy of up to one other target creature until end of turn, except ~'s name is ~, ~ is 4/4, and ~ has flying and this ability." (Hulkling, Young Avenger)
 *   CR 702.148a, 107.3a, 107.3c   "Cleave {X}{R}" with "~ deals X damage to target creature or planeswalker and you gain X life. [X is the number of creatures you control.]" (Lantern Flare)
 *   CR 702.47a, 118.3, 119.3      "Splice onto Arcane--An opponent gains 5 life." (Roar of Jukai)
 *   CR 615.1, 615.5, 122.1        "For each 1 damage that would be dealt to ~, if it has a +1/+1 counter on it, remove a +1/+1 counter from it and prevent that 1 damage." (Rock Hydra)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, advanceTo, answer, find, legal, pass, scenario } from '../../m3/scenario';
import { declareAttackers, declareBlockers, passUntil, toDeclareAttackers, toStep } from '../../m4/helpers';
import { card, counters, full } from '../cmd3/helpers';

type Pending = NonNullable<GameState['pending']>;
const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const bf = (s: GameState, defId: string, p: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && s.objects[id]!.controller === p);
const inZone = (s: GameState, z: 'hand' | 'graveyard', p: string, defId: string): number => s.zones[z][p]!.filter((id) => s.objects[id]!.defId === defId).length;
const LOG = process.env['EDHH34_LOG'] === '1';
/**
 * Runs the game until the stack is empty and a player has priority. `on` answers a decision or returns undefined for the default: pass priority, pay automatically, keep the order
 * offered, say no, take the fewest objects or options (the first ones offered), the lowest number.
 */
function drive(s0: GameState, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (LOG && p.kind !== 'priority') console.log(p.kind, p.player, (p as { prompt?: string }).prompt, JSON.stringify(p).slice(0, 400));
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.min });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [] });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const targets = (...ids: string[]): DecisionAnswer => ({ kind: 'chooseTargets', targets: ids.map((id) => ({ kind: id === 'p1' || id === 'p2' ? 'player' : 'object', id })) } as DecisionAnswer);
const colored = (name: string, type: string, text: string, cost: string, colors: string[], pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const FODDER = card('Test Fodder', 'Sorcery', 'You gain 1 life.');

describe('CR 702.138c, 614.1c, 122.1b: "~ escapes with your choice of a +1/+1 counter or a flying counter on it." (Tizerus Charger)', () => {
  const STEED = card('Test Shade Steed', 'Creature — Pegasus', 'Escape—{0}, Exile two other cards from your graveyard.\n~ escapes with your choice of a +1/+1 counter or a flying counter on it.', ['3', '1']);
  const defs = [STEED, FODDER];
  const escape = (pick: string): GameState => {
    const s0 = scenario([], { defs, p1: { graveyard: ['Test Shade Steed', 'Test Fodder', 'Test Fodder'] } });
    const fodder = s0.zones.graveyard['p1']!.filter((id) => s0.objects[id]!.defId === 'Test Fodder');
    return drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Shade Steed', 'graveyard', 'p1'), method: 'escape' } as never), (p) => {
      if (p.kind === 'chooseObjects') return { kind: 'chooseObjects', ids: fodder };
      if (p.kind === 'chooseOption') return { kind: 'chooseOption', ids: [p.options.find((o) => o.label.toLowerCase().includes(pick))!.id] };
      return undefined;
    });
  };
  it('is full', () => expect(full(STEED)).toBe(true));
  it('escaped, choosing the flying counter: one flying counter, no +1/+1 counter, and it has flying (CR 122.1b)', () => {
    const s = escape('flying');
    const id = bf(s, 'Test Shade Steed', 'p1')[0]!;
    expect(counters(s, id, 'flying')).toBe(1);
    expect(counters(s, id, '+1/+1')).toBe(0);
    expect(JSON.stringify(getChars(s, id)!.keywords).toLowerCase()).toContain('flying');
  });
  it('escaped, choosing the +1/+1 counter: a 4/2 without flying', () => {
    const s = escape('+1/+1');
    const id = bf(s, 'Test Shade Steed', 'p1')[0]!;
    expect(counters(s, id, '+1/+1')).toBe(1);
    expect(counters(s, id, 'flying')).toBe(0);
    expect(`${getChars(s, id)!.power}/${getChars(s, id)!.toughness}`).toBe('4/2');
  });
  it('cast from the hand (negative): no counter and no choice', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Shade Steed'] } });
    const s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Shade Steed', 'hand', 'p1') }), (p) => { if (p.kind === 'chooseOption') throw new Error('no choice is offered without escape'); return undefined; });
    const id = bf(s, 'Test Shade Steed', 'p1')[0]!;
    expect(counters(s, id, '+1/+1') + counters(s, id, 'flying')).toBe(0);
  });
});

describe('CR 707.9b, 707.9a, 611.2a: "Whenever you cast a noncreature spell, ~ becomes a copy of up to one other target creature until end of turn, except ~\'s name is ~, ~ is 4/4, and ~ has flying and this ability." (Hulkling, Young Avenger)', () => {
  const MIMIC = card('Test Mimic Prince', 'Legendary Creature — Kree Skrull', "Flying\nWhenever you cast a noncreature spell, ~ becomes a copy of up to one other target creature until end of turn, except ~'s name is ~, ~ is 4/4, and ~ has flying and this ability.", ['2', '2']);
  const BRUTE = card('Test Brute', 'Creature — Ogre', 'Trample', ['6', '5']);
  const SPARK = card('Test Spark', 'Instant', 'You gain 1 life.');
  const defs = [MIMIC, BRUTE, SPARK, BEAR];
  const board = (): GameState => scenario([], { defs, p1: { battlefield: ['Test Mimic Prince'], hand: ['Test Spark', 'Test Spark', 'Test Bear'] }, p2: { battlefield: ['Test Brute'] } });
  const castSpark = (s0: GameState, target: string | null): GameState =>
    drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Spark', 'hand', 'p1') }), (p) => (p.kind === 'chooseTargets' ? targets(...(target === null ? [] : [target])) : undefined));
  it('is full', () => expect(full(MIMIC)).toBe(true));
  it('it becomes a copy of the target with its own name, 4/4, flying and the ability; the copied creature\'s other values are taken', () => {
    const s0 = board();
    const mimic = bf(s0, 'Test Mimic Prince', 'p1')[0]!;
    const s = castSpark(s0, bf(s0, 'Test Brute', 'p2')[0]!);
    const c = getChars(s, mimic)!;
    expect(c.name).toBe('Test Mimic Prince');
    expect(`${c.power}/${c.toughness}`).toBe('4/4');
    expect([...c.subtypes].sort()).toEqual(['Ogre']);
    expect(c.supertypes).toEqual([]); // the Brute is not legendary: legendary is a copiable value that is not kept (CR 707.2)
    const kws = JSON.stringify(c.keywords).toLowerCase();
    expect(kws).toContain('trample');
    expect(kws).toContain('flying');
    // "this ability": a second noncreature spell triggers it again while it is a copy
    const again = castSpark(s, null);
    expect(life(again, 'p1')).toBe(22);
    expect(getChars(again, mimic)!.name).toBe('Test Mimic Prince');
  });
  it('up to one: with no target chosen nothing changes (negative)', () => {
    const s0 = board();
    const mimic = bf(s0, 'Test Mimic Prince', 'p1')[0]!;
    const s = castSpark(s0, null);
    const c = getChars(s, mimic)!;
    expect(`${c.power}/${c.toughness}`).toBe('2/2');
    expect([...c.subtypes].sort()).toEqual(['Kree', 'Skrull']);
  });
  it('until end of turn (negative, CR 611.2a, 514.2): on the next turn it is itself again', () => {
    const s0 = board();
    const mimic = bf(s0, 'Test Mimic Prince', 'p1')[0]!;
    const s = advanceTo(castSpark(s0, bf(s0, 'Test Brute', 'p2')[0]!), 2, 'upkeep');
    const c = getChars(s, mimic)!;
    expect(`${c.power}/${c.toughness}`).toBe('2/2');
    expect([...c.subtypes].sort()).toEqual(['Kree', 'Skrull']);
    expect(c.supertypes).toEqual(['Legendary']);
  });
  it('a creature spell does not trigger it (negative)', () => {
    const s0 = board();
    const mimic = bf(s0, 'Test Mimic Prince', 'p1')[0]!;
    const s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Bear', 'hand', 'p1') }), (p) => { if (p.kind === 'chooseTargets') throw new Error('no trigger for a creature spell'); return undefined; });
    expect(`${getChars(s, mimic)!.power}/${getChars(s, mimic)!.toughness}`).toBe('2/2');
  });
});

describe('CR 702.148a, 107.3a, 107.3c: "Cleave {X}{R}" and "~ deals X damage to target creature or planeswalker and you gain X life. [X is the number of creatures you control.]" (Lantern Flare)', () => {
  const FLARE = colored('Test Flare', 'Instant', 'Cleave {X}{R}\n~ deals X damage to target creature or planeswalker and you gain X life. [X is the number of creatures you control.]', '{R}', ['R']);
  const WALL = card('Test Wall', 'Creature — Wall', 'Defender', ['0', '9']);
  const defs = [FLARE, BEAR, WALL];
  const board = (): GameState => scenario(['Mountain'], { defs, p1: { battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Test Bear', 'Test Bear'], hand: ['Test Flare'] }, p2: { battlefield: ['Test Wall'] } });
  it('is full: one spell ability with both readings', () => {
    expect(full(FLARE)).toBe(true);
    const spell = FLARE.faces[0]!.abilities.find((a) => a.kind === 'spell')! as { text: string; cleave?: unknown };
    expect(spell.text).toContain('[X is the number of creatures you control.]');
    expect(JSON.stringify(spell.cleave)).toContain('"amount":{"q":"X"}');
    expect(JSON.stringify(spell)).toContain('"amount":{"q":"count","of":{"ref":"each","filter":{"types":["Creature"],"controller":"you"}}}');
  });
  it('cast for its mana cost: X is the number of creatures you control (2), for the damage and for the life', () => {
    const s0 = board();
    const wall = bf(s0, 'Test Wall', 'p2')[0]!;
    const s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Flare', 'hand', 'p1') }), (p) => {
      if (p.kind === 'chooseTargets') return targets(wall);
      if (p.kind === 'chooseNumber') throw new Error('no X is announced for the mana cost');
      return undefined;
    });
    expect(s.objects[wall]!.damage).toBe(2);
    expect(life(s, 'p1')).toBe(22);
  });
  it('cast for its cleave cost: X is the announced number (3), whatever the number of creatures', () => {
    const s0 = board();
    const wall = bf(s0, 'Test Wall', 'p2')[0]!;
    let asked = false;
    const s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Flare', 'hand', 'p1'), method: 'cleave' } as never), (p) => {
      if (p.kind === 'chooseTargets') return targets(wall);
      if (p.kind === 'chooseNumber') { asked = true; return { kind: 'chooseNumber', n: 3 }; }
      return undefined;
    });
    expect(asked).toBe(true);
    expect(s.objects[wall]!.damage).toBe(3);
    expect(life(s, 'p1')).toBe(23);
    expect(bf(s, 'Mountain', 'p1').filter((id) => s.objects[id]!.tapped).length).toBe(4); // {3}{R}
  });
});

describe('CR 702.47a, 118.3, 119.3: "Splice onto Arcane--An opponent gains 5 life." (Roar of Jukai)', () => {
  const ROAR = card('Test Forest Roar', 'Instant — Arcane', 'You gain 2 life.\nSplice onto Arcane—An opponent gains 5 life.', undefined, '{9}');
  const CHANT = card('Test Chant', 'Instant — Arcane', 'You gain 1 life.');
  const PLAIN = card('Test Plain Chant', 'Instant', 'You gain 1 life.');
  const defs = [ROAR, CHANT, PLAIN];
  const run = (spell: string, yes: boolean): { s: GameState; offered: boolean } => {
    const s0 = scenario([], { defs, p1: { hand: [spell, 'Test Forest Roar'] } });
    let offered = false;
    const s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, spell, 'hand', 'p1') }), (p) => {
      if (p.kind === 'yesNo') { offered = true; return { kind: 'yesNo', yes }; }
      if (p.kind === 'chooseObjects' && p.min === 0) { offered = true; return { kind: 'chooseObjects', ids: yes ? [p.options[0]!] : [] }; }
      return undefined;
    });
    return { s, offered };
  };
  it('is full, and its splice cost is the life an opponent gains', () => {
    expect(full(ROAR)).toBe(true);
    expect(JSON.stringify(ROAR.faces[0]!.abilities)).toContain('"cost":{"other":[{"kind":"opponentGainsLife","amount":5}]}');
  });
  it('spliced onto an Arcane spell: the opponent gains 5 life as the cost, the text is added, the card stays in the hand', () => {
    const { s, offered } = run('Test Chant', true);
    expect(offered).toBe(true);
    expect(life(s, 'p2')).toBe(25);
    expect(life(s, 'p1')).toBe(23); // 1 from the spell, 2 from the spliced text
    expect(inZone(s, 'hand', 'p1', 'Test Forest Roar')).toBe(1);
  });
  it('declined (negative): nobody gains the 5 life and the text is not added', () => {
    const { s } = run('Test Chant', false);
    expect(life(s, 'p2')).toBe(20);
    expect(life(s, 'p1')).toBe(21);
  });
  it('a spell that is not Arcane (negative): no splice is offered', () => {
    const { s, offered } = run('Test Plain Chant', true);
    expect(offered).toBe(false);
    expect(life(s, 'p2')).toBe(20);
    expect(life(s, 'p1')).toBe(21);
  });
});

describe('CR 615.1, 615.5, 122.1: "For each 1 damage that would be dealt to ~, if it has a +1/+1 counter on it, remove a +1/+1 counter from it and prevent that 1 damage." (Rock Hydra)', () => {
  const HYDRA = card('Test Stone Hydra', 'Creature — Hydra', 'For each 1 damage that would be dealt to ~, if it has a +1/+1 counter on it, remove a +1/+1 counter from it and prevent that 1 damage.', ['1', '1']);
  const ZAP2 = card('Test Zap Two', 'Instant', '~ deals 2 damage to target creature.');
  const ZAP5 = card('Test Zap Five', 'Instant', '~ deals 5 damage to target creature.');
  const defs = [HYDRA, ZAP2, ZAP5, BEAR];
  const zap = (n: number, spell: string): GameState => {
    const s0 = scenario([], { defs, p1: { battlefield: [n > 0 ? { name: 'Test Stone Hydra', counters: { '+1/+1': n } } : 'Test Stone Hydra'], hand: [spell] } });
    const hydra = bf(s0, 'Test Stone Hydra', 'p1')[0]!;
    return drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, spell, 'hand', 'p1') }), (p) => (p.kind === 'chooseTargets' ? targets(hydra) : undefined));
  };
  it('is full', () => expect(full(HYDRA)).toBe(true));
  it('2 damage with three counters: both prevented, two counters removed, no damage marked', () => {
    const s = zap(3, 'Test Zap Two');
    const hydra = bf(s, 'Test Stone Hydra', 'p1')[0]!;
    expect(counters(s, hydra, '+1/+1')).toBe(1);
    expect(s.objects[hydra]!.damage).toBe(0);
  });
  it('5 damage with three counters: three prevented, the other 2 dealt: the 1/1 it is left as dies', () => {
    const s = zap(3, 'Test Zap Five');
    expect(bf(s, 'Test Stone Hydra', 'p1')).toEqual([]);
    expect(inZone(s, 'graveyard', 'p1', 'Test Stone Hydra')).toBe(1);
  });
  it('4 damage with three counters on a tougher body: exactly 1 damage is marked', () => {
    const TOUGH = card('Test Granite Hydra', 'Creature — Hydra', 'For each 1 damage that would be dealt to ~, if it has a +1/+1 counter on it, remove a +1/+1 counter from it and prevent that 1 damage.', ['1', '4']);
    const ZAP4 = card('Test Zap Four', 'Instant', '~ deals 4 damage to target creature.');
    const s0 = scenario([], { defs: [TOUGH, ZAP4], p1: { battlefield: [{ name: 'Test Granite Hydra', counters: { '+1/+1': 3 } }], hand: ['Test Zap Four'] } });
    const hydra = bf(s0, 'Test Granite Hydra', 'p1')[0]!;
    const s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Zap Four', 'hand', 'p1') }), (p) => (p.kind === 'chooseTargets' ? targets(hydra) : undefined));
    expect(counters(s, hydra, '+1/+1')).toBe(0);
    expect(s.objects[hydra]!.damage).toBe(1);
  });
  it("damage that can't be prevented (CR 615.12, 615.12a): nothing is prevented, and a counter is still removed for each 1 damage it would have prevented", () => {
    const TOUGH = card('Test Flint Hydra', 'Creature — Hydra', 'For each 1 damage that would be dealt to ~, if it has a +1/+1 counter on it, remove a +1/+1 counter from it and prevent that 1 damage.', ['1', '9']);
    const FURY = card('Test Fury', 'Instant', "Damage can't be prevented this turn.");
    expect(full(FURY)).toBe(true);
    const s0 = scenario([], { defs: [TOUGH, FURY, ZAP2, ZAP5], p1: { battlefield: [{ name: 'Test Flint Hydra', counters: { '+1/+1': 3 } }], hand: ['Test Fury', 'Test Zap Two', 'Test Zap Five'] } });
    const hydra = bf(s0, 'Test Flint Hydra', 'p1')[0]!;
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Fury', 'hand', 'p1') }));
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Zap Two', 'hand', 'p1') }), (p) => (p.kind === 'chooseTargets' ? targets(hydra) : undefined));
    expect(counters(s, hydra, '+1/+1')).toBe(1);
    expect(s.objects[hydra]!.damage).toBe(2);
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Zap Five', 'hand', 'p1') }), (p) => (p.kind === 'chooseTargets' ? targets(hydra) : undefined));
    expect(counters(s, hydra, '+1/+1')).toBe(0); // only the one counter left is removed
    expect(s.objects[hydra]!.damage).toBe(7);
  });
  it('no counter (negative): the damage is dealt', () => {
    const s = zap(0, 'Test Zap Two');
    expect(inZone(s, 'graveyard', 'p1', 'Test Stone Hydra')).toBe(1);
  });
  it('combat damage from two blockers at once (CR 510.2): 2 + 2 damage against three counters: three prevented in all, 1 dealt', () => {
    const TOUGH = card('Test Basalt Hydra', 'Creature — Hydra', 'For each 1 damage that would be dealt to ~, if it has a +1/+1 counter on it, remove a +1/+1 counter from it and prevent that 1 damage.', ['1', '4']);
    const s0 = scenario([], { defs: [TOUGH, BEAR], p1: { battlefield: [{ name: 'Test Basalt Hydra', counters: { '+1/+1': 3 } }] }, p2: { battlefield: ['Test Bear', 'Test Bear'] } });
    const hydra = bf(s0, 'Test Basalt Hydra', 'p1')[0]!;
    let s = passUntil(declareAttackers(toDeclareAttackers(s0), [[hydra]]), (x) => x.pending?.kind === 'declareBlockers', 'blockers');
    s = declareBlockers(s, bf(s, 'Test Bear', 'p2').map((b) => [b, hydra] as [ObjectId, ObjectId]));
    for (let i = 0; i < 30 && s.turn.step !== 'endCombat'; i++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
      else if (p.kind === 'assignDamage') { const a = p as unknown as { amount: number; recipients: { id: string }[] }; s = answer(s, { kind: 'assignDamage', amounts: a.recipients.map((r, k) => ({ id: r.id, amount: k === 0 ? a.amount : 0 })) } as DecisionAnswer); }
      else throw new Error(`unexpected ${p.kind}`);
    }
    void toStep;
    expect(counters(s, hydra, '+1/+1')).toBe(0);
    expect(s.objects[hydra]!.damage).toBe(1);
  });
});
void legal;
