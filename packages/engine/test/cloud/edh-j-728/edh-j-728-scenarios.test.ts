/**
 * edh-j-728 (Commander replacement worker 728, piles): the round's reading played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) attacks, Bob (p2) defends. The rulings were fetched from Scryfall; the CR cites are from memory (unverified).
 *
 *   CR 700.3, 700.3a, 700.3d, 506.2, 509.1b, 608.2d   "Whenever one or more creatures you control attack, each defending player divides all creatures without flying they control into a "left" pile and a "right" pile.
 *                                                    Then, for each attacking creature you control, choose "left" or "right." That creature can't be blocked this combat except by creatures with flying and
 *                                                    creatures in a pile with the chosen label."
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass, scenario } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;

const RIVER = card('Test Torrent', 'Enchantment', 'Whenever one or more creatures you control attack, each defending player divides all creatures without flying they control into a "left" pile and a "right" pile. Then, for each attacking creature you control, choose "left" or "right." That creature can\'t be blocked this combat except by creatures with flying and creatures in a pile with the chosen label.');
const WOLF = (n: string): CardDef => card(`Test Wolf ${n}`, 'Creature — Wolf', '', { pt: ['2', '2'] });
const OX = card('Test Ox', 'Creature — Ox', '', { pt: ['2', '2'] });
const ELK = card('Test Elk', 'Creature — Elk', '', { pt: ['2', '2'] });
const HAWK = card('Test Hawk', 'Creature — Bird', 'Flying', { pt: ['1', '1'] });
const defs = [RIVER, WOLF('A'), WOLF('B'), OX, ELK, HAWK];

/** Everyone passes (declaring no attackers and no blockers) until `turn`'s declare attackers decision is asked. */
function toAttack(s0: GameState, turn: number): GameState {
  let s = s0;
  for (let guard = 0; guard < 600; guard++) {
    const d = s.pending;
    if (d?.kind === 'declareAttackers' && s.turn.number === turn) return s;
    if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (d?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else s = pass(s);
  }
  throw new Error(`could not reach the attackers of turn ${turn}`);
}

interface Asked { kind: string; player: PlayerId; options: string[]; prompt: string }
/**
 * Plays the trigger: each defending player's `chooseObjects` (the cards of the "left" pile) takes the cards named by `left[player]`; each `chooseOption` (Alice's label for the attacker named in its
 * prompt) takes the label named by `labels[attacker name]`. Stops at the declare blockers decision.
 */
function settleTrigger(s0: GameState, left: Record<string, string[]>, labels: Record<string, 'left' | 'right'>, asked: Asked[] = []): GameState {
  let s = s0;
  for (let guard = 0; guard < 120; guard++) {
    const p = s.pending;
    if (!p || p.kind === 'declareBlockers') return s;
    if (p.kind === 'chooseObjects') {
      const options = p.options as string[];
      asked.push({ kind: p.kind, player: p.player, options: options.map((o) => nameOf(s, o)), prompt: String((p as unknown as { prompt?: string }).prompt) });
      const wanted = left[p.player] ?? [];
      s = answer(s, { kind: 'chooseObjects', ids: options.filter((o) => wanted.includes(nameOf(s, o))) });
    } else if (p.kind === 'chooseOption') {
      const prompt = String((p as unknown as { prompt?: string }).prompt);
      asked.push({ kind: p.kind, player: p.player, options: (p.options as { label: string }[]).map((o) => o.label), prompt });
      const who = Object.keys(labels).find((n) => prompt.includes(n));
      const want = labels[who ?? ''] === 'right' ? 'side1' : 'side0';
      s = answer(s, { kind: 'chooseOption', ids: [want] });
    } else if (p.kind === 'priority') s = pass(s);
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  throw new Error('the trigger did not settle');
}
/** Whether `blocker` may be declared as blocking `attacker` now (the declare blockers decision is pending). */
const blockOk = (s: GameState, blocker: ObjectId, attacker: ObjectId): boolean => {
  const d = s.pending;
  if (!d || d.kind !== 'declareBlockers') throw new Error(`no block declaration pending: ${d?.kind}`);
  return applyAction(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareBlockers', blocks: [{ blocker, attacker }] } }).error === undefined;
};
const attackWith = (s0: GameState, names: string[], defender: PlayerId = 'p2'): GameState => {
  const s = toAttack(s0, 1);
  return answer(s, { kind: 'declareAttackers', attacks: names.map((n) => ({ attacker: find(s, n, 'battlefield', 'p1'), defender })) });
};
const start = (extra: { p1?: string[]; p2?: string[] } = {}): GameState => scenario([], { defs, p1: { battlefield: extra.p1 ?? ['Test Torrent', 'Test Wolf A', 'Test Wolf B'] }, p2: { battlefield: extra.p2 ?? ['Test Ox', 'Test Elk', 'Test Hawk'] } });

describe('"... each defending player divides all creatures without flying they control into a "left" pile and a "right" pile. Then, for each attacking creature you control, choose "left" or "right." That creature can\'t be blocked this combat except by creatures with flying and creatures in a pile with the chosen label." (CR 700.3, 509.1b, 608.2d)', () => {
  it('is automated', () => expect(full(RIVER), JSON.stringify(RIVER.automation)).toBe(true));

  it('an attacker whose label is "left" can be blocked by the creatures of the left pile and by flyers, not by the right pile; the other attacker is the other way round', () => {
    const asked: Asked[] = [];
    const s = settleTrigger(attackWith(start(), ['Test Wolf A', 'Test Wolf B']), { p2: ['Test Ox'] }, { 'Test Wolf A': 'left', 'Test Wolf B': 'right' }, asked);
    const [wa, wb] = [find(s, 'Test Wolf A', 'battlefield', 'p1'), find(s, 'Test Wolf B', 'battlefield', 'p1')];
    const [ox, elk, hawk] = [find(s, 'Test Ox', 'battlefield', 'p2'), find(s, 'Test Elk', 'battlefield', 'p2'), find(s, 'Test Hawk', 'battlefield', 'p2')];
    expect(blockOk(s, ox, wa)).toBe(true);
    expect(blockOk(s, elk, wa)).toBe(false); // the right pile can't block the "left" attacker
    expect(blockOk(s, hawk, wa)).toBe(true); // a creature with flying always can
    expect(blockOk(s, ox, wb)).toBe(false); // the left pile can't block the "right" attacker
    expect(blockOk(s, elk, wb)).toBe(true);
    expect(blockOk(s, hawk, wb)).toBe(true);
    // Bob chose the left pile among his creatures without flying only; Alice was asked once per attacking creature, with both labels
    expect(asked.filter((a) => a.kind === 'chooseObjects')).toHaveLength(1);
    expect(asked.find((a) => a.kind === 'chooseObjects')!.options.sort()).toEqual(['Test Elk', 'Test Ox']); // the flyer is not divided
    expect(asked.filter((a) => a.kind === 'chooseOption' && a.player === 'p1')).toHaveLength(2);
  });

  it('the negative case: the restriction is about the attackers that were attacking then and ends with the combat — nothing in the next combat is restricted', () => {
    let s = settleTrigger(attackWith(start(), ['Test Wolf A']), { p2: ['Test Ox'] }, { 'Test Wolf A': 'left' });
    s = answer(s, { kind: 'declareBlockers', blocks: [] });
    for (let guard = 0; guard < 80 && !(s.pending?.kind === 'declareAttackers' && s.turn.number === 3); guard++) {
      const d = s.pending;
      if (d?.kind === 'declareAttackers' && s.turn.number === 3) break;
      if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (d?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
      else if (d?.kind === 'chooseObjects' || d?.kind === 'chooseOption') throw new Error('no trigger without attackers');
      else s = pass(s);
    }
    expect(s.turn.number).toBe(3);
    // turn 3 is Alice's again: she attacks with Wolf A again; the old choice ("left") no longer holds: the pile is divided afresh
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Test Wolf A', 'battlefield', 'p1'), defender: 'p2' }] });
    const asked: Asked[] = [];
    s = settleTrigger(s, { p2: ['Test Elk'] }, { 'Test Wolf A': 'left' }, asked);
    const [ox, elk] = [find(s, 'Test Ox', 'battlefield', 'p2'), find(s, 'Test Elk', 'battlefield', 'p2')];
    const wa = find(s, 'Test Wolf A', 'battlefield', 'p1');
    expect(blockOk(s, elk, wa)).toBe(true);
    expect(blockOk(s, ox, wa)).toBe(false);
  });

  it('a defending player with no creature without flying is asked nothing, and only flyers can block', () => {
    const asked: Asked[] = [];
    const s = settleTrigger(attackWith(start({ p2: ['Test Hawk'] }), ['Test Wolf A']), {}, { 'Test Wolf A': 'left' }, asked);
    expect(asked.filter((a) => a.player === 'p2')).toEqual([]);
    expect(asked.filter((a) => a.kind === 'chooseOption' && a.player === 'p1')).toEqual([]); // no pile to choose between
    const wa = find(s, 'Test Wolf A', 'battlefield', 'p1');
    expect(blockOk(s, find(s, 'Test Hawk', 'battlefield', 'p2'), wa)).toBe(true);
  });

  it('a creature without flying that is not in a pile of the chosen label can not block, whatever else it is (the Ox is in the right pile, the label is "left")', () => {
    const s = settleTrigger(attackWith(start({ p2: ['Test Ox', 'Test Hawk'] }), ['Test Wolf A']), { p2: [] }, { 'Test Wolf A': 'left' });
    const wa = find(s, 'Test Wolf A', 'battlefield', 'p1');
    expect(blockOk(s, find(s, 'Test Ox', 'battlefield', 'p2'), wa)).toBe(false);
    expect(blockOk(s, find(s, 'Test Hawk', 'battlefield', 'p2'), wa)).toBe(true);
  });

  it('in a game of three, every defending player divides their own creatures, and the label is chosen among the piles of the player attacked', () => {
    let s = mpScenario({ players: 3, defs, zones: { p1: { battlefield: ['Test Torrent', 'Test Wolf A'] }, p2: { battlefield: ['Test Ox', 'Test Elk'] }, p3: { battlefield: ['Test Elk', 'Test Hawk'] } } });
    s = toAttack(s, 1);
    const wa0 = find(s, 'Test Wolf A', 'battlefield', 'p1');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: wa0, defender: 'p2' }] });
    const asked: Asked[] = [];
    s = settleTrigger(s, { p2: ['Test Ox'] }, { 'Test Wolf A': 'right' }, asked);
    expect(asked.filter((a) => a.kind === 'chooseObjects').map((a) => a.player)).toEqual(['p2']); // only the player attacked divides
    const elk = find(s, 'Test Elk', 'battlefield', 'p2');
    expect(blockOk(s, find(s, 'Test Ox', 'battlefield', 'p2'), wa0)).toBe(false);
    expect(blockOk(s, elk, wa0)).toBe(true);
  });

  it('an attacked planeswalker\'s controller is a defending player and divides', () => {
    const PW = card('Test Anchorite', 'Legendary Planeswalker — Testa', '+1: You gain 1 life.');
    const withPw = [...defs, { ...PW }] as CardDef[];
    const s0 = scenario([], { defs: withPw, p1: { battlefield: ['Test Torrent', 'Test Wolf A'] }, p2: { battlefield: ['Test Ox', 'Test Elk', { name: 'Test Anchorite', counters: { loyalty: 3 } }] } } as never);
    const s1 = toAttack(s0, 1);
    const pw = findAll(s1, 'Test Anchorite', 'battlefield', 'p2')[0];
    expect(pw).toBeDefined();
    const s2 = answer(s1, { kind: 'declareAttackers', attacks: [{ attacker: find(s1, 'Test Wolf A', 'battlefield', 'p1'), defender: pw as never }] });
    const asked: Asked[] = [];
    settleTrigger(s2, { p2: ['Test Ox'] }, { 'Test Wolf A': 'left' }, asked);
    expect(asked.filter((a) => a.kind === 'chooseObjects').map((a) => a.player)).toEqual(['p2']);
  });
});
