/**
 * Abilities on the stack whose source has left the battlefield (CR 400.7, 608.2h): a dies trigger (Dreadhorde Butcher, Festering Goblin) and an activated
 * ability whose creature was sacrificed to pay for it (Mogg Fanatic, Altar of Dementia). The entry keeps the card, says it is gone, draws it as it last
 * existed (a Butcher with two +1/+1 counters is a 3/3, and deals 3) and names a creature sacrificed to pay ("the sacrificed creature's power"). Real Oracle wordings.
 */
import { render } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { stackItems } from '../../src/board/model';
import { act, answer, find, legal, pass, scenario } from '../../../engine/test/m3/scenario';
import { pileCards, stackDetails } from './stack-zoom';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Mogg Fanatic', 'Creature — Goblin', 'Sacrifice this creature: It deals 1 damage to any target.', ['1', '1']),
  card('Sakura-Tribe Elder', 'Creature — Snake Shaman', 'Sacrifice this creature: Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.', ['1', '1']),
  card('Festering Goblin', 'Creature — Zombie Goblin', 'When this creature dies, target creature gets -1/-1 until end of turn.', ['1', '1']),
  card('Dreadhorde Butcher', 'Creature — Zombie Warrior', 'Haste\nWhenever this creature deals combat damage to a player or planeswalker, put a +1/+1 counter on this creature.\nWhen this creature dies, it deals damage equal to its power to any target.', ['1', '1']),
  card('Altar of Dementia', 'Artifact', "Sacrifice a creature: Target player mills cards equal to the sacrificed creature's power."),
  card('Test Murder', 'Instant', 'Destroy target creature.'),
  card('Test Bear', 'Creature — Bear', '', ['2', '2']),
  card('Test Pinger', 'Creature — Human Wizard', '{T}: This creature deals 1 damage to any target.', ['1', '1']),
];
let picks: { kind: 'object' | 'player'; id: string }[] = [];
function settle(s: GameState): GameState {
  for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [picks.shift()!] } as DecisionAnswer);
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [picks.shift()!.id] } as DecisionAnswer);
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  return s;
}
/** What the stack says (the zoom of each card on the table's pile) and the P/T its ability cards show, the top of the stack first. */
function rail(s: GameState, who: 'p1' | 'p2'): { text: string; pt: string[] } {
  const { container, unmount } = render(<GameBoard view={viewFor(s, who)} cardsMayOverlap />);
  const text = stackDetails(container).map((d) => d.textContent ?? '').join('');
  const pt = pileCards(container).flatMap((c) => [...c.querySelectorAll('.ability-card-picture')]).map((e) => e.textContent?.match(/\d+\/\d+$/)?.[0] ?? '');
  unmount();
  return { text, pt };
}
const START = { p1: { battlefield: [{ name: 'Dreadhorde Butcher', counters: { '+1/+1': 2 } }, 'Festering Goblin', 'Altar of Dementia', 'Mogg Fanatic', 'Sakura-Tribe Elder'], hand: ['Test Murder'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS };
const resolveAll = (s: GameState): GameState => {
  for (let i = 0; i < 8 && s.zones.stack.length; i++) s = settle(pass(s));
  return s;
};

describe('abilities whose source has left the battlefield', () => {
  it('a dies trigger says its creature is gone and shows it as it last existed: a Butcher with two counters is a 3/3 and deals 3', () => {
    let s: GameState = scenario([], START);
    picks = [{ kind: 'object', id: find(s, 'Dreadhorde Butcher', 'battlefield', 'p1') }, { kind: 'player', id: 'p2' }];
    s = settle(act(s, legal(s, 'p1').find((a) => a.label.includes('Test Murder'))!.action));
    s = settle(pass(s));
    s = settle(pass(s));
    const item = stackItems(viewFor(s, 'p2'))[0]!;
    expect(item.name).toBe('Dreadhorde Butcher');
    expect(item.sourceGone).toBe('Dreadhorde Butcher is no longer on the battlefield; the ability uses it as it last existed (3/3).');
    const r = rail(s, 'p2');
    expect(r.text).toContain('the ability uses it as it last existed (3/3)');
    expect(r.pt).toEqual(['3/3']); // the picture is the 3/3 it died as, not the printed 1/1
    s = resolveAll(s);
    expect(s.log.some((l) => l.text === 'Dreadhorde Butcher deals 3 damage to Bob.')).toBe(true);
  });

  it('Mogg Fanatic sacrificed to pay for its own ability: the entry says so and still names and shows the card', () => {
    let s: GameState = scenario([], START);
    picks = [{ kind: 'player', id: 'p2' }];
    s = settle(act(s, legal(s, 'p1').find((a) => a.label.startsWith('Mogg Fanatic'))!.action));
    const item = stackItems(viewFor(s, 'p2'))[0]!;
    expect(item.sourceGone).toBe('Mogg Fanatic was sacrificed to pay for this ability; the ability uses it as it last existed (1/1).');
    expect(item.sacrificed).toBeUndefined(); // the source itself is not listed twice
    const r = rail(s, 'p2');
    expect(r.text).toContain('Sacrifice Mogg Fanatic: It deals 1 damage to any target.');
    expect(r.text).toContain('Mogg Fanatic was sacrificed to pay for this ability');
    s = resolveAll(s);
    expect(s.log.some((l) => l.text === 'Mogg Fanatic deals 1 damage to Bob.')).toBe(true);
  });

  it('Sakura-Tribe Elder: the same line for an ability with no damage', () => {
    let s: GameState = scenario([], START);
    s = settle(act(s, legal(s, 'p1').find((a) => a.label.startsWith('Sakura-Tribe Elder'))!.action));
    expect(stackItems(viewFor(s, 'p1'))[0]!.sourceGone).toBe('Sakura-Tribe Elder was sacrificed to pay for this ability; the ability uses it as it last existed (1/1).');
  });

  it("Altar of Dementia names the creature sacrificed to pay (\"the sacrificed creature's power\"); the Altar itself is still there, so no gone line", () => {
    let s: GameState = scenario([], START);
    const fg = find(s, 'Festering Goblin', 'battlefield', 'p1');
    picks = [{ kind: 'player', id: 'p2' }, { kind: 'object', id: fg }, { kind: 'object', id: find(s, 'Test Bear', 'battlefield', 'p2') }];
    s = settle(act(s, legal(s, 'p1').find((a) => a.label.startsWith('Altar of Dementia'))!.action));
    const [goblin, altar] = stackItems(viewFor(s, 'p2'));
    expect(altar!.name).toBe('Altar of Dementia');
    expect(altar!.sourceGone).toBeUndefined();
    expect(altar!.sacrificed).toEqual(['Festering Goblin (1/1)']);
    expect(goblin!.sourceGone).toBe('Festering Goblin is no longer on the battlefield; the ability uses it as it last existed (1/1).');
    expect(rail(s, 'p2').text).toContain('Sacrificed: Festering Goblin (1/1)');
  });

  it('an ability whose source is still on the battlefield has neither line', () => {
    const s: GameState = scenario([], { p1: { battlefield: ['Test Pinger'] }, p2: {}, defs: DEFS });
    picks = [{ kind: 'player', id: 'p2' }];
    const t = settle(act(s, legal(s, 'p1').find((a) => a.label.startsWith('Test Pinger'))!.action));
    const item = stackItems(viewFor(t, 'p2'))[0]!;
    expect(item.sourceGone).toBeUndefined();
    expect(item.sacrificed).toBeUndefined();
  });
});
