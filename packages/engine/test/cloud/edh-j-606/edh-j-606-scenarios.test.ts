/**
 * edh-j-606 (replacement worker, round 606): Three Dog's two sentences played through the engine with a synthetic card (invented names, design 6.10), compiled by the game's default compiler, in
 * a four-player game. CR cites are written from memory: unverified.
 *
 *   CR 118.12, 603.12, 701.21a   "you may pay {2} and sacrifice an Aura attached to ~. When you sacrifice an Aura this way, ..." (a reflexive trigger that waits for the payment)
 *   CR 707.2, 111.1, 303.4f, 608.2h  "for each other attacking creature you control, create a token that's a copy of that Aura attached to that creature" (the Aura as it last existed)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { getChars } from '../../../src/rules/characteristics';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

const DJ_TEXT = "Whenever you attack, you may pay {2} and sacrifice an Aura attached to ~. When you sacrifice an Aura this way, for each other attacking creature you control, create a token that's a copy of that Aura attached to that creature.";
const DJ = card('Test Night Broadcaster', 'Legendary Creature — Human Bard', DJ_TEXT, { cost: '{1}{R}', pt: ['2', '2'], colors: ['R'] });
const BEAR = card('Test Bear', 'Creature — Bear', '', { cost: '{1}{G}', pt: ['2', '2'], colors: ['G'] });
const WARD = card('Test Gleam Ward', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +0/+1.', { cost: '{W}', colors: ['W'] });

interface Script { yes: boolean[] }
function drive(s0: GameState, script: Script): GameState {
  let s = s0;
  for (let guard = 0; guard < 60 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes.shift() ?? false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] } as never);
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
function settle(s0: GameState, script: Script): GameState {
  let s = drive(s0, script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 60; guard++) s = drive(act(s, { type: 'pass', player: s.pending.player }), script);
  return s;
}
function attackWith(s0: GameState, attackers: ObjectId[], defender: PlayerId, script: Script): GameState {
  let s = s0;
  for (let guard = 0; guard < 20 && s.pending?.kind !== 'declareAttackers'; guard++) s = act(s, { type: 'pass', player: s.pending!.player });
  s = answer(s, { kind: 'declareAttackers', attacks: attackers.map((attacker) => ({ attacker, defender })) } as never);
  return settle(s, script);
}

describe('CR 118.12, 603.12, 707.2, 303.4f: Three Dog, "pay {2} and sacrifice an Aura attached to ~ ... for each other attacking creature you control, create a token that\'s a copy of that Aura attached to that creature"', () => {
  const setup = (opts: { lands?: number; auraOn?: 'dog' | 'bear' } = {}): GameState => mpScenario({
    defs: [DJ, BEAR, WARD],
    zones: { p1: { battlefield: ['Test Night Broadcaster', 'Test Bear', 'Test Bear', 'Test Bear', 'Test Gleam Ward', ...Array<string>(opts.lands ?? 2).fill('Plains')] }, p2: {}, p3: {}, p4: {} },
    setup: (s) => {
      const dog = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Night Broadcaster')!;
      const bears = s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Test Bear');
      const ward = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Gleam Ward')!;
      s.objects[ward] = { ...s.objects[ward]!, attachedTo: opts.auraOn === 'bear' ? bears[2]! : dog };
      for (const id of s.zones.battlefield) s.objects[id] = { ...s.objects[id]!, controlledSinceTurn: -1 };
    },
  });
  const ids = (s: GameState): { dog: ObjectId; bears: ObjectId[] } => ({ dog: find(s, 'Test Night Broadcaster', 'battlefield', 'p1'), bears: s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Test Bear') });
  const wardsOn = (s: GameState, host: ObjectId): ObjectId[] => s.zones.battlefield.filter((id) => getChars(s, id).name === 'Test Gleam Ward' && s.objects[id]!.attachedTo === host);
  const wards = (s: GameState): ObjectId[] => s.zones.battlefield.filter((id) => getChars(s, id).name === 'Test Gleam Ward');

  it('is automated', () => expect(full(DJ)).toBe(true));
  it('pay {2}, sacrifice the Aura: a token copy of it enters attached to each OTHER attacking creature, none to Three Dog itself', () => {
    const s0 = setup();
    const { dog, bears } = ids(s0);
    const s = attackWith(s0, [dog, bears[0]!, bears[1]!], 'p2', { yes: [true] });
    expect(wards(s).length).toBe(2); // the original is sacrificed, two tokens
    expect(wards(s).every((id) => s.objects[id]!.kind === 'token')).toBe(true);
    expect(wardsOn(s, bears[0]!).length).toBe(1);
    expect(wardsOn(s, bears[1]!).length).toBe(1);
    expect(wardsOn(s, dog).length).toBe(0);
    expect(wardsOn(s, bears[2]!).length).toBe(0); // not attacking
    expect(getChars(s, bears[0]!).toughness).toBe('3');
  });
  it('negative: declining to pay sacrifices nothing and creates no copies', () => {
    const s0 = setup();
    const { dog, bears } = ids(s0);
    const s = attackWith(s0, [dog, bears[0]!], 'p2', { yes: [false] });
    expect(wards(s).length).toBe(1);
    expect(wardsOn(s, dog).length).toBe(1);
    expect(wardsOn(s, bears[0]!).length).toBe(0);
  });
  it('negative: without the {2} the payment cannot be made: nothing is sacrificed and no copies are made', () => {
    const s0 = setup({ lands: 1 });
    const { dog, bears } = ids(s0);
    const s = attackWith(s0, [dog, bears[0]!], 'p2', { yes: [true] });
    expect(wards(s).length).toBe(1);
    expect(wardsOn(s, bears[0]!).length).toBe(0);
  });
  it('negative: an Aura attached to another creature is no Aura attached to Three Dog: it cannot be sacrificed', () => {
    const s0 = setup({ auraOn: 'bear' });
    const { dog, bears } = ids(s0);
    const s = attackWith(s0, [dog, bears[0]!], 'p2', { yes: [true] });
    expect(wards(s).length).toBe(1);
    expect(wardsOn(s, bears[2]!).length).toBe(1);
  });
  it('Three Dog not attacking: the trigger still happens (you attacked) and every attacking creature gets a copy', () => {
    const s0 = setup();
    const { bears } = ids(s0);
    const s = attackWith(s0, [bears[0]!, bears[1]!], 'p2', { yes: [true] });
    expect(wardsOn(s, bears[0]!).length).toBe(1);
    expect(wardsOn(s, bears[1]!).length).toBe(1);
  });
});
