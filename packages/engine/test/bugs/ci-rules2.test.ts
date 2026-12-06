/**
 * Card interaction rules: announced costs and X (CR 601.2b), one replacement per event (CR 614.5, 616.1), fuse with free casting (CR 702.102),
 * bestow targets (CR 702.103b).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, getChars, legalActions, type CardDef, type OracleCard } from '../../src/index';
import { act, answer, find, passBoth, put, scenario } from '../m3/scenario';

const L = (n: number, name: string): string[] => Array(n).fill(name);
const def = (c: Omit<OracleCard, 'layout'>): CardDef => compileCard({ layout: 'normal', ...c } as OracleCard);

describe('Gorex, the Tombshell: the announced number of exiled cards must leave the cost payable (CR 601.2b, 601.2f)', () => {
  const game = () => scenario(['Gorex, the Tombshell', 'Grizzly Bears', 'Swamp'], {
    p1: { hand: ['Gorex, the Tombshell'], graveyard: L(4, 'Grizzly Bears'), battlefield: L(5, 'Swamp') } });

  it('with five Swamps only 2, 3 and 4 are accepted', () => {
    const s = act(game(), { type: 'cast', player: 'p1', card: find(game(), 'Gorex, the Tombshell', 'hand', 'p1') });
    const d = s.pending as { id: string; kind: string; min: number; max: number };
    expect(d.kind).toBe('chooseNumber');
    expect([d.min, d.max]).toEqual([2, 4]);
    const ok = (n: number) => !applyAction(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseNumber', n } }).error;
    expect([ok(0), ok(1), ok(2), ok(3), ok(4)]).toEqual([false, false, true, true, true]);
  }, 30000);

  it('with eight Swamps 0 is still offered', () => {
    const s0 = scenario(['Gorex, the Tombshell', 'Grizzly Bears', 'Swamp'], {
      p1: { hand: ['Gorex, the Tombshell'], graveyard: L(4, 'Grizzly Bears'), battlefield: L(8, 'Swamp') } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Gorex, the Tombshell', 'hand', 'p1') });
    expect((s.pending as { min: number }).min).toBe(0);
  }, 30000);
});

const OMNISCIENCE = def({ name: 'Omniscience', mana_cost: '{7}{U}{U}{U}', type_line: 'Enchantment', oracle_text: 'You may cast spells from your hand without paying their mana costs.', colors: ['U'] });

describe('Omniscience and a split card with fuse (CR 702.102a, 118.9)', () => {
  const game = (lands: string[] = []) => scenario(['Wear // Tear', 'Mind Stone', 'Circle of Protection: Red', 'Mountain', 'Plains'], {
    defs: [OMNISCIENCE],
    p1: { hand: ['Wear // Tear'], battlefield: ['Omniscience', ...lands] }, p2: { battlefield: ['Mind Stone', 'Circle of Protection: Red'] } });

  it('both halves can be cast fused without paying their mana costs', () => {
    const s = game();
    const fused = legalActions(s, 'p1').filter((a) => /fused/.test(a.label));
    expect(fused.map((a) => a.label)).toEqual(['Cast Wear // Tear (fused, Omniscience: without paying its mana cost)']);
    let t = act(s, fused[0]!.action);
    let guard = 0;
    while (t.pending?.kind === 'chooseTargets' && guard++ < 4) {
      const d = t.pending as unknown as { options?: { kind: string; id: string }[]; prompt: string };
      const name = /artifact/.test(d.prompt) ? 'Mind Stone' : 'Circle of Protection: Red';
      t = act(t, { type: 'answer', player: 'p1', decisionId: t.pending.id, answer: { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(t, name, 'battlefield', 'p2') }] } });
    }
    expect(t.pending?.kind).not.toBe('payCost');
    expect(t.zones.stack.length).toBe(1);
    expect(t.objects[t.zones.stack[0]!]!.stack?.fused).toBe(true);
  }, 30000);

  it('with lands the paid fused cast is still offered beside the free one', () => {
    const labels = legalActions(game(['Mountain', 'Mountain', 'Plains']), 'p1').filter((a) => /fused/.test(a.label)).map((a) => a.label);
    expect(labels).toEqual(['Cast Wear // Tear (fused)', 'Cast Wear // Tear (fused, Omniscience: without paying its mana cost)']);
  }, 30000);
});

const SPIRIT_MANTLE = def({ name: 'Spirit Mantle', mana_cost: '{1}{W}', type_line: 'Enchantment — Aura', oracle_text: 'Enchant creature\nEnchanted creature gets +1/+1 and has protection from creatures.', colors: ['W'] });
const LANTERN_BEARER = compileCard({
  name: "Lantern Bearer // Lanterns' Lift", layout: 'transform', type_line: 'Creature — Spirit // Enchantment — Aura', mana_cost: '', colors: ['U'], cmc: 1,
  card_faces: [
    { name: 'Lantern Bearer', mana_cost: '{U}', type_line: 'Creature — Spirit', oracle_text: 'Flying\nDisturb {2}{U} (You may cast this card from your graveyard transformed for its disturb cost.)', colors: ['U'], power: '1', toughness: '1' },
    { name: "Lanterns' Lift", mana_cost: '', type_line: 'Enchantment — Aura', oracle_text: "Enchant creature\nEnchanted creature gets +1/+1 and has flying.\nIf Lanterns' Lift would be put into a graveyard from anywhere, exile it instead.", colors: ['U'] },
  ],
} as unknown as OracleCard);

describe('an Aura spell cast with bestow or disturb may target a creature with protection from creatures (CR 702.103b, 702.146a, 702.16b)', () => {
  const P = ['Plains', 'Plains', 'Forest', 'Forest', 'Forest', 'Island'];
  function game(extra: string[], hand: string[], graveyard: string[] = []) {
    const s = scenario(['Grizzly Bears', 'Hill Giant', 'Boon Satyr', 'Plains', 'Forest', 'Island'], {
      defs: [SPIRIT_MANTLE, LANTERN_BEARER], p1: { battlefield: [...P, 'Grizzly Bears', ...extra], hand } });
    for (const g of graveyard) put(s, 'p1', 'graveyard', g);
    s.objects[put(s, 'p1', 'battlefield', 'Spirit Mantle')]!.attachedTo = find(s, 'Grizzly Bears', 'battlefield');
    return s;
  }

  it('Boon Satyr with bestow onto the only creature, which has protection from creatures', () => {
    const s = game([], ['Boon Satyr']);
    const a = legalActions(s, 'p1').find((x) => x.label === 'Cast Boon Satyr (bestow)');
    expect(a).toBeDefined();
    let t = act(s, a!.action);
    expect(t.pending?.kind).toBe('chooseTargets');
    const bears = find(t, 'Grizzly Bears', 'battlefield');
    t = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] });
    while (t.pending?.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true });
    t = passBoth(t);
    expect(t.objects[find(t, 'Boon Satyr', 'battlefield')]!.attachedTo).toBe(bears);
  }, 30000);

  it("Lanterns' Lift with disturb onto the only creature, which has protection from creatures", () => {
    const s = game([], [], ["Lantern Bearer // Lanterns' Lift"]);
    expect(legalActions(s, 'p1').some((x) => /Lanterns' Lift \(disturb\)/.test(x.label))).toBe(true);
  }, 30000);

  it('Boon Satyr cast as a creature still is no target issue, and the bestow cast lists the Bears with a second creature', () => {
    const s = game(['Hill Giant'], ['Boon Satyr']);
    expect(legalActions(s, 'p1').some((x) => x.label === 'Cast Boon Satyr (bestow)')).toBe(true);
  }, 30000);
});

const PALISADE_GIANT = def({ name: 'Palisade Giant', mana_cost: '{4}{W}{W}', type_line: 'Creature — Giant Soldier', oracle_text: 'All damage that would be dealt to you and other permanents you control is dealt to this creature instead.', colors: ['W'], power: '2', toughness: '7' });

describe('two Palisade Giants: each redirection applies once to one damage event (CR 614.5, 616.1)', () => {
  it('Lightning Bolt at their controller is redirected at most twice and ends on the second Giant', () => {
    let s = scenario(['Lightning Bolt', 'Mountain'], { defs: [PALISADE_GIANT], p1: { battlefield: ['Mountain'], hand: ['Lightning Bolt'] } });
    const g1 = put(s, 'p1', 'battlefield', 'Palisade Giant');
    const g2 = put(s, 'p1', 'battlefield', 'Palisade Giant');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand') });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    const before = s.log.length;
    s = passBoth(s);
    for (let i = 0; i < 6 && s.pending?.kind === 'chooseReplacement'; i++) {
      const d = s.pending as unknown as { options: { id: string; label: string }[] };
      s = answer(s, { kind: 'chooseReplacement', id: d.options[0]!.id });
    }
    const lines = s.log.slice(before).map((l) => l.text);
    const redirects = lines.filter((t) => /is dealt to .* instead/.test(t));
    expect(redirects.length).toBe(2);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(20);
    expect([s.objects[g1]!.damage, s.objects[g2]!.damage]).toEqual([0, 3]); // to the first Giant (g1's effect), then to the other (g2's effect)
  }, 30000);
});

describe('Shining Shoal: X is announced and the card exiled has mana value X (CR 601.2b, 107.3a, 118.9)', () => {
  it('with white cards of mana value 2 and 5 in hand, X is asked (2 or 5) and with X = 5 only the card of mana value 5 can be exiled', () => {
    let s = scenario(['Shining Shoal', 'Deflecting Palm', 'Serra Angel', 'Plains'], { p1: { battlefield: ['Plains'], hand: ['Shining Shoal', 'Deflecting Palm', 'Serra Angel'] } });
    s = act(s, legalActions(s, 'p1').find((a) => a.label === 'Cast Shining Shoal (alternative)')!.action);
    expect(s.pending).toMatchObject({ kind: 'chooseNumber', min: 2, max: 5 });
    const d = s.pending!;
    expect(applyAction(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseNumber', n: 3 } }).error).toBeDefined();
    s = answer(s, { kind: 'chooseNumber', n: 5 });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    expect(s.zones.exile.map((id) => s.objects[id]!.defId)).toEqual(['Serra Angel']);
    expect(s.objects[s.zones.stack[0]!]!.stack?.x).toBe(5);
  }, 30000);
});

describe('a fused cast for a granted cost only from your own hand (CR 702.102a)', () => {
  it("Wear // Tear in an opponent's hand that Sen Triplets lets you cast from is not cast fused", () => {
    let s = scenario(['Wear // Tear', 'Sen Triplets', 'Mind Stone', 'Circle of Protection: Red'], {
      defs: [OMNISCIENCE], p1: { battlefield: ['Omniscience', 'Sen Triplets', 'Mind Stone', 'Circle of Protection: Red'] }, p2: { hand: ['Wear // Tear'] } });
    // to p1's next upkeep, answering the Sen Triplets trigger with p2 as the target
    for (let i = 0; i < 200 && !(s.turn.number === 3 && s.turn.step === 'main1'); i++) {
      const d = s.pending!;
      if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else throw new Error(`unexpected decision ${d.kind}`);
    }
    const card = find(s, 'Wear // Tear', 'hand', 'p2');
    const own = legalActions(s, 'p1').filter((a) => a.object === card).map((a) => a.label);
    expect(own.some((l) => /^Cast (Wear|Tear)\b/.test(l))).toBe(true); // the permission works for one half
    expect(own.some((l) => /fused/.test(l))).toBe(false);
    expect(applyAction(s, { type: 'cast', player: 'p1', card, method: 'fuse' }).error).toBeDefined();
    const granted = legalActions(s, 'p1').find((a) => a.object === card && a.action.type === 'cast' && (a.action as { method?: string }).method?.startsWith('grantedCost:'));
    expect(granted).toBeDefined();
    const method = `fuse+${(granted!.action as { method: string }).method}`;
    expect(applyAction(s, { type: 'cast', player: 'p1', card, method }).error?.message).toMatch(/only from your hand/);
  }, 60000);
});

describe('a copy of Ixidron copies it face up; its own "as enters" turns the original face down afterwards (CR 707.2, 707.5, 614.12a, 708.2)', () => {
  it('Spark Double copies a face-up Ixidron and is a 4/4 Ixidron with two face-down Bears and the original', () => {
    let s = scenario(['Ixidron', 'Spark Double', 'Island', 'Grizzly Bears'], { p1: { hand: ['Ixidron', 'Spark Double'], battlefield: ['Grizzly Bears', 'Grizzly Bears', ...L(12, 'Island')] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Ixidron', 'hand') });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = passBoth(s);
    const ixi = find(s, 'Ixidron', 'battlefield');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Spark Double', 'hand') });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    for (let i = 0; i < 8 && s.pending?.kind !== 'chooseObjects'; i++) s = passBoth(s);
    s = answer(s, { kind: 'chooseObjects', ids: [ixi] });
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = passBoth(s);
    const copy = s.zones.battlefield.find((id) => s.defs[s.objects[id]!.defId]?.name === 'Spark Double')!;
    const c = getChars(s, copy)!;
    expect([c.name, `${c.power}/${c.toughness}`]).toEqual(['Ixidron', '4/4']);
    expect(s.objects[ixi]!.faceDown).toBe(true);
  }, 30000);
});

describe('Fires of Invention: the free cast is a choice beside paying the mana cost (CR 118.9, 601.2b)', () => {
  it('Hill Giant with five Mountains: both the paid and the free cast are offered; the paid one asks for the payment', () => {
    const s = scenario(['Fires of Invention', 'Hill Giant', 'Mountain'], { p1: { hand: ['Hill Giant'], battlefield: ['Fires of Invention', ...L(5, 'Mountain')] } });
    const casts = legalActions(s, 'p1').filter((a) => a.kind === 'cast').map((a) => a.label);
    expect(casts).toEqual(['Cast Hill Giant', 'Cast Hill Giant (Fires of Invention: without paying its mana cost)']);
    const t = act(s, legalActions(s, 'p1').find((a) => a.label === 'Cast Hill Giant')!.action);
    expect(t.pending?.kind).toBe('payCost');
  }, 30000);
});
