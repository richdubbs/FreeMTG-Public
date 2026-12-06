/**
 * Craft's pick prompts name the materials the card asks for, with the count first (CR 702.167a): "Craft with Island", "a Pirate", "four or more red
 * instant and/or sorcery cards".
 */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { compileCard, legalActions, type GameState } from '../../../src/index';
import { act, answer, find, scenario } from '../../m5/helpers';

const lines = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n');
const indexCard = (n: string) => compileCard(JSON.parse(lines.find((l) => l.includes(`"name":"${n}"`))!));

const craft = (s: GameState, name: string): GameState => {
  const src = find(s, name, 'battlefield', 'p1');
  s = act(s, legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === src && /craft/i.test(a.label))!.action);
  for (let i = 0; i < 10 && s.pending?.kind === 'payCost'; i++) s = answer(s, { kind: 'payCost', auto: true });
  return s;
};
const prompts = (s: GameState): string[] => {
  const out: string[] = [];
  for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'priority'; i++) {
    if (s.pending.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
    out.push((s.pending as { prompt: string }).prompt);
    if (s.pending.kind !== 'chooseNumber') break;
    s = answer(s, { kind: 'chooseNumber', n: (s.pending as { min: number }).min });
  }
  return out;
};

it("Waterlogged Hulk's craft prompt names the Island", () => {
  const name = 'Waterlogged Hulk // Watertight Gondola';
  const s = scenario(['Island', 'Forest', 'Plains'], { defs: [indexCard(name)], p1: { battlefield: [name, 'Forest', 'Island', 'Island', 'Plains', 'Plains', 'Plains', 'Plains'] } });
  expect(prompts(craft(s, name)).at(-1)).toBe("Exile 1 Island from among permanents you control and/or cards in your graveyard to pay for Waterlogged Hulk's ability.");
});

it("Throne of the Grim Captain's craft prompt names the Pirate", () => {
  const name = 'Throne of the Grim Captain // The Grim Captain';
  const cards = ['Colossal Dreadmaw', 'Merfolk of the Pearl Trident', 'Vampire Nighthawk', 'Brazen Buccaneers', 'Shipwreck Looter'];
  const s = scenario(['Colossal Dreadmaw', 'Vampire Nighthawk', 'Plains'], { defs: [indexCard(name), ...cards.slice(1).filter((c) => c !== 'Vampire Nighthawk').map(indexCard)], p1: { battlefield: [name, ...cards, 'Plains', 'Plains', 'Plains', 'Plains'] } });
  expect(prompts(craft(s, name)).at(-1)).toBe("Exile 1 Pirate from among permanents you control and/or cards in your graveyard to pay for Throne of the Grim Captain's ability.");
});

it("Ore-Rich Stalactite's craft prompts name red instant and/or sorcery cards", () => {
  const name = 'Ore-Rich Stalactite // Cosmium Catalyst';
  const s = scenario(['Lightning Bolt', 'Shock', 'Lava Axe', 'Unsummon', 'Grizzly Bears', 'Mountain'], {
    defs: [indexCard(name)],
    p1: { battlefield: [name, ...Array(5).fill('Mountain')], graveyard: ['Lightning Bolt', 'Shock', 'Lava Axe', 'Lightning Bolt', 'Shock', 'Unsummon', 'Grizzly Bears'] },
  });
  const ps = prompts(craft(s, name));
  expect(ps.join('\n')).not.toMatch(/graveyard \d/);
  expect(ps.at(-1)).toBe("Exile 4 red instant and/or sorcery cards from your graveyard to pay for Ore-Rich Stalactite's ability.");
  if (ps.length > 1) expect(ps[0]).toMatch(/Exile 4 or more red instant and\/or sorcery cards from your graveyard/);
});
