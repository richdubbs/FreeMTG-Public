/**
 * Group E, round edh-e-127: the readings of the round played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * Each group has its negative cases. CR cites are from memory: UNVERIFIED.
 *
 *   CR 404.2, 602.5b, 113.6m    "{0}: Return this card from your graveyard to the battlefield. Activate only if three or more creature cards are above this card." (Ashen Ghoul)
 *   CR 506.3, 508.5, 115.1      "Whenever this creature attacks, another target creature attacking the same player or planeswalker gains flying until end of turn." (Kitesail Skirmisher)
 *   CR 303.4a, 702.5a, 701.23   "... search your library for an Aura card with enchant creature ..." (Tallowisp)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find, legal, scenario } from '../../m3/scenario';
import { act as mact, answer as manswer, find as mfind, mpScenario } from '../../m12/rules/helpers';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';
import { getChars } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
/** Every ability of the card automated. */
const automated = (d: CardDef): boolean => !JSON.stringify(d.faces).includes('"op":"manual"') && !JSON.stringify(d.faces).includes('"cond":"ask"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

describe('CR 404.2, 602.5b, 113.6m: "Activate only if three or more creature cards are above this card."', () => {
  const HOUND = card('Test Grave Hound', 'Creature — Zombie Dog', '{0}: Return this card from your graveyard to the battlefield. Activate only if three or more creature cards are above this card.', ['2', '2'], '{B}');
  const UPKEEP = card('Test Grave Hag', 'Creature — Zombie Hag', '{0}: Return this card from your graveyard to the battlefield. Activate only during your upkeep and only if three or more creature cards are above this card.', ['2', '2'], '{B}');
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['3', '3'], '{3}');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
  const ELF = card('Test Elf', 'Creature — Elf', '', ['1', '1'], '{G}');
  const ROCK = card('Test Rock', 'Artifact', '', undefined, '{1}');
  const defs = [HOUND, UPKEEP, OGRE, BEAR, ELF, ROCK];
  const offered = (gy: string[], who = 'Test Grave Hound'): boolean => {
    const s = scenario([], { p1: { graveyard: gy }, defs });
    return legal(s, 'p1', 'activate').some((a) => a.object === find(s, who, 'graveyard', 'p1'));
  };
  it('is automated, with no "ask" left over (the position is read by the engine)', () => {
    expect(automated(HOUND)).toBe(true);
    expect(automated(UPKEEP)).toBe(true);
  });
  it('is offered with three creature cards above it, and returns the card to the battlefield', () => {
    expect(offered(['Test Grave Hound', 'Test Ogre', 'Test Bear', 'Test Elf'])).toBe(true);
    const s0 = scenario([], { p1: { graveyard: ['Test Grave Hound', 'Test Ogre', 'Test Bear', 'Test Elf'] }, defs });
    const la = legal(s0, 'p1', 'activate').find((a) => a.object === find(s0, 'Test Grave Hound', 'graveyard', 'p1'))!;
    let s = act(s0, la.action);
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = act(act(s, { type: 'pass', player: 'p1' }), { type: 'pass', player: 'p2' });
    expect(s.zones.battlefield.map((id) => s.objects[id]!.defId)).toContain('Test Grave Hound');
  });
  it('is offered with more than three above it', () => {
    expect(offered(['Test Grave Hound', 'Test Ogre', 'Test Bear', 'Test Elf', 'Test Ogre'])).toBe(true);
  });
  it('NEGATIVE: not with only two creature cards above it', () => {
    expect(offered(['Test Grave Hound', 'Test Ogre', 'Test Bear'])).toBe(false);
  });
  it('NEGATIVE: a card above it that is not a creature card does not count', () => {
    expect(offered(['Test Grave Hound', 'Test Ogre', 'Test Rock', 'Test Bear'])).toBe(false);
    expect(offered(['Test Grave Hound', 'Test Ogre', 'Test Rock', 'Test Bear', 'Test Elf'])).toBe(true);
  });
  it('NEGATIVE: creature cards BELOW it (further from the top) do not count', () => {
    expect(offered(['Test Ogre', 'Test Bear', 'Test Elf', 'Test Grave Hound'])).toBe(false);
    expect(offered(['Test Ogre', 'Test Bear', 'Test Grave Hound', 'Test Elf', 'Test Ogre'])).toBe(false);
  });
  it('NEGATIVE: the upkeep wording is not offered in the main phase even with the cards above it', () => {
    expect(offered(['Test Grave Hag', 'Test Ogre', 'Test Bear', 'Test Elf'], 'Test Grave Hag')).toBe(false);
  });
  it('the upkeep wording is offered in the upkeep step with the cards above it', () => {
    let s = scenario([], { p1: { graveyard: ['Test Grave Hag', 'Test Ogre', 'Test Bear', 'Test Elf'] }, defs });
    // pass through the turn to p1's next upkeep (p2's turn is in between)
    for (let i = 0; i < 400 && !(s.turn.activePlayer === 'p1' && s.turn.step === 'upkeep' && s.turn.number > 1); i++) {
      if (s.pending?.kind !== 'priority') break;
      s = act(s, { type: 'pass', player: s.pending.player });
    }
    expect(s.turn.step).toBe('upkeep');
    expect(legal(s, 'p1', 'activate').some((a) => a.object === find(s, 'Test Grave Hag', 'graveyard', 'p1'))).toBe(true);
  });
});

describe('CR 506.3, 508.5, 115.1: "another target creature attacking the same player or planeswalker"', () => {
  const SKIRMISHER = card('Test Kite Scout', 'Creature — Human Scout', 'Whenever this creature attacks, another target creature attacking the same player or planeswalker gains flying until end of turn.', ['1', '1']);
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['3', '3']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const ELF = card('Test Elf', 'Creature — Elf', '', ['1', '1']);
  const WALKER = compileCard({ name: 'Test Walker', layout: 'normal', mana_cost: '{3}', type_line: 'Legendary Planeswalker — Test', oracle_text: '', colors: [], loyalty: '4' } as OracleCard);
  const defs = [SKIRMISHER, OGRE, BEAR, ELF, WALKER];
  const start = (): GameState => mpScenario({ defs, zones: { p1: { battlefield: ['Test Kite Scout', 'Test Ogre', 'Test Bear', 'Test Elf'] }, p2: { battlefield: [{ name: 'Test Walker', counters: { loyalty: 4 } }] } } });
  const hasFlying = (s: GameState, id: string): boolean => getChars(s, id)!.keywords.some((k) => k.keyword === 'flying');
  type D = { kind: string; objects?: string[]; players?: string[] };
  const attackAndOffer = (attacks: [string, string][]): { s: GameState; offered: string[]; ids: { scout: string; ogre: string; bear: string; elf: string; walker: string } } => {
    const s0 = start();
    const ids = { scout: mfind(s0, 'Test Kite Scout', 'battlefield', 'p1'), ogre: mfind(s0, 'Test Ogre', 'battlefield', 'p1'), bear: mfind(s0, 'Test Bear', 'battlefield', 'p1'), elf: mfind(s0, 'Test Elf', 'battlefield', 'p1'), walker: mfind(s0, 'Test Walker', 'battlefield', 'p2') };
    const resolveId = (n: string): string => (n === 'walker' ? ids.walker : n.startsWith('p') ? n : (ids as Record<string, string>)[n]!);
    let s = toDeclareAttackers(s0);
    s = declareAttackers(s, attacks.map(([a, d]) => [(ids as Record<string, string>)[a]!, resolveId(d)] as [string, string]));
    const d = s.pending as unknown as D;
    return { s, offered: d.kind === 'chooseTargets' ? d.objects ?? [] : [], ids };
  };
  it('is automated', () => expect(automated(SKIRMISHER)).toBe(true));
  it('offers a creature attacking the same player, and not the trigger source itself', () => {
    const { s, offered, ids } = attackAndOffer([['scout', 'p2'], ['ogre', 'p2'], ['bear', 'p3']]);
    expect(offered).toContain(ids.ogre);
    expect(offered).not.toContain(ids.scout); // "another"
    expect(offered).not.toContain(ids.bear); // attacking a different player
    expect(offered).not.toContain(ids.elf); // not attacking at all
    const t = manswer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: ids.ogre }] });
    let r = t;
    for (let i = 0; i < 8 && r.zones.stack.length > 0; i++) r = mact(r, { type: 'pass', player: r.pending!.player });
    expect(hasFlying(r, ids.ogre)).toBe(true);
    expect(hasFlying(r, ids.bear)).toBe(false);
  });
  it('NEGATIVE: a creature attacking a different player is no legal target (nothing is offered when every other attacker attacks someone else)', () => {
    const { offered, ids } = attackAndOffer([['scout', 'p2'], ['ogre', 'p3'], ['bear', 'p4']]);
    expect(offered).not.toContain(ids.ogre);
    expect(offered).not.toContain(ids.bear);
  });
  it('NEGATIVE: a creature attacking a planeswalker is not attacking the same thing as one attacking its controller', () => {
    const { offered, ids } = attackAndOffer([['scout', 'p2'], ['ogre', 'walker']]);
    expect(offered).not.toContain(ids.ogre);
  });
  it('the source leaving the battlefield before the trigger resolves: it is judged by its last known information (CR 608.2h), the target stays legal', () => {
    const KILL = card('Test Kill', 'Instant', 'Destroy target creature.');
    const s0 = mpScenario({ defs: [...defs, KILL], zones: { p1: { battlefield: ['Test Kite Scout', 'Test Ogre'], hand: ['Test Kill'] } } });
    const scout = mfind(s0, 'Test Kite Scout', 'battlefield', 'p1'), ogre = mfind(s0, 'Test Ogre', 'battlefield', 'p1');
    let s = declareAttackers(toDeclareAttackers(s0), [[scout, 'p2'], [ogre, 'p2']]);
    s = manswer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: ogre }] });
    s = mact(s, { type: 'cast', player: 'p1', card: mfind(s, 'Test Kill', 'hand', 'p1') });
    for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending as unknown as { kind: string };
      if (d.kind === 'chooseTargets') s = manswer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: scout }] });
      else if (d.kind === 'payCost') s = manswer(s, { kind: 'payCost', auto: true });
      else break;
    }
    for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = mact(s, { type: 'pass', player: s.pending!.player });
    expect(s.objects[scout]?.zone).not.toBe('battlefield');
    expect(hasFlying(s, ogre)).toBe(true);
  });
  it('a creature attacking the same planeswalker is a legal target', () => {
    const { offered, ids } = attackAndOffer([['scout', 'walker'], ['ogre', 'walker'], ['bear', 'p2']]);
    expect(offered).toContain(ids.ogre);
    expect(offered).not.toContain(ids.bear);
  });
});

describe('CR 303.4a, 702.5a, 701.23a: "an Aura card with enchant creature"', () => {
  const WISP = card('Test Aura Wisp', 'Creature — Spirit', 'Whenever you cast a Spirit or Arcane spell, you may search your library for an Aura card with enchant creature, reveal it, put it into your hand, then shuffle.', ['1', '1']);
  const SPIRIT = card('Test Little Spirit', 'Creature — Spirit', '', ['1', '1']);
  const AURA_CREATURE = card('Test Creature Aura', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.');
  const AURA_LAND = card('Test Land Aura', 'Enchantment — Aura', 'Enchant land\nEnchanted land has "{T}: Add {G}."');
  const AURA_YOURS = card('Test Mine Aura', 'Enchantment — Aura', 'Enchant creature you control\nEnchanted creature gets +2/+2.');
  const NOT_AURA = card('Test Plain Rock', 'Artifact', '');
  const defs = [WISP, SPIRIT, AURA_CREATURE, AURA_LAND, AURA_YOURS, NOT_AURA];
  const run = (library: string[]): string[] => {
    const s0 = scenario([], { p1: { battlefield: ['Test Aura Wisp'], hand: ['Test Little Spirit'], library }, defs });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Little Spirit', 'hand', 'p1') });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    for (let i = 0; i < 12 && s.pending; i++) {
      const d = s.pending as unknown as { kind: string; options?: string[]; min?: number; max?: number; player: string };
      if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = act(s, { type: 'pass', player: d.player }); continue; }
      if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d.options ?? []).slice(0, d.max ?? 1) });
      else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(d.options as unknown as { id: string }[])[0]!.id] });
      else break;
    }
    return s.zones.hand.p1!.map((id) => s.objects[id]!.defId);
  };
  it('is automated', () => expect(automated(WISP)).toBe(true));
  it('finds an Aura whose restriction is exactly "enchant creature"', () => {
    expect(run(['Test Creature Aura'])).toContain('Test Creature Aura');
  });
  it('NEGATIVE: an Aura that enchants a land, one that enchants "a creature you control", and a non-Aura are not found', () => {
    const hand = run(['Test Land Aura', 'Test Mine Aura', 'Test Plain Rock']);
    expect(hand).not.toContain('Test Land Aura');
    expect(hand).not.toContain('Test Mine Aura');
    expect(hand).not.toContain('Test Plain Rock');
  });
});
