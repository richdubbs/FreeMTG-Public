/**
 * Questions and log lines of the game screen: a payment under "can't pay life" offers no life (CR 119.4, 119.8), a cost paid or refused is named once,
 * a split card is named by both halves outside the stack (CR 709.4), suspend's free cast and discover's refusal say what they do (CR 702.62a, 701.57a),
 * the CR 616.1 order question names the event.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, legalActions, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, advanceTo, answer, castAuto, find, passBoth, scenario } from '../m3/scenario';

const oracle = (o: Record<string, unknown>): CardDef => compileCard({ colors: [], ...o } as unknown as OracleCard);
const logText = (s: GameState): string[] => s.log.map((e) => (typeof e === 'string' ? e : (e as { text: string }).text));
const target = (id: string) => ({ kind: 'chooseTargets' as const, targets: [{ kind: 'object' as const, id }] });
const targetPlayer = (id: string) => ({ kind: 'chooseTargets' as const, targets: [{ kind: 'player' as const, id }] });

const WITCH = oracle({
  name: 'Sedgemoor Witch', layout: 'normal', mana_cost: '{2}{B}', type_line: 'Creature — Human Warlock', power: '3', toughness: '2', cmc: 3, colors: ['B'], keywords: ['Magecraft', 'Menace', 'Ward'],
  oracle_text: 'Menace\nWard—Pay 3 life. (Whenever this creature becomes the target of a spell or ability an opponent controls, counter it unless that player pays 3 life.)\nMagecraft — Whenever you cast or copy an instant or sorcery spell, create a 1/1 black and green Pest creature token with "When this token dies, you gain 1 life."',
});
const VISION = oracle({
  name: 'Ancestral Vision', layout: 'normal', mana_cost: '', type_line: 'Sorcery', cmc: 0, colors: ['U'], keywords: ['Suspend'],
  oracle_text: 'Suspend 4—{U} (Rather than cast this card from your hand, pay {U} and exile it with four time counters on it. At the beginning of your upkeep, remove a time counter. When the last is removed, you may cast it without paying its mana cost.)\nTarget player draws three cards.',
});
const APPRAISER = oracle({
  name: 'Geological Appraiser', layout: 'normal', mana_cost: '{2}{R}{R}', type_line: 'Creature — Human Artificer', power: '3', toughness: '2', cmc: 4, colors: ['R'], keywords: ['Discover'],
  oracle_text: 'When this creature enters, if you cast it, discover 3. (Exile cards from the top of your library until you exile a nonland card with mana value 3 or less. Cast it without paying its mana cost or put it into your hand. Put the rest on the bottom in a random order.)',
});
const LENG = oracle({
  name: 'Library of Leng', layout: 'normal', mana_cost: '{1}', type_line: 'Artifact', cmc: 1,
  oracle_text: 'You have no maximum hand size.\nIf an effect causes you to discard a card, discard it, but you may put it on top of your library instead of into your graveyard.',
});
const MIND_ROT = oracle({ name: 'Mind Rot', layout: 'normal', mana_cost: '{2}{B}', type_line: 'Sorcery', cmc: 3, colors: ['B'], oracle_text: 'Target player discards two cards.' });

/** Answers yes to every yes/no and the first option of every other question, until priority; returns the prompts seen. */
function run(s: GameState, seen: string[] = [], limit = 30): GameState {
  let t = s;
  for (let i = 0; i < limit && t.pending && t.pending.kind !== 'priority'; i++) {
    const d = t.pending as unknown as { kind: string; prompt: string; options?: { id: string }[]; min?: number };
    seen.push(d.prompt);
    if (d.kind === 'yesNo') t = answer(t, { kind: 'yesNo', yes: true });
    else if (d.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseReplacement') t = answer(t, { kind: 'chooseReplacement', id: d.options![0]!.id });
    else break;
  }
  return t;
}

describe("CR 119.4, 119.8: Platinum Emperion's \"you can't pay life\" and a Phyrexian symbol", () => {
  function probe(): GameState {
    let s = scenario(['Platinum Emperion', 'Gitaxian Probe', 'Island'], { p1: { battlefield: ['Platinum Emperion', 'Island'], hand: ['Gitaxian Probe'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Gitaxian Probe', 'hand') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, targetPlayer('p2'));
    return s;
  }
  it('the payment says life cannot be paid', () => {
    const s = probe();
    expect(s.pending?.kind).toBe('payCost');
    expect((s.pending as { noLifePayment?: true }).noLifePayment).toBe(true);
  });
  it('choosing to pay the symbol with life is refused with the reason, not "the mana in your pool"', () => {
    const s = probe();
    const r = applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'payCost', auto: false, activations: [], lifeForPhyrexian: [0] } } as never);
    expect(r.error?.message).toMatch(/can't pay 2 life/);
    expect(r.error?.message).toMatch(/can't pay life/);
    expect(r.error?.message).not.toMatch(/mana in your pool/);
  });
  it('without Emperion the symbol may still be paid with life', () => {
    let s = scenario(['Gitaxian Probe', 'Island'], { p1: { battlefield: ['Island'], hand: ['Gitaxian Probe'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Gitaxian Probe', 'hand') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, targetPlayer('p2'));
    expect((s.pending as { noLifePayment?: true }).noLifePayment).toBeUndefined();
  });
});

describe('a cost named once in the log', () => {
  it('ward "Pay 3 life" is logged as "pays 3 life"', () => {
    let s = scenario(['Lightning Bolt', 'Mountain'], { defs: [WITCH], p1: { battlefield: ['Mountain'], hand: ['Lightning Bolt'] }, p2: { battlefield: ['Sedgemoor Witch'] } });
    s = castAuto(s, 'Lightning Bolt', { answers: [target(find(s, 'Sedgemoor Witch', 'battlefield'))] });
    s = run(passBoth(s));
    const lines = logText(s);
    expect(lines.some((l) => /Alice pays 3 life\./.test(l))).toBe(true);
    expect(lines.some((l) => /pays Pay /.test(l))).toBe(false);
  });
  it('a refused ward payment is logged as "doesn\'t pay 3 life"', () => {
    let s = scenario(['Lightning Bolt', 'Mountain'], { defs: [WITCH], p1: { battlefield: ['Mountain'], hand: ['Lightning Bolt'] }, p2: { battlefield: ['Sedgemoor Witch'] } });
    s = castAuto(s, 'Lightning Bolt', { answers: [target(find(s, 'Sedgemoor Witch', 'battlefield'))] });
    s = passBoth(s);
    for (let i = 0; i < 6 && s.pending?.kind !== 'yesNo'; i++) s = passBoth(s);
    s = answer(s, { kind: 'yesNo', yes: false });
    const lines = logText(s);
    expect(lines.some((l) => /Alice doesn't pay 3 life\./.test(l))).toBe(true);
    expect(lines.some((l) => /pay Pay /.test(l))).toBe(false);
  });
});

describe('CR 709.4: a split card outside the stack is named by both halves', () => {
  it('"draws Fire // Ice", not "draws Fire"', () => {
    let s = scenario(['Fire // Ice'], { p1: { library: ['Fire // Ice', 'Fire // Ice'] } });
    s = advanceTo(s, 3, 'main1');
    const own = s.log.map((e) => (e as { privateText?: { text: string } }).privateText?.text ?? '');
    expect(own.some((l) => /^Alice draws Fire \/\/ Ice\.$/.test(l))).toBe(true);
    expect(own.some((l) => /^Alice draws Fire\.$/.test(l))).toBe(false);
  });
});

describe('CR 702.62a: the cast at the last time counter is without paying the mana cost', () => {
  it('asks "Cast Ancestral Vision without paying its mana cost?"', () => {
    let s = scenario(['Island'], { defs: [VISION], p1: { battlefield: ['Island'], hand: ['Ancestral Vision'], library: Array(12).fill('Island') }, p2: { library: Array(12).fill('Island') } });
    s = act(s, legalActions(s, 'p1').find((a) => /^Suspend Ancestral Vision/.test(a.label))!.action);
    let q: string | undefined;
    for (let i = 0; i < 400 && s.pending && q === undefined; i++) {
      const d = s.pending;
      if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'yesNo' && /Ancestral Vision/.test(d.prompt)) q = d.prompt;
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    expect(q).toBe('Cast Ancestral Vision without paying its mana cost?'); // the free cast needs no cost name (test/bugs/suspend-cast-prompt.test.ts)
  });
});

describe("CR 701.57a: discover's refusal puts the card into its owner's hand", () => {
  it('the "no" button says so', () => {
    let s = scenario(['Mountain', 'Lightning Bolt'], { defs: [APPRAISER], p1: { battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain'], hand: ['Geological Appraiser'], library: ['Lightning Bolt', 'Mountain'] } });
    s = passBoth(castAuto(s, 'Geological Appraiser'));
    for (let i = 0; i < 6 && !(s.pending?.kind === 'yesNo' && /Cast Lightning Bolt/.test(s.pending.prompt)); i++) {
      if (s.pending?.kind === 'priority') s = passBoth(s);
      else s = run(s, [], 1);
    }
    const d = s.pending as { kind: string; prompt: string; noLabel?: string };
    expect(d.prompt).toBe('Cast Lightning Bolt without paying its mana cost?');
    expect(d.noLabel).toBe("Don't cast it: put it into your hand");
  });
});

describe('CR 616.1: the order question names the event it is about', () => {
  it('two Library of Leng and a discard: the question names the discarded card', () => {
    let s = scenario(['Swamp', 'Grizzly Bears', 'Hill Giant'], {
      defs: [LENG, MIND_ROT], p1: { battlefield: ['Swamp', 'Swamp', 'Swamp'], hand: ['Mind Rot'] }, p2: { battlefield: ['Library of Leng', 'Library of Leng'], hand: ['Grizzly Bears', 'Hill Giant'] },
    });
    s = castAuto(s, 'Mind Rot', { answers: [targetPlayer('p2')] });
    s = passBoth(s);
    const seen: string[] = [];
    const labels: string[][] = [];
    for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending as unknown as { kind: string; prompt: string; options?: { id: string; label: string }[]; min?: number; max?: number };
      seen.push(d.prompt);
      if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d.options as unknown as string[]).slice(0, d.min ?? 2) });
      else if (d.kind === 'chooseReplacement') { labels.push(d.options!.map((o) => o.label)); s = answer(s, { kind: 'chooseReplacement', id: d.options![0]!.id }); }
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
      else break;
    }
    const order = seen.filter((p) => p.startsWith('Choose which replacement'));
    expect(order.length).toBeGreaterThan(0);
    for (const p of order) expect(p).toMatch(/to apply first to (Grizzly Bears|Hill Giant) being discarded\.$/);
    for (const l of labels) expect(new Set(l).size).toBe(l.length);
  });
});

describe('CR 616.1: the order question about damage', () => {
  it('two Giselas and a Lightning Bolt: the question names the damage, its source and its recipient', () => {
    const G = 'Gisela, Blade of Goldnight';
    let s = scenario([G, 'Lightning Bolt', 'Mountain'], { p1: { battlefield: [G, 'Mountain'], hand: ['Lightning Bolt'] }, p2: { battlefield: [G] } });
    s = castAuto(s, 'Lightning Bolt', { answers: [target(find(s, G, 'battlefield', 'p2'))] });
    const seen: string[] = [];
    run(passBoth(s), seen);
    expect(seen).toContain(`Choose which replacement or prevention effect to apply first to 3 damage from Lightning Bolt to ${G}.`);
  });
});

describe('CR 712.12: a modal double-faced card played as its land face is named by that face', () => {
  it('"As Agadeem, the Undercrypt enters, you may pay 3 life", and the payment is logged for it', () => {
    const MDFC = "Agadeem's Awakening // Agadeem, the Undercrypt";
    let s = scenario([MDFC], { p1: { hand: [MDFC] } });
    const play = legalActions(s, 'p1').find((a) => /^Play Agadeem, the Undercrypt/.test(a.label))!;
    s = act(s, play.action);
    const d = s.pending as { kind: string; prompt: string };
    expect(d.kind).toBe('yesNo');
    expect(d.prompt).toBe("As Agadeem, the Undercrypt enters, you may pay 3 life. If you don't, it enters tapped.");
    s = answer(s, { kind: 'yesNo', yes: true });
    expect(logText(s).some((l) => /paying the cost of Agadeem, the Undercrypt\)/.test(l))).toBe(true);
    expect(logText(s).some((l) => /Agadeem's Awakening/.test(l))).toBe(false);
  });
});
