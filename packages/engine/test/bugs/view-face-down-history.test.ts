import { it, expect } from 'vitest';
import { legalActions, viewFor, compileCard, type OracleCard } from '../../src/index';
import { scenario, act, find, answer } from '../m3/scenario';
import { historyMatches } from '../../src/rules/history';

const recruiter = compileCard({ name: 'Draugr Recruiter', layout: 'normal', mana_cost: '{3}{B}', type_line: 'Creature — Zombie Warrior', power: '3', toughness: '3', colors: ['B'],
  oracle_text: 'Boast — {3}{B}: Return target creature card from your graveyard to your hand. (Activate only if this creature attacked this turn and only once each turn.)' } as OracleCard);

const scout = compileCard({ name: 'Test Scout', layout: 'normal', mana_cost: '{1}', type_line: 'Artifact', colors: [],
  oracle_text: '{1}: Draw a card. Activate only if a creature attacked this turn.' } as OracleCard);

/** p1 attacks with a face-down Grizzly Bears; then p2 has priority. */
function afterFaceDownAttack() {
  let s = scenario(['Grizzly Bears', 'Swamp'], { defs: [recruiter], p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Draugr Recruiter', 'Swamp', 'Swamp', 'Swamp', 'Swamp'] } });
  s = structuredClone(s);
  s.objects[find(s, 'Grizzly Bears', 'battlefield', 'p1')]!.faceDown = true;
  while (s.pending!.kind === 'priority' && s.turn.step !== 'declareAttackers') s = act(s, { type: 'pass', player: s.pending!.player });
  const d: any = s.pending;
  s = answer(s, { kind: 'declareAttackers', attacks: d.candidates.map((c: any) => ({ attacker: c.id, defender: c.defenders[0] })) });
  while (s.pending!.kind === 'priority' && s.pending!.player !== 'p2') s = act(s, { type: 'pass', player: s.pending!.player });
  return s;
}

const keys = (xs: readonly unknown[]) => xs.map((x) => JSON.stringify(x)).sort();

it('a face-down attacker: the other player\'s legal actions on its view are those on the real state (CR 400.2, 708.2)', () => {
  const s = afterFaceDownAttack();
  const real = legalActions(s, 'p2');
  expect(() => legalActions(viewFor(s, 'p2') as any, 'p2')).not.toThrow();
  expect(keys(legalActions(viewFor(s, 'p2') as any, 'p2'))).toEqual(keys(real));
});

it('the attacks entry of a face-down attacker shows the face-down object, not the card (CR 708.2)', () => {
  const s = afterFaceDownAttack();
  const v: any = viewFor(s, 'p2');
  const e = v.history.find((h: any) => h.ev === 'attacks');
  expect(e.subject).toBe(find(s, 'Grizzly Bears', 'battlefield', 'p1'));
  expect(JSON.stringify(e.facts)).not.toContain('Grizzly');
  expect(JSON.stringify(e.facts)).not.toContain('Bear');
});

it('an attacks entry the view hides entirely (the attacker attacked face up, then was turned face down) is not the source', () => {
  let s = scenario(['Grizzly Bears', 'Swamp'], { defs: [recruiter, scout], p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Draugr Recruiter', 'Test Scout', 'Swamp', 'Swamp', 'Swamp', 'Swamp'] } });
  while (s.pending!.kind === 'priority' && s.turn.step !== 'declareAttackers') s = act(s, { type: 'pass', player: s.pending!.player });
  const d: any = s.pending;
  s = answer(s, { kind: 'declareAttackers', attacks: d.candidates.map((c: any) => ({ attacker: c.id, defender: c.defenders[0] })) });
  while (s.pending!.kind === 'priority' && s.pending!.player !== 'p2') s = act(s, { type: 'pass', player: s.pending!.player });
  s = structuredClone(s);
  s.objects[find(s, 'Grizzly Bears', 'battlefield', 'p1')]!.faceDown = true;
  const v: any = viewFor(s, 'p2');
  expect(v.history.find((h: any) => h.ev === 'attacks')).toMatchObject({ facts: {}, hidden: true });
  // the view can't tell what the hidden entry was about: no history pattern matches it, and nothing throws
  const hidden = v.history.find((h: any) => h.ev === 'attacks');
  expect(historyMatches(hidden, { ev: 'attacks' } as any, {} as any)).toBe(false);
  expect(historyMatches(s.history.find((h: any) => h.ev === 'attacks')!, { ev: 'attacks' } as any, {} as any)).toBe(true);
  expect(() => legalActions(v, 'p2')).not.toThrow();
});

it('a face-down commander\'s history entry does not tell another player it is a commander (CR 400.2, 708.2)', () => {
  const s = structuredClone(afterFaceDownAttack());
  const e = s.history.find((h: any) => h.ev === 'attacks')!;
  (e.facts as any).commander = true;
  const v: any = viewFor(s, 'p2');
  const ve = v.history.find((h: any) => h.ev === 'attacks');
  expect(ve.subject).toBe(e.subject);
  expect(ve.facts.commander).toBeUndefined();
});
