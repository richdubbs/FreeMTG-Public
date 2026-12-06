/**
 * Questions and log lines name objects as they are and say whose: the replacement order says whose each effect is,
 * a mana ability without {T} is not "tapped", a copy that enters under its own "enter as a copy of this"
 * says nothing about it, and the priority question names a fused split spell by both halves.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type GameState, type OracleCard } from '../../src';
import { act, answer, castAuto, find, passBoth, scenario } from '../m3/scenario';

const oracle = (name: string, mana: string, type: string, text: string): OracleCard =>
  ({ name, layout: 'normal', mana_cost: mana, type_line: type, oracle_text: text, cmc: 0, colors: [] }) as unknown as OracleCard;
const texts = (s: GameState): string[] => s.log.map((l) => l.text);

describe('the order of replacement effects (CR 616.1)', () => {
  it('names a copy by what it copies and says whose each effect is (Vorinclex and a Clone of it)', () => {
    const GROW = oracle('Grow Two', '{G}', 'Instant', 'Put two +1/+1 counters on target creature.');
    let s = scenario(['Clone', 'Vorinclex, Monstrous Raider', 'Grizzly Bears', 'Island', 'Forest'], {
      defs: [compileCard(GROW)],
      p1: { battlefield: ['Island', 'Island', 'Island', 'Island', 'Grizzly Bears'], hand: ['Clone'] },
      p2: { battlefield: ['Vorinclex, Monstrous Raider', 'Forest'], hand: ['Grow Two'] },
    });
    const vorinclex = find(s, 'Vorinclex, Monstrous Raider', 'battlefield');
    s = passBoth(castAuto(s, 'Clone'));
    s = answer(s, { kind: 'chooseObjects', ids: [vorinclex] });
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    s = act(s, { type: 'pass', player: 'p1' });
    s = castAuto(s, 'Grow Two', { player: 'p2', answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] }] });
    s = passBoth(s);
    expect(s.pending).toMatchObject({ kind: 'chooseReplacement', player: 'p1' });
    const labels = (s.pending as { options: { label: string }[] }).options.map((o) => o.label);
    expect(labels).toHaveLength(2);
    expect(labels.some((l) => l.startsWith("Vorinclex, Monstrous Raider (Bob's): If you would put"))).toBe(true);
    expect(labels.some((l) => l.startsWith('Vorinclex, Monstrous Raider (yours): If an opponent would put'))).toBe(true);
    expect(labels.some((l) => l.includes('Clone'))).toBe(false);
  });
});

describe('the log of a mana ability', () => {
  it('a mana ability without {T} is activated, not tapped (Ashnod\'s Altar)', () => {
    const ALTAR = oracle("Ashnod's Altar", '{3}', 'Artifact', 'Sacrifice a creature: Add {C}{C}.');
    let s = scenario(['Grizzly Bears', 'Island'], { defs: [compileCard(ALTAR)], p1: { battlefield: ["Ashnod's Altar", 'Grizzly Bears', 'Island'] } });
    const altar = legalActions(s, 'p1').find((a) => a.label.startsWith("Ashnod's Altar"))!;
    s = act(s, altar.action);
    if (s.pending?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Grizzly Bears', 'battlefield')] });
    expect(s.players[0]!.manaPool.map((u) => u.type)).toEqual(['C', 'C']);
    expect(texts(s).some((t) => t.includes("taps Ashnod's Altar"))).toBe(false);
    expect(texts(s)).toContain("Alice activates Ashnod's Altar for {C}{C}.");
    // a land is still tapped for its mana
    const island = legalActions(s, 'p1').find((a) => a.label.startsWith('Island'))!;
    s = act(s, island.action);
    expect(texts(s)).toContain('Alice taps Island for {U}.');
  });
});

describe('a token copy under Essence of the Wild (CR 614.12, 707.5)', () => {
  it('enters as a copy of Essence of the Wild, logged once, with no "nothing it can copy"', () => {
    const SPIT = oracle('Copy Spell', '{1}', 'Sorcery', "Create a token that's a copy of target creature you control.");
    let s = scenario(['Essence of the Wild', 'Grizzly Bears', 'Island'], { defs: [compileCard(SPIT)], p1: { battlefield: ['Essence of the Wild', 'Grizzly Bears', 'Island'], hand: ['Copy Spell'] } });
    s = castAuto(s, 'Copy Spell', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Grizzly Bears', 'battlefield') }] }] });
    s = passBoth(s);
    const lines = texts(s);
    expect(lines.some((t) => t.includes('enters as a copy of Essence of the Wild'))).toBe(true);
    expect(lines.some((t) => t.includes('without copying anything'))).toBe(false);
  });
});

describe('the priority question', () => {
  it('names a fused split spell by both halves (CR 702.102c)', () => {
    let s = scenario(['Wear // Tear', 'Mountain', 'Plains'], { p1: { hand: ['Wear // Tear'], battlefield: ['Mountain', 'Mountain', 'Plains'] }, manual: ['Wear // Tear'] });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Wear // Tear', 'hand'), method: 'fuse' });
    s = answer(s, { kind: 'payCost', auto: true });
    s = act(s, { type: 'pass', player: 'p1' });
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p2', prompt: 'Bob: respond to Wear // Tear or pass.' });
  });
});

describe('a modal spell (CR 601.2b, 700.2, 702.120a)', () => {
  it('its cast line names the chosen modes, and no "faces a dilemma" line is written', () => {
    let s = scenario(["Kolaghan's Command", 'Mountain', 'Swamp'], { p1: { battlefield: ['Mountain', 'Swamp', 'Swamp', 'Swamp'], hand: ["Kolaghan's Command"] }, p2: { hand: ['Mountain'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, "Kolaghan's Command", 'hand') });
    expect(s.pending?.kind).toBe('chooseOption');
    const opts = (s.pending as { options: { id: string; label: string }[] }).options;
    const discard = opts.find((o) => /discards a card/.test(o.label))!;
    const damage = opts.find((o) => /2 damage/.test(o.label))!;
    s = answer(s, { kind: 'chooseOption', ids: [discard.id, damage.id] });
    for (let g = 0; s.pending && s.pending.kind !== 'priority' && g < 6; g++) {
      if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else break;
    }
    const cast = texts(s).find((t) => t.startsWith("Alice casts Kolaghan's Command"))!;
    expect(cast).toContain('(modes: ');
    expect(cast).toContain(discard.label.replace(/\.$/, ''));
    expect(cast).toContain(damage.label.replace(/\.$/, ''));
    expect(texts(s).some((t) => t.includes('faces a dilemma'))).toBe(false);
  });

  it('the mode question names the escalate cost (Collective Resistance)', () => {
    let s = scenario(['Collective Resistance', 'Forest', 'Grizzly Bears', 'Pithing Needle'], { p1: { battlefield: ['Forest', 'Forest', 'Forest', 'Forest'], hand: ['Collective Resistance'] }, p2: { battlefield: ['Grizzly Bears', 'Pithing Needle'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Collective Resistance', 'hand') });
    expect(s.pending).toMatchObject({ kind: 'chooseOption' });
    expect((s.pending as { prompt: string }).prompt).toMatch(/\(escalate: pay \{G\} for each mode beyond the first\)\.$/);
  });
});

describe('the log of a copy of a copy (CR 707.2)', () => {
  it('names what the copied object is now: a creature entering under a Clone of Essence of the Wild copies "Essence of the Wild"', () => {
    let s = scenario(['Clone', 'Essence of the Wild', 'Grizzly Bears', 'Island', 'Forest'], {
      p1: { battlefield: ['Island', 'Island', 'Island', 'Island', 'Forest', 'Forest'], hand: ['Clone', 'Grizzly Bears'] },
      p2: { battlefield: ['Essence of the Wild'] },
    });
    const essence = find(s, 'Essence of the Wild', 'battlefield');
    s = passBoth(castAuto(s, 'Clone'));
    s = answer(s, { kind: 'chooseObjects', ids: [essence] });
    s = passBoth(castAuto(s, 'Grizzly Bears'));
    const lines = texts(s);
    expect(lines).toContain('Grizzly Bears enters as a copy of Essence of the Wild.');
    expect(lines.some((t) => t.includes('as a copy of Clone'))).toBe(false);
  });
});

describe('Resourceful Defense: a token that left the battlefield (CR 122.8, 608.2h)', () => {
  it('is named by its last known name, and the line says how many it had and how many were put', () => {
    let s = scenario(['Resourceful Defense', 'Grizzly Bears', 'Lightning Bolt', 'Mountain'], {
      p1: { hand: ['Lightning Bolt'], battlefield: ['Resourceful Defense', { name: 'Grizzly Bears', counters: { '+1/+1': 1 } }, 'Grizzly Bears', 'Mountain'] },
    });
    const [tok, other] = s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Grizzly Bears');
    (s.objects[tok!] as { kind: string }).kind = 'token';
    s = castAuto(s, 'Lightning Bolt', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: tok! }] }] });
    s = passBoth(s);
    for (let g = 0; s.pending && s.pending.kind !== 'priority' && g < 4; g++) {
      if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: other! }] });
      else if (s.pending.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else break;
    }
    s = passBoth(s);
    const line = texts(s).find((t) => t.includes('has left the battlefield'));
    expect(line).toBe('The ability of Resourceful Defense resolves: Grizzly Bears has left the battlefield: it had 1 +1/+1 counter, so 1 +1/+1 counter is put on Grizzly Bears.');
  });
});

describe('a decision another player makes (CR 724.1)', () => {
  it('the view of a third seat keeps who decides', async () => {
    const { viewFor } = await import('../../src');
    const s = scenario(['Island'], { p1: { battlefield: ['Island'] } });
    s.pending = { kind: 'yesNo', id: 'dx', player: 'p2', decidedBy: 'p1', prompt: 'Declare blockers', rules: [] } as never;
    expect(viewFor(s, null).pending).toMatchObject({ kind: 'priority', player: 'p2', decidedBy: 'p1' });
  });
});
