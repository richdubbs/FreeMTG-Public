/**
 * edh-b-36 (Commander group B, part 2, 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the cards' wordings, design 6.10), in four-player games. CR cites checked against the Comprehensive Rules of 2026-09-25. Scryfall rulings quoted at each group.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { getChars } from '../../../src/rules/characteristics';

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

// ---- Vault 13: Dweller's Journey ---------------------------------------------------------------------------------------------------------------------------------
// Rulings 2024-03-08: "If Vault 13 leaves the battlefield before its first chapter ability resolves, the target permanents won't be exiled at all."; "In the unusual case where
// one player owns multiple cards exiled with Vault 13 that are being put on the bottom of their library with its third chapter ability, the owner of those cards chooses the
// order ...". CR 607.2a: "exiled with ~"; CR 610.3: the exile lasts until the object leaves; CR 110.2a: a card returns under its owner's control.

const VAULT = card('Test Vault', 'Artifact', '{0}: Exile target creature until this artifact leaves the battlefield.\n{1}: Return two cards exiled with this artifact to the battlefield under their owners\' control and put the rest on the bottom of their owners\' libraries.');
const OX = card('Test Ox', 'Creature — Ox', '', { pt: ['2', '4'] });
const HOUND = card('Test Hound', 'Creature — Dog', '', { pt: ['1', '4'] });
const CAT = card('Test Cat', 'Creature — Cat', '', { pt: ['1', '1'] });
const SMASH = card('Test Smash', 'Instant', 'Destroy target artifact.');

describe('CR 607.2a, 610.3, 110.2a, 401.4: "Return two cards exiled with this artifact to the battlefield under their owners\' control and put the rest on the bottom of their owners\' libraries."', () => {
  const defs = [VAULT, OX, HOUND, CAT, SMASH];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Vault', 'Plains', 'Plains'], hand: ['Test Smash'] }, p2: { battlefield: ['Test Ox'] }, p3: { battlefield: ['Test Hound'] }, p4: { battlefield: ['Test Cat'] } } });
  const lock = (s: GameState, name: string): GameState => settle(act(s, { type: 'activate', player: 'p1', source: find(s, 'Test Vault', 'battlefield'), ability: 'p:0:0' } as never), { targets: [[find(s, name, 'battlefield')]] });
  const open = (s: GameState, keep: string[]): GameState => settle(act(s, { type: 'activate', player: 'p1', source: find(s, 'Test Vault', 'battlefield'), ability: 'p:0:1' } as never), { objects: [(options, t) => options.filter((id) => keep.includes(t.defs[t.objects[id]!.defId]!.name)).slice(0, 2)] });
  const where = (s: GameState, name: string): string => (['battlefield', 'exile', 'library', 'graveyard', 'hand'] as const).find((z) => findAll(s, name, z).length > 0) ?? 'nowhere';
  it('is automated', () => expect(full(VAULT)).toBe(true));
  it('three cards exiled: the two you choose return under their owners\' control, the third goes to the bottom of its owner\'s library', () => {
    const s3 = lock(lock(lock(start(), 'Test Ox'), 'Test Hound'), 'Test Cat');
    expect(['Test Ox', 'Test Hound', 'Test Cat'].map((n) => where(s3, n))).toEqual(['exile', 'exile', 'exile']);
    const s = open(s3, ['Test Ox', 'Test Cat']);
    expect(where(s, 'Test Ox')).toBe('battlefield');
    expect(where(s, 'Test Cat')).toBe('battlefield');
    expect(s.objects[find(s, 'Test Ox', 'battlefield')]!.controller).toBe('p2');
    expect(s.objects[find(s, 'Test Cat', 'battlefield')]!.controller).toBe('p4');
    expect(where(s, 'Test Hound')).toBe('library');
    const lib = s.zones.library.p3!;
    const hound = find(s, 'Test Hound', 'library');
    expect([lib[0], lib[lib.length - 1]]).toContain(hound);
    // the artifact leaving afterwards returns nothing more (nothing is still exiled with it)
    const s4 = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Smash', 'hand', 'p1') }), { targets: [[find(s, 'Test Vault', 'battlefield')]] });
    expect(findAll(s4, 'Test Hound', 'battlefield').length).toBe(0);
    expect(findAll(s4, 'Test Ox', 'battlefield').length).toBe(1);
  });
  it('one card exiled: it returns (fewer than two), nothing goes to a library', () => {
    const s = open(lock(start(), 'Test Hound'), ['Test Hound']);
    expect(where(s, 'Test Hound')).toBe('battlefield');
    expect(s.objects[find(s, 'Test Hound', 'battlefield')]!.controller).toBe('p3');
  });
  it('nothing exiled: nothing happens (the negative case)', () => {
    const s = open(start(), []);
    expect(['Test Ox', 'Test Hound', 'Test Cat'].map((n) => where(s, n))).toEqual(['battlefield', 'battlefield', 'battlefield']);
  });
});

// ---- Day of the Moon ---------------------------------------------------------------------------------------------------------------------------------------------
// No rulings on Scryfall. CR 607.2d: "a name chosen for this enchantment" is every name its own ability chose so far; CR 701.15a-b: a goaded creature attacks each combat if
// able and attacks a player other than the goading player if able, until that player's next turn; CR 201.3: creatures with the same name.

const MOON = card('Test Moon', 'Enchantment', '{0}: Choose a creature card name, then goad all creatures with a name chosen for this enchantment.');

describe('CR 607.2d, 608.2d, 701.15a: "Choose a creature card name, then goad all creatures with a name chosen for this enchantment."', () => {
  const defs = [MOON, OX, HOUND, CAT];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Moon'] }, p2: { battlefield: ['Test Ox', 'Test Ox'] }, p3: { battlefield: ['Test Hound'] }, p4: { battlefield: ['Test Cat'] } } });
  const name = (s0: GameState, n: string): GameState => {
    let s = act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Moon', 'battlefield'), ability: 'p:0:0' } as never);
    for (let guard = 0; guard < 80 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: n } as never);
      else s = drive(s, {});
    }
    return s;
  };
  const goaded = (s: GameState, n: string): number => findAll(s, n, 'battlefield').filter((id) => (s.objects[id]!.goaded ?? []).length > 0).length;
  it('is automated', () => expect(full(MOON)).toBe(true));
  it('the first name goads every creature with that name (both of them), and no other creature', () => {
    const s = name(start(), 'Test Ox');
    expect(goaded(s, 'Test Ox')).toBe(2);
    expect(goaded(s, 'Test Hound')).toBe(0);
    expect(goaded(s, 'Test Cat')).toBe(0);
  });
  it('a second name is added: creatures with either name chosen for it are goaded; a name never chosen is not (the negative case)', () => {
    const s = name(name(start(), 'Test Ox'), 'Test Hound');
    expect(goaded(s, 'Test Ox')).toBe(2);
    expect(goaded(s, 'Test Hound')).toBe(1);
    expect(goaded(s, 'Test Cat')).toBe(0);
    expect(s.objects[find(s, 'Test Moon', 'battlefield')]!.links?.['cardName']?.values).toEqual(['Test Ox', 'Test Hound']);
  });
  it('another copy of the enchantment has its own names', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Moon', 'Test Moon'] }, p2: { battlefield: ['Test Ox'] }, p3: { battlefield: ['Test Hound'] } } });
    const [a, b] = findAll(s0, 'Test Moon', 'battlefield');
    const s = name(s0, 'Test Ox');
    expect(s.objects[a!]!.links?.['cardName']?.values).toEqual(['Test Ox']);
    expect(s.objects[b!]!.links?.['cardName']).toBeUndefined();
  });
});

// ---- Profane Procession // Tomb of the Dusk Rose -----------------------------------------------------------------------------------------------------------------
// Rulings 2018-01-19: "Profane Procession's ability can exile token creatures. They won't count towards the number of cards exiled with it."; "If Profane Procession or Tomb of
// the Dusk Rose somehow has exiled cards other than with Profane Procession's ability, those exiled cards aren't linked to Tomb of the Dusk Rose's second ability."
// CR 701.28a: only a permanent transforms; CR 712.8, 607.2a: the back face is the same permanent, with the cards its front face's ability exiled.

const PARADE = compileCard({
  name: 'Test Parade // Test Tomb', layout: 'transform', colors: [], keywords: [],
  card_faces: [
    { name: 'Test Parade', mana_cost: '{0}', type_line: 'Legendary Enchantment', oracle_text: '{0}: Exile target creature. Then if there are three or more cards exiled with Test Parade, transform it.' },
    { name: 'Test Tomb', mana_cost: '', type_line: 'Legendary Land', oracle_text: '{T}: Add one mana of any color.\n{0}, {T}: Put a creature card exiled with this permanent onto the battlefield under your control.' },
  ],
} as unknown as OracleCard);
const BEARMAKER = card('Test Bearmaker', 'Sorcery', 'Create a 2/2 green Bear creature token.');

describe('CR 607.2a, 712.8, 701.28a: "Exile target creature. Then if there are three or more cards exiled with ~, transform it." // "Put a creature card exiled with this permanent onto the battlefield under your control."', () => {
  const defs = [PARADE, OX, HOUND, CAT, BEARMAKER];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Parade // Test Tomb'], hand: ['Test Bearmaker'] }, p2: { battlefield: ['Test Ox'] }, p3: { battlefield: ['Test Hound'] }, p4: { battlefield: ['Test Cat'] } } });
  const parade = (s: GameState): ObjectId => s.zones.battlefield.find((id) => s.objects[id]!.defId === PARADE.name || s.defs[s.objects[id]!.defId]!.name === PARADE.name)!;
  const keys = (s: GameState): string[] => legalActions(s, 'p1').filter((l) => l.kind === 'activate' && l.object === parade(s)).map((l) => (l.action as { ability: string }).ability);
  const exile = (s: GameState, target: ObjectId): GameState => settle(act(s, { type: 'activate', player: 'p1', source: parade(s), ability: keys(s)[0]! } as never), { targets: [[target]] });
  it('is automated on both faces', () => expect(full(PARADE)).toBe(true));
  it('the third card exiled transforms the permanent itself (not the exiled creature); the back face then puts one of those cards onto the battlefield under your control', () => {
    const s0 = start();
    const s2 = exile(exile(s0, find(s0, 'Test Ox', 'battlefield')), find(s0, 'Test Hound', 'battlefield'));
    expect(getChars(s2, parade(s2)).name).toBe('Test Parade');
    const s3 = exile(s2, find(s2, 'Test Cat', 'battlefield'));
    expect(getChars(s3, parade(s3)).name).toBe('Test Tomb');
    expect(findAll(s3, 'Test Ox', 'exile').length + findAll(s3, 'Test Hound', 'exile').length + findAll(s3, 'Test Cat', 'exile').length).toBe(3);
    const put = keys(s3).find((k) => k !== keys(s3)[0]) ?? keys(s3)[keys(s3).length - 1]!;
    let t = act(s3, { type: 'activate', player: 'p1', source: parade(s3), ability: put } as never);
    t = settle(t, { objects: [(options, st) => options.filter((id) => st.defs[st.objects[id]!.defId]!.name === 'Test Hound')] });
    expect(findAll(t, 'Test Hound', 'battlefield').length).toBe(1);
    expect(t.objects[find(t, 'Test Hound', 'battlefield')]!.controller).toBe('p1');
    expect(findAll(t, 'Test Ox', 'exile').length).toBe(1);
  });
  it('ruling: an exiled token is no card exiled with it: a token and two cards do not transform it (the negative case)', () => {
    const s0 = castFree(start(), 'Test Bearmaker');
    const bear = s0.zones.battlefield.find((id) => s0.objects[id]!.kind === 'token')!;
    const s3 = exile(exile(exile(s0, bear), find(s0, 'Test Ox', 'battlefield')), find(s0, 'Test Hound', 'battlefield'));
    expect(getChars(s3, parade(s3)).name).toBe('Test Parade');
    // review: the token as the THIRD thing exiled is still in exile while the count is made, and is not counted either
    const t0 = castFree(start(), 'Test Bearmaker');
    const bear2 = t0.zones.battlefield.find((id) => t0.objects[id]!.kind === 'token')!;
    const t3 = exile(exile(exile(t0, find(t0, 'Test Ox', 'battlefield')), find(t0, 'Test Hound', 'battlefield')), bear2);
    expect(getChars(t3, parade(t3)).name).toBe('Test Parade');
    const t4 = exile(t3, find(t3, 'Test Cat', 'battlefield'));
    expect(getChars(t4, parade(t4)).name).toBe('Test Tomb');
  });
});

// ---- Strength of the Tajuru --------------------------------------------------------------------------------------------------------------------------------------
// Rulings 2010-03-01: "Each target you choose must be different."; "The number of targets you choose ... is one more than the number of times it's kicked. First you declare how
// many times you're going to kick the spell (at the same time you declare the value of X), then you choose the targets accordingly, then you pay the costs."; "As long as any
// of its targets are legal at the time [it] resolves, you'll put X +1/+1 counters on each of those legal targets." CR 601.2b-c, 702.33c, 115.3.

const STRENGTH = card('Test Strength', 'Instant', 'Multikicker {1}\nChoose target creature, then choose another target creature for each time this spell was kicked. Put X +1/+1 counters on each of them.', { cost: '{X}' });

describe('CR 601.2c, 702.33c, 115.3: "Choose target creature, then choose another target creature for each time this spell was kicked. Put X +1/+1 counters on each of them."', () => {
  const defs = [STRENGTH, OX, HOUND, CAT];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Strength'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Test Ox'] }, p2: { battlefield: ['Test Hound'] }, p3: { battlefield: ['Test Cat'] } } });
  const announce = (s0: GameState, kicks: number, x: number): GameState => {
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Strength', 'hand', 'p1') });
    const numbers = [kicks, x];
    for (let g = 0; g < 5 && s.pending?.kind === 'chooseNumber'; g++) s = answer(s, { kind: 'chooseNumber', n: numbers.shift()! });
    return s;
  };
  const castIt = (s0: GameState, kicks: number, x: number, picks: ObjectId[][]): GameState => {
    let s = announce(s0, kicks, x);
    const queue = [...picks];
    for (let g = 0; g < 30 && s.pending && s.pending.kind !== 'priority'; g++) {
      if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: (queue.shift() ?? []).map((id) => ({ kind: 'object', id })) as never });
      else s = drive(s, {});
    }
    return settle(s);
  };
  const plus = (s: GameState, name: string): number => s.objects[find(s, name, 'battlefield')]!.counters?.['+1/+1'] ?? 0;
  it('is automated', () => expect(full(STRENGTH)).toBe(true));
  it('kicked twice with X = 2: three different creatures each get two +1/+1 counters, for {2} + {1} + {1}', () => {
    const s0 = start();
    const s = castIt(s0, 2, 2, [[find(s0, 'Test Ox', 'battlefield')], [find(s0, 'Test Hound', 'battlefield'), find(s0, 'Test Cat', 'battlefield')]]);
    expect([plus(s, 'Test Ox'), plus(s, 'Test Hound'), plus(s, 'Test Cat')]).toEqual([2, 2, 2]);
    expect(findAll(s, 'Plains', 'battlefield').filter((id) => s.objects[id]!.tapped).length).toBe(4);
  });
  it('not kicked: one target only', () => {
    const s0 = start();
    const s = castIt(s0, 0, 3, [[find(s0, 'Test Hound', 'battlefield')]]);
    expect([plus(s, 'Test Ox'), plus(s, 'Test Hound'), plus(s, 'Test Cat')]).toEqual([0, 3, 0]);
  });
  it('ruling: each target must be different, and kicked once means exactly one more target (the negative cases)', () => {
    const s0 = start();
    const ox = find(s0, 'Test Ox', 'battlefield');
    let s = announce(s0, 1, 1);
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: ox }] as never });
    const p = s.pending as unknown as { min: number; max: number; objects: ObjectId[] };
    expect([p.min, p.max]).toEqual([1, 1]);
    expect(p.objects).not.toContain(ox);
  });
});
