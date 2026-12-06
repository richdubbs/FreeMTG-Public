/**
 * The computer playing a lock-down deck: a spell whose cost a cost increase raises (Trinisphere) and that Ancient Tomb must then pay for is weighed with
 * the Tomb's damage (CR 601.2f, 605.1a, 120.3a), and a removal spell paid for with life during the opponent's attack is not cast when the attackers it
 * leaves alive then deal the rest of the bot's life (CR 506.4, 510.1).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { applyAction, compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Opts = Parameters<typeof scenario>[1];
function sc(names: string[], opts: Opts = {}): GameState {
  const fixture = names.filter((n) => FIXTURE.has(n));
  const index = [...new Set(names.filter((n) => !FIXTURE.has(n)))].map(indexCard);
  return scenario(fixture, { ...opts, defs: [...index, ...(opts?.defs ?? [])] });
}

/** p1 (the human) attacks p2 (the bot) with `attackers` on turn 1 and otherwise passes; p2 answers with the bot. Until turn 2 begins. */
function attackBot(s: GameState, attackers: string[]): GameState {
  for (let n = 0; n < 400 && !s.result && s.pending && s.turn.number < 2; n++) {
    const d = s.pending;
    const v = viewFor(s, d.player);
    const a = d.player === 'p2' ? chooseAction(v, v.pending!, 'k' + n)
      : d.kind === 'declareAttackers' ? { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: attackers.map((name) => ({ attacker: find(s, name, 'battlefield', 'p1'), defender: 'p2' })) } }
      : d.kind === 'priority' ? { type: 'pass', player: 'p1' } : chooseAction(v, v.pending!, 'k' + n);
    const r = applyAction(s, a as never);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}

const ATTACK = ['Memnite', 'Monastery Swiftspear'];
const CARDS = ['Lightning Bolt', 'Ancient Tomb', 'Mountain', 'Trinisphere', ...ATTACK];
/** The bot (p2) at `life` with Bolt in hand and these permanents; the human (p1) at 20 with the two attackers. */
function board(life: number, mine: string[]): GameState {
  const s = sc(CARDS, { p1: { battlefield: ATTACK }, p2: { hand: ['Lightning Bolt'], battlefield: mine } });
  s.players[1]!.life = life;
  return s;
}

describe('Ancient Tomb pays for a spell its own Trinisphere raised', () => {
  it('at 3 life against two 1-power attackers, Bolt (3 mana: Tomb + Mountain, 2 damage) is kept: the other attacker would finish it', () => {
    const s = attackBot(board(3, ['Ancient Tomb', 'Mountain', 'Trinisphere']), ATTACK);
    expect(s.result).toBeNull();
    expect(s.players[1]!.life).toBe(1);
    expect(find(s, 'Lightning Bolt', 'hand', 'p2')).toBeTruthy();
  }, 60000);

  it('without Trinisphere the Mountain alone pays: Bolt kills an attacker and the bot lives at 2', () => {
    const s = attackBot(board(3, ['Ancient Tomb', 'Mountain']), ATTACK);
    expect(s.result).toBeNull();
    expect(s.players[1]!.life).toBe(2);
    expect(find(s, 'Lightning Bolt', 'graveyard', 'p2')).toBeTruthy();
  }, 60000);

  it('at 6 life the Tomb can pay: Bolt is cast and the bot lives', () => {
    const s = attackBot(board(6, ['Ancient Tomb', 'Mountain', 'Trinisphere']), ATTACK);
    expect(s.result).toBeNull();
    expect(s.players[1]!.life).toBeGreaterThan(0);
  }, 60000);
});

/** p1 = the bot through its first turn; p2 only passes and never attacks. */
function botTurn(s: GameState): GameState {
  for (let n = 0; n < 400 && !s.result && s.pending && s.turn.number < 2; n++) {
    const d = s.pending;
    const v = viewFor(s, d.player);
    const a = d.player === 'p1' ? chooseAction(v, v.pending!, 'k' + n)
      : d.kind === 'declareAttackers' ? { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } }
      : d.kind === 'priority' ? { type: 'pass', player: 'p2' } : chooseAction(v, v.pending!, 'k' + n);
    const r = applyAction(s, a as never);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}

describe('a cost increase for every player (Thorn of Amethyst: noncreature spells cost {1} more)', () => {
  const THORN = ['Thorn of Amethyst', 'Ghostly Prison', 'Plains', 'Kird Ape', 'Llanowar Elves', 'Lightning Bolt'];
  it('kept while the opponent has shown only creature spells and the bot holds noncreature spells: it would tax only the bot', () => {
    const s = botTurn(sc(THORN, { p1: { hand: ['Thorn of Amethyst', 'Ghostly Prison'], battlefield: ['Plains', 'Plains'] }, p2: { battlefield: ['Kird Ape', 'Llanowar Elves'] } }));
    expect(find(s, 'Thorn of Amethyst', 'hand', 'p1')).toBeTruthy();
  }, 60000);

  it('cast once the opponent has shown a noncreature spell (a Lightning Bolt in their graveyard)', () => {
    const s = botTurn(sc(THORN, { p1: { hand: ['Thorn of Amethyst', 'Ghostly Prison'], battlefield: ['Plains', 'Plains'] }, p2: { battlefield: ['Kird Ape', 'Llanowar Elves'], graveyard: ['Lightning Bolt'] } }));
    expect(find(s, 'Thorn of Amethyst', 'battlefield', 'p1')).toBeTruthy();
  }, 60000);

  it('cast when the bot holds no other noncreature spell', () => {
    const s = botTurn(sc(THORN, { p1: { hand: ['Thorn of Amethyst', 'Kird Ape'], battlefield: ['Plains', 'Plains'] }, p2: { battlefield: ['Kird Ape', 'Llanowar Elves'] } }));
    expect(find(s, 'Thorn of Amethyst', 'battlefield', 'p1')).toBeTruthy();
  }, 60000);
});

describe('Chalice of the Void: the number and when to cast it', () => {
  const CHALICE = ['Chalice of the Void', 'Porcelain Legionnaire', 'Plains', 'Ancient Tomb', 'Goblin Guide', 'Memnite'];
  const charge = (s: GameState): number | undefined => {
    const id = Object.keys(s.objects).find((k) => s.objects[k]!.zone === 'battlefield' && s.defs[s.objects[k]!.defId]!.name === 'Chalice of the Void');
    return id === undefined ? undefined : (s.objects[id]!.counters as Record<string, number>)['charge'] ?? 0;
  };

  it('three mana, Legionnaire in hand, the opponent has shown Goblin Guide and Memnite: Chalice first on 1, not Legionnaire and then Chalice on 0', () => {
    const s = botTurn(sc(CHALICE, { p1: { hand: ['Chalice of the Void', 'Porcelain Legionnaire'], battlefield: ['Plains', 'Ancient Tomb'] }, p2: { battlefield: ['Goblin Guide', 'Memnite'] } }));
    expect(charge(s)).toBe(1);
  }, 60000);

  it('no mana left for the number the opponent shows most (1): not cast on 0 now, kept for a later turn', () => {
    const s0 = sc(CHALICE, { p1: { hand: ['Chalice of the Void'], battlefield: [{ name: 'Plains', tapped: true }, { name: 'Plains', tapped: true }] }, p2: { battlefield: ['Goblin Guide', 'Memnite'] } });
    const s = botTurn(s0);
    // its lands untap on its next turn: still in hand at the end of this one
    expect(charge(s)).toBeUndefined();
  }, 60000);

  it('tokens (mana value 0) are not spells the opponent cast: Chalice on 1 for Goblin Guide, not on 0 for two Memnite tokens', () => {
    const s0 = sc(CHALICE, { p1: { hand: ['Chalice of the Void'], battlefield: ['Plains', 'Plains'] }, p2: { battlefield: ['Goblin Guide', 'Memnite', 'Memnite'] } });
    for (const id of Object.keys(s0.objects)) if (s0.defs[s0.objects[id]!.defId]!.name === 'Memnite') (s0.objects[id] as { kind: string }).kind = 'token';
    const s = botTurn(s0);
    expect(charge(s)).toBe(1);
  }, 60000);
});

describe('a second Chalice of the Void', () => {
  const CARDS2 = ['Chalice of the Void', 'Plains', 'Ancient Tomb', 'Goblin Guide', 'Abrade'];
  const chalices = (s: GameState): number[] => Object.keys(s.objects).filter((k) => s.objects[k]!.zone === 'battlefield' && s.defs[s.objects[k]!.defId]!.name === 'Chalice of the Void')
    .map((k) => (s.objects[k]!.counters as Record<string, number>)['charge'] ?? 0).sort();

  it('one already on 1 and mana only for 1 again: the second is kept, not cast on the same number', () => {
    const s = botTurn(sc(CARDS2, { p1: { hand: ['Chalice of the Void'], battlefield: ['Plains', 'Ancient Tomb', { name: 'Chalice of the Void', counters: { charge: 1 } }] }, p2: { graveyard: ['Goblin Guide', 'Abrade'] } }));
    expect(chalices(s)).toEqual([1]);
  }, 60000);

  it('one already on 1 and mana for 2: the second goes on 2 (Abrade seen)', () => {
    const s = botTurn(sc(CARDS2, { p1: { hand: ['Chalice of the Void'], battlefield: ['Plains', 'Plains', 'Ancient Tomb', { name: 'Chalice of the Void', counters: { charge: 1 } }] }, p2: { graveyard: ['Goblin Guide', 'Abrade'] } }));
    expect(chalices(s)).toEqual([1, 2]);
  }, 60000);
});

describe("Smokestack's sacrifice: the bot's own lock pieces are not its cheapest permanents", () => {
  it('Chalice of the Void on 1 (mana value 0 on the battlefield) is kept; a Plains goes', () => {
    let s = sc(['Smokestack', 'Chalice of the Void', 'Plains', 'Goblin Guide'], { p1: { battlefield: ['Goblin Guide'] }, p2: { battlefield: [{ name: 'Smokestack', counters: { soot: 1 } }, { name: 'Chalice of the Void', counters: { charge: 1 } }, 'Plains', 'Plains', 'Plains'] } });
    // p1 passes its turn; the bot (p2) answers its own upkeep's Smokestack triggers
    for (let n = 0; n < 400 && !s.result && s.pending && !(s.turn.number === 2 && s.turn.step === 'main1'); n++) {
      const d = s.pending;
      const v = viewFor(s, d.player);
      const a = d.player === 'p2' ? chooseAction(v, v.pending!, 'k' + n)
        : d.kind === 'declareAttackers' ? { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } }
        : d.kind === 'priority' ? { type: 'pass', player: 'p1' } : chooseAction(v, v.pending!, 'k' + n);
      const r = applyAction(s, a as never);
      if (r.error) throw new Error(r.error.message);
      s = r.state;
    }
    const mine = Object.values(s.objects).filter((o) => o.zone === 'battlefield' && o.controller === 'p2').map((o) => s.defs[o.defId]!.name);
    expect(mine).toContain('Chalice of the Void');
    expect(mine.filter((n) => n === 'Plains').length).toBeLessThan(3);
  }, 60000);
});

describe("Smokestack's question to the player who sacrifices (CR 701.21a)", () => {
  it('with one soot counter it reads "choose a permanent to sacrifice", not the rules text after "a permanent"', () => {
    let s = sc(['Smokestack', 'Plains'], { p1: { battlefield: ['Plains', 'Plains'] }, p2: { battlefield: [{ name: 'Smokestack', counters: { soot: 1 } }, 'Plains', 'Plains', 'Plains'] } });
    let asked: string | undefined;
    for (let n = 0; n < 400 && !s.result && s.pending && s.turn.number < 4; n++) {
      const d = s.pending;
      if (d.player === 'p1' && d.kind === 'chooseObjects') { asked = (d as { prompt: string }).prompt; break; }
      const v = viewFor(s, d.player);
      // Bob declines the second soot counter, so Alice's upkeep asks for one permanent
      const a = d.player === 'p2' && d.kind === 'yesNo' ? { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'yesNo', yes: false } }
        : d.player === 'p2' ? chooseAction(v, v.pending!, 'k' + n)
        : d.kind === 'declareAttackers' ? { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } }
        : d.kind === 'priority' ? { type: 'pass', player: 'p1' } : chooseAction(v, v.pending!, 'k' + n);
      const r = applyAction(s, a as never);
      if (r.error) throw new Error(r.error.message);
      s = r.state;
    }
    expect(asked).toBe('Smokestack: choose a permanent to sacrifice.');
  }, 60000);
});
