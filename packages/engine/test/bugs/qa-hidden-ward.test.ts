/**
 * Hidden information and the face-down ward: a cloaked permanent has ward {2} that triggers (CR 701.58a, 702.21a); a looked-at hand card is
 * hidden again once the look ends (CR 701.20a, 402.3).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, viewFor, type GameState, type OracleCard } from '../../src/index';
import { containsTrigger } from '../../src/triggers/possible';
import { knowsCard, seenPublicly } from '../../src/core/view';
import { act, answer, pass, scenario } from '../m3/scenario';

const payAll = (s: GameState): GameState => { while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true }); return s; };

describe('cloak gives ward {2} that triggers', () => {
  it('Lightning Bolt at a cloaked creature puts the ward trigger on the stack', () => {
    let s = scenario(['Hide in Plain Sight', 'Lightning Bolt', 'Forest', 'Mountain', 'Grizzly Bears'], {
      p1: { hand: ['Hide in Plain Sight'], battlefield: ['Forest', 'Forest', 'Forest', 'Forest'], library: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] },
      p2: { hand: ['Lightning Bolt'], battlefield: ['Mountain', 'Mountain', 'Mountain'] } });
    s = act(s, legalActions(s, 'p1').find((a) => /Hide in Plain Sight/.test(a.label))!.action);
    s = payAll(s); s = pass(s); s = pass(s);
    s = answer(s, { kind: 'chooseObjects', ids: (s.pending as any).options.slice(0, 2) });
    const fd = s.zones.battlefield.filter((id) => s.objects[id]!.faceDown);
    expect(fd.length).toBe(2);
    s = pass(s);
    s = act(s, legalActions(s, 'p2').find((a) => a.label.includes('Lightning Bolt'))!.action);
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: fd[0]! }] });
    s = payAll(s);
    expect(s.zones.stack.length).toBe(2);
  });
});

describe('disguise counts as a possible trigger source', () => {
  it('a card whose only ability is disguise can have ward {2} face down', () => {
    const def = compileCard({ name: 'Plain Disguiser', layout: 'normal', type_line: 'Creature — Octopus', mana_cost: '{3}{U}', colors: ['U'], keywords: ['Disguise'], power: '2', toughness: '4',
      oracle_text: 'Disguise {5}{U} (You may cast this card face down for {3} as a 2/2 creature with ward {2}. Turn it face up any time for its disguise cost.)' } as unknown as OracleCard);
    expect(containsTrigger(def.faces)).toBe(true);
  });
});

describe('a hand card seen in a finished look is not named when its owner picks or hides it', () => {
  const setup = (): GameState => {
    let s = scenario(['Gitaxian Probe', 'Chittering Rats', 'Island', 'Swamp', 'Counterspell', 'Den Protector', 'Forest'], {
      p1: { hand: ['Gitaxian Probe', 'Chittering Rats'], battlefield: ['Island', 'Swamp', 'Swamp', 'Swamp'], library: ['Island', 'Island', 'Island'] },
      p2: { hand: ['Counterspell', 'Island', 'Den Protector'], battlefield: ['Forest', 'Forest', 'Forest'], library: ['Island', 'Island', 'Island'] } });
    s = act(s, legalActions(s, 'p1').find((a) => a.label.includes('Gitaxian Probe'))!.action);
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    s = payAll(s); s = pass(s); s = pass(s);
    while (s.pending && s.pending.kind !== 'priority') s = answer(s, { kind: 'ok' } as any);
    return s;
  };
  const seenHand = (s: GameState): string[] => {
    const v = viewFor(s, 'p1');
    return (v.zones.hand['p2'] ?? []).filter((id: string) => v.objects[id] !== undefined && !String(v.objects[id]!.defId ?? '').startsWith('__')).map((id: string) => String(v.objects[id]!.defId));
  };
  const p1Log = (s: GameState, from: number): string => viewFor(s, 'p1').log.slice(from).map((e: any) => e.text).join('\n');

  it('Gitaxian Probe, then Chittering Rats: the card put back is not named to the Probe player, and the rest of the hand is no longer known', () => {
    let s = setup();
    expect(seenHand(s).sort()).toEqual(['Counterspell', 'Den Protector', 'Island']);
    const n = viewFor(s, 'p1').log.length;
    s = act(s, legalActions(s, 'p1').find((a) => a.label.includes('Chittering Rats'))!.action);
    s = payAll(s); s = pass(s); s = pass(s);
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    s = pass(s); s = pass(s);
    expect(s.pending?.kind).toBe('chooseObjects');
    const cs = (s.pending as any).options.find((id: string) => s.objects[id]?.defId === 'Counterspell');
    s = answer(s, { kind: 'chooseObjects', ids: [cs] });
    expect(s.objects[s.zones.library['p2']![0]!]!.defId).toBe('Counterspell');
    expect(p1Log(s, n)).not.toMatch(/Counterspell/);
    expect(seenHand(s)).toEqual([]);
  });

  it('a later look by another player does not make the earlier look count again (three or more players)', () => {
    const s = setup();
    const cs = s.zones.hand['p2']!.find((id) => s.objects[id]!.defId === 'Counterspell')!;
    expect(s.objects[cs]!.seenEarlier).toEqual(['p1']);
    // a third player looks at the hand now: that player knows the card, the one who only remembers it does not
    const o = { ...s.objects[cs]!, revealedTo: ['p1', 'p3'] as any };
    expect(knowsCard(s, o, 'p3' as any)).toBe(true);
    expect(knowsCard(s, o, 'p1')).toBe(false);
    expect(seenPublicly(s, o)).toBe(false);
  });

  it('a card of that hand cast face down does not drop exactly that card from what the Probe player remembers', () => {
    let s = setup();
    for (let i = 0; i < 40 && !(s.turn.activePlayer === 'p2' && s.turn.step === 'main1' && s.pending?.kind === 'priority' && s.pending.player === 'p2'); i++) {
      if (s.pending?.kind === 'priority') s = pass(s);
      else throw new Error(JSON.stringify({ p: s.pending, hand: s.zones.hand }));
    }
    const fdCast = legalActions(s, 'p2').find((a) => /^Cast face down/.test(a.label));
    expect(fdCast).toBeDefined();
    expect(seenHand(s).sort()).toEqual(['Counterspell', 'Den Protector', 'Island']);
    s = act(s, fdCast!.action);
    s = payAll(s);
    expect(seenHand(s)).toEqual([]);
  });
});

describe('hideaway: the question to the player who may look at the exiled card names it', () => {
  it('Shelldock Isle: "Cast Grizzly Bears without paying its mana cost?"', () => {
    let s = scenario(['Shelldock Isle', 'Grizzly Bears', 'Island', 'Forest'], {
      p1: { hand: ['Shelldock Isle'], battlefield: ['Island', 'Forest'], library: ['Grizzly Bears', 'Island', 'Island', 'Island', 'Island', 'Island', 'Island'] },
      p2: {} });
    s = act(s, legalActions(s, 'p1').find((a) => a.kind === 'playLand' || /Play Shelldock Isle/.test(a.label))!.action);
    for (let i = 0; i < 10 && s.pending?.kind === 'priority'; i++) s = pass(s);
    expect(s.pending?.kind).toBe('chooseObjects');
    const bears = (s.pending as any).options.find((id: string) => s.objects[id]?.defId === 'Grizzly Bears');
    s = answer(s, { kind: 'chooseObjects', ids: [bears] });
    while (s.pending && s.pending.kind !== 'priority') s = answer(s, { kind: 'ok' } as any);
    for (let i = 0; i < 60 && !(s.turn.activePlayer === 'p1' && s.turn.number > 1 && s.turn.step === 'main1' && s.pending?.kind === 'priority' && s.pending.player === 'p1'); i++) s = pass(s);
    const shelldock = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Shelldock Isle')!;
    const ab = legalActions(s, 'p1').find((a) => a.kind === 'activate' && (a as any).object === shelldock && /play the exiled card/.test(a.label));
    expect(ab).toBeDefined();
    s = act(s, ab!.action);
    s = payAll(s); s = pass(s); s = pass(s);
    const own = String((viewFor(s, 'p1').pending as any)?.prompt ?? '');
    expect(own).toMatch(/Cast Grizzly Bears without paying its mana cost\?/);
    expect(JSON.stringify(viewFor(s, 'p2').pending ?? {})).not.toMatch(/Grizzly Bears/);
  });
});
