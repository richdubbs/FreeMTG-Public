/**
 * edh-j-388 (Commander replacement worker, code edhj388): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names and wordings, design 6.10), in four-player games. CR cites from memory, listed as unverified in the record: 609.7a, 615.1a, 105.4, 106.1, 602.2b.
 */
import { describe, expect, it } from 'vitest';
import { charsOfObject } from '../../../src/rules/characteristics';
import { compileCard, legalActions as legalActionsOf, type CardDef, type GameState, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { lifeOf, mpScenario } from '../../m12/rules/helpers';


function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const pl = (id: PlayerId): TargetChoice => ({ kind: 'player', id }) as TargetChoice;
const obj = (id: string): TargetChoice => ({ kind: 'object', id }) as TargetChoice;
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const onBf = (s: GameState, name: string, player?: PlayerId): string[] => s.zones.battlefield.filter((id) => nameOf(s, id) === name && (player === undefined || s.objects[id]!.controller === player));

interface Script { colors?: string[]; yes?: boolean[]; targets?: TargetChoice[][]; options?: (string[] | 'all')[]; objects?: string[][]; division?: number[][]; numbers?: number[]; log?: string[] }
/** Answer the decisions that come up until someone has priority. */
function drive(s0: GameState, script: Script = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 100 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    script.log?.push(p.kind);
    if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: script.numbers?.shift() ?? 0 });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: ((o) => o === 'all' ? p.options.map((x) => x.id) : o ?? p.options.slice(0, p.min).map((x) => x.id))(script.options?.shift()) });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: script.objects?.shift() ?? (p.options as string[]).slice(0, p.min) });
    else if (p.kind === 'chooseDivision') s = answer(s, { kind: 'chooseDivision', amounts: script.division?.shift() ?? p.targets.map((_, i) => (i === 0 ? p.total - p.targets.length + 1 : 1)) });
    else if (p.kind === 'chooseColor') s = answer(s, { kind: 'chooseColor', color: script.colors?.shift() ?? p.options[0] } as never);
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
/** Everyone passes until the stack is empty again, answering what comes up. */
function settle(s0: GameState, script: Script = {}): GameState {
  let s = drive(s0, script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 60; guard++) s = drive(act(s, { type: 'pass', player: s.pending.player }), script);
  return s;
}
const cast = (s: GameState, name: string, script: Script = {}, player: PlayerId = 'p1'): GameState => settle(drive(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), script), script);
const powerOf = (s: GameState, id: string): number => Number(charsOfObject(s, s.objects[id]!).power);
const dmg = (s: GameState, id: string): number => s.objects[id]!.damage;

const ZAP = card('Test Red Zap', 'Instant', '~ deals 4 damage to any target.', { colors: ['R'] });
const WHITE_ZAP = card('Test White Zap', 'Instant', '~ deals 4 damage to any target.', { colors: ['W'] });
const BOLT_GW = card('Test Gold Zap', 'Instant', '~ deals 4 damage to any target.', { colors: ['G', 'W'] });
const GRAY_ZAP = card('Test Gray Zap', 'Instant', '~ deals 4 damage to any target.', { colors: [] });

describe('CR 609.7a, 615.1a, 105.4, 602.2b: "{1}, Pay 1 life: Prevent all damage that would be dealt to you this turn by a source of your choice that shares a color with the mana spent on this activation cost." (Protective Sphere)', () => {
  const SPHERE = card('Test Warding Sphere', 'Artifact', '{1}, Pay 1 life: Prevent all damage that would be dealt to you this turn by a source of your choice that shares a color with the mana spent on this activation cost.');
  const WASTE = card('Test Waste', 'Land', '{T}: Add {C}.');
  const setup = (land: string): GameState => mpScenario({ cards: ['Plains', 'Mountain'], defs: [SPHERE, ZAP, WHITE_ZAP, BOLT_GW, GRAY_ZAP, WASTE], zones: { p1: { hand: ['Test Red Zap', 'Test White Zap', 'Test Gold Zap', 'Test Gray Zap'], battlefield: ['Test Warding Sphere', land] } } });
  /** Cast the zap at me, then activate the Sphere in response and choose the zap. */
  const run = (zap: string, land: string): { s: GameState; life: number } => {
    const s0 = setup(land);
    const s1 = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, zap, 'hand', 'p1') }), { targets: [[pl('p1')]] });
    const zapId = s1.zones.stack[s1.zones.stack.length - 1]!;
    let s = drive(act(s1, { type: 'activate', player: 'p1', source: onBf(s1, 'Test Warding Sphere')[0]!, ability: 'p:0:0' } as never));
    for (let g = 0; g < 60 && s.zones.stack.length > 0; g++) {
      const p = s.pending;
      if (p === null || p === undefined) break;
      if (p.kind === 'chooseObjects') { const ok = (p.options as string[]).includes(zapId); s = answer(s, { kind: 'chooseObjects', ids: ok ? [zapId] : [] }); }
      else if (p.kind === 'priority') s = act(s, { type: 'pass', player: p.player });
      else s = drive(s);
    }
    return { s, life: lifeOf(s0, 'p1') };
  };
  it('is automated', () => expect(full(SPHERE)).toBe(true));
  it('white mana spent, a white source: its 4 damage to me is prevented (1 life paid)', () => {
    const { s, life } = run('Test White Zap', 'Plains');
    expect(lifeOf(s, 'p1')).toBe(life - 1);
  });
  it('negative: white mana spent, a red source: its damage is dealt', () => {
    const { s, life } = run('Test Red Zap', 'Plains');
    expect(lifeOf(s, 'p1')).toBe(life - 1 - 4);
  });
  it('a green-white source shares white with the white mana: prevented', () => {
    const { s, life } = run('Test Gold Zap', 'Plains');
    expect(lifeOf(s, 'p1')).toBe(life - 1);
  });
  it('negative: colorless mana has no color (Scryfall ruling): a colorless source is not prevented, its damage is dealt', () => {
    const { s, life } = run('Test Gray Zap', 'Test Waste');
    expect(lifeOf(s, 'p1')).toBe(life - 1 - 4);
  });
  it('negative: colorless mana spent, a red source: not prevented', () => {
    const { s, life } = run('Test Red Zap', 'Test Waste');
    expect(lifeOf(s, 'p1')).toBe(life - 1 - 4);
  });
});

describe('CR 202.3, 400.7, 611.3a: "Note the mana value of each card as it\'s put into exile. ~\'s power is equal to the greatest number noted for it this turn." (Bell Borca, Spectral Sergeant)', () => {
  const BORCA = card('Test Borca', 'Creature — Spirit Soldier', "Note the mana value of each card as it's put into exile.\nThis creature's power is equal to the greatest number noted for it this turn.", { cost: '{2}{R}{W}', pt: ['*', '5'], colors: ['R', 'W'] });
  const EXILER = card('Test Exiler', 'Artifact', '{0}: Exile target card from a graveyard.');
  const BURY = card('Test Burier', 'Artifact', '{0}: Target player mills a card.');
  const FIVE = card('Test Five Drop', 'Sorcery', 'Draw a card.', { cost: '{4}{U}' });
  const TWO = card('Test Two Drop', 'Sorcery', 'Draw a card.', { cost: '{1}{U}' });
  const setup = (borca: 'battlefield' | 'hand'): GameState => mpScenario({ cards: ['Plains', 'Mountain'], defs: [BORCA, EXILER, BURY, FIVE, TWO], zones: { p1: { battlefield: ['Test Exiler', ...(borca === 'battlefield' ? ['Test Borca'] : ['Plains', 'Plains', 'Mountain', 'Mountain']), 'Test Burier'], hand: borca === 'hand' ? ['Test Borca'] : [] }, p2: { graveyard: ['Test Five Drop', 'Test Two Drop'] } } });
  const exile = (s: GameState, name: string): GameState => {
    const gy = (Object.values(s.zones.graveyard) as string[][]).flat().find((id) => nameOf(s, id) === name)!;
    const src = onBf(s, 'Test Exiler')[0]!;
    const a = (legalActionsOf(s, 'p1')).find((x) => x.kind === 'activate' && (x as { object?: string }).object === src)!;
    return settle(drive(act(s, a.action as never), { targets: [[obj(gy)]] }), { targets: [[obj(gy)]] });
  };
  const power = (s: GameState): number => powerOf(s, onBf(s, 'Test Borca')[0]!);
  it('is automated', () => expect(full(BORCA)).toBe(true));
  it('nothing exiled yet: power 0', () => expect(power(setup('battlefield'))).toBe(0));
  it('exiling a mana value 5 card makes the power 5; a later mana value 2 card does not lower it', () => {
    const s1 = exile(setup('battlefield'), 'Test Five Drop');
    expect(power(s1)).toBe(5);
    expect(power(exile(s1, 'Test Two Drop'))).toBe(5);
  });
  it('the greatest is read, not the latest: mana value 2 first then 5', () => {
    expect(power(exile(exile(setup('battlefield'), 'Test Two Drop'), 'Test Five Drop'))).toBe(5);
  });
  it('negative: a card put into a graveyard is not exile: power stays 0', () => {
    const s0 = setup('battlefield');
    const src = onBf(s0, 'Test Burier')[0]!;
    const a = legalActionsOf(s0, 'p1').find((x) => x.kind === 'activate' && (x as { object?: string }).object === src)!;
    const s1 = settle(drive(act(s0, a.action as never), { targets: [[pl('p1')]] }), { targets: [[pl('p1')]] });
    expect(power(s1)).toBe(0);
  });
  it('negative: cards exiled before it entered this turn are not noted for it', () => {
    const s1 = exile(setup('hand'), 'Test Five Drop');
    const s2 = cast(s1, 'Test Borca');
    expect(power(s2)).toBe(0);
    expect(power(exile(s2, 'Test Two Drop'))).toBe(2);
  });
  it('negative: a token is not a card: exiling a token copy of a mana value 5 creature notes nothing', () => {
    const CLONER = card('Test Cloner', 'Artifact', "{0}: Create a token that's a copy of target creature you control.");
    const BANISH = card('Test Banisher', 'Artifact', '{0}: Exile target creature.');
    const BIG = card('Test Big Creature', 'Creature — Giant', '', { cost: '{4}{U}', pt: ['4', '4'] });
    let s = mpScenario({ defs: [BORCA, CLONER, BANISH, BIG], zones: { p1: { battlefield: ['Test Borca', 'Test Cloner', 'Test Banisher', 'Test Big Creature'] } } });
    const use = (st: GameState, name: string, target: string): GameState => {
      const src = onBf(st, name)[0]!;
      const a = legalActionsOf(st, 'p1').find((x) => x.kind === 'activate' && (x as { object?: string }).object === src)!;
      return settle(drive(act(st, a.action as never), { targets: [[obj(target)]] }), { targets: [[obj(target)]] });
    };
    s = use(s, 'Test Cloner', onBf(s, 'Test Big Creature')[0]!);
    const token = onBf(s, 'Test Big Creature').find((id) => s.objects[id]!.kind !== 'card')!;
    s = use(s, 'Test Banisher', token);
    expect(onBf(s, 'Test Big Creature').length).toBe(1);
    expect(power(s)).toBe(0);
    s = use(s, 'Test Banisher', onBf(s, 'Test Big Creature')[0]!);
    expect(power(s)).toBe(5);
  });
});
