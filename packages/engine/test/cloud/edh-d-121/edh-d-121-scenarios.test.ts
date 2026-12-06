/**
 * edh-d-121 (Commander group D, own round 2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names,
 * the cards' wordings, design 6.10), in four-player games. CR cites from memory (unverified).
 *
 *   CR 701.17a, 608.2c-d, 406.1  "{2}{U}, {T}: Each player mills three cards. Exile up to two creature cards put into graveyards this way. Create an X/X blue Zombie creature
 *                               token, where X is the total power of the cards exiled this way."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; colors?: string[]; keywords?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: opts.keywords ?? [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);

function settle(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; guard < 200; guard++) {
    const p = s.pending;
    if (!p) break;
    if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); continue; }
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
const cast = (s: GameState, name: string): GameState => settle(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }));


// ---- Stitcher Geralf --------------------------------------------------------------------------------------------------------------------------------------------

const GERALF = card('Test Stitcher', 'Legendary Creature — Human Wizard', '{T}: Each player mills three cards. Exile up to two creature cards put into graveyards this way. Create an X/X blue Zombie creature token, where X is the total power of the cards exiled this way.', { pt: ['3', '4'], colors: ['U'] });
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'], colors: ['G'] });
const ELK = card('Test Elk', 'Creature — Elk', '', { pt: ['3', '3'], colors: ['G'] });
const GIANT = card('Test Giant', 'Creature — Giant', '', { pt: ['7', '7'], colors: ['R'] });
const RELIC = card('Test Relic', 'Artifact', '');

describe('CR 701.17a, 608.2c-d, 406.1: "Each player mills three cards. Exile up to two creature cards put into graveyards this way. Create an X/X blue Zombie creature token, where X is the total power of the cards exiled this way."', () => {
  const defs = [GERALF, BEAR, ELK, GIANT, RELIC];
  const play = (pick: string[]): GameState => {
    let s = mpScenario({ players: 4, defs, zones: {
      p1: { battlefield: ['Test Stitcher'], library: ['Test Relic', 'Test Elk', 'Test Elk', 'Test Elk', 'Test Relic'], graveyard: ['Test Giant'] }, // three milled whichever end is the top, the Elk in the middle among them
      p2: { library: ['Test Giant', 'Test Bear', 'Test Relic'] }, p3: { library: ['Test Relic', 'Test Relic', 'Test Relic'] }, p4: { library: ['Test Bear', 'Test Bear', 'Test Bear'] } } });
    const old = s.zones.graveyard['p1']![0]!; // a creature card that was in a graveyard already: never offered
    const id = on(s, 'Test Stitcher', 'p1')[0]!;
    const a = legalActions(s, 'p1').find((x) => x.kind === 'activate' && x.object === id);
    expect(a).toBeDefined();
    s = act(s, a!.action);
    for (let guard = 0; guard < 40; guard++) {
      const p = s.pending;
      if (!p) break;
      if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); }
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'chooseObjects') {
        const label = (o: ObjectId): string => s.defs[s.objects[o]!.defId]!.name;
        expect(p.options).not.toContain(old);
        expect(p.options.every((o) => label(o) !== 'Test Relic')).toBe(true); // only creature cards
        expect(p.options.filter((o) => label(o) !== 'Test Elk')).toHaveLength(5); // Giant, Bear; three Bears (and the milled Elks)
        expect(p.options.some((o) => label(o) === 'Test Elk')).toBe(true);
        const left = [...pick];
        const ids = p.options.filter((o) => { const k = left.indexOf(label(o)); if (k < 0) return false; left.splice(k, 1); return true; });
        s = answer(s, { kind: 'chooseObjects', ids });
      } else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
      else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
    }
    return s;
  };
  const zombies = (s: GameState): ObjectId[] => Object.values(s.objects).filter((o) => o.zone === 'battlefield' && o.kind === 'token' && o.controller === 'p1').map((o) => o.id);
  it('is automated', () => expect(full(GERALF)).toBe(true));
  it('two milled creature cards are exiled, from any graveyards, and the token is as big as their total power', () => {
    const s = play(['Test Giant', 'Test Elk']);
    expect(s.zones.exile.map((o) => s.defs[s.objects[o]!.defId]!.name).sort()).toEqual(['Test Elk', 'Test Giant']);
    const [z] = zombies(s);
    expect(z).toBeDefined();
    expect([Number(getChars(s, z!).power), Number(getChars(s, z!).toughness)]).toEqual([10, 10]);
  });
  it('one card: its power alone', () => {
    const s = play(['Test Bear']);
    expect(s.zones.exile).toHaveLength(1);
    expect(Number(getChars(s, zombies(s)[0]!).power)).toBe(2);
  });
  it('none exiled (the negative case): a 0/0 token, which does not stay', () => {
    const s = play([]);
    expect(s.zones.exile).toHaveLength(0);
    expect(zombies(s)).toHaveLength(0);
  });
});
