/**
 * Commander group F, round edh-h-26: the template data of parser/templates/zz-cloud/edh-h-26.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-h-26-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../src/index';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH26 from '../../../src/parser/templates/zz-cloud/edh-h-26.json';
import review from '../../m5/golden/cards/edh-h-26-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH26 as Template[];
const MECH_COUNT = 3;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh26.nextDamage.toSelf.redirect.itsOwner': ['Personal Incarnation'],
  'eff.edhh26.return.oneOfThem.battlefield.tapped.ownersControl.counter': ['Rinoa, Angel Wing'],
  'eff.edhh26.ifHadCounters.putThatMany.plusOneOrCharge.onAnArtifactYouControl': ['Dismantle'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a static or a triggered / activated ability on an artifact creature, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  t.kind === 'static' || / : |: |^\{/.test(text.split('. ')[0]!) || /(^|\n)(When|Whenever|At the beginning|Once)/.test(text) ? card('Example Relic', 'Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-h-26 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-26.json, path order: after the edh-f files, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-26.json');
    expect(files.indexOf('zz-cloud/edh-h-26.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-26.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh26.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhh26\./);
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

describe('edh-h-26 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-26 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-26 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe('edh-h-26: the readings, the activation restriction, the trigger-zone change and the folds', () => {
  it('Quagnoth (CR 701.9a, 113.6k, 400.7): a discard an opponent caused may return the discarded card to its hand; a discard of your own, or a cycle trigger, may not', () => {
    const ok = compiled('Creature — Beast', 'When a spell or ability an opponent controls causes you to discard ~, return it to your hand.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(bare(ok.abilities))).toContain('"steps":[{"op":"move","what":{"ref":"event","role":"subject"},"to":{"zone":"hand"}}]');
    expect(fullyAutomated(compiled('Creature — Beast', 'When you discard ~, return it to your hand.'))).toBe(false);
    expect(fullyAutomated(compiled('Creature — Beast', 'Cycling {2}\nWhen you cycle ~, return it to your hand.'))).toBe(false);
    expect(fullyAutomated(compiled('Creature — Beast', 'When a spell or ability an opponent controls causes you to discard ~, put a +1/+1 counter on it.'))).toBe(false);
  });
  it('Personal Incarnation (CR 602.2, 108.3, 614.9): "its owner" is the owner of the object itself; "Only ~\'s owner may activate this ability." is the field ownerOnly; more words after it stay manual', () => {
    const ok = compiled('Creature — Avatar', "{0}: The next 1 damage that would be dealt to ~ this turn is dealt to its owner instead. Only ~'s owner may activate this ability.");
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(bare(ok.abilities));
    expect(json).toContain('"ownerOnly":true');
    expect(json).toContain('"body":{"b":"redirect","to":{"ref":"ownerOf","object":{"ref":"self"}},"amount":1},"shield":{"uses":"all","amount":1}');
    expect(fullyAutomated(compiled('Creature — Avatar', "{0}: Draw a card. Only ~'s owner may activate this ability and only as a sorcery."))).toBe(false);
    expect(fullyAutomated(compiled('Creature — Avatar', "{0}: Draw a card. Only ~'s controller may activate this ability."))).toBe(false);
    // with {T} in the cost the form is one nothing registers: not automated (a player who does not control the permanent cannot tap it)
    const tapped = compileCard({ name: 'Example Relic', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Avatar', oracle_text: "{T}: Draw a card. Only Example Relic's owner may activate this ability.", colors: [], power: '2', toughness: '2' } as OracleCard);
    expect(tapped.automation.level).toBe('manual');
    expect(JSON.stringify(tapped.automation)).toContain('feature:activate.ownerOnly.form');
    const plain = compiled('Creature — Avatar', '{0}: Draw a card.');
    expect(JSON.stringify(plain.abilities)).not.toContain('ownerOnly');
  });
  it('Rinoa, Angel Wing (CR 603.2c, 603.2h, 608.2d): one of the cards that died together, chosen as the ability resolves; the limit counts the action, not the trigger', () => {
    const ok = compiled('Legendary Creature — Human Rebel', "Whenever one or more attacking creatures you control die, you may return one of them to the battlefield tapped under its owner's control with a flying counter on it. Do this only once each turn.");
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(bare(ok.abilities));
    expect(json).toContain('"limit":{"per":"turn","max":1,"action":true}');
    expect(json).toContain('"from":{"ref":"each","filter":{"is":{"ref":"event","role":"subject"},"zone":"graveyard"}},"min":1,"max":1');
    expect(json).toContain('"to":{"zone":"battlefield","controller":"owner","tapped":true,"counters":[{"kind":"flying","count":1}]}');
    expect(fullyAutomated(compiled('Legendary Creature — Human Rebel', "Whenever one or more attacking creatures you control die, you may return one of them to the battlefield tapped under your control with a flying counter on it."))).toBe(false);
    // review: "them" is chosen from a graveyard, so a trigger that does not put the cards there (leaves the battlefield, exiled, leaves your graveyard) keeps the sentence manual
    for (const trig of ['Whenever one or more other creatures you control leave the battlefield', 'Whenever one or more creature cards leave your graveyard']) {
      expect(fullyAutomated(compiled('Legendary Creature — Human Rebel', `${trig}, return one of them to the battlefield tapped under its owner's control with a shield counter on it.`)), trig).toBe(false);
    }
    expect(fullyAutomated(compiled('Legendary Creature — Human Rebel', "Whenever one or more creatures you control die, return one of them to the battlefield tapped under its owner's control with a shield counter on it."))).toBe(true);
    expect(fullyAutomated(compiled('Legendary Creature — Human Rebel', "When ~ enters, return one of them to the battlefield tapped under its owner's control with a flying counter on it."))).toBe(false);
  });
  it('Dismantle (CR 608.2c-d, 608.2h, 122.1): the count is the counters of every kind the object had; one artifact you control and one kind are chosen as it resolves', () => {
    const ok = compiled('Sorcery', 'Destroy target artifact. If that artifact had counters on it, put that many +1/+1 counters or charge counters on an artifact you control.');
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(bare(ok.abilities));
    expect(json).toContain('"cond":{"cond":"matches","object":{"ref":"target","id":"t0"},"filter":{"counters":{"kind":"any"}}}');
    expect(json).toContain('"options":["+1/+1 counters","charge counters"]');
    expect(json).toContain('"kind":"charge","count":{"q":"counters","on":{"ref":"target","id":"t0"},"kind":"any"}');
    expect(ok.abilities[0]!.kind === 'spell' && ok.abilities[0].effect.targets.length).toBe(1); // the artifact you control is not a target
    expect(fullyAutomated(compiled('Sorcery', 'If that artifact had counters on it, put that many +1/+1 counters or charge counters on an artifact you control.'))).toBe(false);
    expect(fullyAutomated(compiled('Sorcery', 'Destroy target artifact. If that artifact had counters on it, put that many +1/+1 counters or charge counters on target artifact you control.'))).toBe(false);
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-h-26 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-26 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
