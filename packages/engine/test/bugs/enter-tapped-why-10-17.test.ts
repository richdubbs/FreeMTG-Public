/**
 * CR 614.1c: a permanent that enters tapped because of ANOTHER permanent's effect (Kismet, Thalia, Heretic Cathar) is logged with that permanent's name and
 * words, so a player can tell which card did it: `Grizzly Bears enters tapped: "Artifacts, creatures, and lands your opponents control enter tapped." (Kismet).`
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, castAuto, legal, pass, scenario } from '../m3/scenario';

const card = (name: string, type: string, text: string, cost: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, colors: [], keywords: [], oracle_text: text, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
const KISMET = card('Kismet', 'Enchantment', 'Artifacts, creatures, and lands your opponents control enter tapped.', '{3}{W}');
const THALIA = card('Thalia, Heretic Cathar', 'Legendary Creature — Human Soldier', 'First strike\nCreatures and nonbasic lands your opponents control enter tapped.', '{2}{W}', ['3', '2']);
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const LAND = card('Test Tapland', 'Land', 'This land enters tapped.', '');

const texts = (s: GameState): string[] => s.log.map((e) => e.text);
function castBear(p2: string[]): GameState {
  let s = scenario([], { p1: { hand: ['Test Bear'] }, p2: { battlefield: p2 }, defs: [KISMET, THALIA, BEAR, LAND] });
  s = castAuto(s, 'Test Bear');
  for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}

describe('enters tapped because of another permanent: the log names it', () => {
  it('Kismet', () => {
    const s = castBear(['Kismet']);
    expect(s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Bear' && s.objects[id]!.tapped)).toBe(true);
    expect(texts(s)).toContain('Test Bear enters tapped: "Artifacts, creatures, and lands your opponents control enter tapped." (Kismet).');
  });
  it('Thalia, Heretic Cathar: only the sentence of the replacement, not the first strike line', () => {
    const t = texts(castBear(['Thalia, Heretic Cathar']));
    expect(t.find((x) => /^Test Bear enters tapped/.test(x))).toBe('Test Bear enters tapped: "Creatures and nonbasic lands your opponents control enter tapped." (Thalia, Heretic Cathar).');
  });
  it('a land that enters tapped by its own text keeps its plain line', () => {
    const s0 = scenario([], { p1: { hand: ['Test Tapland'] }, defs: [KISMET, THALIA, BEAR, LAND] });
    const play = legal(s0, 'p1').find((a) => a.kind === 'playLand')!;
    const s = act(s0, play.action);
    expect(texts(s)).toContain('Test Tapland enters tapped.');
  });
});
