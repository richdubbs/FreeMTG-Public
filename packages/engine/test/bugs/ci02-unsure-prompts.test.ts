/**
 * Prompt wording: the two combat damage steps are named apart in the priority prompt (CR 510.4), and an "As ~ enters, sacrifice any number of untapped
 * Forests" choice (Wood Elemental) names what it offers and is not called devour (CR 702.82a is the keyword only). CR cites from memory,
 * unverified.
 */
import { describe, expect, it } from 'vitest';
import { type GameState, type ObjectId } from '../../src/index';
import { act, answer as mpAnswer, find as mpFind, mpScenario } from '../m12/rules/helpers';
import { pass as mpPass } from '../m3/scenario';
import { card } from '../cloud/cmd3/helpers';
import { answer, declareAttackers, find, pass, passUntil, scenario, toDeclareAttackers } from '../m4/helpers';

const promptOf = (s: GameState): string => (s.pending as { prompt?: string } | undefined)?.prompt ?? '';

describe('CR 510.4: the priority prompt names the first-strike and the regular combat damage step', () => {
  it('White Knight blocked by Grizzly Bears: "First-strike combat damage step", then "Regular combat damage step"', () => {
    const s0 = scenario(['White Knight', 'Grizzly Bears'], { p1: { battlefield: ['White Knight'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const knight = find(s0, 'White Knight', 'battlefield');
    const bears = find(s0, 'Grizzly Bears', 'battlefield');
    let s = passUntil(declareAttackers(toDeclareAttackers(s0), [[knight]]), (x) => x.pending?.kind === 'declareBlockers', 'blockers');
    s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: bears, attacker: knight }] });
    s = passUntil(s, (x) => x.turn.step === 'combatDamage', 'the first combat damage step');
    expect(promptOf(s)).toMatch(/First-strike combat damage step\./);
    s = pass(pass(s));
    expect(s.turn.step).toBe('combatDamage');
    expect(promptOf(s)).toMatch(/Regular combat damage step\./);
  });
  it('without first strike the one step keeps its plain name', () => {
    const s0 = scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'] } });
    const bears = find(s0, 'Grizzly Bears', 'battlefield');
    const s = passUntil(declareAttackers(toDeclareAttackers(s0), [[bears]]), (x) => x.turn.step === 'combatDamage' && x.pending?.kind === 'priority', 'damage');
    expect(promptOf(s)).toMatch(/: Combat damage step\./);
  });
});

describe('"As ~ enters, sacrifice any number of untapped Forests": the choice says what it offers', () => {
  it('the prompt reads "untapped Forests", not "permanents (devour)"', () => {
    const WOOD = card('Test Wood', 'Creature — Elemental', 'As ~ enters, sacrifice any number of untapped Forests.', ['0', '0']);
    const FOREST = card('Test Forest', 'Land — Forest', '');
    let s = mpScenario({ defs: [WOOD, FOREST], zones: { p1: { hand: ['Test Wood'], battlefield: ['Test Forest', 'Test Forest'] } } });
    s = act(s, { type: 'cast', player: 'p1', card: mpFind(s, 'Test Wood', 'hand', 'p1') });
    let prompt = '';
    for (let i = 0; i < 40 && s.pending !== undefined; i++) {
      const d = s.pending as { kind: string; prompt?: string; options?: ObjectId[] };
      if (d.kind === 'chooseObjects') { prompt = d.prompt ?? ''; break; }
      if (d.kind === 'payCost') s = mpAnswer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'priority') s = mpPass(s);
      else break;
    }
    expect(prompt).toBe('As Test Wood enters, sacrifice any number of untapped Forests.');
  });
  const firstPrompt = (text: string): string => {
    const SELF = card('Test Self', 'Creature — Beast', text, ['0', '0']);
    const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
    let s = mpScenario({ defs: [SELF, BEAR], zones: { p1: { hand: ['Test Self'], battlefield: ['Test Bear'] } } });
    s = act(s, { type: 'cast', player: 'p1', card: mpFind(s, 'Test Self', 'hand', 'p1') });
    for (let i = 0; i < 40 && s.pending !== undefined; i++) {
      const d = s.pending as { kind: string; prompt?: string };
      if (d.kind === 'chooseObjects') return d.prompt ?? '';
      if (d.kind === 'payCost') s = mpAnswer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'priority') s = mpPass(s);
      else break;
    }
    return '';
  };
  it('a printed "sacrifice any number ... that many +1/+1 counters" ability is not called devour; the devour keyword still is', () => {
    expect(firstPrompt('As ~ enters, sacrifice any number of creatures. ~ enters with that many +1/+1 counters on it.')).toBe('As Test Self enters, sacrifice any number of creatures.');
    expect(firstPrompt('Devour 2')).toMatch(/\(devour\)\.$/);
  });
});

describe('CR 701.12b: an exchange of control with nothing on one side says so plainly', () => {
  it('a player with no artifact: the log does not claim a permanent left', () => {
    const SWAP = card('Test Swap', 'Sorcery', 'You and target player exchange control of the creature you each control with the greatest mana value. Then exchange control of artifacts the same way. If two or more permanents a player controls are tied for greatest, their controller chooses one of them.');
    const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
    const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4'], '{3}{R}');
    const TRINKET = card('Test Trinket', 'Artifact', '', undefined, '{1}');
    let s = mpScenario({ defs: [SWAP, BEAR, OGRE, TRINKET], zones: { p1: { hand: ['Test Swap'], battlefield: ['Test Bear', 'Test Trinket'] }, p2: { battlefield: ['Test Ogre'] } } });
    s = act(s, { type: 'cast', player: 'p1', card: mpFind(s, 'Test Swap', 'hand', 'p1') });
    for (let i = 0; i < 60 && s.pending !== undefined; i++) {
      const d = s.pending as { kind: string; options?: ObjectId[]; min?: number };
      if (d.kind === 'chooseTargets') s = mpAnswer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
      else if (d.kind === 'payCost') s = mpAnswer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseObjects') s = mpAnswer(s, { kind: 'chooseObjects', ids: d.options!.slice(0, d.min ?? 0) });
      else if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = mpPass(s); }
      else break;
    }
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1').map((id) => s.objects[id]!.defId).sort()).toEqual(['Test Ogre', 'Test Trinket']);
    const lines = s.log.map((l) => l.text).filter((t) => t.startsWith('Control is not exchanged'));
    expect(lines).toEqual(['Control is not exchanged: there are not two permanents to exchange (one is missing, or no longer fits the instruction).']);
  });
});
