/**
 * edh-e-154 (Commander group E, graveyard / copy / tokens / dice-random / modes-counterspell): the round's readings played through the engine with synthetic cards compiled by the
 * game's default compiler (invented names and wordings, design 6.10). Alice (p1) casts or controls the card under test, Bob (p2) is the opponent. Each group has its negative cases.
 *
 *   CR 701.20a, 608.2c, 202.3   "Reveal the top three cards of your library and put one of them into your hand. You gain life equal to that card's mana value. Put all other cards revealed this way into your graveyard." (Reviving Vapors)
 *   CR 706.2, 706.3b            "Choose up to two target permanent cards in your graveyard. Roll a d20 and add the total mana value of those cards. 1-14 | ... 15+ | ..." (Song of Inspiration)
 *   CR 702.167a, 702.167c, 607.2a, 608.2d   "Craft with four or more red instant and/or sorcery cards" and "Choose an exiled card used to craft ~ at random. You may cast that card without paying its mana cost." (Ore-Rich Stalactite // Cosmium Catalyst)
 *   CR 614.9, 615.7, 510.2      "If you lose the flip, the next time it would deal combat damage this turn, it deals that damage to you instead." (Goblin Psychopath)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, answer, find, legal, life, pass, passBoth, scenario } from '../../m3/scenario';
import { card, full, resolveAll as resolveAllC, cast as castC } from '../cmd3/helpers';

const zone = (s: GameState, z: 'hand' | 'graveyard' | 'exile', player = 'p1'): string[] => {
  const ids = z === 'exile' ? s.zones.exile.filter((id) => s.objects[id]!.owner === player) : s.zones[z][player] ?? [];
  return ids.map((id) => s.objects[id]!.defId).sort();
};
const libTop = (s: GameState, player = 'p1'): string[] => (s.zones.library[player] ?? []).map((id) => s.objects[id]!.defId);

describe('CR 701.20a, 608.2c, 202.3: "Reveal the top three cards of your library and put one of them into your hand. You gain life equal to that card\'s mana value. Put all other cards revealed this way into your graveyard." (Reviving Vapors)', () => {
  const VAPORS = card('Test Mist', 'Instant', 'Reveal the top three cards of your library and put one of them into your hand. You gain life equal to that card\'s mana value. Put all other cards revealed this way into your graveyard.');
  const BIG = card('Test Big', 'Creature — Bear', '', ['3', '3'], '{3}');
  const MID = card('Test Mid', 'Creature — Bear', '', ['1', '1'], '{1}');
  const TINY = card('Test Tiny', 'Creature — Bear', '', ['1', '1'], '{0}');
  const DEEP = card('Test Deep', 'Creature — Bear', '', ['1', '1'], '{5}');
  it('is full', () => expect(full(VAPORS)).toBe(true));
  it('the chosen card of the top three goes to the hand and gains life equal to its mana value; the other two revealed go to the graveyard; the fourth card is not touched', () => {
    const s0 = scenario([], { defs: [VAPORS, BIG, MID, TINY, DEEP], p1: { hand: ['Test Mist'], library: ['Test Mid', 'Test Big', 'Test Tiny', 'Test Deep'] } });
    const big = find(s0, 'Test Big', 'library', 'p1');
    const s = resolveAllC(castC(s0, 'Test Mist', {}), { objects: [big] });
    expect(zone(s, 'hand')).toEqual(['Test Big']);
    expect(life(s, 'p1')).toBe(23);
    expect(zone(s, 'graveyard')).toEqual(['Test Mid', 'Test Mist', 'Test Tiny']);
    expect(libTop(s)[0]).toBe('Test Deep');
  });
  it('negative: choosing the cheap card gains only its mana value', () => {
    const s0 = scenario([], { defs: [VAPORS, BIG, MID, TINY, DEEP], p1: { hand: ['Test Mist'], library: ['Test Mid', 'Test Big', 'Test Tiny', 'Test Deep'] } });
    const mid = find(s0, 'Test Mid', 'library', 'p1');
    const s = resolveAllC(castC(s0, 'Test Mist', {}), { objects: [mid] });
    expect(zone(s, 'hand')).toEqual(['Test Mid']);
    expect(life(s, 'p1')).toBe(21);
    expect(zone(s, 'graveyard')).toEqual(['Test Big', 'Test Mist', 'Test Tiny']);
  });
  it('negative: only the three revealed cards are offered, never the card beneath them', () => {
    const s0 = scenario([], { defs: [VAPORS, BIG, MID, TINY, DEEP], p1: { hand: ['Test Mist'], library: ['Test Mid', 'Test Big', 'Test Tiny', 'Test Deep'] } });
    const s = castC(s0, 'Test Mist', {});
    const s1 = pass(s);
    const p = s1.pending as { kind: string; options?: ObjectId[] } | undefined;
    const d = p?.kind === 'chooseObjects' ? p : (pass(s1).pending as { kind: string; options?: ObjectId[] });
    expect(d.kind).toBe('chooseObjects');
    expect(d.options!.map((id) => s0.objects[id]?.defId ?? s.objects[id]!.defId).sort()).toEqual(['Test Big', 'Test Mid', 'Test Tiny']);
  });
});

describe('CR 706.2, 706.3b: "Choose up to two target permanent cards in your graveyard. Roll a d20 and add the total mana value of those cards. 1-14 | return ... 15+ | return ... You gain life equal to their total mana value." (Song of Inspiration)', () => {
  const SONG = card('Test Anthem', 'Sorcery', 'Choose up to two target permanent cards in your graveyard. Roll a d20 and add the total mana value of those cards.\n1-14 | Return those cards to your hand.\n15+ | Return those cards to your hand. You gain life equal to their total mana value.');
  const EIGHT = card('Test Eight', 'Creature — Bear', '', ['1', '1'], '{8}');
  const NINE = card('Test Nine', 'Artifact', '', undefined, '{9}');
  const ONE = card('Test One', 'Creature — Bear', '', ['1', '1'], '{1}');
  const SPELL = card('Test Spell', 'Instant', '', undefined, '{2}');
  const game = (seed: string, yard: string[]): GameState => scenario([], { defs: [SONG, EIGHT, NINE, ONE, SPELL], seed, p1: { hand: ['Test Anthem'], graveyard: yard } });
  const targets = (s: GameState, names: string[]) => ({ targets: names.map((n) => ({ kind: 'object' as const, id: find(s, n, 'graveyard', 'p1') })) });
  it('is full', () => expect(full(SONG)).toBe(true));
  it('two targets of total mana value 17: any roll gives 18 or more, so both return to the hand and you gain 17 life', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e']) {
      const s0 = game(seed, ['Test Eight', 'Test Nine']);
      const s = resolveAllC(castC(s0, 'Test Anthem', targets(s0, ['Test Eight', 'Test Nine'])));
      expect(zone(s, 'hand'), seed).toEqual(['Test Eight', 'Test Nine']);
      expect(life(s, 'p1'), seed).toBe(37);
    }
  });
  it('negative: one target of mana value 1: the card always returns, the life gained is 0 (a low roll) or 1 (15 or more), and across seeds both happen', () => {
    const gains = new Set<number>();
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l']) {
      const s0 = game(seed, ['Test One']);
      const s = resolveAllC(castC(s0, 'Test Anthem', targets(s0, ['Test One'])));
      expect(zone(s, 'hand'), seed).toEqual(['Test One']);
      gains.add(life(s, 'p1') - 20);
    }
    expect([...gains].sort()).toEqual([0, 1]);
  });
  it('negative: a nonpermanent card in the graveyard is not offered as a target', () => {
    const s0 = game('a', ['Test Spell', 'Test One']);
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Anthem', 'hand', 'p1') });
    const d = s.pending as { kind: string; objects?: ObjectId[] };
    expect(d.kind).toBe('chooseTargets');
    expect(d.objects!.map((id) => s.objects[id]!.defId)).toEqual(['Test One']);
  });
});

// ---- Cosmium Catalyst's shape ------------------------------------------------------------------------------------------------------------------------------------

function craftCard(front: string, materials: string, back: { name: string; type: string; text: string }): CardDef {
  return compileCard({
    name: `${front} // ${back.name}`, layout: 'transform', mana_cost: '', type_line: `Artifact // ${back.type}`, oracle_text: '', colors: [], keywords: [],
    card_faces: [
      { name: front, mana_cost: '{1}', type_line: 'Artifact', oracle_text: `Craft with ${materials} {0} ({0}, Exile this artifact, Exile ${materials} you control and/or cards from your graveyard: Return this card transformed under its owner's control. Craft only as a sorcery.)`, colors: [] },
      { name: back.name, mana_cost: '', type_line: back.type, oracle_text: back.text, colors: [] },
    ],
  } as unknown as OracleCard);
}
const redSpell = (name: string, type: string, gain: number, colors = ['R']): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: `You gain ${gain} life.`, colors } as unknown as OracleCard);

const PRISM = craftCard('Test Lens', 'four or more red instant and/or sorcery cards', { name: 'Test Prism', type: 'Artifact', text: '{1}: Choose an exiled card used to craft Test Prism at random. You may cast that card without paying its mana cost.' });
const YARD = [redSpell('Test Zap One', 'Instant', 1), redSpell('Test Zap Two', 'Sorcery', 2), redSpell('Test Zap Three', 'Instant', 3), redSpell('Test Zap Four', 'Sorcery', 4)];
const GREEN_ZAP = redSpell('Test Green Zap', 'Instant', 5, ['G']);
const RED_BEAR = compileCard({ name: 'Test Red Bear', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Bear', oracle_text: '', colors: ['R'], power: '1', toughness: '1' } as unknown as OracleCard);
const CRAFT_DEFS = [PRISM, ...YARD, GREEN_ZAP, RED_BEAR];
const LENS = 'Test Lens // Test Prism';

/** Answer decisions in order; `yes` answers every may question; payment is automatic. Stops at priority. */
function drive(s0: GameState, yes: boolean, objects: ObjectId[][] = [], x: number[] = []): GameState {
  let s = s0;
  const q = { objects: [...objects], x: [...x] };
  for (let guard = 0; guard < 60 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: q.objects.shift() ?? p.options.slice(0, p.min) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: q.x.shift() ?? p.min });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [p.options[0]!.id] });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
const settleStack = (s0: GameState, yes: boolean): GameState => {
  let s = s0;
  for (let i = 0; i < 12 && s.zones.stack.length > 0; i++) s = drive(passBoth(s), yes);
  return s;
};
const activation = (s: GameState, name: string) => legal(s, 'p1', 'activate').filter((a) => a.object === find(s, name, 'battlefield', 'p1') && !a.isMana);

describe('CR 702.167a, 118.3: "Craft with four or more red instant and/or sorcery cards {0}" (Ore-Rich Stalactite)', () => {
  it('both faces are automated', () => expect(JSON.stringify(PRISM.faces).includes('"op":"manual"') || PRISM.faces.some((f) => f.abilities.some((a) => a.kind === 'manual'))).toBe(false));
  it('is offered with four red instant and sorcery cards in the graveyard; exiling them and the card returns it transformed', () => {
    const s0 = scenario([], { defs: CRAFT_DEFS, p1: { battlefield: [LENS], graveyard: YARD.map((d) => d.name) } });
    const [a] = activation(s0, LENS);
    expect(a).toBeDefined();
    const mats = YARD.map((d) => find(s0, d.name, 'graveyard', 'p1'));
    const s = settleStack(drive(act(s0, a!.action), false, [mats], [4]), false);
    expect(zone(s, 'exile').sort()).toEqual(YARD.map((d) => d.name).sort());
    expect(s.objects[find(s, LENS, 'battlefield', 'p1')]!.face).toBe(1);
  });
  it('negative: three such cards are not enough, and a green instant or a red creature card is not a material', () => {
    expect(activation(scenario([], { defs: CRAFT_DEFS, p1: { battlefield: [LENS], graveyard: ['Test Zap One', 'Test Zap Two', 'Test Zap Three'] } }), LENS)).toEqual([]);
    expect(activation(scenario([], { defs: CRAFT_DEFS, p1: { battlefield: [LENS], graveyard: ['Test Zap One', 'Test Zap Two', 'Test Zap Three', 'Test Green Zap'] } }), LENS)).toEqual([]);
    expect(activation(scenario([], { defs: CRAFT_DEFS, p1: { battlefield: [LENS], graveyard: ['Test Zap One', 'Test Zap Two', 'Test Zap Three', 'Test Red Bear'] } }), LENS)).toEqual([]);
  });
});

describe('CR 702.167c, 607.2a, 608.2d: "Choose an exiled card used to craft ~ at random. You may cast that card without paying its mana cost." (Cosmium Catalyst)', () => {
  const crafted = (seed: string): GameState => {
    const s0 = scenario([], { defs: CRAFT_DEFS, seed, p1: { battlefield: [LENS, 'Plains'], graveyard: YARD.map((d) => d.name) } });
    const mats = YARD.map((d) => find(s0, d.name, 'graveyard', 'p1'));
    return settleStack(drive(act(s0, activation(s0, LENS)[0]!.action), false, [mats], [4]), false);
  };
  const activate = (s: GameState, yes: boolean): GameState => settleStack(drive(act(s, activation(s, LENS)[0]!.action), yes), yes);
  it('casts one card of the four exiled for free: the life gained is that card\'s, the cast card goes to the graveyard and the other three stay in exile', () => {
    const gains = new Set<number>();
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
      const s = activate(crafted(seed), true);
      const gain = life(s, 'p1') - 20;
      expect([1, 2, 3, 4], seed).toContain(gain);
      gains.add(gain);
      expect(zone(s, 'exile').length, seed).toBe(3);
      expect(zone(s, 'graveyard').length, seed).toBe(1);
      expect(zone(s, 'graveyard')[0], seed).toBe(YARD[gain - 1]!.name);
    }
    expect(gains.size).toBeGreaterThan(1); // a random choice, not always the same card
  });
  it('negative: declining the cast leaves all four cards exiled and no life gained', () => {
    const s = activate(crafted('a'), false);
    expect(life(s, 'p1')).toBe(20);
    expect(zone(s, 'exile').length).toBe(4);
  });
  it('negative: a card that left exile is no longer one of the cards used to craft it (CR 400.7): with the four gone nothing is cast', () => {
    const s = crafted('a');
    for (const id of [...s.zones.exile]) {
      s.zones.exile = s.zones.exile.filter((x) => x !== id);
      const o = s.objects[id]!;
      s.zones.graveyard[o.owner]!.push(id);
      o.zone = 'graveyard';
    }
    const t = activate(s, true);
    expect(life(t, 'p1')).toBe(20);
    expect(zone(t, 'graveyard').length).toBe(4);
  });
});

// ---- Goblin Psychopath's shape -----------------------------------------------------------------------------------------------------------------------------------

import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';

describe('CR 614.9, 615.7, 510.2: "Whenever ~ attacks, flip a coin. If you lose the flip, the next time it would deal combat damage this turn, it deals that damage to you instead." (Goblin Psychopath)', () => {
  const MAD = card('Test Madcap', 'Creature — Goblin', 'Whenever Test Madcap attacks or blocks, flip a coin. If you lose the flip, the next time it would deal combat damage this turn, it deals that damage to you instead.', ['3', '3']);
  const BEAR = card('Test Wall Bear', 'Creature — Bear', '', ['2', '2']);
  it('is full', () => expect(full(MAD)).toBe(true));
  function played(seed: string): GameState {
    const s0 = scenario([], { defs: [MAD], seed, p1: { battlefield: ['Test Madcap'] } });
    let s = declareAttackers(toDeclareAttackers(s0), [[find(s0, 'Test Madcap', 'battlefield', 'p1'), 'p2']]);
    for (let i = 0; i < 80 && !(s.turn.step === 'main2' || s.turn.step === 'end'); i++) {
      const p = s.pending;
      if (p === null || p === undefined) break;
      if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [p.options[0]!.id] });
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'assignDamage') s = answer(s, { kind: 'assignDamage', amounts: p.recipients.map((r: { id: string }, k: number) => ({ id: r.id, amount: k === 0 ? p.amount : 0 })) });
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    return s;
  }
  it('lost flip: the Madcap\'s 3 combat damage is dealt to its controller, not the opponent; won flip: it is dealt to the opponent as usual (both outcomes happen across seeds)', () => {
    const outcomes = new Set<string>();
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j']) {
      const s = played(seed);
      const mine = life(s, 'p1');
      const theirs = life(s, 'p2');
      if (mine === 17) {
        expect(theirs, seed).toBe(20);
        outcomes.add('lost');
      } else {
        expect([mine, theirs], seed).toEqual([20, 17]);
        outcomes.add('won');
      }
    }
    expect([...outcomes].sort()).toEqual(['lost', 'won']);
  });
});
