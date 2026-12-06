/**
 * More words of the log and the questions: a skipped main phase in words, the card a "may" looks at, one log line for one draw and for one batch of token
 * copies (CR 701.7, 707.2, 111.1, 614.10).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, viewFor, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

const logText = (s: GameState, from = 0): string => s.log.slice(from).map((l) => l.text).join('\n');
const payAll = (s: GameState): GameState => { while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true }); return s; };

describe('log and question words, second list', () => {
  it('Vraska, Golgari Queen +2 logs one draw for one card', () => {
    const def = compileCard({
      name: 'Vraska, Golgari Queen', layout: 'normal', mana_cost: '{2}{B}{G}', type_line: 'Legendary Planeswalker — Vraska', colors: ['B', 'G'], keywords: [], loyalty: '4',
      oracle_text: '+2: You may sacrifice another permanent. If you do, you gain 1 life and draw a card.\n−3: Destroy target nonland permanent with mana value 3 or less.\n−9: You get an emblem with "Whenever a creature you control deals combat damage to a player, that player loses the game."',
    } as unknown as OracleCard);
    let s = scenario(['Swamp', 'Forest'], { defs: [def], p1: { battlefield: [{ name: 'Vraska, Golgari Queen', counters: { loyalty: 4 } }, 'Swamp'], library: ['Forest', 'Forest'] } } as any);
    const n = s.log.length;
    s = act(s, legalActions(s, 'p1').find((x) => x.kind === 'activate' && /\+2/.test(x.label))!.action);
    s = payAll(s); s = pass(s); s = pass(s);
    for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d: any = s.pending;
      if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [d.options[0]] });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else break;
    }
    expect(s.zones.hand.p1!.length).toBe(1);
    expect(logText(s, n).match(/draws/g)?.length).toBe(1);
  });

  it('Mirror March logs one line per batch of copies', () => {
    let checked = 0;
    for (let seed = 0; seed < 40 && checked === 0; seed++) {
      let t = scenario(['Mirror March', 'Grizzly Bears', 'Forest'], { seed: `mm${seed}`, p1: { hand: ['Grizzly Bears'], battlefield: ['Mirror March', 'Forest', 'Forest'] } } as any);
      const n = t.log.length;
      t = act(t, { type: 'cast', player: 'p1', card: find(t, 'Grizzly Bears', 'hand', 'p1') });
      t = payAll(t);
      for (let i = 0; i < 30 && !(t.pending?.kind === 'priority' && t.zones.stack.length === 0 && i > 0); i++) {
        const d: any = t.pending;
        if (d.kind === 'priority') t = pass(t);
        else if (d.kind === 'chooseOption') t = answer(t, { kind: 'chooseOption', ids: [d.options[0].id] });
        else if (d.kind === 'yesNo') t = answer(t, { kind: 'yesNo', yes: true });
        else if (d.kind === 'order') t = answer(t, { kind: 'order', ids: d.items.map((x: any) => x.id) });
        else break;
      }
      if (!t.log.slice(n).some((l) => /wins the flip/.test(l.text))) continue;
      checked++;
      const lines = t.log.slice(n).map((l) => l.text).filter((x) => /creates (a|an|\d+) .*token/.test(x));
      expect(lines.length, lines.join('\n')).toBe(1);
    }
    expect(checked).toBe(1);
  });

});

describe('the card a "may" looks at, and skipped phases in words', () => {
  it('Delver of Secrets asks with the card it looked at, shown only to its controller', () => {
    const D = 'Delver of Secrets // Insectile Aberration';
    let s = scenario([D, 'Island', 'Lightning Bolt'], { p1: { battlefield: [D], library: ['Lightning Bolt', 'Island'] }, p2: {} } as any);
    for (let i = 0; i < 40 && s.pending?.kind !== 'yesNo'; i++) {
      if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] }); else s = pass(s);
    }
    const top = s.zones.library.p1![0]!;
    const name = s.defs[s.objects[top]!.defId]!.name;
    const v: any = viewFor(s, 'p1').pending;
    expect(v.prompt).not.toMatch(/optional part of the effect/);
    expect(v.prompt).toContain(`(it: ${name})`);
    expect(JSON.stringify(viewFor(s, 'p2').pending ?? {})).not.toContain(`(it: ${name})`);
  });

  it('Fatespinner\'s "main phase" is logged as "precombat main phase" and "postcombat main phase"', () => {
    let s = scenario(['Fatespinner', 'Island'], { p1: { battlefield: ['Fatespinner'] }, p2: {} });
    let lines = '';
    for (let i = 0; i < 80 && s.turn.number < 3; i++) {
      const d: any = s.pending;
      if (d?.kind === 'chooseOption' && d.player === 'p2') s = answer(s, { kind: 'chooseOption', ids: [d.options.find((o: any) => /main/i.test(o.label)).id] });
      else if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (d?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else s = pass(s);
    }
    lines = s.log.map((l) => l.text).filter((t) => /skips/.test(t)).join('\n');
    expect(lines).toMatch(/precombat main phase/);
    expect(lines).not.toMatch(/precombatMain|postcombatMain/);
  });
});

describe('a "can\'t" line has no internal action name', () => {
  it('Solemnity and undying: "That can\'t happen: ..." without "(haveCountersPut)"', () => {
    let s = scenario(['Solemnity', 'Young Wolf', 'Lightning Bolt', 'Mountain'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Solemnity', 'Young Wolf', 'Mountain'] }, p2: {} });
    const n = s.log.length;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand', 'p1') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Young Wolf', 'battlefield') }] });
    s = payAll(s);
    for (let i = 0; i < 10 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) s = pass(s);
    const text = logText(s, n);
    expect(text).toMatch(/That can't happen: "Counters can't be put on/);
    expect(text).not.toMatch(/haveCountersPut|beTurnedFaceUp|Not allowed:/);
  });
});

describe('third list: draws, "~", mana lines and free casts', () => {
  const oracle = (name: string, type: string, text: string, cost = ''): OracleCard => ({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [] } as unknown as OracleCard);

  it('Rhystic Study: one "draws" line for the one card drawn', () => {
    let s = scenario(['Rhystic Study', 'Lightning Bolt', 'Mountain', 'Island'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Rhystic Study'], library: ['Island', 'Island'] } });
    const n = s.log.length;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand', 'p1') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    s = payAll(s);
    for (let i = 0; i < 12 && !(s.pending?.kind === 'priority' && s.zones.stack.length === 0 && i > 0); i++) {
      const d: any = s.pending;
      if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: d.player === 'p2' });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else s = pass(s);
    }
    expect(s.zones.hand.p2!.length).toBe(1);
    expect(logText(s, n).match(/Bob draws/g)?.length).toBe(1);
  });

  it('an activation line names the card for "~" (a bounce ability)', () => {
    const def = compileCard(oracle('Test Skull', 'Artifact', '{3}: Return Test Skull to its owner\'s hand.', '{5}'));
    let s = scenario(['Island'], { defs: [def], p1: { battlefield: ['Test Skull', 'Island', 'Island', 'Island'] } } as any);
    s = act(s, legalActions(s, 'p1').find((x) => x.kind === 'activate' && x.object === find(s, 'Test Skull', 'battlefield'))!.action);
    s = payAll(s);
    const line = s.log.map((l) => l.text).find((t) => t.startsWith('Alice activates'))!;
    expect(line).toBe("Alice activates Test Skull: {3}: Return Test Skull to its owner's hand.");
  });

  it('a target question names the card for "~" ("target creature other than ~")', () => {
    const def = compileCard(oracle('Test Valkyrie', 'Creature', '{T}: Tap target creature other than Test Valkyrie.', '{4}{W}'));
    let s = scenario(['Grizzly Bears'], { defs: [def], p1: { battlefield: ['Test Valkyrie'] }, p2: { battlefield: ['Grizzly Bears'] } } as any);
    s = act(s, legalActions(s, 'p1').find((x) => x.kind === 'activate' && x.object === find(s, 'Test Valkyrie', 'battlefield'))!.action);
    const d: any = s.pending;
    expect(d.kind).toBe('chooseTargets');
    expect(d.prompt).toContain('target creature other than Test Valkyrie');
    expect(d.prompt).not.toContain('~');
  });

  it('Shining Shoal: the source question says what the source is chosen for, with the number for X', () => {
    let s = scenario(['Shining Shoal', 'Plains', 'Grizzly Bears'], { p1: { hand: ['Shining Shoal'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Grizzly Bears'] } } as any);
    s = act(s, legalActions(s, 'p1').find((x) => x.kind === 'cast' && x.object === find(s, 'Shining Shoal', 'hand', 'p1') && !/alternative/i.test(x.label))!.action);
    let prompt = '';
    for (let i = 0; i < 20 && !prompt; i++) {
      const d: any = s.pending;
      if (d === null || d === undefined) break;
      if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: 2 } as any);
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as any);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'chooseObjects') prompt = d.prompt;
      else break;
    }
    expect(prompt).toMatch(/^Shining Shoal: /);
    expect(prompt).toMatch(/next 2 damage that a source of your choice would deal/);
  });

  it('Food Chain is not logged as tapped: its cost exiles a creature', () => {
    let s = scenario(['Food Chain', 'Grizzly Bears'], { p1: { battlefield: ['Food Chain', 'Grizzly Bears'] } });
    const n = s.log.length;
    s = act(s, legalActions(s, 'p1').find((x) => x.kind === 'activate' && x.object === find(s, 'Food Chain', 'battlefield'))!.action);
    for (let i = 0; i < 6 && s.pending?.kind !== 'priority'; i++) {
      const d: any = s.pending;
      if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [d.options[0]] });
      else if (d.kind === 'chooseColor') s = answer(s, { kind: 'chooseColor', color: 'G' } as any);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else break;
    }
    expect(logText(s, n)).not.toMatch(/taps Food Chain/);
    expect(logText(s, n)).toMatch(/activates Food Chain for \{G\}\{G\}\{G\}/);
  });

  it('two Omniscience: one free way to cast, logged "without paying its mana cost"', () => {
    const omni = compileCard(oracle('Omniscience', 'Enchantment', 'You may cast spells from your hand without paying their mana costs.', '{7}{U}{U}{U}'));
    let s = scenario(['Grizzly Bears'], { defs: [omni], p1: { hand: ['Grizzly Bears'], battlefield: ['Omniscience', 'Omniscience'] } } as any);
    const casts = legalActions(s, 'p1').filter((x) => x.kind === 'cast' && /Omniscience/.test(x.label));
    expect(casts).toHaveLength(1);
    const n = s.log.length;
    s = act(s, casts[0]!.action);
    s = payAll(s);
    expect(logText(s, n)).toMatch(/Alice casts Grizzly Bears without paying its mana cost/);
    expect(logText(s, n)).not.toMatch(/with granted/);
  });
});

describe('fourth list: Ice, a win by replacement, Sylvan Library', () => {
  it('Ice logs one "draws" line', () => {
    const N = 'Fire // Ice';
    let s = scenario([N, 'Island'], { p1: { hand: [N], battlefield: ['Island', 'Island'], library: ['Island', 'Island'] } });
    const n = s.log.length;
    const ice = legalActions(s, 'p1').find((x) => x.kind === 'cast' && /Ice/.test(x.label) && !/Fire/.test(x.label.replace(/Fire \/\/ Ice/, '')))!;
    s = act(s, ice.action);
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Island', 'battlefield') }] });
    s = payAll(s); s = pass(s); s = pass(s);
    expect(s.zones.hand.p1!.length).toBe(1);
    expect(logText(s, n).match(/Alice draws/g)?.length).toBe(1);
  });

  it('a win by a replacement effect is logged once', () => {
    let s = scenario(['Laboratory Maniac'], { p1: { battlefield: ['Laboratory Maniac'] }, p2: {} });
    s.zones.library.p1 = [];
    for (let i = 0; i < 80 && !s.result; i++) {
      if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] }); else s = pass(s);
    }
    expect(s.result?.winner).toBe('p1');
    expect(s.log.filter((l) => /^Alice wins the game/.test(l.text))).toHaveLength(1);
  });

  it('Sylvan Library: each "pay 4 life" question names the card it is about', () => {
    let s = scenario(['Sylvan Library', 'Forest', 'Island', 'Grizzly Bears'], { p1: { battlefield: ['Sylvan Library'] }, p2: {} });
    for (let i = 0; i < 40 && s.turn.number < 3; i++) {
      if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] }); else s = pass(s);
    }
    const prompts: string[] = [];
    for (let i = 0; i < 20 && !(s.pending?.kind === 'priority' && prompts.length > 0); i++) {
      const d: any = s.pending;
      if (d.kind === 'yesNo' && /4 life/.test(d.prompt) && !/draw two additional cards\. Do you/.test(d.prompt)) { // not the first question, which quotes the whole ability ("pay 4 life" included)
        prompts.push(String((viewFor(s, 'p1').pending as any).prompt)); s = answer(s, { kind: 'yesNo', yes: false }); }
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.max) });
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x: any) => x.id) });
      else if (d.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
      else if (d.kind === 'priority') s = pass(s);
      else break;
    }
    expect(prompts).toHaveLength(2);
    for (const p of prompts) expect(p).toMatch(/\(for (Forest|Island|Grizzly Bears|Plains)\)/);
  });
});
