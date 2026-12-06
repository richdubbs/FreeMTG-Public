import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, eventsFor, viewFor, type DecisionAnswer, type GameState, type OracleCard, type PlayerId } from '../../src/index';
import { answer, castAuto, find } from '../m3/scenario';
import { act, mpScenario } from '../m12/rules/helpers';

// What one player may see in a three- or four-player game is seen by that player only (CR 400.2, 401.5, 402.3, 701.20a, 701.20b, 406.3): the other
// players never read the card's name in their view of the game (objects, log, decisions, stack) at any moment while the effect happens.
const card = (name: string, type = 'Instant'): OracleCard => ({ name, layout: 'normal', mana_cost: '{1}', type_line: type, colors: [], oracle_text: '' }) as unknown as OracleCard;
const SECRETS = ['Alpha Secret', 'Beta Secret', 'Gamma Secret', 'Delta Secret', 'Epsilon Secret', 'Zeta Secret'];
const SECRET_DEFS = SECRETS.map((n) => compileCard(card(n)));
const ALL: (PlayerId | null)[] = ['p1', 'p2', 'p3', 'p4', null];

/** The secret names the viewer can read anywhere in their view of the game. */
const DEF_IDS = new Map(SECRET_DEFS.map((d) => [d.name, d.id]));
const readable = (text: string, names: string[]): string[] => names.filter((n) => text.includes(n) || text.includes(`"${DEF_IDS.get(n)}"`));
const seen = (s: GameState, v: PlayerId | null, names = SECRETS): string[] => readable(JSON.stringify(viewFor(s, v)), names);

type Step = (s: GameState) => DecisionAnswer | 'pass' | null;
/** Run the game forward, recording what each viewer could read at every state. */
function run(s: GameState, choose: Step, max = 80): { state: GameState; saw: Map<PlayerId | null, Set<string>> } {
  const saw = new Map<PlayerId | null, Set<string>>(ALL.map((v) => [v, new Set<string>()]));
  const look = (t: GameState, events: unknown[] = [], before?: GameState) => {
    for (const v of ALL) {
      for (const n of seen(t, v)) saw.get(v)!.add(n);
      // the event feed the server sends with each view (CR 400.2)
      for (const n of readable(JSON.stringify(eventsFor(t, events as never, v, before ? { before } : {})), SECRETS)) saw.get(v)!.add(n);
    }
  };
  let t = s;
  look(t);
  for (let i = 0; i < max && t.pending; i++) {
    const d = t.pending;
    let a = choose(t);
    if (a === null) {
      if (d.kind === 'payCost') a = { kind: 'payCost', auto: true };
      else if (d.kind === 'priority') { if (t.zones.stack.length === 0) break; a = 'pass'; }
      else if (d.kind === 'yesNo') a = { kind: 'yesNo', yes: true };
      else if (d.kind === 'order') a = { kind: 'order', ids: d.items.map((x) => x.id) };
      else if (d.kind === 'chooseObjects') a = { kind: 'chooseObjects', ids: d.options.slice(0, Math.max(d.min, Math.min(1, d.max))) };
      else if (d.kind === 'chooseOption') a = { kind: 'chooseOption', ids: d.options.filter((o) => !o.disabled).slice(0, Math.max(d.min, Math.min(1, d.max))).map((o) => o.id) };
      else throw new Error(`no answer for ${d.kind}`);
    }
    const r = applyAction(t, a === 'pass' ? { type: 'pass', player: d.player } : { type: 'answer', player: d.player, decisionId: d.id, answer: a });
    if (r.error) throw new Error(r.error.message);
    look(r.state, r.events, t);
    t = r.state;
  }
  return { state: t, saw };
}



describe('hidden information in games of three and four players', () => {
  it('Gitaxian Probe: only the caster looks at the target hand (CR 400.2)', () => {
    let s = mpScenario({ cards: ['Gitaxian Probe', 'Island'], defs: SECRET_DEFS, zones: { p1: { hand: ['Gitaxian Probe'], battlefield: ['Island'] }, p3: { hand: SECRETS.slice(0, 2) } } });
    s = castAuto(s, 'Gitaxian Probe', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p3' }] }] });
    const { state, saw } = run(s, () => null);
    expect(state.zones.stack).toEqual([]);
    expect([...saw.get('p1')!].sort()).toEqual(SECRETS.slice(0, 2).sort());
    for (const v of ['p2', 'p4', null] as const) expect([...saw.get(v)!]).toEqual([]);
  });

  const target = (id: PlayerId): DecisionAnswer => ({ kind: 'chooseTargets', targets: [{ kind: 'player', id }] });

  it.each(['Agonizing Memories', 'Painful Memories', 'Extortion', 'Mind Warp'])('%s: only the caster looks at the target hand', (name) => {
    let s = mpScenario({ cards: [name, 'Swamp'], defs: SECRET_DEFS, zones: { p1: { hand: [name], battlefield: Array(6).fill('Swamp') }, p3: { hand: SECRETS.slice(0, 3) } } });
    const x = name === 'Mind Warp' ? [{ kind: 'chooseNumber', n: 1 } as DecisionAnswer] : [];
    s = castAuto(s, name, { answers: [...x, target('p3')] });
    const { state, saw } = run(s, () => null);
    expect(state.zones.stack).toEqual([]);
    expect(saw.get('p1')!.size).toBe(3);
    for (const v of ['p2', 'p4', null] as const) expect({ name, v, saw: [...saw.get(v)!].filter((n) => state.zones.hand.p3!.some((id) => state.defs[state.objects[id]!.defId]!.name === n)).length }).toEqual({ name, v, saw: 0 });
  });

  it('Telepathy: every player sees the hands of the caster\'s opponents, nobody but the caster sees the caster\'s hand (CR 402.3)', () => {
    let s = mpScenario({ cards: ['Telepathy', 'Island'], defs: SECRET_DEFS, zones: { p1: { hand: ['Telepathy', SECRETS[0]!], battlefield: Array(2).fill('Island') }, p2: { hand: [SECRETS[1]!] }, p3: { hand: [SECRETS[2]!] } } });
    s = castAuto(s, 'Telepathy');
    const { state } = run(s, () => null);
    expect(find(state, 'Telepathy', 'battlefield', 'p1')).toBeDefined();
    expect(seen(state, 'p1')).toEqual(SECRETS.slice(0, 3));
    for (const v of ['p2', 'p3', 'p4', null] as const) expect(seen(state, v)).toEqual(SECRETS.slice(1, 3));
  });

  it('Fortune\'s Favor: only the chosen opponent sees the face-down pile; the face-up pile is public', () => {
    let s = mpScenario({ cards: ["Fortune's Favor", 'Island'], defs: SECRET_DEFS, zones: { p1: { hand: ["Fortune's Favor"], library: SECRETS.slice(0, 4), battlefield: Array(4).fill('Island') } } });
    s = castAuto(s, "Fortune's Favor", { answers: [target('p3')] });
    const { state, saw } = run(s, () => null);
    expect(state.zones.stack).toEqual([]);
    // the library held Beta, Gamma, Delta and a Plains on top; the face-down pile is the first card (Beta), which Alice takes
    expect([...saw.get('p3')!].sort()).toEqual(['Beta Secret', 'Delta Secret', 'Gamma Secret']);
    for (const v of ['p2', 'p4', null] as const) expect([...saw.get(v)!].sort()).toEqual(['Delta Secret', 'Gamma Secret']);
    expect(find(state, 'Beta Secret', 'hand', 'p1')).toBeDefined();
    expect(seen(state, 'p1')).toContain('Beta Secret');
  });

  it('Mob Verdict: a secret vote is not known to the other players before the votes are revealed', () => {
    let s = mpScenario({ cards: ['Mob Verdict', 'Mountain'], zones: { p1: { hand: ['Mob Verdict'], battlefield: Array(6).fill('Mountain') } } });
    s = castAuto(s, 'Mob Verdict');
    let t = s;
    const peeks: string[] = [];
    for (let i = 0; i < 40 && t.pending; i++) {
      const d = t.pending;
      if (d.kind === 'priority') { if (t.zones.stack.length === 0) break; t = act(t, { type: 'pass', player: d.player }); continue; }
      for (const v of ALL) if (v !== d.player) peeks.push(JSON.stringify(viewFor(t, v).pending ?? null));
      if (d.kind === 'chooseOption') for (const v of ALL) if (v !== d.player) expect(viewFor(t, v).log.some((l) => / votes for /.test(l.text))).toBe(false);
      if (d.kind === 'chooseOption') t = answer(t, { kind: 'chooseOption', ids: [d.options.find((o) => !o.disabled)!.id] });
      else if (d.kind === 'chooseTargets') t = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'player', id: (d as unknown as { options: { id: PlayerId }[] }).options?.[0]?.id ?? 'p2' }] });
      else if (d.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true });
      else throw new Error(d.kind);
    }
    // the other players only read "Waiting for the other player to decide." while each vote is made
    expect(peeks.length).toBeGreaterThan(0);
    for (const x of peeks) expect(x).not.toMatch(/vote/i);
    expect(viewFor(t, 'p3').log.filter((l) => / votes for /.test(l.text))).toHaveLength(4);
  });

  const LANDS = ['Island', 'Island', 'Island', 'Swamp', 'Swamp', 'Swamp', 'Plains'];
  const report = (saw: Map<PlayerId | null, Set<string>>) => Object.fromEntries([...saw].map(([v, n]) => [String(v), [...n].sort()]));

  it('Vulcan Mind-Meld: the chosen opponent alone sees the card it exiles, the caster alone the two cards of that opponent', () => {
    let s = mpScenario({ cards: ['Vulcan Mind-Meld', 'Island', 'Swamp'], defs: SECRET_DEFS, zones: { p1: { hand: ['Vulcan Mind-Meld'], library: ['Plains', SECRETS[0]!], battlefield: LANDS }, p3: { library: ['Plains', SECRETS[1]!, SECRETS[2]!] } } });
    s = castAuto(s, 'Vulcan Mind-Meld', { answers: [target('p3')] });
    const { state, saw } = run(s, () => null);
    expect(state.zones.stack).toEqual([]);
    // Alice drew the Plains on top of her library; Carol looks at and exiles Alpha, Alice looks at Carol's Plains and Beta
    expect(report(saw)).toEqual({ p1: ['Beta Secret'], p2: [], p3: ['Alpha Secret'], p4: [], null: [] });
  });

  it('Vendilion Clique: the caster looks; only the chosen card is revealed to everybody', () => {
    let s = mpScenario({ cards: ['Vendilion Clique', 'Island', 'Swamp'], defs: SECRET_DEFS, zones: { p1: { hand: ['Vendilion Clique'], battlefield: LANDS }, p3: { hand: SECRETS.slice(0, 3) } } });
    s = castAuto(s, 'Vendilion Clique');
    const { state, saw } = run(s, (t) => (t.pending?.kind === 'chooseTargets' ? target('p3') : null));
    expect(state.zones.stack).toEqual([]);
    // the first card of the hand is chosen and revealed (CR 701.20a); the other two stay seen by the caster only
    const all = ['Alpha Secret', 'Beta Secret', 'Gamma Secret'];
    expect(report(saw)).toEqual({ p1: all, p2: ['Alpha Secret'], p3: all, p4: ['Alpha Secret'], null: ['Alpha Secret'] });
  });

  it('Spy Network: the caster looks at the hand, top card and face-down creatures of the target player', () => {
    let s = mpScenario({ cards: ['Spy Network', 'Island', 'Swamp'], defs: SECRET_DEFS, zones: { p1: { hand: ['Spy Network'], battlefield: LANDS }, p3: { hand: [SECRETS[0]!], library: [SECRETS[1]!], battlefield: [SECRETS[2]!] } }, setup: (t) => { t.objects[find(t, SECRETS[2]!, 'battlefield', 'p3')]!.faceDown = true; } });
    s = castAuto(s, 'Spy Network', { answers: [target('p3')] });
    const { state, saw } = run(s, () => null);
    expect(state.zones.stack).toEqual([]);
    expect(report(saw)).toEqual({ p1: ['Alpha Secret', 'Beta Secret', 'Gamma Secret'], p2: [], p3: ['Alpha Secret', 'Gamma Secret'], p4: [], null: [] });
  });


  const DONATE = compileCard({ name: 'Test Donate', layout: 'normal', mana_cost: '{U}', type_line: 'Sorcery', colors: ['U'], oracle_text: 'Target player gains control of target permanent you control.' } as OracleCard);
  const STEAL = compileCard({ name: 'Test Steal', layout: 'normal', mana_cost: '{U}', type_line: 'Sorcery', colors: ['U'], oracle_text: 'Gain control of target creature.' } as OracleCard);

  it.each([['Test Donate', 'p1', 'p3'], ['Test Steal', 'p3', 'p1']] as const)('%s on a face-down creature: only its new controller may look at it (CR 708.5)', (spell, from, to) => {
    let s = mpScenario({ cards: ['Island'], defs: [...SECRET_DEFS, DONATE, STEAL], zones: { p1: { hand: [spell], battlefield: ['Island', ...(from === 'p1' ? [SECRETS[0]!] : [])] }, p3: { battlefield: from === 'p3' ? [SECRETS[0]!] : [] } }, setup: (t) => { t.objects[find(t, SECRETS[0]!, 'battlefield', from)]!.faceDown = true; } });
    const fd = find(s, SECRETS[0]!, 'battlefield', from);
    expect(ALL.filter((v) => seen(s, v).length > 0)).toEqual([from]);
    s = castAuto(s, spell, { answers: spell === 'Test Donate' ? [target('p3'), { kind: 'chooseTargets', targets: [{ kind: 'object', id: fd }] }] : [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: fd }] }] });
    const { state, saw } = run(s, () => null);
    expect(state.objects[fd]!.controller).toBe(to);
    for (const v of ALL.filter((x) => x !== from && x !== to)) expect([...saw.get(v)!]).toEqual([]);
    expect(seen(state, to)).toEqual([SECRETS[0]]);
  });

  it('Duress: "target opponent reveals their hand" shows it to every player (CR 701.20a)', () => {
    let s = mpScenario({ cards: ['Duress', 'Swamp', 'Island'], defs: SECRET_DEFS, zones: { p1: { hand: ['Duress'], battlefield: ['Swamp'] }, p3: { hand: SECRETS.slice(0, 2) } } });
    s = castAuto(s, 'Duress', { answers: [target('p3')] });
    const { state, saw } = run(s, () => null);
    expect(state.zones.stack).toEqual([]);
    for (const v of ALL) expect([...saw.get(v)!].sort()).toEqual(['Alpha Secret', 'Beta Secret']);
  });

  it('Stalking Leonin: the opponent chosen in secret is known only to its controller', () => {
    let s = mpScenario({ cards: ['Stalking Leonin', 'Plains'], zones: { p1: { hand: ['Stalking Leonin'], battlefield: ['Plains', 'Plains', 'Plains'] } } });
    s = castAuto(s, 'Stalking Leonin');
    let t = s;
    const pend: string[] = [];
    for (let i = 0; i < 40 && t.pending; i++) {
      const d = t.pending;
      if (d.kind === 'priority') { if (t.zones.stack.length === 0) break; t = act(t, { type: 'pass', player: d.player }); continue; }
      for (const v of ALL) if (v !== d.player) pend.push(JSON.stringify(viewFor(t, v).pending));
      if (d.kind === 'chooseOption') t = answer(t, { kind: 'chooseOption', ids: [d.options.filter((o) => !o.disabled)[1]!.id] });
      else if (d.kind === 'chooseTargets') t = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p3' }] });
      else if (d.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true });
      else throw new Error(d.kind);
    }
    const leo = find(t, 'Stalking Leonin', 'battlefield', 'p1');
    expect(pend.length).toBeGreaterThan(0);
    expect(JSON.stringify(viewFor(t, 'p1').objects[leo]!.links)).toContain('p3');
    for (const v of ['p2', 'p3', 'p4', null] as const) {
      expect(JSON.stringify(viewFor(t, v).objects[leo]!.links)).not.toContain('p3');
      expect(viewFor(t, v).log.map((l) => l.text)).toContain('The ability of Stalking Leonin resolves: Alice secretly chooses an opponent.');
    }
  });
});
