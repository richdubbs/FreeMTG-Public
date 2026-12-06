/**
 * Commander group F, round edh-h-19: the template data of parser/templates/zz-cloud/edh-h-19.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-h-19-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH19 from '../../../src/parser/templates/zz-cloud/edh-h-19.json';
import review from '../../m5/golden/cards/edh-h-19-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH19 as Template[];
const MECH_COUNT = 5;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh19.spiritToken.ptOfCreature': ['Broken Visage'],
  'eff.edhh19.cont.base.cantBeBlocked': ['Riverfall Mimic'],
  'eff.edhh19.eachPlayer.puts.handCard.top': ['Sadistic Augermage'],
  'trg.edhh19.self.blocksOneOrMore.described': ['Rashka the Slayer'],
  'eff.edhh19.ifWasAttachedToCreature.damage.thatCreature': ['Unforge'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || t.kind === 'rider' || text.includes(':') || /(^|\n)(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-h-19 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-19.json, path order: after edh-f-9, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-19.json');
    expect(files.indexOf('zz-cloud/edh-h-19.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-19.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh19.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhh19\./);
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

describe('edh-h-19 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-19 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-19 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe('edh-h-19: the parser, lowering, renderer and engine-model changes', () => {
  it('Broken Visage (lower/join-edhh19.ts; CR 608.2h): the token and its size sentence are one instruction; the token is sized by the destroyed target, never by itself; another colour or a size sentence alone is not this program', () => {
    const text = "Destroy target nonartifact attacking creature. It can't be regenerated. Create a black Spirit creature token. Its power is equal to that creature's power and its toughness is equal to that creature's toughness. Sacrifice the token at the beginning of the next end step.";
    const ok = compiled('Instant', text);
    expect(fullyAutomated(ok)).toBe(true);
    expect(ok.templatesUsed).toContain('eff.edhh19.spiritToken.ptOfCreature');
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('{"op":"destroy","what":{"ref":"target","id":"t0"},"regeneration":"cant"}');
    expect(json).toContain('"subtypes":["Spirit"],"power":{"q":"stat","stat":"power","of":{"ref":"target","id":"t0"}},"toughness":{"q":"stat","stat":"toughness","of":{"ref":"target","id":"t0"}}');
    expect(json).toContain('"filter":{"notTypes":["Artifact"],"attacking":true,"types":["Creature"]}');
    expect(json).toContain('{"op":"delay","when":{"at":"step","step":"end","next":true},"do":[{"op":"sacrifice","what":{"ref":"bound","name":"token"}}],"capture":["token"]}');
    // the Zombie of the same shape keeps its own template (eff.edhv102.zombieToken.ptOfCard)
    expect(compiled('Instant', text.replace('black Spirit', 'black Zombie')).templatesUsed).not.toContain('eff.edhh19.spiritToken.ptOfCreature');
    // with no creature named before, "that creature" names nothing
    expect(fullyAutomated(compiled('Instant', "Create a black Spirit creature token. Its power is equal to that creature's power and its toughness is equal to that creature's toughness."))).toBe(false);
    // two creatures named before: "that creature" stays ambiguous (design 6.4)
    expect(fullyAutomated(compiled('Instant', "Destroy target creature. Tap another target creature. Create a black Spirit creature token. Its power is equal to that creature's power and its toughness is equal to that creature's toughness."))).toBe(false);
  });
  it('family attacking-nontype-order (render/np.ts; CR 506.4, 205.2a): "nonartifact attacking creature" and "attacking nonartifact creature" are the same description', () => {
    const a = compiled('Instant', 'Destroy target nonartifact attacking creature.');
    const b2 = compiled('Instant', 'Destroy target attacking nonartifact creature.');
    expect(fullyAutomated(a)).toBe(true);
    expect(fullyAutomated(b2)).toBe(true);
    expect(jsonKey(a.abilities).replace(/"text":"[^"]*"/g, '')).toBe(jsonKey(b2.abilities).replace(/"text":"[^"]*"/g, ''));
    expect(jsonKey(compiled('Instant', 'Destroy target nonartifact blocking creature.').abilities)).not.toContain('"attacking":true');
  });
  it('Wretched Banquet (parser/holes/edhn55.ts#leastOrTied, render/cond.ts; CR 208.1): "least" is at most the least of all creatures; "greatest" keeps its own reading; a mixed wording is not read', () => {
    const ok = compiled('Sorcery', 'Destroy target creature if it has the least power or is tied for least power among creatures on the battlefield.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"guard":{"cond":"compare","left":{"q":"stat","stat":"power","of":{"ref":"target","id":"t0"}},"op":"<=","right":{"q":"stat","stat":"power","of":{"ref":"each","filter":{"types":["Creature"]}},"agg":"min"}}');
    const tough = compiled('Sorcery', 'Destroy target creature if it has the least toughness or is tied for least toughness among creatures on the battlefield.');
    expect(fullyAutomated(tough)).toBe(true);
    expect(JSON.stringify(tough.abilities)).toContain('"stat":"toughness","of":{"ref":"each","filter":{"types":["Creature"]}},"agg":"min"');
    expect(fullyAutomated(compiled('Sorcery', 'Destroy target creature if it has the least power or is tied for least toughness among creatures on the battlefield.'))).toBe(false);
    expect(fullyAutomated(compiled('Sorcery', 'Destroy target creature if it has the least power or is tied for greatest power among creatures on the battlefield.'))).toBe(false);
    expect(fullyAutomated(compiled('Sorcery', 'Destroy target creature if it has the least power or is tied for least power among creatures you control.'))).toBe(false);
    expect(fullyAutomated(compiled('Sorcery', 'Destroy target creature if it has the least power among creatures on the battlefield.'))).toBe(false);
  });
  it('Rashka the Slayer (triggers/match.ts, render/evt.ts; CR 509.3a, 509.3b): "blocks one or more <creatures>" is one occurrence per blocker; "blocks a <creature>" keeps one per attacker; the blocked creatures are not named by the effect', () => {
    const ok = compiled('Creature — Human Archer', 'Whenever ~ blocks one or more black creatures, ~ gets +1/+2 until end of turn.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('{"on":[{"ev":"blocks","blocker":{"self":true},"attacker":{"colors":["B"],"types":["Creature"]},"attackerAtLeast":1}]}');
    const each = compiled('Creature — Human Archer', 'Whenever ~ blocks a black creature, ~ gets +1/+2 until end of turn.');
    expect(fullyAutomated(each)).toBe(true);
    expect(JSON.stringify(each.abilities)).not.toContain('attackerAtLeast');
    // near misses (fail closed): the group it blocked is no object the effect can name; another creature's blocks are not this trigger
    expect(fullyAutomated(compiled('Creature — Human Archer', 'Whenever ~ blocks one or more black creatures, destroy those creatures.'))).toBe(false);
    expect(fullyAutomated(compiled('Creature — Human Archer', 'Whenever ~ blocks one or more black creatures, destroy that creature.'))).toBe(false);
    expect(fullyAutomated(compiled('Creature — Human Archer', 'Whenever ~ blocks one or more black creatures, it deals 2 damage to each of them.'))).toBe(false);
    expect(fullyAutomated(compiled('Creature — Human Archer', 'Whenever a creature you control blocks one or more black creatures, draw a card.'))).toBe(false);
    expect(fullyAutomated(compiled('Creature — Human Archer', 'Whenever ~ blocks three or more black creatures, draw a card.'))).toBe(false);
  });
  it('Unforge (effects/refs.ts hostOf.was, model/cap-walk.ts; CR 608.2h, 301.5): the capability is registered; the reading is a resolved effect of one named object only', () => {
    for (const c of ['feature:ref.hostOf.was', 'feature:ev.blocks.attackerAtLeast']) expect(ENGINE_CAPABILITIES.has(c), c).toBe(true);
    expect(ENGINE_CAPABILITIES.has('feature:ref.hostOf.was.other')).toBe(false);
    const ok = compiled('Instant', 'Destroy target Equipment. If that Equipment was attached to a creature, ~ deals 2 damage to that creature.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('{"op":"damage","source":{"ref":"self"},"to":{"ref":"hostOf","object":{"ref":"target","id":"t0"},"filter":{"types":["Creature"]},"was":true},"amount":2}');
    // near misses (fail closed): a group of Equipment, a different recipient, a present-tense condition
    expect(fullyAutomated(compiled('Instant', 'Destroy all Equipment. If those Equipment were attached to a creature, ~ deals 2 damage to that creature.'))).toBe(false);
    expect(fullyAutomated(compiled('Instant', 'Destroy up to two target Equipment. If that Equipment was attached to a creature, ~ deals 2 damage to that creature.'))).toBe(false);
    expect(fullyAutomated(compiled('Instant', 'Destroy target Equipment. If that Equipment was attached to a creature, ~ deals 2 damage to that player.'))).toBe(false);
    expect(fullyAutomated(compiled('Instant', 'Destroy target Equipment. If that Equipment was attached to a creature, ~ deals 2 damage to each creature.'))).toBe(false);
  });
  it('family that-player-defending-does (render/steps-flow.ts; CR 506.2, 608.2c): "If that player does" after "defending player may pay" names the defending player; the payer and the effect stay apart', () => {
    const ok = compiled('Creature — Cat', 'Whenever ~ attacks, defending player may pay {U}. If that player does, prevent all combat damage that would be dealt by ~ this turn.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('{"op":"pay","who":{"ref":"defending"},"cost":{"mana":[{"kind":"colored","color":"U"}]},"then":[{"op":"effect","duration":{"d":"endOfTurn"},"effects":[{"s":"replace","replaces":{"ev":"damage","combat":true,"source":{"is":{"ref":"self"}}},"body":{"b":"prevent","amount":"all"}}]}]}');
    const said = compiled('Creature — Cat', 'Whenever ~ attacks, defending player may pay {U}. If defending player does, prevent all combat damage that would be dealt by ~ this turn.');
    if (fullyAutomated(said)) expect(jsonKey(said.abilities).replace(/"text":"[^"]*"/g, '')).toBe(jsonKey(ok.abilities).replace(/"text":"[^"]*"/g, ''));
    // "if you do" is not what the defending player did
    expect(fullyAutomated(compiled('Creature — Cat', 'Whenever ~ attacks, defending player may pay {U}. If you do, prevent all combat damage that would be dealt by ~ this turn.'))).toBe(false);
  });
  it('Riverfall Mimic and Sadistic Augermage: the exact programs', () => {
    const mimic = compiled('Creature — Shapeshifter', "Whenever you cast a spell that's both blue and red, ~ has base power and toughness 3/3 until end of turn and can't be blocked this turn.");
    expect(fullyAutomated(mimic)).toBe(true);
    expect(JSON.stringify(mimic.abilities)).toContain('{"op":"effect","duration":{"d":"endOfTurn"},"effects":[{"s":"continuous","affects":{"ref":"self"},"mods":[{"layer":"7b","power":3,"toughness":3}]},{"s":"restrict","subject":{"ref":"self"},"mode":"cant","action":"beBlocked"}]}');
    const auger = compiled('Creature — Human Wizard', 'When ~ dies, each player puts a card from their hand on top of their library.');
    expect(fullyAutomated(auger)).toBe(true);
    expect(JSON.stringify(auger.abilities)).toContain('{"op":"chooseObjects","who":{"ref":"iterating"},"perPlayer":{"ref":"each","who":"player"},"from":{"ref":"each","filter":{"zone":"hand","owner":{"ref":"iterating"},"isCard":true}},"min":1,"max":1,"as":"topped"},{"op":"move","what":{"ref":"bound","name":"topped"},"to":{"zone":"library","position":"top"}}');
    // "target player puts ..." keeps the older reading (eff.edhv6.player.puts.handCard.top)
    const one = compiled('Creature — Human Wizard', 'When ~ dies, target player puts a card from their hand on top of their library.');
    expect(fullyAutomated(one)).toBe(true);
    expect(JSON.stringify(one.abilities)).not.toContain('perPlayer');
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-h-19 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-19 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
