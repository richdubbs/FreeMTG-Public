/**
 * Commander group F, round edh-h-13: the template data of parser/templates/zz-cloud/edh-h-13.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-h-13-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH13 from '../../../src/parser/templates/zz-cloud/edh-h-13.json';
import review from '../../m5/golden/cards/edh-h-13-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH13 as Template[];
const MECH_COUNT = 7;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'sta.edhh13.damage.nOrLess.toSelf.prevent': ['Callous Giant'],
  'rid.edhh13.instead.prevent.next.ifCond': ['Elvish Healer'],
  'eff.edhh13.player.revealsTop.ifLand.destroy.otherwise.pump': ['Paroxysm'],
  'eff.edhh13.player.drawsAdditional.forEachCounterOnSelf.thenDamage.cardsDrewThisWay': ['Malignant Growth'],
  'trg.edhh13.self.attacks.playerWithMoreLifeThanYou': ['Namor, Atlantean King'],
  'rid.edhh13.gainLife.forEachColorSymbol.inThoseCardsCosts': ['Phosphorescent Feast'],
  'eff.edhh13.search.playersGraveyardHandLibrary.sameName.exileThose.thenShuffles': ['Pick the Brain'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: an Aura when it speaks of the enchanted creature, a static, triggered or activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /enchanted creature/.test(text) ? card('Example Hex', 'Enchantment — Aura', text)
    : t.kind === 'static' || text.includes(':') || /(^|\n)(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-h-13 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-13.json, path order: after the edh-f files, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-13.json');
    expect(files.indexOf('zz-cloud/edh-h-13.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-13.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh13.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhh13\./);
      expect(t.cr.length, t.id).toBeGreaterThan(0);
      for (const cr of t.cr) expect(cr, t.id).toMatch(/^CR \d{3}(\.\d+[a-z]?)?$/);
      expect(t.examples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length, t.id).toBeGreaterThanOrEqual(2);
      expect(['stable', 'experimental'], t.id).toContain(t.status);
      expect(t.since, t.id).toBe(9);
    }
  });
  it('design 6.9: a stable template has its evidence: three or more hand-verified golden cards, or (a recorded deviation) the one card that prints the wording', () => {
    const golden = review as { card: string; verified: string; expect?: string }[];
    for (const t of MECH.filter((x) => x.status === 'stable')) {
      const cards = golden.filter((g) => g.verified.includes(`(${t.id}`) || g.verified.includes(` ${t.id}`) || g.verified.includes(`${t.id},`)).map((g) => g.card);
      if (NARROW[t.id] !== undefined) for (const n of NARROW[t.id]!) expect(cards, t.id).toContain(n);
      else expect(cards.length, t.id).toBeGreaterThanOrEqual(3);
    }
    for (const g of review as { card: string; expect?: string }[]) expect(g.expect, g.card).toBe('full');
  });
  it('guard G3: a critical word a pattern spells out is listed in `consumes`', () => {
    for (const t of MECH) {
      const words = t.pattern.toLowerCase().replace(/\{[^}]*:[^}]*\}/g, ' ').split(/[^a-z']+/).filter(Boolean);
      for (const w of ['all', 'each', 'another', 'other', 'may', 'if', 'unless', 'until', 'instead', 'only', 'chosen', 'additional', 'except', "can't", 'would', 'next', 'then', 'during']) {
        if (words.includes(w)) expect(t.consumes ?? [], `${t.id}: ${w}`).toContain(w);
      }
    }
  });
});

describe('edh-h-13 guard G9 (design 6.8): examples and counter-examples', () => {
  for (const t of MECH) {
    it(`${t.id} (${t.cr.join(', ')}): every example parses with it, is automated and passes the render gate; counter-examples do not give the same JSON`, () => {
      const first = parsedWith(t, t.examples[0]!.text);
      for (const e of t.examples) {
        const f = parsedWith(t, e.text);
        expect(f.templatesUsed.includes(t.id), `${e.text}: ${f.templatesUsed.join(', ')}`).toBe(true);
        expect(automated(f.abilities), `${e.text}: ${JSON.stringify(f.abilities)} ${JSON.stringify(f.diagnostics)}`).toBe(true);
        expect(f.gate.every((g) => g.ok), `${e.text}: ${JSON.stringify(f.gate)}`).toBe(true);
        expect(f.diagnostics.filter((d) => d.level === 'manual'), e.text).toEqual([]);
        if (e.expect !== undefined) expect(bare(f.abilities), e.text).toEqual(e.expect);
      }
      for (const c of t.counterExamples) {
        const f = parsedWith(t, c);
        expect(fullyAutomated(f) && jsonKey(f.abilities) === jsonKey(first.abilities), c).toBe(false);
      }
    });
  }
});

/** Near-miss mutations of one example (design 6.8 G9): each must not parse, or parse to different JSON. */
function nearMisses(text: string): string[] {
  const body = text.replace(/\.$/, '');
  const out = [`${body} unless it is blue.`, `${body} at random.`, `${body} twice.`, `${body} if able.`];
  const swaps: [RegExp, string][] = [[/\bthat much\b/, 'twice that much'], [/\bnext 3\b/, 'next 4'], [/\bunblocked\b/, 'blocked'], [/\bshuffle the rest\b/, 'put the rest']];
  for (const [re, by] of swaps) if (re.test(text)) out.push(text.replace(re, by));
  return out;
}

describe('edh-h-13 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
  for (const t of MECH) {
    it(`${t.id}: an appended "unless/at random/twice/if able" or a swapped key word never gives the example's JSON`, () => {
      for (const e of t.examples) {
        const orig = parsedWith(t, e.text);
        for (const m of nearMisses(e.text)) {
          if (m === e.text) continue;
          const f = parsedWith(t, m);
          expect(automated(f.abilities) && f.gate.every((g) => g.ok) && jsonKey(f.abilities) === jsonKey(orig.abilities), m).toBe(false);
        }
      }
    }, 120_000);
  }
});

describe('edh-h-13 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
  for (const t of MECH) {
    it(`${t.id}: replacing any one word of an example by an invented word makes the card not fully automated`, () => {
      for (const e of t.examples) {
        const words = e.text.split(' ');
        words.forEach((w, i) => {
          if (/^"?~/.test(w) || /^\{/.test(w)) return;
          if (/^counters?[.,]?$/.test(words[i + 1] ?? '')) return; // a counter kind is any word (CR 122.1b)
          const lead = w.match(/^["\n]+/)?.[0] ?? '';
          const end = w.match(/[.,:"\n]+$/)?.[0] ?? '';
          const mutated = [...words.slice(0, i), `${lead}blorfty${end}`, ...words.slice(i + 1)].join(' ');
          expect(fullyAutomated(parsedWith(t, mutated)), mutated).toBe(false);
        });
      }
    }, 120_000);
  }
});

describe('edh-h-13: the parser, lowering, renderer and target changes', () => {
  it('Callous Giant (CR 615.1, 615.6): only damage of at most N to the permanent itself; "or more", another recipient or a part of the damage is not this reading', () => {
    const ok = compiled('Creature — Giant', 'If a source would deal 3 or less damage to ~, prevent that damage.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"replaces":{"ev":"damage","recipient":{"object":{"self":true}},"amount":{"op":"<=","value":3}},"body":{"b":"prevent","amount":"all"}');
    for (const near of ['If a source would deal 3 or more damage to ~, prevent that damage.', 'If a source would deal 3 or less damage to you, prevent that damage.', 'If a source would deal 3 or less combat damage to ~, prevent that damage.', 'If a source would deal X or less damage to ~, prevent that damage.']) {
      const f = compiled('Creature — Giant', near);
      expect(fullyAutomated(f) && JSON.stringify(f.abilities).includes('"op":"<="'), near).toBe(false);
    }
  });
  it('Fire and Brimstone (CR 115.1, 508.1): "target player who attacked this turn" is one target with players.attacked; an opponent, several targets or "another" do not read it', () => {
    const ok = compiled('Instant', '~ deals 4 damage to target player who attacked this turn and 4 damage to you.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"players":{"who":"any","attacked":true}');
    for (const near of ['~ deals 4 damage to target opponent who attacked this turn and 4 damage to you.', '~ deals 4 damage to each of two target players who attacked this turn.', '~ deals 4 damage to another target player who attacked this turn.', '~ deals 4 damage to target player who attacked last turn and 4 damage to you.', '~ deals 4 damage to target player who blocked this turn and 4 damage to you.']) {
      expect(fullyAutomated(compiled('Instant', near)), near).toBe(false);
    }
  });
  it('Elvish Healer (CR 614.15, 615.7): the rider changes only the budget of a prevention shield; after anything else, or with another instruction, it is refused', () => {
    const ok = compiled('Creature — Elf Cleric', '{T}: Prevent the next 1 damage that would be dealt to any target this turn. If it\'s a green creature, prevent the next 2 damage instead.');
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('{"op":"if","cond":{"cond":"matches","object":{"ref":"target","id":"t0"},"filter":{"colors":["G"],"types":["Creature"]}}');
    expect(json).toContain('"body":{"b":"prevent","amount":2},"shield":{"uses":"all"}}]}],"else":[');
    expect(json).toContain('"body":{"b":"prevent","amount":1},"shield":{"uses":"all"}}]}]');
    for (const near of ['{T}: ~ deals 1 damage to any target. If it\'s a green creature, prevent the next 2 damage instead.', '{T}: Prevent all damage that would be dealt to target creature this turn. If it\'s a green creature, prevent the next 2 damage instead.', '{T}: Draw a card. If you control a green creature, prevent the next 2 damage instead.']) {
      expect(fullyAutomated(compiled('Creature — Elf Cleric', near)), near).toBe(false);
    }
  });
  it('Paroxysm (CR 701.20a, 608.2c): the three sentences are one instruction only in this order and wording; a condition in front, another card type or another outcome is not joined', () => {
    const text = 'Enchant creature\nAt the beginning of the upkeep of enchanted creature\'s controller, that player reveals the top card of their library. If that card is a land card, destroy that creature. Otherwise, it gets +3/+3 until end of turn.';
    const ok = compiled('Enchantment — Aura', text);
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('"then":[{"op":"destroy","what":{"ref":"attachedTo"}}],"else":[{"op":"effect","duration":{"d":"endOfTurn"},"effects":[{"s":"continuous","affects":{"ref":"attachedTo"},"mods":[{"layer":"7c","power":3,"toughness":3}]}]}]');
    expect(json).toContain('{"op":"reveal","who":{"ref":"event","role":"player"},"what":{"ref":"topCards","player":{"ref":"event","role":"player"},"count":1}');
    for (const near of [text.replace('a land card', 'a creature card'), text.replace('destroy that creature', 'sacrifice that creature'), text.replace('Otherwise, it gets +3/+3 until end of turn.', 'Otherwise, it gets +3/+3 until your next turn.'), text.replace('that player reveals the top card of their library', 'you reveal the top card of your library')]) {
      const f = compiled('Enchantment — Aura', near);
      expect(fullyAutomated(f) && JSON.stringify(f.abilities) === json, near).toBe(false);
    }
  });
  it('Malignant Growth (CR 121.1, 608.2h): the draw counts the counters of one kind on the source and the damage counts the cards that draw drew', () => {
    const ok = compiled('Enchantment', 'At the beginning of each opponent\'s draw step, that player draws an additional card for each growth counter on ~, then ~ deals damage to the player equal to the number of cards they drew this way.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"steps":[{"op":"draw","who":{"ref":"event","role":"player"},"count":{"q":"counters","on":{"ref":"self"},"kind":"growth"},"as":"drawn"},{"op":"damage","source":{"ref":"self"},"to":{"ref":"event","role":"player"},"amount":{"q":"resultCount","step":"drawn"}}]');
    expect(fullyAutomated(compiled('Enchantment', 'At the beginning of each opponent\'s draw step, that player draws an additional card for each growth counter on ~, then ~ deals damage to the player equal to the number of cards in their hand.'))).toBe(false);
  });
  it('Namor, Atlantean King (CR 508.1a, 119.1): the trigger compares the attacked player\'s life with yours as the attack is declared; the effect is the existing reading of "attacking that player"', () => {
    const ok = compiled('Creature — Merfolk', 'Whenever ~ attacks a player who has more life than you, other creatures you control attacking that player get +2/+0 until end of turn.');
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('"trigger":{"on":[{"ev":"attacks","attacker":{"self":true},"defender":"any"}],"while":{"cond":"compare","left":{"q":"life","of":{"ref":"event","role":"defender"}},"op":">","right":{"q":"life","of":{"ref":"you"}}}}');
    expect(json).toContain('"filter":{"other":true,"types":["Creature"],"controller":"you","attacking":{"defender":{"ref":"event","role":"defender"}}}');
    for (const near of ['Whenever ~ attacks a player who has less life than you, draw a card.', 'Whenever ~ attacks a player who has more life than each other player, draw a card.', 'Whenever a creature attacks a player who has more life than you, draw a card.']) {
      const f = compiled('Creature — Merfolk', near);
      expect(fullyAutomated(f) && JSON.stringify(f.abilities).includes('"q":"life"'), near).toBe(false);
    }
  });
  it('Phosphorescent Feast (CR 107.4, 202.1): the rider follows only a reveal by you of cards you chose and counts the symbols of the revealed cards', () => {
    const ok = compiled('Sorcery', 'Reveal any number of cards in your hand. You gain 2 life for each green mana symbol in those cards\' mana costs.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('{"op":"gainLife","who":{"ref":"you"},"amount":{"q":"math","op":"*","args":[2,{"q":"symbolsAmong","color":"G","of":{"ref":"bound","name":"revealed"}}]}}');
    for (const near of ['Draw two cards. You gain 2 life for each green mana symbol in those cards\' mana costs.', 'Target opponent reveals their hand. You gain 2 life for each green mana symbol in those cards\' mana costs.', 'You gain 2 life for each green mana symbol in those cards\' mana costs.']) {
      expect(fullyAutomated(compiled('Sorcery', near)), near).toBe(false);
    }
  });
  it('Pick the Brain (CR 701.23a, 201.2): the search is of the three zones of one player for any number of cards with the name of one card, then that player shuffles', () => {
    const ok = compiled('Sorcery', 'Target opponent reveals their hand. You choose a nonland card from it and exile that card.\nIf there are four or more card types among cards in your graveyard, search that player\'s graveyard, hand, and library for any number of cards with the same name as the exiled card, exile those cards, then that player shuffles.');
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('{"op":"search","who":{"ref":"you"},"owner":{"ref":"target","id":"t0"},"zone":"graveyard","alsoZones":["hand","library"],"allZones":true,"filter":{"sharesWith":{"with":{"ref":"bound","name":"chosen"},"quality":"name"}},"min":0,"max":"any"');
    expect(json).toContain('{"op":"shuffle","who":{"ref":"target","id":"t0"}}]}]');
    expect(json).toContain('"cond":{"cond":"compare","left":{"q":"distinct","what":"cardTypes","among":{"ref":"each","filter":{"zone":"graveyard","owner":"you","isCard":true}}},"op":">=","right":4}');
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-h-13 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-13 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
    const lines = new Set<string>();
    for (const c of index ?? []) {
      for (const text of [c.oracle_text, ...(c.card_faces ?? []).map((x) => x.oracle_text)]) {
        if (typeof text !== 'string') continue;
        for (const l of text.split('\n')) {
          lines.add(l.trim());
          lines.add(l.replaceAll(c.name, '~').replace(/\bthis (creature|land|artifact|enchantment|Aura|spell|card|Equipment)\b/gi, '~').trim());
        }
      }
    }
    const verbatim = MECH.flatMap((t) => [...t.examples.map((e) => e.text), ...t.counterExamples].filter((x) => x.split('\n').some((l) => lines.has(l.trim()))).map((x) => `${t.id}: ${x}`));
    expect(verbatim).toEqual([]);
  }, 120_000);
});
