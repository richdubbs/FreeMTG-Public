/**
 * Round edh-e-153 (group E, EDHREC top 30,000 concept groups library, mana, replace-prevent, control, vote-secret, turns-phases): the behaviour it added, played through the engine with
 * synthetic cards compiled by the game's default compiler (wordings invented, design 6.10), each with its negative case.
 *
 *   CR 701.23a, 608.2c, 701.13  "{6}, {T}, Sacrifice this artifact: Search your library for any number of artifact cards, exile them, then create that many ... tokens. Then shuffle." ("that many" = the cards exiled)
 *   CR 121.1, 701.9a, 614.15    "Draw a card, then discard a card. If you have a full party, instead draw three cards." (the loot is replaced as a whole)
 *   CR 701.8a, 701.8c, 202.3    "Destroy all artifacts. They can't be regenerated. The controller of each of those artifacts gains life equal to its mana value." (eff.edhe153.destroyAllArtifacts.*)
 *   CR 701.23a, 701.23d, 107.3  "Search target player's library for X cards, where X is the number of cards in your hand, and exile them. Then that player shuffles." (eff.edhe153.search.playerLibrary.xWhere.exile)
 *   CR 121.1, 118.12, 701.21a   "Draw X cards. For each card drawn this way, discard a card unless you sacrifice a permanent." (eff.edhe153.draw.forEachDrawn.discardUnlessSacrifice)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';
import { card, full, resolveAll, settle } from '../cmd3/helpers';

const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const bf = (s: GameState, who?: string): string[] => s.zones.battlefield.filter((id) => who === undefined || s.objects[id]!.controller === who).map((id) => nameOf(s, id));
const art = (name: string, cost: string, type = 'Artifact', text = ''): CardDef => compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [] } as OracleCard);

describe('CR 701.23a, 608.2c: "Search your library for any number of artifact cards, exile them, then create that many ... tokens." (Myr Incubator)', () => {
  const INCUBATOR = card('Test Incubator', 'Artifact', '{0}, {T}, Sacrifice this artifact: Search your library for any number of artifact cards, exile them, then create that many 1/1 colorless Myr artifact creature tokens. Then shuffle.');
  const A1 = art('Test Gizmo A', '{1}');
  const A2 = art('Test Gizmo B', '{2}');
  const A3 = art('Test Gizmo C', '{3}');
  const D = [INCUBATOR, A1, A2, A3];
  const start = (): GameState => scenario([], { defs: D, p1: { battlefield: ['Test Incubator'], library: ['Test Gizmo A', 'Test Gizmo B', 'Test Gizmo C'] } });
  const run = (s0: GameState, pick: (options: ObjectId[]) => ObjectId[]): GameState => {
    let s = act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Incubator', 'battlefield', 'p1'), ability: 'p:0:0' } as never);
    for (let g = 0; g < 40 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); g++) {
      const d = s.pending!;
      if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: pick((d as { options: ObjectId[] }).options) });
      else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else s = settle(s);
    }
    return s;
  };
  const tokensOf = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === 'p1').length;
  const exiled = (s: GameState): number => s.zones.exile.length;
  it('is full', () => expect(full(INCUBATOR), JSON.stringify(INCUBATOR.automation)).toBe(true));
  it('exiling all three artifacts found makes three tokens', () => {
    const s = run(start(), (o) => o);
    expect(exiled(s)).toBe(3);
    expect(tokensOf(s)).toBe(3);
  });
  it('negative: finding only two makes two tokens (the count is the cards exiled, not all the artifacts in the library)', () => {
    const s = run(start(), (o) => o.slice(0, 2));
    expect(exiled(s)).toBe(2);
    expect(tokensOf(s)).toBe(2);
  });
  it('negative: finding none makes no tokens', () => {
    const s = run(start(), () => []);
    expect(exiled(s)).toBe(0);
    expect(tokensOf(s)).toBe(0);
  });
});

describe('CR 121.1, 701.9a, 614.15: "Draw a card, then discard a card. If you have a full party, instead draw three cards." (The Destined Thief)', () => {
  const THIEF = card('Test Looter', 'Creature — Rogue', 'Whenever you gain life, draw a card, then discard a card. If you have a full party, instead draw three cards.', ['1', '1']);
  const SIP = card('Test Sip', 'Instant', 'You gain 1 life.');
  const member = (n: string, t: string): CardDef => card(n, `Creature — ${t}`, '', ['1', '1']);
  const D = [THIEF, SIP, member('Test Cleric', 'Human Cleric'), member('Test Rogue', 'Human Rogue'), member('Test Warrior', 'Human Warrior'), member('Test Wizard', 'Human Wizard')];
  const handSize = (s: GameState): number => s.zones.hand['p1']!.length;
  const sip = (s0: GameState): GameState => resolveAll(settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Sip', 'hand', 'p1') })));
  it('is full', () => expect(full(THIEF), JSON.stringify(THIEF.automation)).toBe(true));
  it('without a full party the player loots: draws one card and discards one (the hand stays the same size)', () => {
    const s0 = scenario([], { defs: D, p1: { hand: ['Test Sip'], battlefield: ['Test Looter', 'Test Cleric'] } });
    const s = sip(s0);
    expect(handSize(s)).toBe(handSize(s0) - 1);
  });
  it('with a full party (four different party roles) the player draws three cards and does not discard', () => {
    const s0 = scenario([], { defs: D, p1: { hand: ['Test Sip'], battlefield: ['Test Looter', 'Test Cleric', 'Test Rogue', 'Test Warrior', 'Test Wizard'] } });
    const s = sip(s0);
    expect(handSize(s)).toBe(handSize(s0) - 1 + 3);
  });
});

describe('CR 701.8a, 701.8c, 202.3: "Destroy all artifacts. They can\'t be regenerated. The controller of each of those artifacts gains life equal to its mana value." (Seeds of Innocence)', () => {
  const SEEDS = card('Test Blight', 'Sorcery', "Destroy all artifacts. They can't be regenerated. The controller of each of those artifacts gains life equal to its mana value.");
  const D = [SEEDS, art('Test Cog', '{2}'), art('Test Engine', '{5}'), art('Test Rock', '{1}'), art('Test Token Maker', '{0}', 'Artifact Creature', ''), card('Test Bear', 'Creature — Bear', '', ['2', '2'])];
  const start = (): GameState => scenario([], { defs: D, p1: { hand: ['Test Blight'], battlefield: ['Test Cog', 'Test Bear'] }, p2: { battlefield: ['Test Engine', 'Test Rock'] } });
  const cast = (s0: GameState): GameState => resolveAll(settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Blight', 'hand', 'p1') })));
  it('is full', () => expect(full(SEEDS), JSON.stringify(SEEDS.automation)).toBe(true));
  it("every artifact is destroyed and each one's controller gains life equal to its mana value (the players are different)", () => {
    const s0 = start();
    const s = cast(s0);
    expect(bf(s).sort()).toEqual(['Test Bear']);
    expect(life(s, 'p1')).toBe(life(s0, 'p1') + 2);
    expect(life(s, 'p2')).toBe(life(s0, 'p2') + 5 + 1);
  });
  it('negative: an indestructible artifact is not destroyed and gives no life', () => {
    const D2 = [...D, art('Test Vault', '{4}', 'Artifact', 'Indestructible')];
    const s0 = scenario([], { defs: D2, p1: { hand: ['Test Blight'], battlefield: ['Test Vault'] }, p2: {} });
    const s = cast(s0);
    expect(bf(s)).toEqual(['Test Vault']);
    expect(life(s, 'p1')).toBe(life(s0, 'p1'));
  });
  it('negative: with no artifact on the battlefield nobody gains life and the creature stays', () => {
    const s0 = scenario([], { defs: D, p1: { hand: ['Test Blight'], battlefield: ['Test Bear'] }, p2: {} });
    const s = cast(s0);
    expect(bf(s)).toEqual(['Test Bear']);
    expect(life(s, 'p1')).toBe(life(s0, 'p1'));
    expect(life(s, 'p2')).toBe(life(s0, 'p2'));
  });
});

describe('CR 121.1, 118.12, 701.21a, 608.2c: "Draw X cards. For each card drawn this way, discard a card unless you sacrifice a permanent." (Read the Runes)', () => {
  const RUNES = card('Test Runes', 'Instant', 'Draw X cards. For each card drawn this way, discard a card unless you sacrifice a permanent.', undefined, '{X}{W}');
  const D = [RUNES, art('Test Trinket A', '{1}'), art('Test Trinket B', '{1}')];
  const run = (answers: { yes: boolean }[], x = 2): { s: GameState; handBefore: number } => {
    const s0 = scenario([], { defs: D, p1: { hand: ['Test Runes'], battlefield: ['Test Trinket A', 'Test Trinket B', 'Plains', 'Plains', 'Plains'] } });
    const handBefore = s0.zones.hand['p1']!.length;
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Runes', 'hand', 'p1') });
    let k = 0;
    for (let g = 0; g < 60 && (s.pending?.kind !== 'priority' || s.zones.stack.length > 0); g++) {
      const d = s.pending!;
      if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: x });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: answers[k++]?.yes ?? false });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d as { options: ObjectId[] }).options.slice(0, (d as { min: number }).min) });
      else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else s = settle(s);
    }
    return { s, handBefore };
  };
  it('is full', () => expect(full(RUNES), JSON.stringify(RUNES.automation)).toBe(true));
  it('the choice is made once per card drawn: declining to sacrifice both times discards two cards', () => {
    const { s, handBefore } = run([{ yes: false }, { yes: false }]);
    expect(s.zones.hand['p1']!.length).toBe(handBefore - 1 /* the spell */ + 2 - 2);
    expect(bf(s, 'p1')).toContain('Test Trinket A');
    expect(bf(s, 'p1')).toContain('Test Trinket B');
  });
  it('negative: X = 0 draws nothing and asks for no sacrifice or discard', () => {
    const { s, handBefore } = run([], 0);
    expect(s.zones.hand['p1']!.length).toBe(handBefore - 1);
    expect(bf(s, 'p1')).toContain('Test Trinket A');
  });
  it('sacrificing for one card only discards for the other', () => {
    const { s, handBefore } = run([{ yes: true }, { yes: false }]);
    expect(s.zones.hand['p1']!.length).toBe(handBefore - 1 + 2 - 1);
  });
});

describe("CR 701.23a, 701.23d, 107.3: \"Search target player's library for X cards, where X is the number of cards in your hand, and exile them. Then that player shuffles.\" (Neverending Torment)", () => {
  const TORMENT = card('Test Torment', 'Sorcery', "Search target player's library for X cards, where X is the number of cards in your hand, and exile them. Then that player shuffles.");
  const FILLER = card('Test Filler', 'Sorcery', 'You gain 1 life.');
  const D = [TORMENT, FILLER];
  const cast = (hand: string[]): { s0: GameState; s: GameState } => {
    const s0 = scenario([], { defs: D, p1: { hand: ['Test Torment', ...hand] } });
    return { s0, s: resolveAll(settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Torment', 'hand', 'p1') }), { targets: [{ kind: 'player', id: 'p2' }] })) };
  };
  it('its spell ability is automated (edh-h-6: the template is stable now that Epic is in the game, edh-e-156)', () => expect(TORMENT.automation.level).toBe('full'));
  it("exiles as many cards of the target player's library as there are cards in the caster's hand when it resolves (the spell itself has left the hand)", () => {
    const { s0, s } = cast(['Test Filler', 'Test Filler', 'Test Filler']);
    expect(s.zones.exile.length).toBe(3);
    expect(s.zones.library['p2']!.length).toBe(s0.zones.library['p2']!.length - 3);
  });
  it("negative: the caster's own library is not searched, and with no other card in hand nothing is exiled", () => {
    const { s0, s } = cast([]);
    expect(s.zones.exile.length).toBe(0);
    expect(s.zones.library['p1']!.length).toBe(s0.zones.library['p1']!.length);
    expect(s.zones.library['p2']!.length).toBe(s0.zones.library['p2']!.length);
  });
  it('negative: with more cards in hand than the target library holds, it finds as many as there are (CR 701.23b/d) and does not fail', () => {
    const { s0, s } = cast(Array(24).fill('Test Filler'));
    expect(s.zones.library['p2']!.length).toBe(0);
    expect(s.zones.exile.length).toBe(s0.zones.library['p2']!.length);
  });
});
