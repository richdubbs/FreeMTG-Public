/** Engine effects fixes: change-target, entering counters, payments during a resolution, departed players, copies, battles, negative X, outside-the-game split cards, prevention follow-ups, empty-target dice. */
import { describe, expect, it } from 'vitest';
import { getChars, type DecisionAnswer, type GameState } from '../../../src/index';
import { answer, castAuto, find, pass, passBoth, scenario } from '../../m3/scenario';
import { act, concede, mpScenario, resolveStack } from '../../m12/rules/helpers';
import { activate, cast, pt, resolveAll, resolveTop, target } from '../cr-examples/helpers';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';

const tgt = (id: string): DecisionAnswer => ({ kind: 'chooseTargets', targets: [{ kind: 'object', id }] });
const logSince = (s: GameState, n: number): string[] => s.log.slice(n).map((e) => e.text);

describe('change the target to the resolving spell itself (CR 115.7a)', () => {
  it('Ricochet Trap can move Counterspell onto Ricochet Trap, so Lightning Bolt resolves', () => {
    const LANDS = [...Array(6).fill('Island'), ...Array(3).fill('Mountain')] as string[];
    let s = scenario(['Lightning Bolt', 'Counterspell', 'Ricochet Trap', 'Island', 'Mountain'], { p1: { hand: ['Lightning Bolt', 'Ricochet Trap'], battlefield: LANDS }, p2: { hand: ['Counterspell'], battlefield: LANDS } });
    s = castAuto(s, 'Lightning Bolt', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }] }); s = pass(s);
    s = castAuto(s, 'Counterspell', { player: 'p2', answers: [tgt(find(s, 'Lightning Bolt', 'stack'))] }); s = pass(s);
    s = castAuto(s, 'Ricochet Trap', { answers: [tgt(find(s, 'Counterspell', 'stack'))] });
    s = passBoth(s);
    expect(s.pending?.kind).toBe('chooseTargets');
    const swerve = find(s, 'Ricochet Trap', 'stack');
    expect((s.pending as { objects: string[] }).objects).toContain(swerve);
    const n = s.log.length;
    s = answer(s, tgt(swerve));
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = passBoth(s);
    expect(logSince(s, n).join('\n')).not.toContain('Lightning Bolt is countered');
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(17);
  });
});

describe('a player who left the game draws nothing (CR 800.4a)', () => {
  it("Fevered Visions' trigger for a player who conceded with it on the stack", () => {
    let s = mpScenario({ players: 3, cards: ['Fevered Visions'], zones: { p3: { battlefield: ['Fevered Visions'] } } });
    for (let i = 0; i < 40 && !(s.turn.step === 'end' && s.zones.stack.length > 0); i++) s = act(s, { type: 'pass', player: s.pending!.player });
    expect(s.zones.stack.length).toBe(1);
    const n = s.log.length;
    s = concede(s, 'p1').state;
    s = resolveStack(s);
    expect(logSince(s, n).filter((l) => /Alice (draws|attempts to draw)/.test(l))).toEqual([]);
  });
});

describe('entering with counters is one event for a counter replacement (CR 614.1c, 122.6)', () => {
  const plus = (s: GameState, id: string): number => s.objects[id]!.counters['+1/+1'] ?? 0;
  it('Endless One X=2 with Master Biomancer and Hardened Scales: 5 counters', () => {
    const s0 = scenario(['Endless One', 'Master Biomancer', 'Hardened Scales', 'Forest'], { p1: { hand: ['Endless One'], battlefield: ['Master Biomancer', 'Hardened Scales', 'Forest', 'Forest'] } });
    const s = resolveAll(cast(s0, 'Endless One', [{ kind: 'chooseNumber', n: 2 }]));
    expect(plus(s, find(s, 'Endless One', 'battlefield'))).toBe(5);
  });
  it('Apocalypse Hydra X=5 with Hardened Scales: 11 counters', () => {
    const s0 = scenario(['Apocalypse Hydra', 'Hardened Scales', 'Forest', 'Mountain'], { p1: { hand: ['Apocalypse Hydra'], battlefield: ['Hardened Scales', 'Mountain', ...Array(6).fill('Forest')] } });
    const s = resolveAll(cast(s0, 'Apocalypse Hydra', [{ kind: 'chooseNumber', n: 5 }]));
    expect(plus(s, find(s, 'Apocalypse Hydra', 'battlefield'))).toBe(11);
  });
});

describe('"the player or planeswalker it\'s attacking" is no one for a battle (CR 506.2, 310.1)', () => {
  it('Hellrider attacking a battle removes no defense', () => {
    const INV = 'Invasion of Zendikar // Awakened Skyclave';
    let s = scenario([INV, 'Hellrider'], { p1: { battlefield: ['Hellrider', { name: INV, counters: { defense: 3 } }] } });
    const inv = find(s, INV, 'battlefield'), hr = find(s, 'Hellrider', 'battlefield');
    s = declareAttackers(toDeclareAttackers(s), [[hr, inv]]);
    s = passBoth(s);
    expect(s.objects[inv]!.counters.defense).toBe(3);
  });
  it('Hellrider attacking a player still deals 1 damage', () => {
    let s = scenario(['Hellrider'], { p1: { battlefield: ['Hellrider'] } });
    const hr = find(s, 'Hellrider', 'battlefield');
    s = declareAttackers(toDeclareAttackers(s), [[hr, 'p2']]);
    s = passBoth(s);
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(19);
  });
});

describe('a total over "up to N targets" announced as none is 0 (CR 115.1, 608.2h)', () => {
  it('Song of Inspiration with no target rolls its d20', () => {
    let s = scenario(['Song of Inspiration', 'Forest', 'Grizzly Bears', 'Serra Angel'], { p1: { hand: ['Song of Inspiration'], battlefield: ['Forest', 'Forest', 'Forest', 'Forest', 'Forest'], graveyard: ['Grizzly Bears', 'Serra Angel'] }, p2: {} });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Song of Inspiration', 'hand', 'p1') });
    s = answer(s, { kind: 'chooseTargets', targets: [] });
    s = answer(s, { kind: 'payCost', auto: true }); s = pass(s); s = pass(s);
    expect(s.pending?.kind).toBe('priority');
    expect(s.log.some((l) => /Alice rolls a d20/.test(l.text))).toBe(true);
  });
});

describe('a negative X in "gets +X/+X" or "gets -X/-X" is 0 (CR 107.1b)', () => {
  const MEISHIN = { hand: Array(5).fill('Plains') as string[], battlefield: ['Meishin, the Mind Cage'] };
  it('Stalactite Stalker at -4/1 gives Craw Wurm -0/-0', () => {
    let s = scenario(['Stalactite Stalker', 'Craw Wurm', 'Meishin, the Mind Cage', 'Swamp'], { p1: { battlefield: ['Stalactite Stalker', 'Swamp', 'Swamp', 'Swamp'] }, p2: { ...MEISHIN, battlefield: ['Meishin, the Mind Cage', 'Craw Wurm'] } });
    const stalker = find(s, 'Stalactite Stalker', 'battlefield'), wurm = find(s, 'Craw Wurm', 'battlefield');
    s = resolveAll(activate(s, stalker, [target(wurm)]));
    expect(pt(s, wurm)).toEqual([1, 4]);
  });
  it('a doubling keeps the sign: Dragonclaw Strike on a -3/2 Grizzly Bears makes it -6/4 (CR 701.10)', () => {
    let s = scenario(['Dragonclaw Strike', 'Grizzly Bears', 'Meishin, the Mind Cage', 'Forest', 'Island', 'Mountain'], { p1: { hand: ['Dragonclaw Strike'], battlefield: ['Grizzly Bears', 'Forest', 'Forest', 'Island', 'Island', 'Mountain', 'Mountain'] }, p2: MEISHIN });
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    s = cast(s, 'Dragonclaw Strike', [target(bears), { kind: 'chooseTargets', targets: [] }]);
    s = resolveAll(s);
    expect(pt(s, bears)).toEqual([-6, 4]);
  });
  it('a positive X still counts: Stalactite Stalker at 1/1 gives Craw Wurm -1/-1', () => {
    let s = scenario(['Stalactite Stalker', 'Craw Wurm', 'Swamp'], { p1: { battlefield: ['Stalactite Stalker', 'Swamp', 'Swamp', 'Swamp'] }, p2: { battlefield: ['Craw Wurm'] } });
    const stalker = find(s, 'Stalactite Stalker', 'battlefield'), wurm = find(s, 'Craw Wurm', 'battlefield');
    s = resolveAll(activate(s, stalker, [target(wurm)]));
    expect(pt(s, wurm)).toEqual([5, 3]);
  });
});

describe('a prevention follow-up of "for each 1 damage prevented this way" counts 0 when damage can\'t be prevented (CR 615.12; Phyrexian Hydra ruling 2011-06-01)', () => {
  it('Test of Faith under Everlasting Torment gives no +1/+1 counters', () => {
    const s0 = scenario(['Mountain', 'Plains', 'Test of Faith', 'Lightning Bolt', 'Everlasting Torment', 'Ravenous Tyrannosaurus'], {
      p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain', 'Everlasting Torment'] },
      p2: { hand: ['Test of Faith'], battlefield: ['Ravenous Tyrannosaurus', 'Plains', 'Plains'] } });
    const id = find(s0, 'Ravenous Tyrannosaurus', 'battlefield');
    const n = s0.log.length;
    let s = cast(s0, 'Lightning Bolt', [target(id)]);
    s = cast(pass(s), 'Test of Faith', [target(id)], 'p2');
    s = resolveTop(s); s = resolveTop(s);
    expect(logSince(s, n).join('\n')).not.toContain('+1/+1 counter'); // no damage was prevented this way
  });
});

describe('a split card outside the game has both halves combined (CR 709.4)', () => {
  it('Glittering Wish offers Fire // Ice as a multicolored card', () => {
    const s = scenario(['Glittering Wish', 'Fire // Ice', 'Lurrus of the Dream-Den', 'Forest', 'Plains'], { p1: { hand: ['Glittering Wish'], battlefield: ['Forest', 'Plains'] } });
    const def = (name: string): string => Object.values(s.defs).find((d) => d.name === name)!.id;
    s.outside = { p1: [def('Fire // Ice'), def('Lurrus of the Dream-Den')], p2: [] };
    let t = passBoth(castAuto(s, 'Glittering Wish'));
    if (t.pending?.kind === 'yesNo') t = answer(t, { kind: 'yesNo', yes: true });
    expect(t.pending?.kind).toBe('chooseOption');
    const labels = (t.pending as { options: { label: string }[] }).options.map((o) => o.label);
    expect(labels.some((l) => l.includes('Fire // Ice'))).toBe(true);
  });
});

describe('a copy of a fused split spell may get new targets (CR 707.10c, 702.102)', () => {
  it('Twincast on a fused Wear // Tear asks for new targets', () => {
    const WT = 'Wear // Tear';
    let s = scenario([WT, 'Twincast', 'Mimic Vat', 'Humility', 'Ornithopter', 'Everlasting Torment', 'Mountain', 'Plains', 'Island'], {
      p1: { hand: [WT, 'Twincast'], battlefield: ['Mountain', 'Mountain', 'Plains', 'Island', 'Island'] },
      p2: { battlefield: ['Mimic Vat', 'Humility', 'Ornithopter', 'Everlasting Torment'] } });
    const vat = find(s, 'Mimic Vat', 'battlefield'), hum = find(s, 'Humility', 'battlefield');
    s = castAuto(s, WT, { method: 'fuse', answers: [tgt(vat), tgt(hum)] });
    const spell = s.zones.stack[0]!;
    expect(s.objects[spell]!.stack!.fused).toBe(true);
    s = castAuto(s, 'Twincast', { answers: [tgt(spell)] });
    s = passBoth(s);
    expect(s.pending?.kind).toBe('yesNo');
    expect((s.pending as { prompt: string }).prompt).toContain('new targets');
    s = answer(s, { kind: 'yesNo', yes: true });
    s = answer(s, tgt(find(s, 'Ornithopter', 'battlefield')));
    s = answer(s, tgt(find(s, 'Everlasting Torment', 'battlefield')));
    for (let i = 0; i < 8 && (s.zones.stack.length > 0 || s.pending?.kind === 'yesNo'); i++) s = s.pending?.kind === 'yesNo' ? answer(s, { kind: 'yesNo', yes: false }) : passBoth(s);
    expect(s.zones.battlefield.map((id) => s.objects[id]!.defId).filter((d) => ['Mimic Vat', 'Humility', 'Ornithopter', 'Everlasting Torment'].some((n) => s.defs[d]!.name === n))).toEqual([]);
  });
});

describe('"enter as a copy" may copy an Aura, attached to what its controller chooses (CR 303.4f, 707.5)', () => {
  it("Estrid's Invocation enters as a copy of Pacifism on Grizzly Bears", () => {
    let s = scenario(["Estrid's Invocation", 'Pacifism', 'Grizzly Bears', 'Island', 'Plains'], { p1: { hand: ["Estrid's Invocation", 'Pacifism'], battlefield: ['Island', 'Island', 'Island', 'Plains', 'Plains', 'Grizzly Bears'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const mine = find(s, 'Grizzly Bears', 'battlefield', 'p1'), theirs = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    s = resolveAll(cast(s, 'Pacifism', [target(mine)]));
    const pac = find(s, 'Pacifism', 'battlefield');
    s = cast(s, "Estrid's Invocation");
    s = passBoth(s);
    expect(s.pending?.kind).toBe('chooseObjects');
    expect((s.pending as { options: string[] }).options).toContain(pac);
    s = answer(s, { kind: 'chooseObjects', ids: [pac] });
    expect(s.pending?.kind).toBe('chooseObjects');
    s = answer(s, { kind: 'chooseObjects', ids: [theirs] });
    const inv = find(s, "Estrid's Invocation", 'battlefield');
    expect(s.objects[inv]!.attachedTo).toBe(theirs);
    expect(getChars(s, inv).name).toBe('Pacifism');
  });
  it('a creature the Aura could not enchant is not offered: protection from white', () => {
    let s = scenario(["Estrid's Invocation", 'Pacifism', 'Grizzly Bears', 'Black Knight', 'Island', 'Plains'], { p1: { hand: ["Estrid's Invocation", 'Pacifism'], battlefield: ['Island', 'Island', 'Island', 'Plains', 'Plains', 'Grizzly Bears'] }, p2: { battlefield: ['Black Knight'] } });
    const mine = find(s, 'Grizzly Bears', 'battlefield', 'p1'), knight = find(s, 'Black Knight', 'battlefield', 'p2');
    s = resolveAll(cast(s, 'Pacifism', [target(mine)]));
    const pac = find(s, 'Pacifism', 'battlefield');
    s = passBoth(cast(s, "Estrid's Invocation"));
    s = answer(s, { kind: 'chooseObjects', ids: [pac] });
    expect(s.pending?.kind === 'chooseObjects' ? (s.pending as { options: string[] }).options : []).not.toContain(knight);
  });
  it('an Aura with nothing it could enchant is not offered', () => {
    let s = scenario(["Estrid's Invocation", 'Pacifism', 'Grizzly Bears', 'Island', 'Plains'], { p1: { hand: ["Estrid's Invocation", 'Pacifism'], battlefield: ['Island', 'Island', 'Island', 'Plains', 'Plains', 'Grizzly Bears'] } });
    const mine = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    s = resolveAll(cast(s, 'Pacifism', [target(mine)]));
    const pac = find(s, 'Pacifism', 'battlefield');
    // Grizzly Bears is the only creature and is enchanted already; it may be enchanted twice, so make it leave first
    s.objects[mine]!.phasedOut = true;
    s = passBoth(cast(s, "Estrid's Invocation"));
    expect(s.pending?.kind === 'chooseObjects' ? (s.pending as { options: string[] }).options : []).not.toContain(pac);
  });
});

describe('a cost asked for during a resolution counts mana abilities activated by hand (CR 605.3a)', () => {
  it('Mana Leak against Urza, Lord High Artificer with three Ornithopters asks Alice to pay', () => {
    let s = scenario(['Urza, Lord High Artificer', 'Ornithopter', 'Mana Leak', 'Island'], { p1: { hand: ['Ornithopter'], battlefield: ['Urza, Lord High Artificer', 'Ornithopter', 'Ornithopter', 'Ornithopter'] }, p2: { hand: ['Mana Leak'], battlefield: ['Island', 'Island'] } });
    const n = s.log.length;
    s = castAuto(s, 'Ornithopter'); s = pass(s);
    s = castAuto(s, 'Mana Leak', { player: 'p2', answers: [tgt(find(s, 'Ornithopter', 'stack'))] });
    s = passBoth(s);
    expect(logSince(s, n)).not.toContain("Alice can't pay {3} (You can't pay {3} with the mana you can produce.)");
    expect(s.pending?.kind).toBe('yesNo');
  });
});
