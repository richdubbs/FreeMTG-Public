import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { groupArtOf, kindArtOf, manaValueOf, tokenArtOf } from '../src/cards/groupArt';
import { GROUP_ART_NAMES } from '../src/cards/groupArtNames';

describe('group pictures', () => {
  it('counts mana value from a printed cost', () => {
    expect(manaValueOf('{2}{W}{W}')).toBe(4);
    expect(manaValueOf('{X}{R}')).toBe(1);
    expect(manaValueOf('{2/W}{G/U}')).toBe(3);
    expect(manaValueOf(null)).toBe(0);
  });

  it('picks the picture by type, colors in WUBRG order and cost', () => {
    expect(groupArtOf('Instant', ['W'], '{1}{W}')).toBe('/group-art/iw2.svg');
    expect(groupArtOf('Sorcery', ['G', 'U'], '{3}{U}{G}')).toBe('/group-art/sug5.svg');
    expect(groupArtOf('Creature — Fox', ['G'], '{G}')).toBe('/group-art/g1.svg');
    expect(groupArtOf('Artifact', [], '{0}')).toBe('/group-art/ac0.svg');
    expect(groupArtOf('Legendary Planeswalker — Someone', ['W'], '{3}{W}')).toBe('/group-art/pw4.svg');
    expect(groupArtOf('Battle — Siege', ['R'], '{2}{R}')).toBe('/group-art/tr3.svg');
  });

  it('shares one picture for costs of 8 and more, and takes the nearest cost when one is missing', () => {
    expect(groupArtOf('Enchantment', ['B'], '{10}{B}')).toBe('/group-art/eb8.svg');
    const got = groupArtOf('Planeswalker — X', ['W'], '{W}');
    expect(got).toMatch(/^\/group-art\/pw\d\.svg$/);
  });

  it('picks a land picture by the colors of mana the land makes', () => {
    expect(groupArtOf('Basic Land — Forest', [], null)).toBe('/group-art/lg.svg');
    expect(groupArtOf('Land', [], null, '{T}: Add {C}.')).toBe('/group-art/lc.svg');
    expect(groupArtOf('Land', [], null, '{T}: Add {G} or {W}.')).toBe('/group-art/lwg.svg');
    expect(groupArtOf('Land — Island Swamp', [], null)).toBe('/group-art/lub.svg');
    expect(groupArtOf('Land', [], null, '{T}: Add one mana of any color.')).toBe('/group-art/lwubrg.svg');
  });

  it('picks a token picture by its name, or by the first of its words that has one', () => {
    expect(tokenArtOf('Treasure')).toBe('/group-art/ktreasure.svg');
    expect(tokenArtOf('Clue')).toBe('/group-art/kclue.svg');
    expect(tokenArtOf('Not A Drawn Token')).toBeUndefined();
  });

  it('picks a creature-kind picture by the least common kind with a picture in its colors', () => {
    expect(groupArtOf('Creature — Elf Druid', ['G'], '{G}')).toBe('/group-art/ndruidg.svg');
    expect(groupArtOf('Creature — Human Wizard', ['U'], '{1}{U}')).toBe('/group-art/nwizardu.svg');
    expect(groupArtOf('Creature — Elf Warrior', ['B', 'G'], '{B}{G}')).toBe('/group-art/nelfm.svg');
    expect(groupArtOf('Artifact Creature — Construct', [], '{4}')).toBe('/group-art/nconstructc.svg');
    expect(kindArtOf('Creature — Goblin', ['W'])).toBeUndefined();
    expect(groupArtOf('Creature — Goblin', ['W'], '{W}')).toBe('/group-art/w1.svg');
    expect(kindArtOf('Instant', ['R'])).toBeUndefined();
  });

  it('lists only pictures that exist in public/group-art', () => {
    expect(GROUP_ART_NAMES.length).toBeGreaterThan(800);
    const dir = [resolve('packages/client/public/group-art'), resolve('public/group-art')].find((d) => existsSync(d))!;
    expect(dir).toBeTruthy();
    for (const n of GROUP_ART_NAMES) expect(existsSync(resolve(dir, `${n}.svg`)), n).toBe(true);
  });
});
