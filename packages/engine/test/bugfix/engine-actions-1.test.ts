import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, getChars, legalActions, type GameState, type OracleCard } from '../../src/index';
import { act, advanceTo, answer, find, pass, scenario } from '../m3/scenario';
import { manaCostText } from '../../src/rules/cost';

const casts = (s: GameState, p: 'p1' | 'p2' = 'p1') => legalActions(s, p).filter((a) => a.kind === 'cast').map((a) => a.label).sort();

describe('legendary sorcery needs a legend that is not phased out (CR 205.4e, 702.26b)', () => {
  it("Urza's Ruinous Blast with only a phased-out Isamaru is refused", () => {
    const s = scenario(["Urza's Ruinous Blast", 'Isamaru, Hound of Konda', 'Plains'], { p1: { hand: ["Urza's Ruinous Blast"], battlefield: ['Isamaru, Hound of Konda', ...Array(7).fill('Plains')] } });
    const ok = applyAction(s, { type: 'cast', player: 'p1', card: find(s, "Urza's Ruinous Blast", 'hand') });
    expect(ok.error).toBeUndefined();
    const isamaru = find(s, 'Isamaru, Hound of Konda', 'battlefield');
    const phased: GameState = { ...s, objects: { ...s.objects, [isamaru]: { ...s.objects[isamaru]!, phasedOut: true } } };
    expect(applyAction(phased, { type: 'cast', player: 'p1', card: find(s, "Urza's Ruinous Blast", 'hand') }).error).toBeDefined();
  }, 30000);
});

describe('changeling counts for "you may cast X spells" permissions (CR 702.73a, 604.3)', () => {
  it('Haakon lets a changeling creature be cast from the graveyard', () => {
    const s = scenario(['Haakon, Stromgald Scourge', 'Changeling Berserker', "Ayara's Oathsworn", 'Mountain', 'Swamp'], {
      p1: { battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Swamp', 'Swamp', 'Haakon, Stromgald Scourge'], graveyard: ['Changeling Berserker', "Ayara's Oathsworn"] } });
    expect(casts(s)).toEqual(["Cast Ayara's Oathsworn", 'Cast Changeling Berserker']);
  }, 30000);
  it('Haakon with Maskwood Nexus lets Grizzly Bears be cast from the graveyard', () => {
    const s = scenario(['Haakon, Stromgald Scourge', 'Maskwood Nexus', 'Grizzly Bears', 'Forest'], {
      p1: { battlefield: ['Forest', 'Forest', 'Haakon, Stromgald Scourge', 'Maskwood Nexus'], graveyard: ['Grizzly Bears'] } });
    expect(casts(s)).toEqual(['Cast Grizzly Bears']);
  }, 30000);
});

const MELODY = compileCard({ name: 'Entrancing Melody', layout: 'normal', mana_cost: '{X}{U}{U}', type_line: 'Sorcery', oracle_text: 'Gain control of target creature with mana value X.', colors: ['U'] } as OracleCard);

describe('changeling counts for top-of-library and flash permissions (CR 702.73a, 604.3, 601.3e)', () => {
  it('Conspicuous Snoop lets a changeling on top of the library be cast', () => {
    const s = scenario(['Conspicuous Snoop', 'Changeling Berserker', 'Mountain'], { p1: { battlefield: [...Array(5).fill('Mountain'), 'Conspicuous Snoop'], library: ['Changeling Berserker'] } });
    expect(casts(s)).toEqual(['Cast Changeling Berserker from library']);
  }, 30000);
  it("Quick Sliver lets a changeling be cast on the opponent's upkeep", () => {
    let s = scenario(['Quick Sliver', 'Changeling Berserker', 'Mountain'], { p1: { hand: ['Changeling Berserker'], battlefield: [...Array(5).fill('Mountain'), 'Quick Sliver'] } });
    s = advanceTo(s, 2, 'upkeep');
    if (s.pending?.player !== 'p1') s = pass(s);
    expect(casts(s)).toEqual(['Cast Changeling Berserker']);
  }, 30000);
});

describe('X is capped by the number of legal targets an "X target" slot can take (CR 601.2b-c, 115.1)', () => {
  const xMax = (s: GameState) => { const d = s.pending as any; expect(d.kind).toBe('chooseNumber'); return d.max as number; };
  it('Serene Sunset with two creatures offers X up to 2', () => {
    const s0 = scenario(['Serene Sunset', 'Grizzly Bears', 'Forest'], { p1: { hand: ['Serene Sunset'], battlefield: [...Array(6).fill('Forest'), 'Grizzly Bears'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Serene Sunset', 'hand', 'p1') });
    expect(xMax(s)).toBe(2);
    const d: any = s.pending;
    expect(applyAction(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseNumber', n: 2 } }).error).toBeUndefined();
  }, 30000);
  it('Curse of the Swine with two creatures offers X up to 2', () => {
    const s0 = scenario(['Curse of the Swine', 'Grizzly Bears', 'Island'], { p1: { hand: ['Curse of the Swine'], battlefield: [...Array(15).fill('Island'), 'Grizzly Bears'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Curse of the Swine', 'hand', 'p1') });
    expect(xMax(s)).toBe(2);
  }, 30000);
  it('Entrancing Melody offers only the mana values of creatures that can be targeted', () => {
    const s0 = scenario(['Grizzly Bears', 'Hill Giant', 'Island'], { defs: [MELODY], p1: { hand: ['Entrancing Melody'], battlefield: [...Array(15).fill('Island'), 'Grizzly Bears'] }, p2: { battlefield: ['Hill Giant'] } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Entrancing Melody', 'hand', 'p1') });
    const d: any = s.pending;
    expect(d.kind).toBe('chooseNumber');
    expect(d.max).toBe(4);
    expect(applyAction(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseNumber', n: 4 } }).error).toBeUndefined();
    // a value in the gap (no creature of mana value 3) is refused for its targets, not for its cost
    expect(applyAction(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseNumber', n: 3 } }).error?.message).toMatch(/no legal set of targets/);
  }, 30000);
});

describe('cost prompts use readable names', () => {
  it('Deadly Cover-Up asks about collect evidence, not its internal key', () => {
    let s = scenario(['Deadly Cover-Up', 'Grizzly Bears', 'Serra Angel', 'Swamp'], { p1: { hand: ['Deadly Cover-Up'], battlefield: Array(6).fill('Swamp'), graveyard: ['Grizzly Bears', 'Serra Angel'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Deadly Cover-Up', 'hand', 'p1') });
    expect((s.pending as any).prompt).not.toMatch(/collectEvidence/);
  }, 30000);
  it('Taste of Paradise shows {1}{G} in capitals', () => {
    let s = scenario(['Taste of Paradise', 'Forest'], { p1: { hand: ['Taste of Paradise'], battlefield: Array(8).fill('Forest') } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Taste of Paradise', 'hand', 'p1') });
    expect((s.pending as any).prompt).not.toMatch(/\{g\}/);
  }, 30000);
});


describe('a cost phrase that has its own verb is not prefixed with "pay"', () => {
  it('Essence Vortex asks "Pay 2 life?"', () => {
    let s = scenario(['Essence Vortex', 'Grizzly Bears', 'Swamp', 'Island'], { p1: { hand: ['Essence Vortex'], battlefield: ['Swamp', 'Island', 'Island', 'Swamp'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Essence Vortex', 'hand', 'p1') });
    for (let i = 0; i < 6 && s.pending?.kind !== 'yesNo'; i++) {
      const d: any = s.pending;
      if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Grizzly Bears', 'battlefield', 'p2') }] });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else s = pass(s);
    }
    expect((s.pending as any).prompt).not.toMatch(/pay Pay/);
    expect((s.pending as any).prompt).toMatch(/pay 2 life\?/i);
  }, 30000);
});

describe('a card with its own flashback and a granted one may use either cost (CR 702.34a, 118.9a)', () => {
  const snap = (gy: string, lands: string[]) => {
    let s = scenario(['Snapcaster Mage', gy, 'Island', 'Mountain', 'Swamp', 'Forest'], { p1: { hand: ['Snapcaster Mage'], graveyard: [gy], battlefield: lands } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Snapcaster Mage', 'hand') });
    for (let i = 0; i < 12 && !(s.pending?.kind === 'priority' && s.zones.stack.length === 0 && s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Snapcaster Mage')); i++) {
      const d: any = s.pending;
      if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, gy, 'graveyard') }] });
      else s = pass(s);
    }
    for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = pass(s);
    return s;
  };
  it('Snapcaster on Faithless Looting with two lands left: castable for {R}', () => {
    const s = snap('Faithless Looting', ['Island', 'Island', 'Mountain', 'Mountain']);
    expect(legalActions(s, 'p1').filter((a) => a.kind === 'cast').length).toBe(1);
  }, 30000);
  it('Snapcaster on Increasing Ambition: both flashback costs are offered, each named by its cost', () => {
    const s = snap('Increasing Ambition', ['Island', 'Island', ...Array(10).fill('Swamp')]);
    expect(casts(s)).toEqual(['Cast Increasing Ambition with flashback ({4}{B})', 'Cast Increasing Ambition with flashback ({7}{B})']);
    const cheap = legalActions(s, 'p1').find((a) => a.label.includes('{4}{B}'))!;
    let t = act(s, cheap.action);
    for (let i = 0; i < 4 && t.pending?.kind === 'payCost'; i++) t = answer(t, { kind: 'payCost', auto: true });
    expect(t.zones.battlefield.filter((id) => t.objects[id]!.tapped).length).toBe(2 + 5);
    for (let i = 0; i < 8 && t.zones.stack.length > 0; i++) t = t.pending?.kind === 'priority' ? pass(t) : answer(t, { kind: 'chooseObjects', ids: (t.pending as any).options.slice(0, (t.pending as any).min) });
    expect(t.zones.exile.map((id) => t.defs[t.objects[id]!.defId]!.name)).toContain('Increasing Ambition'); // cast with flashback: exiled as it resolves
  }, 30000);
  it('Faithless Looting alone keeps one flashback', () => {
    const s = scenario(['Faithless Looting', 'Mountain'], { p1: { graveyard: ['Faithless Looting'], battlefield: ['Mountain', 'Mountain', 'Mountain'] } });
    expect(casts(s)).toEqual(['Cast Faithless Looting with flashback']);
  }, 30000);
});

describe('a token a copy of a permanent spell became keeps the costs paid (CR 707.10)', () => {
  type Pick = { yes?: (prompt: string) => boolean; n?: number; target?: (d: any, s: GameState) => any[] };
  /** Answer every decision until p1 has priority with an empty stack (both players pass). */
  const run = (s0: GameState, pick: Pick = {}, resolve = true): GameState => {
    let s = s0;
    for (let i = 0; i < 80 && !s.result && s.pending; i++) {
      const d: any = s.pending;
      if (d.kind === 'priority') { if (s.zones.stack.length === 0 || !resolve) break; s = pass(s); continue; }
      if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: pick.yes ? pick.yes(d.prompt) : true });
      else if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: Math.min(d.max, pick.n ?? d.max) });
      else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: d.options.filter((o: any) => !o.disabled).slice(0, Math.max(1, d.min)).map((o: any) => o.id) });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: pick.target ? pick.target(d, s) : [...d.objects.map((id: string) => ({ kind: 'object', id })), ...d.players.map((id: string) => ({ kind: 'player', id }))].slice(0, Math.max(1, d.min)) });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.min) });
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x: any) => x.id) });
      else throw new Error(`unexpected decision ${d.kind}: ${d.prompt}`);
    }
    return s;
  };
  const tokens = (s: GameState, name: string) => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.defs[s.objects[id]!.defId]!.name === name);
  /** Cast `name` (with `method`), then See Double copying it, and let everything resolve. */
  const copied = (name: string, lands: string[], method?: string, pick: Pick = {}, p2: string[] = []) => {
    let s = scenario(['See Double', name, 'Island', 'Forest', 'Plains', 'Swamp', 'Mountain', 'Grizzly Bears'], { p1: { hand: [name, 'See Double'], battlefield: lands }, p2: { battlefield: p2 } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand'), ...(method ? { method } : {}) });
    s = run(s, { ...pick, yes: (pr) => (pick.yes ? pick.yes(pr) : true) }, false); // the creature spell is on the stack, p1 holds priority
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'See Double', 'hand') });
    const spell = s.zones.stack.find((id) => s.defs[s.objects[id]!.defId]!.name === name)!;
    s = run(s, { ...pick, yes: (pr) => (/new targets/i.test(pr) ? false : pick.yes ? pick.yes(pr) : true), target: (d, st) => (d.objects.includes(spell) ? [{ kind: 'object', id: spell }] : pick.target ? pick.target(d, st) : [...d.objects.map((id: string) => ({ kind: 'object', id })), ...d.players.map((id: string) => ({ kind: 'player', id }))].slice(0, Math.max(1, d.min))) });
    return s;
  };
  it('Mulldrifter cast for evoke and copied: the token is sacrificed too', () => {
    const s = copied('Mulldrifter', [...Array(4).fill('Island'), ...Array(3).fill('Island')], 'evoke');
    expect(tokens(s, 'Mulldrifter')).toEqual([]);
  }, 60000);
  it('Gatekeeper of Malakir kicked and copied: two sacrifice triggers', () => {
    const s = copied('Gatekeeper of Malakir', [...Array(3).fill('Swamp'), ...Array(4).fill('Island')], undefined, { target: (d) => (d.players.includes('p2') ? [{ kind: 'player', id: 'p2' }] : []) }, ['Grizzly Bears', 'Grizzly Bears']);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2').length).toBe(0);
  }, 60000);
  it('Mardu Scout dashed and copied: the token has haste', () => {
    const s = copied('Mardu Scout', [...Array(2).fill('Mountain'), ...Array(4).fill('Island')], 'dash');
    const tok = tokens(s, 'Mardu Scout')[0]!;
    expect(tok).toBeDefined();
    expect(getChars(s, tok).keywords.some((k) => k.keyword === 'haste')).toBe(true);
  }, 60000);
  it('Ultramarines Honour Guard with squad paid once and copied: four Guards', () => {
    const s = copied('Ultramarines Honour Guard', [...Array(6).fill('Plains'), ...Array(4).fill('Island')], undefined, { n: 1 });
    expect(s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Ultramarines Honour Guard').length).toBe(4);
  }, 60000);
  it('a token copy of a spell was not cast: no "cast this turn" for it', () => {
    const s = copied('Grizzly Bears', [...Array(2).fill('Forest'), ...Array(4).fill('Island')]);
    const tok = tokens(s, 'Grizzly Bears')[0]!;
    expect(s.objects[tok]!.cast?.copy).toBe(true);
    expect(s.objects[tok]!.cast?.from).toBeUndefined();
    expect(s.objects[tok]!.cast?.costsPaid.manaSpent).toBeUndefined();
  }, 60000);
});

describe('more readable prompts and log lines', () => {
  const mk = (name: string, type: string, text: string, cost = '{0}', pt?: [string, string]) => compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
  it('generic mana of a total cost is written as one number', () => {
    expect(manaCostText([{ kind: 'generic', amount: 1 }, { kind: 'generic', amount: 1 }, { kind: 'generic', amount: 1 }, { kind: 'generic', amount: 1 }])).toBe('{4}');
    expect(manaCostText([{ kind: 'generic', amount: 2 }, { kind: 'colored', color: 'R' }, { kind: 'generic', amount: 1 }])).toBe('{3}{R}');
    expect(manaCostText([{ kind: 'generic', amount: 2 }, { kind: 'colored', color: 'R' }])).toBe('{2}{R}');
  });
  it('an alternative cost with an internal name is labelled by its cost', () => {
    const RHOX = mk('Test Rhox', 'Creature — Rhino', "You may pay {R}{G} rather than pay this spell's mana cost. Spend only mana produced by Treasures to cast it this way.", '{2}{W}{W}', ['5', '4']);
    const HOARD = mk('Test Hoard', 'Artifact — Treasure', '{T}, Sacrifice this artifact: Add one mana of any color.');
    const s = scenario([], { defs: [RHOX, HOARD], p1: { hand: ['Test Rhox'], battlefield: ['Test Hoard', 'Test Hoard'] } });
    const ls = casts(s);
    expect(ls.length).toBe(1);
    expect(ls[0]).not.toMatch(/alternativeSpendOnly/);
    expect(ls[0]).toContain('{R}{G}');
  }, 30000);
  it('"put that card into your hand instead of into your graveyard" is not logged as "can\'t be countered"', () => {
    const GRAND = mk('Test Master', 'Creature — Human Wizard', '{0}: The next time you cast an instant or sorcery spell from your hand this turn, put that card into your hand instead of into your graveyard as it resolves.', '{0}', ['2', '2']);
    let s = scenario([], { defs: [GRAND], p1: { battlefield: ['Test Master'] } });
    const a = legalActions(s, 'p1').find((x) => x.kind === 'activate' && !x.isMana)!;
    s = act(s, a.action);
    for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = pass(s);
    const text = s.log.map((e: any) => e.text ?? e.message ?? '').join('\n');
    expect(text).toMatch(/next such spell/);
    expect(text).not.toMatch(/can't be countered/);
  }, 30000);
});

describe('keyword actions are logged in words', () => {
  it('"Manifest dread." is logged as "manifest dread", not "manifestDread"', () => {
    const DREAD = compileCard({ name: 'Test Dread', layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', oracle_text: 'Manifest dread.', colors: [] } as OracleCard);
    let s = scenario(['Grizzly Bears', 'Forest'], { defs: [DREAD], p1: { hand: ['Test Dread'], library: ['Grizzly Bears', 'Forest', 'Forest'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Dread', 'hand') });
    for (let i = 0; i < 10 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d: any = s.pending;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, Math.max(1, d.min)) });
      else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [d.options[0].id] });
      else break;
    }
    const text = s.log.map((e) => e.text).join('\n');
    expect(text).not.toMatch(/manifestDread/);
  }, 30000);
});
