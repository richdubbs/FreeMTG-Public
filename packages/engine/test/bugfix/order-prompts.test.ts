import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, findAll, pass, scenario } from '../m3/scenario';

/** The oracle text of the cards the fixture set lacks, compiled by the default pipeline as a game compiles them. */
const ORACLE: Record<string, Omit<OracleCard, 'layout'>> = {
  Manabarbs: { name: 'Manabarbs', mana_cost: '{3}{R}', type_line: 'Enchantment', colors: ['R'], oracle_text: 'Whenever a player taps a land for mana, this enchantment deals 1 damage to that player.' },
  'Boon Reflection': { name: 'Boon Reflection', mana_cost: '{4}{W}', type_line: 'Enchantment', colors: ['W'], oracle_text: 'If you would gain life, you gain twice that much life instead.' },
  'Grand Abolisher': { name: 'Grand Abolisher', mana_cost: '{W}{W}', type_line: 'Creature — Human Cleric', colors: ['W'], power: '2', toughness: '2', oracle_text: "During your turn, your opponents can't cast spells or activate abilities of artifacts, creatures, or enchantments." },
  'Stinkweed Imp': { name: 'Stinkweed Imp', mana_cost: '{2}{B}', type_line: 'Creature — Imp', colors: ['B'], power: '1', toughness: '2', oracle_text: 'Flying\nWhenever this creature deals combat damage to a creature, destroy that creature.\nDredge 5 (If you would draw a card, you may mill five cards instead. If you do, return this card from your graveyard to your hand.)' },
  'Golgari Grave-Troll': { name: 'Golgari Grave-Troll', mana_cost: '{4}{G}', type_line: 'Creature — Troll Skeleton', colors: ['G'], power: '0', toughness: '0', oracle_text: 'This creature enters with a +1/+1 counter on it for each creature card in your graveyard.\n{1}, Remove a +1/+1 counter from this creature: Regenerate this creature.\nDredge 6 (If you would draw a card, you may mill six cards instead. If you do, return this card from your graveyard to your hand.)' },
  Divination: { name: 'Divination', mana_cost: '{2}{U}', type_line: 'Sorcery', colors: ['U'], oracle_text: 'Draw two cards.' },
  'Mixed Blessing Test': { name: 'Mixed Blessing Test', mana_cost: '{B}', type_line: 'Sorcery', colors: ['B'], oracle_text: 'Put two +1/+1 counters on target creature you control. Put two -1/-1 counters on another target creature you control.' },
  'Obstinate Baloth': { name: 'Obstinate Baloth', mana_cost: '{2}{G}{G}', type_line: 'Creature — Beast', colors: ['G'], power: '4', toughness: '4', oracle_text: 'When this creature enters, you gain 4 life.\nIf a spell or ability an opponent controls causes you to discard this card, put it onto the battlefield instead of putting it into your graveyard.' },
  'Mind Rot': { name: 'Mind Rot', mana_cost: '{2}{B}', type_line: 'Sorcery', colors: ['B'], oracle_text: 'Target player discards two cards.' },
  'Notion Thief': { name: 'Notion Thief', mana_cost: '{2}{U}{B}', type_line: 'Creature — Human Rogue', colors: ['B', 'U'], power: '3', toughness: '1', oracle_text: 'Flash\nIf an opponent would draw a card except the first one they draw in each of their draw steps, instead that player skips that draw and you draw a card.' },
  'Test Gift of Cards': { name: 'Test Gift of Cards', mana_cost: '{2}{U}', type_line: 'Sorcery', colors: ['U'], oracle_text: 'Target player draws two cards.' },
  'Glimpse the Unthinkable': { name: 'Glimpse the Unthinkable', mana_cost: '{U}{B}', type_line: 'Sorcery', colors: ['U', 'B'], oracle_text: 'Target player mills ten cards.' },
};
const extra = (...ns: string[]): CardDef[] => ns.map((n) => compileCard({ layout: 'normal', ...ORACLE[n]! } as OracleCard));

/** Answer the pending decisions the plain way until priority (or `stop`), recording every decision of the kinds asked for. */
function drive(s: GameState, kinds: string[], o: { option?: string; player?: 'p1' | 'p2'; until?: (s: GameState) => boolean; max?: number } = {}): { s: GameState; asked: any[] } {
  const asked: any[] = [];
  for (let i = 0; i < (o.max ?? 60); i++) {
    if (o.until?.(s)) break;
    const d = s.pending as any;
    if (!d || s.result) break;
    if (kinds.includes(d.kind)) asked.push(d);
    if (d.kind === 'priority') { if (!o.until) break; s = pass(s); }
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x: any) => x.id) });
    else if (d.kind === 'chooseReplacement') s = answer(s, { kind: 'chooseReplacement', id: d.options[0].id });
    else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(d.options.find((x: any) => x.label === o.option) ?? d.options[0]).id] });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: d.players.length > 0 ? [{ kind: 'player', id: o.player ?? d.players[d.players.length - 1] }] : [{ kind: 'object', id: d.objects[0] }] });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else throw new Error(`unexpected ${d.kind}`);
  }
  return { s, asked };
}

describe('order questions', () => {
  it('Manabarbs: the triggers of several land taps are not ordered: they do the same thing (CR 603.3b)', () => {
    let s = scenario(['Plains'], { defs: extra('Manabarbs', 'Grand Abolisher'), p1: { hand: ['Grand Abolisher'], battlefield: ['Plains', 'Plains'] }, p2: { battlefield: ['Manabarbs'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Grand Abolisher', 'hand') });
    const r = drive(s, ['order']);
    expect(r.asked).toEqual([]);
    expect(r.s.zones.stack.length).toBe(3); // the creature spell and two Manabarbs triggers
  });

  it('two Manabarbs of one player and two land taps: four triggers, no order question', () => {
    let s = scenario(['Plains'], { defs: extra('Manabarbs', 'Grand Abolisher'), p1: { hand: ['Grand Abolisher'], battlefield: ['Plains', 'Plains'] }, p2: { battlefield: ['Manabarbs', 'Manabarbs'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Grand Abolisher', 'hand') });
    const r = drive(s, ['order']);
    expect(r.asked).toEqual([]);
    expect(r.s.zones.stack.length).toBe(5);
  });

  it('Bold Plagiarist: two triggers that copy different counter kinds are still ordered (the order decides whether it survives)', () => {
    let s = scenario(['Bold Plagiarist', 'Grizzly Bears', 'Swamp'], { defs: extra('Mixed Blessing Test'), p1: { hand: ['Mixed Blessing Test'], battlefield: ['Swamp', 'Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: ['Bold Plagiarist'] } });
    const bears = findAll(s, 'Grizzly Bears', 'battlefield', 'p1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Mixed Blessing Test', 'hand') });
    let ti = 0;
    for (let i = 0; i < 10 && s.pending?.kind !== 'priority'; i++) {
      const d = s.pending as any;
      s = d.kind === 'chooseTargets' ? answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bears[ti++]! }] }) : answer(s, { kind: 'payCost', auto: true });
    }
    s = pass(s);
    const r = drive(s, ['order'], { until: (t) => t.pending?.kind === 'order', max: 10 });
    expect(r.s.pending?.kind).toBe('order');
    expect((r.s.pending as any).items.length).toBe(2);
  });

  it('Blood Artist and Zulaport Cutthroat twice with Teysa Karlov, two creatures die: every row of the order question reads differently and names its source', () => {
    let s = scenario(['Blood Artist', 'Zulaport Cutthroat', 'Teysa Karlov', 'Wrath of God', 'Grizzly Bears', 'Plains'], {
      p1: { hand: ['Wrath of God'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Grizzly Bears'] },
      p2: { battlefield: ['Blood Artist', 'Blood Artist', 'Zulaport Cutthroat', 'Zulaport Cutthroat', 'Teysa Karlov'] },
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Wrath of God', 'hand') });
    s = drive(s, []).s;
    s = pass(s);
    const r = drive(s, ['order'], { until: (t) => t.pending?.kind === 'order', max: 10 });
    const d = r.s.pending as any;
    expect(d?.kind).toBe('order');
    const ls: string[] = d.items.map((x: any) => x.label);
    expect(new Set(ls).size).toBe(ls.length);
    expect(ls.every((l) => !l.includes('~'))).toBe(true);
    expect(ls.some((l) => l.startsWith('Blood Artist #2: Whenever Blood Artist or another creature dies'))).toBe(true);
    expect(ls.some((l) => l.includes('(Grizzly Bears)'))).toBe(true);
  });

  it('two Fatespinners, the draw step chosen twice: no "which effect first" question at the draw step (CR 616.1)', () => {
    let s = scenario(['Fatespinner', 'Plains'], { p1: { battlefield: ['Fatespinner', 'Fatespinner'] } });
    const r = drive(s, ['chooseReplacement'], { option: 'draw step', until: (t) => t.turn.number === 2 && (t.turn.step === 'main1' || t.turn.step === 'precombatMain' as any) || t.turn.number > 2, max: 200 });
    expect(r.s.turn.number).toBe(2);
    expect(r.s.zones.hand['p2']!.length).toBe(s.zones.hand['p2']!.length); // the draw step was skipped
    expect(r.asked).toEqual([]);
  });

  it('a mill of ten cards with three Rest in Peace and three Dauthi Voidwalker under one player: one option per different effect, none for copies (CR 616.1)', () => {
    let s = scenario(['Rest in Peace', 'Dauthi Voidwalker', 'Island', 'Swamp', 'Grizzly Bears'], {
      defs: extra('Glimpse the Unthinkable'),
      p1: { hand: ['Glimpse the Unthinkable'], battlefield: ['Island', 'Swamp', 'Rest in Peace', 'Rest in Peace', 'Rest in Peace', 'Dauthi Voidwalker', 'Dauthi Voidwalker', 'Dauthi Voidwalker'] },
      p2: { library: Array(12).fill('Grizzly Bears') },
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Glimpse the Unthinkable', 'hand') });
    s = drive(s, []).s;
    s = pass(s);
    const r = drive(s, ['chooseReplacement'], { until: (t) => t.pending?.kind === 'priority' && t.zones.stack.length === 0, max: 80 });
    expect(findAll(r.s, 'Grizzly Bears', 'exile', 'p2').length).toBe(10);
    expect(r.asked.length).toBe(10);
    for (const d of r.asked) expect(d.options.length).toBe(2);
    for (const d of r.asked) expect(new Set(d.options.map((x: any) => x.label)).size).toBe(2);
  });

  it('two Dauthi Voidwalkers of one player and a mill: no question at all', () => {
    let s = scenario(['Dauthi Voidwalker', 'Island', 'Swamp', 'Grizzly Bears'], {
      defs: extra('Glimpse the Unthinkable'),
      p1: { hand: ['Glimpse the Unthinkable'], battlefield: ['Island', 'Swamp', 'Dauthi Voidwalker', 'Dauthi Voidwalker'] },
      p2: { library: Array(12).fill('Grizzly Bears') },
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Glimpse the Unthinkable', 'hand') });
    s = drive(s, []).s;
    s = pass(s);
    const r = drive(s, ['chooseReplacement'], { until: (t) => t.pending?.kind === 'priority' && t.zones.stack.length === 0, max: 80 });
    expect(r.asked).toEqual([]);
    expect(findAll(r.s, 'Grizzly Bears', 'exile', 'p2').length).toBe(10);
  });

  it('Tainted Remedy twice against Boon Reflection twice: two options, not four, and the result follows the choice (CR 616.1)', () => {
    let s = scenario(['Tainted Remedy', 'Healing Salve', 'Plains'], {
      defs: extra('Boon Reflection'),
      p1: { hand: ['Healing Salve'], battlefield: ['Plains', 'Boon Reflection', 'Boon Reflection'] },
      p2: { battlefield: ['Tainted Remedy', 'Tainted Remedy'] },
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Healing Salve', 'hand') });
    s = drive(s, [], { option: 'You gain 3 life.', player: 'p1' }).s;
    s = pass(s);
    const r = drive(s, ['chooseReplacement'], { until: (t) => t.pending?.kind === 'priority' && t.zones.stack.length === 0, max: 30 });
    expect(r.asked.length).toBeGreaterThan(0);
    for (const d of r.asked) expect(d.options.length).toBe(2);
    expect(r.asked[0].options.map((x: any) => x.label.split(':')[0])).toEqual(['Boon Reflection (yours)', "Tainted Remedy (Bob's)"]);
    expect(r.asked.length).toBe(2); // Boon, Boon (the first option each time); then only the two Remedies are left, the same effect: no question
    expect(r.s.players.find((p) => p.id === 'p1')!.life).toBe(20 - 12);
  });

  it('two Leylines of the Void and a Rest in Peace of the opponent, a spell goes to the graveyard: no question, the card is exiled (CR 616.1, 614.5)', () => {
    let s = scenario(['Leyline of the Void', 'Rest in Peace', 'Healing Salve', 'Plains'], {
      p1: { hand: ['Healing Salve'], battlefield: ['Plains'] },
      p2: { battlefield: ['Leyline of the Void', 'Leyline of the Void', 'Rest in Peace'] },
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Healing Salve', 'hand') });
    s = drive(s, [], { option: 'You gain 3 life.', player: 'p1' }).s;
    s = pass(s);
    const r = drive(s, ['chooseReplacement'], { until: (t) => t.pending?.kind === 'priority' && t.zones.stack.length === 0, max: 30 });
    expect(r.asked).toEqual([]);
    expect(findAll(r.s, 'Healing Salve', 'exile', 'p1').length).toBe(1);
  });

  it('dredge: two Stinkweed Imps and a Golgari Grave-Troll in the graveyard, a draw: every option reads differently', () => {
    let s = scenario(['Island', 'Grizzly Bears'], {
      defs: extra('Stinkweed Imp', 'Golgari Grave-Troll', 'Divination'),
      p1: { hand: ['Divination'], battlefield: ['Island', 'Island', 'Island'], graveyard: ['Stinkweed Imp', 'Golgari Grave-Troll', 'Stinkweed Imp'], library: Array(20).fill('Grizzly Bears') },
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Divination', 'hand') });
    s = drive(s, []).s;
    s = pass(s);
    const r = drive(s, ['chooseReplacement'], { until: (t) => t.pending?.kind === 'chooseReplacement', max: 10 });
    const d = r.s.pending as any;
    expect(d?.kind).toBe('chooseReplacement');
    const ls: string[] = d.options.map((x: any) => x.label);
    expect(ls.length).toBe(3);
    expect(new Set(ls).size).toBe(3);
    expect(ls.filter((l) => l.startsWith('Stinkweed Imp #')).length).toBe(2);
  });

  it('two Obstinate Baloths discarded by an opponent\'s spell enter together: their two "gain 4 life" triggers are not ordered', () => {
    let s = scenario(['Swamp'], {
      defs: extra('Obstinate Baloth', 'Mind Rot'),
      p1: { hand: ['Mind Rot'], battlefield: ['Swamp', 'Swamp', 'Swamp'] },
      p2: { hand: ['Obstinate Baloth', 'Obstinate Baloth'] },
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Mind Rot', 'hand') });
    s = drive(s, []).s;
    s = pass(s);
    const r = drive(s, ['order'], { until: (t) => t.pending?.kind === 'priority' && t.zones.stack.length === 0, max: 30 });
    expect(findAll(r.s, 'Obstinate Baloth', 'battlefield', 'p2').length).toBe(2);
    expect(r.asked).toEqual([]);
    expect(r.s.players.find((p) => p.id === 'p2')!.life).toBe(28);
  });

  it('two Notion Thieves of one player and an opponent drawing two cards: no "which effect first" question', () => {
    let s = scenario(['Island', 'Grizzly Bears'], {
      defs: extra('Notion Thief', 'Test Gift of Cards'),
      p1: { hand: ['Test Gift of Cards'], battlefield: ['Island', 'Island', 'Island', 'Notion Thief', 'Notion Thief'], library: Array(10).fill('Grizzly Bears') },
      p2: { library: Array(10).fill('Grizzly Bears') },
    });
    const hand1 = s.zones.hand['p1']!.length;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Gift of Cards', 'hand') });
    s = drive(s, []).s;
    s = pass(s);
    const r = drive(s, ['chooseReplacement'], { until: (t) => t.pending?.kind === 'priority' && t.zones.stack.length === 0, max: 30 });
    expect(r.asked).toEqual([]);
    expect(r.s.zones.hand['p1']!.length).toBe(hand1 - 1 + 2); // the spell left the hand; the Thief's controller drew the two cards
  });
});
