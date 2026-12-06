import { describe, expect, it } from 'vitest';
import { compileCard, getChars, legalActions, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, reject, scenario } from '../m3/scenario';
import { putFaceDown, turnUpActions } from '../m6/face-down/support';

const auto = { kind: 'payCost' as const, auto: true as const };
const log = (s: GameState, from = 0): string[] => s.log.slice(from).map((e) => e.text);

/** Pass priority and answer the usual questions until the stack is empty and a player has priority again. */
function settle(s: GameState, pick?: (options: readonly string[]) => string[]): GameState {
  let t = s;
  for (let i = 0; i < 80 && (t.zones.stack.length > 0 || t.pending?.kind !== 'priority'); i++) {
    const d = t.pending!;
    if (d.kind === 'priority') t = act(t, { type: 'pass', player: d.player });
    else if (d.kind === 'payCost') t = answer(t, auto);
    else if (d.kind === 'chooseNumber') t = answer(t, { kind: 'chooseNumber', n: d.min ?? 0 });
    else if (d.kind === 'chooseObjects') t = answer(t, { kind: 'chooseObjects', ids: pick ? pick(d.options) : d.options.slice(0, d.min) });
    else if (d.kind === 'chooseTargets') t = answer(t, { kind: 'chooseTargets', targets: [] });
    else if (d.kind === 'order') t = answer(t, { kind: 'order', ids: d.items.map((x) => x.id) });
    else if (d.kind === 'yesNo') t = answer(t, { kind: 'yesNo', yes: false });
    else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
  }
  return t;
}

describe('a card on an adventure is cast later by the player who cast the Adventure (CR 716.3d; cite unverified)', () => {
  it('Gonti exiles Bob\'s Bonecrusher Giant, Alice casts Stomp from exile: Alice may cast the Giant later, Bob (its owner) may not', () => {
    let s = scenario(['Bonecrusher Giant // Stomp', 'Gonti, Lord of Luxury', 'Swamp', 'Mountain'], {
      p1: { hand: ['Gonti, Lord of Luxury'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Mountain', 'Mountain', 'Mountain', 'Mountain', 'Mountain'] },
      p2: { library: ['Bonecrusher Giant // Stomp'] },
    });
    const giant = find(s, 'Bonecrusher Giant // Stomp', 'library');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Gonti, Lord of Luxury', 'hand') });
    for (let i = 0; i < 60 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else if (d.kind === 'payCost') s = answer(s, auto);
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.includes(giant) ? [giant] : d.options.slice(0, d.min) });
      else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    const held = s.zones.exile.find((id) => s.objects[id]!.defId === 'Bonecrusher Giant // Stomp')!;
    expect(held).toBeDefined();
    s = act(s, { type: 'cast', player: 'p1', card: held, face: 1 });
    for (let i = 0; i < 10 && s.pending?.kind !== 'priority'; i++) {
      const d = s.pending!;
      if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      else if (d.kind === 'payCost') s = answer(s, auto);
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    s = settle(s);
    const exiled = s.zones.exile.find((id) => s.objects[id]!.defId === 'Bonecrusher Giant // Stomp')!;
    expect(exiled).toBeDefined();
    expect(s.objects[exiled]!.owner).toBe('p2');
    expect(s.objects[exiled]!.chosen?.['onAdventure']).toBe(true);
    // Alice (who cast Stomp) may cast the creature half
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p1' });
    expect(legalActions(s, 'p1').filter((a) => a.action.type === 'cast' && a.action.card === exiled).map((a) => a.label)).toEqual(['Cast Bonecrusher Giant from exile']);
    // Bob (its owner) may not, on his own turn either
    s = act(s, { type: 'pass', player: 'p1' });
    for (let i = 0; i < 40 && !(s.turn.activePlayer === 'p2' && s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = settle(act(s, { type: 'pass', player: s.pending!.player }));
    expect(s.turn.activePlayer).toBe('p2');
    expect(legalActions(s, 'p2').some((a) => a.action.type === 'cast' && a.action.card === exiled)).toBe(false);
    reject(s, { type: 'cast', player: 'p2', card: exiled });
  });
  it('a card its owner put on an adventure is still cast by its owner', () => {
    const s = scenario(['Bonecrusher Giant // Stomp', 'Mountain'], { p1: { exile: [{ name: 'Bonecrusher Giant // Stomp', onAdventure: true }], battlefield: ['Mountain', 'Mountain', 'Mountain'] } });
    const id = find(s, 'Bonecrusher Giant // Stomp', 'exile');
    expect(legalActions(s, 'p1').some((a) => a.action.type === 'cast' && a.action.card === id)).toBe(true);
  });
});

describe('a "becomes a copy of the chosen card" with nothing chosen does nothing', () => {
  it('Valki, God of Lies with no card exiled, X = 0: no "apply it by hand" line', () => {
    let s = scenario(['Valki, God of Lies // Tibalt, Cosmic Impostor', 'Swamp'], { p1: { battlefield: ['Valki, God of Lies // Tibalt, Cosmic Impostor', 'Swamp'] } });
    const valki = find(s, 'Valki, God of Lies // Tibalt, Cosmic Impostor', 'battlefield');
    const ability = legalActions(s, 'p1').find((a) => a.action.type === 'activate' && a.action.source === valki)!;
    expect(ability).toBeDefined();
    const n = s.log.length;
    s = settle(act(s, ability.action));
    expect(log(s, n).filter((l) => l.includes('apply it by hand'))).toEqual([]);
    expect(getChars(s, valki).name).toBe('Valki, God of Lies');
  });
});

describe('the button to turn a face-down permanent face up names its cost (CR 702.37a, 702.37e; cites unverified)', () => {
  const card = (name: string, text: string): CardDef => compileCard({ name, layout: 'normal', mana_cost: '{3}', type_line: 'Creature — Test', oracle_text: text, colors: [], power: '1', toughness: '3' } as OracleCard);
  const SEER = card('Test Seer', 'Morph—Return two Islands you control to their owner\'s hand.');
  const CUTTHROAT = card('Test Cutthroat', 'Morph—Pay 5 life.');
  const BLEB = card('Test Bleb', 'Morph {2}{U}');
  it('a cost that is not mana is said in words; a mana cost as before', () => {
    let [s] = putFaceDown(scenario(['Island'], { p1: { battlefield: ['Island', 'Island', 'Island'] }, defs: [SEER, CUTTHROAT, BLEB] }), 'p1', 'Test Seer');
    [s] = putFaceDown(s, 'p1', 'Test Cutthroat');
    [s] = putFaceDown(s, 'p1', 'Test Bleb');
    const labels = turnUpActions(s).map((a) => a.label);
    expect(labels).toContain("Turn Test Seer face up (morph: return two Islands you control to their owner's hand)");
    expect(labels).toContain('Turn Test Cutthroat face up (morph: pay 5 life)');
    expect(labels).toContain('Turn Test Bleb face up (morph {2}{U})');
    expect(labels.some((l) => l.includes('its cost'))).toBe(false);
  });
});

describe('a planeswalker enters with its printed and its additional loyalty counters as one event (CR 306.5b, 614.1c, 122.6; cites unverified)', () => {
  function run(first: 'Vorinclex' | 'Doubling'): { loyalty: number | undefined; asked: number } {
    let s = scenario(['Spark Double', 'Jace Beleren', 'Vorinclex, Monstrous Raider', 'Doubling Season', 'Island'], {
      p1: { hand: ['Spark Double'], battlefield: [{ name: 'Jace Beleren', counters: { loyalty: 3 } }, 'Doubling Season', 'Island', 'Island', 'Island', 'Island'] },
      p2: { battlefield: ['Vorinclex, Monstrous Raider'] },
    });
    const jace0 = find(s, 'Jace Beleren', 'battlefield');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Spark Double', 'hand') });
    let asked = 0;
    for (let i = 0; i < 60 && s.pending; i++) {
      const d = s.pending;
      if (d.kind === 'priority') { if (!s.zones.stack.length) break; s = act(s, { type: 'pass', player: d.player }); continue; }
      if (d.kind === 'payCost') { s = answer(s, auto); continue; }
      if (d.kind === 'chooseObjects') { s = answer(s, { kind: 'chooseObjects', ids: [jace0] }); continue; }
      if (d.kind === 'yesNo') { s = answer(s, { kind: 'yesNo', yes: true }); continue; }
      if (d.kind === 'chooseReplacement') { asked++; s = answer(s, { kind: 'chooseReplacement', id: d.options.find((o) => o.label.startsWith(first))!.id }); continue; }
      throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    const copy = s.zones.battlefield.find((id) => id !== jace0 && s.objects[id]!.counters['loyalty'] !== undefined)!;
    return { loyalty: s.objects[copy]!.counters['loyalty'], asked };
  }
  it('Spark Double copying Jace Beleren with Doubling Season and an opponent\'s Vorinclex: 4 loyalty either order, one question', () => {
    expect(run('Vorinclex')).toEqual({ loyalty: 4, asked: 1 });
    expect(run('Doubling')).toEqual({ loyalty: 4, asked: 1 });
  });
});


describe('a planeswalker token enters with its printed and its additional loyalty counters as one event (CR 306.5b, 614.1c, 122.6; cites unverified)', () => {
  const card = (name: string, type: string, text: string, loyalty?: string): CardDef =>
    compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(loyalty ? { loyalty } : {}) } as OracleCard);
  const OATH = card('Test Oath', 'Enchantment', 'Each planeswalker you control enters with an additional loyalty counter on it.');
  const WALK = card('Test Walker', 'Planeswalker — Test', '+1: You gain 1 life.', '3');
  const COPY = card('Test Copier', 'Sorcery', "Create a token that's a copy of target planeswalker you control.");
  it('with an opponent\'s Vorinclex: the cast card and its token copy each enter with 2 (4 halved)', () => {
    let s = scenario(['Vorinclex, Monstrous Raider'], { defs: [OATH, WALK, COPY], p1: { hand: ['Test Walker', 'Test Copier'], battlefield: ['Test Oath'] }, p2: { battlefield: ['Vorinclex, Monstrous Raider'] } });
    const drive = (t0: GameState): GameState => {
      let t = t0;
      for (let i = 0; i < 100 && t.pending; i++) {
        const d = t.pending;
        if (d.kind === 'priority') { if (!t.zones.stack.length) break; t = act(t, { type: 'pass', player: d.player }); continue; }
        if (d.kind === 'payCost') { t = answer(t, auto); continue; }
        if (d.kind === 'chooseTargets') { t = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(t, 'Test Walker', 'battlefield') }] }); continue; }
        if (d.kind === 'chooseReplacement') { t = answer(t, { kind: 'chooseReplacement', id: d.options[0]!.id }); continue; }
        throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
      }
      return t;
    };
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Walker', 'hand') }));
    const walker = find(s, 'Test Walker', 'battlefield');
    expect(s.objects[walker]!.counters['loyalty']).toBe(2);
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Copier', 'hand') }));
    const token = s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token' && getChars(s, id).name === 'Test Walker')!;
    expect(token).toBeDefined();
    expect(s.objects[token]!.counters['loyalty']).toBe(2);
  });
});
