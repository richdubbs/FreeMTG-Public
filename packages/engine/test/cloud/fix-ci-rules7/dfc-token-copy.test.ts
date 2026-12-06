/**
 * CR 707.8a, 707.9b, 712: a token copy of a transforming double-faced permanent "except it has haste" (Kiki-Jiki, Mirror Breaker; Splinter Twin) is a
 * transforming double-faced token, entering with the face the original has up, and the exception applies to each face. The rest of the ability (sacrifice
 * or exile it at the next end step) then finds the token.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type GameState, type OracleCard } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, castAuto, find, pass, scenario } from '../../m3/scenario';

const lifeOf = (s: GameState, p: string): number => (s.players as any)[p]?.life ?? (s.players as any).find((x: any) => x.id === p).life;

const KIKI = compileCard({
  name: 'Kiki-Jiki, Mirror Breaker', layout: 'normal', mana_cost: '{2}{R}{R}{R}', type_line: 'Legendary Creature — Goblin Shaman', colors: ['R'], power: '2', toughness: '2',
  oracle_text: "Haste\n{T}: Create a token that's a copy of target nonlegendary creature you control, except it has haste. Sacrifice it at the beginning of the next end step.",
} as OracleCard);
const TWIN = compileCard({
  name: 'Splinter Twin', layout: 'normal', mana_cost: '{2}{R}{R}', type_line: 'Enchantment — Aura', colors: ['R'],
  oracle_text: 'Enchant creature\nEnchanted creature has "{T}: Create a token that\'s a copy of this creature, except it has haste. Exile it at the beginning of the next end step."',
} as OracleCard);
const HUNT = 'Huntmaster of the Fells // Ravager of the Fells';
const DELVER = 'Delver of Secrets // Insectile Aberration';

const tokens = (s: GameState) => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token');
const hasHaste = (s: GameState, id: string) => getChars(s, id).keywords.some((k) => k.keyword === 'haste');

/** Pass priority, answering every question with its first choice, until `done`; fails on a by-hand question. */
function until(s0: GameState, done: (s: GameState) => boolean): GameState {
  let s = s0;
  for (let i = 0; i < 300 && !done(s); i++) {
    const d = s.pending as any;
    if (d === null) break;
    expect(d.kind).not.toBe('manualResolve');
    if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: d.players?.length ? [{ kind: 'player', id: d.players[0] }] : [{ kind: 'object', id: d.objects[0] }] });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, Math.max(d.min, 1)) });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x: any) => x.id) });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else s = pass(s);
  }
  return s;
}

function kikiOn(face: 0 | 1): { s: GameState; hunt: string } {
  let s = scenario([HUNT, 'Mountain', 'Forest'], {
    p1: { battlefield: [{ name: 'Kiki-Jiki, Mirror Breaker', since: 0 }, { name: HUNT, since: 0, ...(face === 1 ? { face: 1 } : {}) }, 'Mountain', 'Forest'] },
    defs: [KIKI],
  });
  const hunt = find(s, HUNT, 'battlefield');
  const a = legalActions(s, 'p1').find((x) => x.action.type === 'activate' && (x.action as any).source === find(s, 'Kiki-Jiki, Mirror Breaker', 'battlefield'))!;
  s = act(s, a.action);
  if ((s.pending as any)?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: hunt }] });
  return { s, hunt };
}

describe('CR 707.8a: a token copy with haste of a transforming double-faced creature', () => {
  it('Kiki-Jiki on Huntmaster of the Fells (front face up): a hasty transforming token, its enter trigger, sacrificed at the next end step', () => {
    const { s: s0 } = kikiOn(0);
    const life = lifeOf(s0, 'p1');
    let s = until(s0, (x) => tokens(x).length > 0);
    const copy = tokens(s).find((t) => getChars(s, t).name === 'Huntmaster of the Fells');
    expect(copy).toBeDefined();
    expect(hasHaste(s, copy!)).toBe(true);
    expect(s.objects[copy!]!.face).toBe(0);
    const def = s.defs[s.objects[copy!]!.defId]!;
    expect(def.faces.map((f) => f.name)).toEqual(['Huntmaster of the Fells', 'Ravager of the Fells']);
    expect(def.faces[1]!.abilities.some((a) => a.kind === 'keyword' && a.text.toLowerCase() === 'haste')).toBe(true); // the exception applies to the back face too
    s = until(s, (x) => x.zones.stack.length === 0 && lifeOf(x, 'p1') > life);
    expect(lifeOf(s, 'p1')).toBe(life + 2); // Huntmaster's enter trigger: a Wolf and 2 life
    expect(tokens(s).some((t) => getChars(s, t).subtypes.includes('Wolf'))).toBe(true);
    s = until(s, (x) => !x.zones.battlefield.includes(copy!));
    expect(s.zones.battlefield).not.toContain(copy);
    expect(s.zones.battlefield).toContain(find(s, HUNT, 'battlefield'));
  });

  it('Kiki-Jiki on Ravager of the Fells (back face up): the token enters with its back face up, with haste', () => {
    const { s: s0 } = kikiOn(1);
    const s = until(s0, (x) => tokens(x).length > 0);
    const copy = tokens(s)[0]!;
    expect(getChars(s, copy).name).toBe('Ravager of the Fells');
    expect(s.objects[copy]!.face).toBe(1);
    expect(hasHaste(s, copy)).toBe(true);
  });

  it('Splinter Twin on Delver of Secrets: a hasty Delver token, exiled at the next end step', () => {
    let s = scenario([DELVER, 'Mountain'], { p1: { battlefield: [{ name: DELVER, since: 0 }, 'Mountain', 'Mountain', 'Mountain', 'Mountain'], hand: ['Splinter Twin'] }, defs: [TWIN] });
    const d = find(s, DELVER, 'battlefield');
    s = castAuto(s, 'Splinter Twin', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: d }] }] });
    s = until(s, (x) => x.zones.stack.length === 0 && x.objects[find(x, 'Splinter Twin', 'battlefield')]?.attachedTo === d);
    const a = legalActions(s, 'p1').find((x) => x.action.type === 'activate' && (x.action as any).source === d && /copy/i.test(x.label))!;
    expect(a).toBeDefined();
    s = act(s, a.action);
    s = until(s, (x) => tokens(x).length > 0);
    const copy = tokens(s)[0]!;
    expect(getChars(s, copy).name).toBe('Delver of Secrets');
    expect(hasHaste(s, copy)).toBe(true);
    s = until(s, (x) => !x.zones.battlefield.includes(copy));
    expect(s.zones.battlefield).not.toContain(copy);
    expect(s.zones.battlefield).toContain(d);
  });
});
