/**
 * Group F, round edh-f-30: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler, in
 * 4-player games (Alice, p1, is the active player of turn 1). Each group has its negative cases. CR cites are from memory (unverified).
 *
 *   CR 111.4, 208.1, 608.2h      "Destroy target creature. If that creature dies this way, create a black Vampire creature token. Its power is equal to that creature's power and its
 *                                 toughness is equal to that creature's toughness." (Kalitas, Bloodchief of Ghet)
 *   CR 110.2, 404.1, 603.12       "Return target permanent card in an opponent's graveyard to the battlefield under their control. When that permanent enters, return up to one target
 *                                 permanent card with equal or lesser mana value from your graveyard to the battlefield." (Jailbreak)
 *   CR 603.12, 608.2c, 201.5      "create a 1/1 red Human creature token. Then if you control exactly thirteen permanents, you may sacrifice ~. When you do, it deals 7 damage to any
 *                                 target." (Stensia Uprising)
 *   CR 111.4, 208.3, 108.2b       "Create a token that's a copy of that card, except it's 1/1, it's a Spirit in addition to its other types, and it has flying. Create a black Zombie
 *                                 creature token with power equal to that card's power and toughness equal to that card's toughness." (Soul Separator)
 *   CR 603.12, 701.17a-c, 202.3   "each opponent mills a card. When one or more cards are milled this way, exile target instant or sorcery card with equal or lesser mana value
 *                                 than that spell from an opponent's graveyard. Copy the exiled card. You may cast the copy without paying its mana cost." (Saruman of Many Colors)
 */
import { describe, expect, it } from 'vitest';
import { card, find, full } from '../r4-cost/support';
import { getChars, type GameState } from '../../../src/index';
import { act as mpAct, answer, mpScenario } from '../../m12/rules/helpers';

interface Drive { yes?: boolean; target?: string; targets?: string[]; seen?: string[][] }
/** Resolve a four-player stack: costs are paid automatically, yes/no takes `yes` (default yes), a target is the card named `target` or the next name of `targets` ('' takes none; the first candidate otherwise). */
function resolve(s0: GameState, d: Drive = {}): GameState {
  let s = s0;
  for (let i = 0; i < 300 && (s.zones.stack.length > 0 || (s.pending != null && s.pending.kind !== 'priority')); i++) {
    const p = s.pending!;
    if (p.kind === 'priority') { s = mpAct(s, { type: 'pass', player: p.player }); continue; }
    if (p.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
    if (p.kind === 'yesNo') { s = answer(s, { kind: 'yesNo', yes: d.yes ?? true }); continue; }
    if (p.kind === 'chooseTargets') {
      const ids = p.objects;
      d.seen?.push(ids.map((id) => s.objects[id]!.defId).sort());
      const want = d.targets !== undefined ? d.targets.shift() : d.target;
      if (want !== undefined && p.players.includes(want)) { s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: want }] as never }); continue; }
      const id = want === '' ? undefined : ids.find((x) => s.objects[x]!.defId === want) ?? ids[0];
      s = answer(s, { kind: 'chooseTargets', targets: (id === undefined ? [] : [{ kind: 'object', id }]) as never });
      continue;
    }
    throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const life = (s: GameState, p = 'p1'): number => s.players.find((x) => x.id === p)!.life;
const zoneOf = (s: GameState, name: string): string[] => Object.values(s.objects).filter((o) => o.defId === name).map((o) => o.zone).sort();
const castNamed = (s: GameState, name: string, d: Drive = {}): GameState => resolve(mpAct(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), d);

describe('CR 603.12, 701.17a-c, 202.3: "each opponent mills a card. When one or more cards are milled this way, exile target instant or sorcery card with equal or lesser mana value than that spell from an opponent\'s graveyard. Copy the exiled card. You may cast the copy without paying its mana cost." (Saruman of Many Colors)', () => {
  const WIZARD = card('Test Wizard', 'Creature — Wizard', 'Whenever you cast your second spell each turn, each opponent mills a card. When one or more cards are milled this way, exile target instant or sorcery card with equal or lesser mana value than that spell from an opponent\'s graveyard. Copy the exiled card. You may cast the copy without paying its mana cost.', '{0}', ['2', '2']);
  const SPARK = card('Test Spark', 'Instant', 'You gain 1 life.', '{0}');
  const TONIC = card('Test Tonic', 'Sorcery', 'You gain 3 life.', '{2}');
  const FEAST = card('Test Feast', 'Sorcery', 'You gain 7 life.', '{3}');
  const defs = [WIZARD, SPARK, TONIC, FEAST];
  const start = (extra: Partial<NonNullable<Parameters<typeof mpScenario>[0]>> = {}, p3grave: string[] = ['Test Tonic']): GameState =>
    mpScenario({ defs, zones: { p1: { hand: ['Test Spark', 'Test Tonic', 'Test Spark'], battlefield: ['Test Wizard', 'Plains', 'Plains'] }, p2: { library: ['Test Feast'] }, p3: { graveyard: p3grave } }, ...extra });
  const grave = (s: GameState, p: string): string[] => s.zones.graveyard[p]!.map((id) => s.objects[id]!.defId).sort();

  it('is full: a named mill and a reflexive trigger on it', () => {
    expect(full(WIZARD)).toBe(true);
    const j = JSON.stringify(WIZARD.faces);
    expect(j).toContain('"op":"reflexive","when":{"did":"milled"}');
    expect(j).toContain('"manaValue":{"op":"<=","value":{"q":"stat","stat":"manaValue","of":{"ref":"event","role":"spell"}}}');
  });
  it('the first spell of the turn mills nothing', () => {
    const s = castNamed(start(), 'Test Spark');
    expect([grave(s, 'p2'), grave(s, 'p3'), grave(s, 'p4')]).toEqual([[], ['Test Tonic'], []]);
  });
  it('the second spell (mana value 2): each opponent mills a card; the target may have mana value 2 or less (not the milled card of mana value 3); the card is exiled, its copy is cast for free and the card stays in exile', () => {
    const seen: string[][] = [];
    const s1 = castNamed(start(), 'Test Spark');
    const before = life(s1);
    const s = castNamed(s1, 'Test Tonic', { seen, target: 'Test Tonic' });
    expect([grave(s, 'p2'), grave(s, 'p4')]).toEqual([['Test Feast'], ['Plains']]);
    expect(seen).toEqual([['Test Tonic']]);
    expect(s.zones.exile.map((id) => s.objects[id]!.defId)).toEqual(['Test Tonic']);
    expect(grave(s, 'p3')).toEqual(['Plains']);
    expect(life(s) - before).toBe(6); // the copy and your own spell
  });
  it('you may decline to cast the copy: the card is exiled all the same', () => {
    const s1 = castNamed(start(), 'Test Spark');
    const before = life(s1);
    const s = castNamed(s1, 'Test Tonic', { yes: false });
    expect(s.zones.exile.map((id) => s.objects[id]!.defId)).toEqual(['Test Tonic']);
    expect(life(s) - before).toBe(3);
  });
  it('a second spell of mana value 0 finds no card of mana value 2 or 3: the reflexive trigger has no target and nothing is exiled', () => {
    const s1 = castNamed(start(), 'Test Spark');
    const seen: string[][] = [];
    const s = castNamed(s1, 'Test Spark', { seen });
    expect(grave(s, 'p2')).toEqual(['Test Feast']);
    expect(seen).toEqual([]);
    expect([s.zones.exile.length, grave(s, 'p3')]).toEqual([0, ['Plains', 'Test Tonic']]);
  });
  it('a card of mana value 0 is a target for a spell of mana value 0 (equal)', () => {
    const s1 = castNamed(start({}, ['Test Spark']), 'Test Spark');
    const before = life(s1);
    const s = castNamed(s1, 'Test Spark');
    expect(s.zones.exile.map((id) => s.objects[id]!.defId)).toEqual(['Test Spark']);
    expect(life(s) - before).toBe(2);
  });
  it('negative: no opponent has a card to mill: no card is milled this way, so nothing triggers and the card stays in the graveyard', () => {
    const empty = (s: GameState): void => { for (const p of ['p2', 'p3', 'p4']) { for (const id of s.zones.library[p]!) delete s.objects[id]; s.zones.library[p] = []; } };
    const s1 = castNamed(start({ setup: empty }), 'Test Spark');
    const seen: string[][] = [];
    const before = life(s1);
    const s = castNamed(s1, 'Test Tonic', { seen });
    expect(seen).toEqual([]);
    expect([s.zones.exile.length, grave(s, 'p3'), life(s) - before]).toEqual([0, ['Test Tonic'], 3]);
  });
});

describe('CR 111.4, 208.1, 608.2h: "Destroy target creature. If that creature dies this way, create a black Vampire creature token. Its power is equal to that creature\'s power and its toughness is equal to that creature\'s toughness." (Kalitas, Bloodchief of Ghet)', () => {
  const LORD = card('Test Lord', 'Creature — Vampire', '{0}: Destroy target creature. If that creature dies this way, create a black Vampire creature token. Its power is equal to that creature\'s power and its toughness is equal to that creature\'s toughness.', '{0}', ['5', '5']);
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{3}', ['3', '5']);
  const STATUE = card('Test Statue', 'Artifact Creature — Golem', 'Indestructible', '{3}', ['4', '4']);
  const defs = [LORD, OGRE, STATUE];
  const tokens = (s: GameState): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId.startsWith('token:')).map((id) => { const c = getChars(s, id); return `${s.objects[id]!.controller} ${c.colors.join('')} ${c.subtypes.join(' ')} ${c.power}/${c.toughness}`; });
  const kill = (victim: string, setup?: (s: GameState) => void): GameState => {
    const s0 = mpScenario({ defs, zones: { p1: { battlefield: ['Test Lord'] }, p2: { battlefield: [victim] } }, ...(setup ? { setup } : {}) });
    const lord = s0.zones.battlefield.find((id) => s0.objects[id]!.defId === 'Test Lord')!;
    return resolve(mpAct(s0, { type: 'activate', player: 'p1', source: lord, ability: 'p:0:0' } as never), { target: victim });
  };
  it('is full: the token takes its size from the destroyed creature, not from itself', () => {
    expect(full(LORD)).toBe(true);
    expect(JSON.stringify(LORD.faces)).toContain('"power":{"q":"stat","stat":"power","of":{"ref":"target","id":"t0"}},"toughness":{"q":"stat","stat":"toughness","of":{"ref":"target","id":"t0"}}');
  });
  it('the creature dies: you create a black Vampire token of its power and toughness', () => {
    const s = kill('Test Ogre');
    expect(s.zones.graveyard['p2']!.map((id) => s.objects[id]!.defId)).toEqual(['Test Ogre']);
    expect(tokens(s)).toEqual(['p1 B Vampire 3/5']);
  });
  it('the size is the creature\'s as it last was on the battlefield (two +1/+1 counters: 5/7)', () => {
    const s = kill('Test Ogre', (g) => { const id = g.zones.battlefield.find((x) => g.objects[x]!.defId === 'Test Ogre')!; g.objects[id]!.counters['+1/+1'] = 2; });
    expect(tokens(s)).toEqual(['p1 B Vampire 5/7']);
  });
  it('negative: an indestructible creature is not destroyed, so it does not die this way and no token is created', () => {
    const s = kill('Test Statue');
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Statue')).toBe(true);
    expect(tokens(s)).toEqual([]);
  });
});

describe('CR 110.2, 404.1, 603.12: "Return target permanent card in an opponent\'s graveyard to the battlefield under their control. When that permanent enters, return up to one target permanent card with equal or lesser mana value from your graveyard to the battlefield." (Jailbreak)', () => {
  const BREAKOUT = card('Test Breakout', 'Sorcery', 'Return target permanent card in an opponent\'s graveyard to the battlefield under their control. When that permanent enters, return up to one target permanent card with equal or lesser mana value from your graveyard to the battlefield.', '{0}');
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{3}', ['3', '5']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{2}', ['2', '2']);
  const RELIC = card('Test Relic', 'Artifact', '', '{3}');
  const GIANT = card('Test Giant', 'Creature — Giant', '', '{5}', ['5', '5']);
  const SPARK = card('Test Spark', 'Instant', 'You gain 1 life.', '{2}');
  const defs = [BREAKOUT, OGRE, BEAR, RELIC, GIANT, SPARK];
  const where = (s: GameState, name: string): string => { const o = Object.values(s.objects).find((x) => x.defId === name)!; return o.zone === 'battlefield' ? `battlefield ${o.controller}` : `${o.zone} ${o.owner}`; };
  const go = (mine: string[], d: Drive = {}, theirs: string[] = ['Test Ogre']): GameState => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Breakout'], graveyard: mine }, p2: { graveyard: theirs } } });
    return resolve(mpAct(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Breakout', 'hand', 'p1') }), d);
  };
  it('is full: the returned card is named and the second target is compared with it', () => {
    expect(full(BREAKOUT)).toBe(true);
    const j = JSON.stringify(BREAKOUT.faces);
    expect(j).toContain('"to":{"zone":"battlefield","controller":"owner"},"as":"moved"');
    expect(j).toContain('"manaValue":{"op":"<=","value":{"q":"stat","stat":"manaValue","of":{"ref":"target","id":"t0"}}}');
  });
  it('the opponent\'s card enters under that opponent\'s control; then a permanent card of yours with mana value 3 or less (equal or lesser; not the 5, not an instant) returns under yours', () => {
    const seen: string[][] = [];
    const s = go(['Test Bear', 'Test Relic', 'Test Giant', 'Test Spark'], { seen, targets: ['Test Ogre', 'Test Relic'] });
    expect(seen).toEqual([['Test Ogre'], ['Test Bear', 'Test Relic']]);
    expect([where(s, 'Test Ogre'), where(s, 'Test Relic'), where(s, 'Test Bear'), where(s, 'Test Giant')]).toEqual(['battlefield p2', 'battlefield p1', 'graveyard p1', 'graveyard p1']);
  });
  it('"up to one": you may return nothing', () => {
    const s = go(['Test Bear'], { targets: ['Test Ogre', ''] });
    expect([where(s, 'Test Ogre'), where(s, 'Test Bear')]).toEqual(['battlefield p2', 'graveyard p1']);
  });
  it('the comparison is with the card that entered: after a card of mana value 2, your card of mana value 3 is no target', () => {
    const seen: string[][] = [];
    const s = go(['Test Relic'], { seen, targets: ['Test Bear'] }, ['Test Bear']);
    expect(seen[0]).toEqual(['Test Bear']);
    expect(seen.slice(1).flat()).toEqual([]);
    expect([where(s, 'Test Bear'), where(s, 'Test Relic')]).toEqual(['battlefield p2', 'graveyard p1']);
  });
  it('last known information (CR 608.2h): a 0/0 creature of mana value 4 enters and dies at once; your card of mana value 3 is still a target and returns', () => {
    const WISP = card('Test Wisp', 'Creature — Spirit', '', '{4}', ['0', '0']);
    const s0 = mpScenario({ defs: [...defs, WISP], zones: { p1: { hand: ['Test Breakout'], graveyard: ['Test Relic', 'Test Giant'] }, p2: { graveyard: ['Test Wisp'] } } });
    const seen: string[][] = [];
    const s = resolve(mpAct(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Breakout', 'hand', 'p1') }), { seen, targets: ['Test Wisp', 'Test Relic'] });
    expect(seen).toEqual([['Test Wisp'], ['Test Relic']]);
    expect([where(s, 'Test Wisp'), where(s, 'Test Relic'), where(s, 'Test Giant')]).toEqual(['graveyard p2', 'battlefield p1', 'graveyard p1']);
  });
  it('negative: only a card in an opponent\'s graveyard is a target; with none the spell cannot be cast', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Breakout'], graveyard: ['Test Bear'] }, p2: { graveyard: ['Test Spark'] } } });
    expect(() => mpAct(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Breakout', 'hand', 'p1') })).toThrow();
  });
});

describe('CR 603.12, 608.2c, 201.5: "create a 1/1 red Human creature token. Then if you control exactly thirteen permanents, you may sacrifice ~. When you do, it deals 7 damage to any target." (Stensia Uprising)', () => {
  const RIOT = card('Test Riot', 'Enchantment', 'At the beginning of your end step, create a 1/1 red Human creature token. Then if you control exactly thirteen permanents, you may sacrifice Test Riot. When you do, it deals 7 damage to any target.', '{0}');
  const defs = [RIOT];
  /** Play to p1's end step with `lands` Plains beside the enchantment and resolve its trigger. */
  const endStep = (lands: number, d: Drive = {}): GameState => {
    let s = mpScenario({ defs, zones: { p1: { battlefield: ['Test Riot', ...Array.from({ length: lands }, () => 'Plains')] } } });
    for (let i = 0; i < 200 && !(s.turn.step === 'end' && s.zones.stack.length > 0); i++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = mpAct(s, { type: 'pass', player: p.player });
      else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    return resolve(s, d);
  };
  const humans = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.defId.startsWith('token:')).length;
  const riot = (s: GameState): string => Object.values(s.objects).find((o) => o.defId === 'Test Riot')!.zone;
  it('is full: the damage of the reflexive trigger is dealt by the enchantment itself, not by the token', () => {
    expect(full(RIOT)).toBe(true);
    expect(JSON.stringify(RIOT.faces)).toContain('"do":[{"op":"damage","source":{"ref":"self"},"to":{"ref":"target","id":"t0"},"amount":7}]');
  });
  it('with the new token you control exactly thirteen permanents: you sacrifice it and it deals 7 damage to the target', () => {
    const before = life(mpScenario({ defs }), 'p2');
    const s = endStep(11, { target: 'p2' });
    expect([humans(s), riot(s), before - life(s, 'p2')]).toEqual([1, 'graveyard', 7]);
  });
  it('you may decline: it stays and deals no damage', () => {
    const before = life(mpScenario({ defs }), 'p2');
    const s = endStep(11, { yes: false });
    expect([humans(s), riot(s), before - life(s, 'p2')]).toEqual([1, 'battlefield', 0]);
  });
  it('negative: twelve or fourteen permanents: only the token is created, nothing is offered', () => {
    for (const lands of [10, 12]) {
      const before = life(mpScenario({ defs }), 'p2');
      const s = endStep(lands, { target: 'p2' });
      expect([humans(s), riot(s), before - life(s, 'p2')]).toEqual([1, 'battlefield', 0]);
    }
  });
});

describe('CR 111.4, 208.3, 108.2b: "Create a token that\'s a copy of that card, except it\'s 1/1, it\'s a Spirit in addition to its other types, and it has flying. Create a black Zombie creature token with power equal to that card\'s power and toughness equal to that card\'s toughness." (Soul Separator)', () => {
  const DEVICE = card('Test Device', 'Artifact', '{T}, Sacrifice this artifact: Exile target creature card from your graveyard. Create a token that\'s a copy of that card, except it\'s 1/1, it\'s a Spirit in addition to its other types, and it has flying. Create a black Zombie creature token with power equal to that card\'s power and toughness equal to that card\'s toughness.', '{0}');
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{3}', ['3', '5'], ['R']);
  const SPARK = card('Test Spark', 'Instant', 'You gain 1 life.', '{0}');
  const defs = [DEVICE, OGRE, SPARK];
  /** Everything on the battlefield (the artifact was sacrificed, so only the two tokens). */
  const tokens = (s: GameState): string[] => s.zones.battlefield.map((id) => { const c = getChars(s, id); return `${c.name} ${c.colors.join('')} ${c.subtypes.join(' ')} ${c.power}/${c.toughness}${c.keywords.some((k) => k.keyword === 'flying') ? ' flying' : ''}`; }).sort();
  it('is full: "that card" of the second token is the exiled card, never the copy token', () => {
    expect(full(DEVICE)).toBe(true);
    expect(JSON.stringify(DEVICE.faces)).toContain('"subtypes":["Zombie"],"power":{"q":"stat","stat":"power","of":{"ref":"target","id":"t0"}}');
  });
  it('the card is exiled; a 1/1 flying Spirit copy of it and a black Zombie of its printed power and toughness (3/5, not the copy\'s 1/1) are created', () => {
    const s0 = mpScenario({ defs, zones: { p1: { battlefield: ['Test Device'], graveyard: ['Test Ogre', 'Test Spark'] } } });
    const device = s0.zones.battlefield.find((id) => s0.objects[id]!.defId === 'Test Device')!;
    const seen: string[][] = [];
    const s = resolve(mpAct(s0, { type: 'activate', player: 'p1', source: device, ability: 'p:0:0' } as never), { seen });
    expect(seen).toEqual([['Test Ogre']]); // not the instant
    expect(s.zones.exile.map((id) => s.objects[id]!.defId)).toEqual(['Test Ogre']);
    expect(tokens(s)).toEqual(['Test Ogre R Ogre Spirit 1/1 flying', 'Zombie Token B Zombie 3/5'].sort());
  });
  it('negative: with no creature card in your graveyard the ability has no target and cannot be activated', () => {
    const s0 = mpScenario({ defs, zones: { p1: { battlefield: ['Test Device'], graveyard: ['Test Spark'] } } });
    const device = s0.zones.battlefield.find((id) => s0.objects[id]!.defId === 'Test Device')!;
    expect(() => mpAct(s0, { type: 'activate', player: 'p1', source: device, ability: 'p:0:0' } as never)).toThrow();
  });
});
