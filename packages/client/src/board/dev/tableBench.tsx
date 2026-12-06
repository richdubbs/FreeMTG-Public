/**
 * M12-4a dev harness (not part of the app; `table-bench.html`, served by the Vite dev server only, never built): the shared table in the browser before
 * the New game screen offers 3-4 players (M12-4b).
 *
 *   /table-bench.html?mode=game&players=4[&life=6]      a real 3-4 player hot-seat game (LocalConnection, pass cover, prompts): look and play
 *   /table-bench.html?mode=bench&players=4&perms=40       a board with `perms` permanents per player; the frame-rate measurement (m12 design 5.1)
 *   &layout=shared|acrossTop|focused                       the table layout (default shared)
 *   &seat=p1                                               only that player sits at this screen (no pass cover; the others wait)
 *   &counters=1                                            every kind of counter, marked damage and player counters on a crowded bench board
 *   &marks=1                                               4-8 small marks at once on tapped and untapped creatures (counters, damage, sick,
 *                                                          attacking, goaded, keywords, phased out, face down, token copy, an Aura) on each side
 *   &look=sanctum|neonGrid|lcars|fracture                  the look to draw it in (default: the profile in use)
 *   /table-bench.html?mode=bench&players=2&perms=8&demo=1  bench board with what the card overlay draws: counters, +1/+1 counters, an attached Aura
 *                                                          on each side's first creature, a planeswalker, and the second player's first creature attacking
 *
 * The measurement sweeps the pointer over the table for a few seconds (the camera follows it) and counts animation frames: the median and the worst
 * frame time and the frames per second are shown and kept in `window.__tableBench` (read by the browser check).
 */
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { GameSession, compileCard, viewFor, type CardDef, type GameConfig, type GameState, type GameView } from '@openmtg/engine';
import { NavProvider } from '../../app/nav';
import { LocalConnection } from '../../connection/LocalConnection';
import { GameScreen } from '../../game/GameScreen';
import { sealConnection } from '../../game/sealed';
import { TEMPLATE_IDS, applyLook, connectProfiles, templateLook, type TemplateId } from '../../profiles/profiles';
import { SettingsStore, type TableLayout } from '../../settings/settings';
import { applyTheme, themeVars } from '../../theme/theme';
import { GameBoard } from '../GameBoard';
import '../../theme/styles.css';
import '../../theme/neon-grid.css';
import '../../theme/lcars.css';
import '../../theme/fracture.css';
import '../../theme/sanctum.css';

const q = new URLSearchParams(location.search);
const players = Math.min(4, Math.max(2, Number(q.get('players') ?? 4)));
const perms = Math.max(0, Number(q.get('perms') ?? 40));
const layout = (q.get('layout') ?? 'shared') as TableLayout;
const life = Number(q.get('life') ?? 20);

const DEFS: CardDef[] = [
  compileCard({ name: 'Mountain', layout: 'normal', type_line: 'Basic Land — Mountain', oracle_text: '({T}: Add {R}.)' }),
  compileCard({ name: 'Forest', layout: 'normal', type_line: 'Basic Land — Forest', oracle_text: '({T}: Add {G}.)' }),
  compileCard({ name: 'Island', layout: 'normal', type_line: 'Basic Land — Island', oracle_text: '({T}: Add {U}.)' }),
  compileCard({ name: 'Plains', layout: 'normal', type_line: 'Basic Land — Plains', oracle_text: '({T}: Add {W}.)' }),
  compileCard({ name: 'Bench Shock', layout: 'normal', mana_cost: '{R}', type_line: 'Instant', oracle_text: 'Bench Shock deals 2 damage to any target.' }),
  compileCard({ name: 'Goblin Raider', layout: 'normal', mana_cost: '{1}{R}', type_line: 'Creature — Goblin', power: '2', toughness: '2', oracle_text: '' }),
  compileCard({ name: 'Grizzly Cub', layout: 'normal', mana_cost: '{1}{G}', type_line: 'Creature — Bear', power: '2', toughness: '2', oracle_text: '' }),
  compileCard({ name: 'Cloud Sprite', layout: 'normal', mana_cost: '{U}', type_line: 'Creature — Faerie', power: '1', toughness: '1', oracle_text: 'Flying' }),
  compileCard({ name: 'Bench Knight', layout: 'normal', mana_cost: '{W}{W}', type_line: 'Creature — Human Knight', power: '2', toughness: '2', oracle_text: 'First strike' }),
  compileCard({ name: 'Spirit Lantern', layout: 'normal', mana_cost: '{2}', type_line: 'Artifact', oracle_text: '{T}: You gain 1 life.' }),
  compileCard({ name: 'Bench Might', layout: 'normal', mana_cost: '{1}{G}', type_line: 'Enchantment — Aura', oracle_text: 'Enchant creature\nEnchanted creature gets +2/+2.' }),
  compileCard({ name: 'Bench Weakness', layout: 'normal', mana_cost: '{B}', type_line: 'Enchantment — Aura', oracle_text: 'Enchant creature\nEnchanted creature gets -1/-1.' }),
  compileCard({ name: 'Bench Walker', layout: 'normal', mana_cost: '{2}{U}', type_line: 'Legendary Planeswalker — Bench', loyalty: '3', oracle_text: '+1: Draw a card.' }),
  compileCard({ name: 'Ghalta, Primal Hunter', layout: 'normal', mana_cost: '{10}{G}{G}', type_line: 'Legendary Creature — Elder Dinosaur', power: '12', toughness: '12', oracle_text: 'Trample' }),
  compileCard({ name: 'Zada, Hedron Grinder', layout: 'normal', mana_cost: '{3}{R}', type_line: 'Legendary Creature — Goblin Ally', power: '3', toughness: '3', oracle_text: '' }),
  compileCard({ name: 'Teval, the Balanced Scale', layout: 'normal', mana_cost: '{1}{B}{G}{U}', type_line: 'Legendary Creature — Spirit Dragon', power: '4', toughness: '4', oracle_text: 'Flying' }),
  compileCard({ name: 'Spirit of the Hearth', layout: 'normal', mana_cost: '{4}{W}{W}', type_line: 'Creature — Cat Spirit', power: '4', toughness: '5', oracle_text: 'Flying' }),
];
const demo = q.get('demo') === '1';
const commanderDemo = q.get('commander') === '1';
const extra = Math.max(0, Number(q.get('extra') ?? 0));
const extraFor = q.get('extraFor') ?? 'p3';
const countersDemo = q.get('counters') === '1';
const marksDemo = q.get('marks') === '1';
const id = (name: string) => DEFS.find((d) => d.name === name)!.id;
const fill = (n: number, name: string) => Array<string>(n).fill(id(name));

const NAMES = ['Alice', 'Bianca', 'Carol', 'Dmitri'];
const DECKS = [
  () => [...fill(16, 'Mountain'), ...fill(10, 'Bench Shock'), ...fill(14, 'Goblin Raider')],
  () => [...fill(16, 'Forest'), ...fill(20, 'Grizzly Cub'), ...fill(4, 'Spirit Lantern')],
  () => [...fill(16, 'Island'), ...fill(20, 'Cloud Sprite'), ...fill(4, 'Spirit Lantern')],
  () => [...fill(16, 'Plains'), ...fill(20, 'Bench Knight'), ...fill(4, 'Spirit Lantern')],
];

function config(seed: string): GameConfig {
  const n = players;
  return {
    seed,
    players: Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: NAMES[i]!, deck: DECKS[i]!() })),
    defs: DEFS,
    options: { startingLife: life, startingPlayer: 'p1', ...(q.get('seat') ? { skipMulligans: true } : {}), ...(n > 2 ? { multiplayer: { variant: 'freeForAll' as const, attack: 'multiple' as const } } : {}) },
  };
}

/** A settled state with `perms` permanents per player put onto the battlefield from their library (lands, creatures, artifacts; some tapped). */
function benchView(): GameView {
  const session = new GameSession({ ...config('bench'), options: { ...config('bench').options, skipMulligans: true } });
  const s = structuredClone(session.state) as GameState;
  for (const p of s.players) {
    const lib = s.zones.library[p.id] ?? [];
    const take = lib.splice(0, Math.min(perms, lib.length));
    for (const [i, oid] of take.entries()) {
      const o = s.objects[oid]!;
      o.zone = 'battlefield';
      o.controller = p.id;
      o.tapped = i % 5 === 0;
      s.zones.battlefield.push(oid);
    }
  }
  if (demo) addDemo(s);
  if (extra > 0) addCrowd(s);
  if (countersDemo) addCounterDemo(s);
  if (marksDemo) addMarksState(s);
  const view = viewFor(s, 'p1');
  if (commanderDemo) addCommanderDemo(s, view);
  if (marksDemo) addMarksView(view);
  return view;
}

/** `&extra=N&extraFor=p3`: N more copies of that player's first creature (a board of a thousand tokens). */
function addCrowd(s: GameState): void {
  const base = s.zones.battlefield.map((x) => s.objects[x]!).find((o) => o.controller === extraFor && s.defs[o.defId]!.faces[0]!.typeLine.includes('Creature'));
  if (!base) return;
  for (let i = 0; i < extra; i++) {
    const oid = `crowd${i}`;
    s.objects[oid] = { ...structuredClone(base), id: oid, tapped: i % 3 === 0 } as GameState['objects'][string];
    s.zones.battlefield.push(oid);
  }
}

/** `&demo=1`: what the card overlay and the tucked attachments draw, on a bench board. */
function addDemo(s: GameState): void {
  const add = (name: string, controller: string, extra: Partial<GameState['objects'][string]> = {}): string => {
    const base = s.objects[s.zones.battlefield[0]!]!;
    const oid = `demo${Object.keys(s.objects).length}`;
    s.objects[oid] = { ...structuredClone(base), id: oid, defId: id(name), owner: controller, controller, tapped: false, counters: {}, damage: 0, attachedTo: undefined, ...extra } as GameState['objects'][string];
    s.zones.battlefield.push(oid);
    return oid;
  };
  for (const p of s.players) {
    const mine = s.zones.battlefield.filter((x) => s.objects[x]!.controller === p.id);
    const creatures = mine.filter((x) => s.defs[s.objects[x]!.defId]!.faces[0]!.typeLine.includes('Creature'));
    const artifact = mine.find((x) => s.defs[s.objects[x]!.defId]!.name === 'Spirit Lantern');
    if (creatures[0]) {
      s.objects[creatures[0]]!.counters = { '+1/+1': 2 };
      s.objects[creatures[0]]!.tapped = false;
      add('Bench Might', p.id, { attachedTo: creatures[0] });
      add('Bench Weakness', p.id === 'p1' ? 'p2' : 'p1', { attachedTo: creatures[0] });
    }
    if (creatures[1]) s.objects[creatures[1]]!.counters = { '-1/-1': 1, stun: 1 };
    if (artifact) s.objects[artifact]!.counters = { charge: 3 };
    add('Bench Walker', p.id, { counters: { loyalty: 4 } });
  }
  const attacker = s.zones.battlefield.find((x) => s.objects[x]!.controller === 'p2' && s.defs[s.objects[x]!.defId]!.faces[0]!.typeLine.includes('Creature') && !s.objects[x]!.attachedTo);
  if (attacker) {
    s.objects[attacker]!.tapped = true;
    s.combat = { number: 1, attacked: true, attackers: [{ id: attacker, defender: 'p1', defendingPlayer: 'p1', blockedBy: [], blocked: false }], blockers: [], damageSteps: 0, extraDamageStep: false, firstStrikers: [] };
  }
}

/** `&counters=1`: on each side's creatures one or more kinds of counter (six kinds on one), marked damage (also on a tapped one), counters on lands and artifacts; poison and energy on the players. */
function addCounterDemo(s: GameState): void {
  const sets: Record<string, number>[] = [
    { '+1/+1': 3 },
    { '-1/-1': 2 },
    { '+1/+1': 1, shield: 1, stun: 2, oil: 4, charge: 11, time: 3 },
    { lore: 2, shield: 1 },
    { '+1/+1': 12 },
  ];
  for (const p of s.players) {
    const mine = s.zones.battlefield.filter((x) => s.objects[x]!.controller === p.id);
    const creatures = mine.filter((x) => s.defs[s.objects[x]!.defId]!.faces[0]!.typeLine.includes('Creature'));
    const others = mine.filter((x) => !creatures.includes(x));
    creatures.forEach((x, i) => {
      const o = s.objects[x]!;
      if (i < sets.length) o.counters = { ...sets[i]! };
      if (i === 1 || i === 5) o.damage = 1;
      o.tapped = i % 2 === 1;
    });
    if (others[0]) s.objects[others[0]]!.counters = { time: 4 };
    if (others[1]) s.objects[others[1]]!.counters = { charge: 2, oil: 1 };
    p.poison = p.id === 'p1' ? 3 : 7;
    p.counters = { ...(p.counters ?? {}), energy: p.id === 'p1' ? 5 : 2 };
  }
}

/** The creatures `&marks=1` dresses up, per player: [counters, damage, tapped, extra state]. */
const MARK_SETS: { counters: Record<string, number>; damage: number; tapped: boolean; goaded?: boolean; phased?: boolean; faceDown?: boolean; token?: boolean }[] = [
  { counters: { '+1/+1': 3, stun: 1 }, damage: 2, tapped: false, goaded: true },
  { counters: { '+1/+1': 3, stun: 1 }, damage: 2, tapped: true, goaded: true },
  { counters: { '+1/+1': 1, shield: 1, stun: 2, oil: 4, charge: 11, time: 3 }, damage: 1, tapped: true },
  { counters: { '-1/-1': 2 }, damage: 1, tapped: true, phased: true },
  { counters: { '+1/+1': 2 }, damage: 1, tapped: true, faceDown: true },
  { counters: { '-1/-1': 1, oil: 2 }, damage: 1, tapped: true, token: true },
  { counters: { '-1/-1': 1, oil: 2 }, damage: 1, tapped: false, token: true },
];

function markCreatures(s: { zones: { battlefield: string[] }; objects: Record<string, { controller: string; defId: string } | undefined> }, defs: Record<string, CardDef | undefined>, pid: string): string[] {
  return s.zones.battlefield.filter((x) => s.objects[x]?.controller === pid && defs[s.objects[x]!.defId]?.faces[0]?.typeLine.includes('Creature'));
}

/** `&marks=1`, in the state: counters, damage, tapped, goaded, phased out, face down, token copy; an Aura on the first two. */
function addMarksState(s: GameState): void {
  const aura = id('Bench Might');
  for (const p of s.players) {
    const other = s.players.find((x) => x.id !== p.id)!.id;
    const cs = markCreatures(s, s.defs, p.id);
    MARK_SETS.forEach((m, i) => {
      const o = cs[i] ? s.objects[cs[i]!] : undefined;
      if (!o) return;
      o.counters = { ...m.counters };
      o.damage = m.damage;
      o.tapped = m.tapped;
      if (m.goaded) o.goaded = [{ by: other }];
      if (m.phased) o.phasedOut = true;
      if (m.faceDown) o.faceDown = true;
      if (m.token) o.kind = 'token';
      if (i < 2) {
        const aid = `mark-aura-${p.id}-${i}`;
        s.defs[aura] = DEFS.find((d) => d.id === aura)!;
        s.objects[aid] = { ...structuredClone(o), id: aid, defId: aura, kind: 'card', tapped: false, counters: {}, damage: 0, goaded: undefined, attachedTo: o.id } as GameState['objects'][string];
        s.zones.battlefield.push(aid);
      }
    });
  }
}

/** `&marks=1`, in the view: summoning sick, three keywords and attacking (the opponent's) or blocking (the viewer's) on the dressed-up creatures. */
function addMarksView(view: GameView): void {
  const chars: NonNullable<GameView['chars']> = { ...(view.chars ?? {}) };
  const attackers: NonNullable<GameView['combat']>['attackers'] = [];
  const blockers: NonNullable<GameView['combat']>['blockers'] = [];
  const p1 = markCreatures(view, view.defs, 'p1');
  const p2 = markCreatures(view, view.defs, 'p2');
  for (const [pid, cs] of [['p1', p1], ['p2', p2]] as const) {
    cs.slice(0, MARK_SETS.length).forEach((oid) => {
      const prev = chars[oid];
      if (!prev) return;
      chars[oid] = { ...prev, keywords: [...new Set([...prev.keywords, 'flying', 'trample', 'vigilance'])], abilities: [...prev.abilities, { key: 'g:mk-fly', text: 'Flying' }, { key: 'g:mk-tr', text: 'Trample' }, { key: 'g:mk-vi', text: 'Vigilance' }], summoningSick: true };
      if (pid === 'p2') attackers.push({ id: oid, defender: 'p1', defendingPlayer: 'p1', blockedBy: [], blocked: false });
    });
  }
  p1.slice(0, 2).forEach((oid, i) => {
    const a = attackers[i];
    if (a) {
      blockers.push({ id: oid, blocking: [a.id], defendingPlayer: 'p1' });
      a.blockedBy = [oid];
      a.blocked = true;
    }
  });
  view.chars = chars;
  view.combat = { number: 1, attacked: true, attackers, blockers, damageSteps: 0, extraDamageStep: false, firstStrikers: [] };
}

/** `&commander=1`: each seat gets a commander, multiple commander damage lines, tapped artifacts, and five tapped Haste attackers on the first top seat. */
function addCommanderDemo(s: GameState, view: GameView): void {
  const cmdNames = ['Ghalta, Primal Hunter', 'Zada, Hedron Grinder', 'Teval, the Balanced Scale', 'Spirit of the Hearth'];
  const lanternDef = id('Spirit Lantern');
  const raiderDef = id('Goblin Raider');
  const base = s.objects[s.zones.battlefield[0]!]!;
  view.options = { ...view.options, commander: { variant: 'commander', damageLimit: 21 } as NonNullable<GameView['options']['commander']> };
  for (const [idx, p] of view.players.entries()) {
    const cmdDef = id(cmdNames[idx % cmdNames.length]!);
    view.defs[cmdDef] = DEFS.find((d) => d.id === cmdDef)!;
    const cid = `cmd-${p.id}`;
    const cardId = `card-cmd-${p.id}`;
    view.objects[cid] = { ...structuredClone(base), id: cid, cardId, defId: cmdDef, owner: p.id, controller: p.id, zone: 'command', tapped: false, counters: {}, damage: 0, attachedTo: undefined } as GameView['objects'][string];
    view.zones.command = [...view.zones.command, cid];
    p.commanders = [{ card: cardId, defId: cmdDef, casts: idx % 2, identity: ['R'] }];
    for (let k = 0; k < 2; k++) {
      const aid = `art-${p.id}-${k}`;
      view.objects[aid] = { ...structuredClone(base), id: aid, defId: lanternDef, owner: p.id, controller: p.id, zone: 'battlefield', tapped: true, counters: {}, damage: 0, attachedTo: undefined } as GameView['objects'][string];
      view.zones.battlefield = [...view.zones.battlefield, aid];
    }
  }
  if (view.players[0]) view.players[0].commanderDamage = { 'card-cmd-p2': 11, 'card-cmd-p3': 7, 'card-cmd-p4': 3 };
  if (view.players[1]) view.players[1].commanderDamage = { 'card-cmd-p1': 12, 'card-cmd-p3': 4, 'card-cmd-p4': 6 };
  if (view.players[2]) {
    view.players[2].commanderDamage = { 'card-cmd-p1': 15, 'card-cmd-p2': 8 };
    view.players[2].poison = 2;
  }
  if (view.players[3]) view.players[3].commanderDamage = { 'card-cmd-p1': 16, 'card-cmd-p2': 9, 'card-cmd-p3': 5, 'card-cmd-p4': 3 };
  const attackers: NonNullable<GameView['combat']>['attackers'] = [];
  const chars: NonNullable<GameView['chars']> = { ...(view.chars ?? {}) };
  const existingP2Creatures = view.zones.battlefield.filter((oid) => view.objects[oid]?.controller === 'p2' && view.defs[view.objects[oid]!.defId]?.faces[0]?.typeLine.includes('Creature'));
  while (existingP2Creatures.length < 5) {
    const gid = `gob-${existingP2Creatures.length}`;
    view.objects[gid] = { ...structuredClone(base), id: gid, defId: raiderDef, owner: 'p2', controller: 'p2', zone: 'battlefield', tapped: true, counters: {}, damage: 0, attachedTo: undefined } as GameView['objects'][string];
    view.zones.battlefield = [...view.zones.battlefield, gid];
    existingP2Creatures.push(gid);
  }
  for (const oid of existingP2Creatures.slice(0, 5)) {
    view.objects[oid] = { ...view.objects[oid]!, tapped: true };
    attackers.push({ id: oid, defender: 'p4', defendingPlayer: 'p4', blockedBy: [], blocked: false });
    const prev = chars[oid];
    chars[oid] = {
      name: prev?.name ?? 'Goblin Raider',
      manaCost: prev?.manaCost ?? [],
      manaValue: prev?.manaValue ?? 2,
      colors: prev?.colors ?? ['R'],
      supertypes: prev?.supertypes ?? [],
      types: prev?.types ?? ['Creature'],
      subtypes: prev?.subtypes ?? ['Goblin'],
      controller: 'p2',
      power: prev?.power ?? 2,
      toughness: prev?.toughness ?? 2,
      keywords: [...new Set([...(prev?.keywords ?? []), 'haste'])],
      abilities: [...(prev?.abilities ?? []), { key: 'g:haste', text: 'Haste' }],
      summoningSick: false,
    };
  }
  const sickId = 'gob-sick';
  view.objects[sickId] = { ...structuredClone(base), id: sickId, defId: raiderDef, owner: 'p2', controller: 'p2', zone: 'battlefield', tapped: false, counters: {}, damage: 1, attachedTo: undefined } as GameView['objects'][string];
  view.zones.battlefield = [...view.zones.battlefield, sickId];
  chars[sickId] = {
    name: 'Goblin Raider',
    manaCost: [],
    manaValue: 2,
    colors: ['R'],
    supertypes: [],
    types: ['Creature'],
    subtypes: ['Goblin'],
    controller: 'p2',
    power: 2,
    toughness: 2,
    keywords: ['flying', 'first strike'],
    abilities: [
      { key: 'g:fly', text: 'Flying' },
      { key: 'g:fs', text: 'First strike' },
    ],
    summoningSick: true,
  };
  view.chars = chars;
  view.combat = { number: 1, attacked: true, attackers, blockers: [], damageSteps: 0, extraDamageStep: false, firstStrikers: [] };
}

interface BenchResult {
  players: number;
  perms: number;
  layout: string;
  width: number;
  height: number;
  frames: number;
  seconds: number;
  fps: number;
  medianMs: number;
  p95Ms: number;
  worstMs: number;
}

declare global {
  interface Window {
    __tableBench?: BenchResult;
    __runTableBench?: (seconds?: number) => Promise<BenchResult>;
  }
}

/** Sweeps the pointer round the table (pointermove events on the table) and times the frames. */
async function runBench(seconds = 6): Promise<BenchResult> {
  const main = document.querySelector<HTMLElement>('.board-main')!;
  const r = main.getBoundingClientRect();
  const times: number[] = [];
  let last = performance.now();
  const start = last;
  await new Promise<void>((resolve) => {
    const tick = (now: number) => {
      times.push(now - last);
      last = now;
      const t = (now - start) / 1000;
      // A slow figure-eight over the whole table: the camera keeps following (the dead zone in the middle is crossed twice a loop).
      const x = r.left + r.width * (0.5 + 0.46 * Math.sin(t * 1.3));
      const y = r.top + r.height * 0.4 * (1 + 0.9 * Math.sin(t * 2.1));
      main.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, bubbles: true, buttons: 0 }));
      if (now - start < seconds * 1000) requestAnimationFrame(tick);
      else resolve();
    };
    requestAnimationFrame(tick);
  });
  const frames = times.slice(2);
  const sorted = [...frames].sort((a, b) => a - b);
  const total = frames.reduce((a, b) => a + b, 0) / 1000;
  const result: BenchResult = {
    players,
    perms,
    layout,
    width: Math.round(window.innerWidth),
    height: Math.round(window.innerHeight),
    frames: frames.length,
    seconds: Math.round(total * 100) / 100,
    fps: Math.round((frames.length / total) * 10) / 10,
    medianMs: Math.round(sorted[Math.floor(sorted.length / 2)]! * 10) / 10,
    p95Ms: Math.round(sorted[Math.floor(sorted.length * 0.95)]! * 10) / 10,
    worstMs: Math.round(sorted[sorted.length - 1]! * 10) / 10,
  };
  window.__tableBench = result;
  return result;
}

function Bench() {
  const [view] = useState(benchView);
  const [result, setResult] = useState<BenchResult | null>(null);
  useEffect(() => {
    window.__runTableBench = async (s?: number) => {
      const r = await runBench(s);
      setResult(r);
      return r;
    };
  }, []);
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: 1, minHeight: 0 }}>
        <GameBoard view={view} tableLayout={layout} onTableLayout={(l) => (location.search = new URLSearchParams({ ...Object.fromEntries(q), layout: l }).toString())} />
      </div>
      <div style={{ position: 'fixed', left: 8, bottom: 8, zIndex: 100, background: '#000c', color: '#fff', padding: '4px 8px', font: '12px monospace' }}>
        <button type="button" onClick={() => void window.__runTableBench?.(6)}>
          Measure 6 s
        </button>{' '}
        {result ? `${result.fps} fps, median ${result.medianMs} ms, p95 ${result.p95Ms} ms, worst ${result.worstMs} ms (${result.width}x${result.height})` : `${players} x ${perms} permanents`}
      </div>
    </div>
  );
}

function Game() {
  // &seat=p1: only that player sits here (the others' decisions wait; the engine passes for them when they cannot act): every change is animated on one screen.
  const seat = q.get('seat');
  const [conn] = useState(() => sealConnection(new LocalConnection(config(String(q.get('seed') ?? 'table')), seat ? { seats: [seat] } : {})));
  const [settings] = useState(() => {
    const st = new SettingsStore();
    st.update({ tableLayout: layout });
    return st;
  });
  return (
    <div style={{ height: '100vh' }}>
      <NavProvider initial={{ screen: 'game', connection: conn }}>
        <GameScreen connection={conn} settings={settings} coverDelayMs={0} />
      </NavProvider>
    </div>
  );
}

applyTheme(document.documentElement);
// The UI profile in use (Settings, Look and feel), as in the app.
connectProfiles(document.documentElement, undefined, themeVars());
const look = q.get('look') as TemplateId | null;
if (look && TEMPLATE_IDS.includes(look)) applyLook(document.documentElement, templateLook(look), themeVars());
createRoot(document.getElementById('root')!).render(q.get('mode') === 'bench' ? <Bench /> : <Game />);
