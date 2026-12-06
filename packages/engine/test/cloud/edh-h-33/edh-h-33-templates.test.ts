/**
 * Commander group F, round edh-h-33: the template data of parser/templates/zz-cloud/edh-h-33.json and the round's parser, lowering and renderer changes, tested here and
 * played in edh-h-33-scenarios.test.ts. Guard G9 (design 6.8): every example lowers with its template, is automated and passes the exact render gate (G6); every counter-example does not parse or parses to
 * different JSON; near-miss mutations fail or differ; a nonsense word in place of any word of an example never leaves an automated card (G2). Examples are synthetic wordings (design 6.10).
 * CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { Template } from '../../../src/parser/types';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { validateTemplates } from '../../../src/parser/chart';
import { TEMPLATE_FILES, TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import edhH33 from '../../../src/parser/templates/zz-cloud/edh-h-33.json';
import review from '../../m5/golden/cards/edh-h-33-review.json';
import { automated, bare, card, fullyAutomated, jsonKey } from '../../m5/templates/support';
import { localIndex } from '../../m5/parser/support';

const MECH = edhH33 as Template[];
const MECH_COUNT = 6;
/**
 * design 6.9 deviation ("Narrow wordings"): templates made stable on fewer than three golden cards because Oracle prints the wording on only one card, with
 * their template tests (G9, G2) and played scenarios.
 */
const NARROW: Readonly<Record<string, readonly string[]>> = {
  'eff.edhh33.nextSourceOfChoice.damageToYou.alsoDamageSourceController': ['Eye for an Eye'],
  'eff.edhh33.look.targetPlayer.handTopCardAndFaceDownCreatures': ['Spy Network'],
  'eff.edhh33.exile.selfOrUpToOneTargetCreature.returnNextUpkeep': ['Kaya, Ghost Assassin'],
  'eff.edhh33.unlessPay.thisCombat.whenSelfBlocksOrBecomesBlocked.thatCreatureGainsFirstStrike': ['Goblin Flotilla'],
  'eff.edhh33.attackers.firstStrikeDrawThenCounterOnCombatDamage': ['Love on the Battlefield'],
  'eff.edhh33.copy.forEachDiscarded.tappedAttacking.exileNextEnd': ['Living Laser'],
};
const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES }); // what a decklist card gets (design 5.2; `needs`)

/** A synthetic card with the example as its ability: a planeswalker for a loyalty ability, an artifact creature for a triggered or activated ability, a spell otherwise. */
const parsedWith = (t: Template, text: string) => parseCard(
  /^[+\-−]?\d+: /.test(text) ? card('Example Walker', 'Legendary Planeswalker — Example', text, { loyalty: '4' })
    : /(^|\n)(When|Whenever|At the beginning|Once)/.test(text) || text.includes(':') ? card('Example Relic', 'Legendary Artifact Creature — Construct', text, { power: '2', toughness: '2' }) : card('Example Plan', 'Sorcery', text), OPTS).faces[0]!;
const compiled = (type: string, text: string) => parseCard(card('Example Relic', type, text, type.includes('Creature') ? { power: '2', toughness: '2' } : {}), OPTS).faces[0]!;

describe('edh-h-33 template file (design 6.3, 6.9; CONTRIBUTING "Adding a template")', () => {
  it('is loaded by the default compiler (zz-cloud/edh-h-33.json, path order: after the edh-f files, before edh-mana-keywords-1) and its ids are unique in the whole set', () => {
    const files = TEMPLATE_FILES.map((f) => f.file);
    expect(files).toContain('zz-cloud/edh-h-33.json');
    expect(files.indexOf('zz-cloud/edh-h-33.json')).toBeGreaterThan(files.indexOf('zz-cloud/edh-f-9.json'));
    expect(files.indexOf('zz-cloud/edh-h-33.json')).toBeLessThan(files.indexOf('zz-cloud/edh-mana-keywords-1.json'));
    const ids = TEMPLATE_SET.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validateTemplates([...TEMPLATE_SET])).toEqual([]);
  });
  it('design 6.9: every template cites rules, has at least two examples and two counter-examples, a status, and is of version 9; ids are *.edhh33.*', () => {
    expect(MECH.length).toBe(MECH_COUNT);
    for (const t of MECH) {
      expect(t.id, t.id).toMatch(/^(eff|sta|rep|trg|ch|rid|cm|dl|rst)\.edhh33\./);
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

describe('edh-h-33 guard G9 (design 6.8): examples and counter-examples', () => {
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

describe('edh-h-33 guard G9 (design 6.8): near-miss mutations fail or differ', () => {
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

describe('edh-h-33 guard G2 (design 6.8): a nonsense word never leaves an automated card', () => {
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

describe('edh-h-33: the templates, the sentence joins and the folds', () => {
  it('Eye for an Eye (CR 609.7a, 615.7): only damage to you from the chosen source, one use; damage to another recipient or another amount is not this program', () => {
    const ok = compiled('Instant', 'The next time a source of your choice would deal damage to you this turn, instead that source deals that much damage to you and ~ deals that much damage to that source\'s controller.');
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('"body":{"b":"insteadThen","do":[{"op":"damage","source":{"ref":"self"},"to":{"ref":"controllerOf","object":{"ref":"bound","name":"damageSource"}},"amount":{"q":"eventAmount"}}]},"shield":{"uses":1}');
    for (const near of ['The next time a source of your choice would deal damage to target player this turn, instead that source deals that much damage to you and ~ deals that much damage to that source\'s controller.', 'The next time a source of your choice would deal damage to you this turn, instead that source deals that much damage to you and ~ deals that much damage to target player.']) {
      expect(fullyAutomated(compiled('Instant', near)), near).toBe(false);
    }
  });
  it('Spy Network (CR 701.20): three looks at one target player\'s cards; "face-up", your own creatures or another player are not this reading', () => {
    const ok = compiled('Instant', 'Look at target player\'s hand, the top card of that player\'s library, and any face-down creatures they control. Look at the top four cards of your library, then put them back in any order.');
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"filter":{"faceDown":true,"types":["Creature"],"controller":{"ref":"target","id":"t0"}}');
    for (const near of ['Look at target player\'s hand, the top card of that player\'s library, and any face-up creatures they control.', 'Look at target player\'s hand, the top card of your library, and any face-down creatures they control.']) {
      expect(fullyAutomated(compiled('Instant', near)), near).toBe(false);
    }
  });
  it('Kaya, Ghost Assassin (CR 701.13a, 608.2b, 603.7): the join reads exactly the two sentences; a different return, another type of target or a condition in front is not this program', () => {
    const base = '0: Exile ~ or up to one target creature. Return that card to the battlefield under its owner\'s control at the beginning of your next upkeep. You lose 2 life.';
    const ok = compiled('Legendary Planeswalker — Kaya', base);
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"else":[{"op":"move","what":{"ref":"self"},"to":{"zone":"exile"},"as":"moved"}]');
    for (const near of [base.replace('creature', 'artifact'), base.replace('your next upkeep', 'the next end step'), base.replace('under its owner\'s control', 'under your control'), base.replace('0: ', '0: If you control a creature, ')]) {
      const f = compiled('Legendary Planeswalker — Kaya', near);
      expect(fullyAutomated(f) && JSON.stringify(f.abilities).includes('"as":"moved"'), near).toBe(false);
    }
  });
  it('Goblin Flotilla (CR 603.7, 118.12): the delayed trigger lasts this combat and watches the creature itself blocking or being blocked; the other creature is the one that gains first strike', () => {
    const ok = compiled('Creature — Goblin', 'At the beginning of each combat, unless you pay {R}, whenever ~ blocks or becomes blocked by a creature this combat, that creature gains first strike until end of turn.');
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('"event":{"ev":"blocks","blocker":{"self":true},"attacker":{"types":["Creature"]}},"or":[{"ev":"becomesBlocked","attacker":{"self":true},"by":{"types":["Creature"]}}]');
    expect(json).toContain('"affects":{"ref":"event","role":"object"}');
    expect(json).toContain('"duration":{"d":"endOfCombat"}');
  });
  it('Love on the Battlefield (CR 603.7c, 510.2): the grant binds the attackers, the delayed trigger watches exactly them; damage that is not combat damage to a player, or "each of them", is not this program', () => {
    const base = 'Whenever you attack with exactly two creatures, those creatures gain first strike until end of turn, then draw a card. Whenever either of those creatures deals combat damage to a player this combat, put a +1/+1 counter on it.';
    const ok = compiled('Enchantment', base);
    expect(fullyAutomated(ok)).toBe(true);
    const json = JSON.stringify(ok.abilities);
    expect(json).toContain('"as":"those"');
    expect(json).toContain('"source":{"is":{"ref":"bound","name":"those"}},"combat":true,"recipient":{"player":"any"}');
    for (const near of [base.replace('combat damage to a player', 'damage to a player'), base.replace('first strike', 'double strike'), base.replace('put a +1/+1 counter on it', 'put a +1/+1 counter on each of them')]) {
      const f = compiled('Enchantment', near);
      expect(fullyAutomated(f) && JSON.stringify(f.abilities) === json, near).toBe(false);
    }
  });
  it('Living Laser (CR 707.10, 508.4, 603.7): the copies count the cards you discarded this turn and all enter tapped and attacking; a different count or no exile is not this program', () => {
    const base = 'Whenever ~ attacks, for each card you\'ve discarded this turn, create a token that\'s a copy of ~, except the token isn\'t legendary. The tokens enter tapped and attacking. Exile the tokens at the beginning of the next end step.';
    const ok = compiled('Legendary Creature — Elemental', base);
    expect(fullyAutomated(ok)).toBe(true);
    expect(JSON.stringify(ok.abilities)).toContain('"count":{"q":"happenedCount","event":{"ev":"action","verb":"discard","actor":"you"},"scope":"turn"},"as":"them","tapped":true,"attacking":true');
    for (const near of [base.replace('discarded', 'drawn'), base.replace(' The tokens enter tapped and attacking.', ''), base.replace('the next end step', 'the next combat')]) {
      const f = compiled('Legendary Creature — Elemental', near);
      expect(fullyAutomated(f) && JSON.stringify(f.abilities).includes('"scope":"turn"'), near).toBe(false);
    }
  });
});

const index = localIndex();

describe.skipIf(index === null)('edh-h-33 design 6.10 (local index): synthetic examples', () => {
  it('no edh-h-33 line of an example or counter-example is a line of a real card (with the card\'s own name or "this <type>" read as "~")', () => {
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
