/**
 * Commander round edh-j-1: "If ~ is your commander, choose a color before the game begins. ~ is the chosen color." (Clara Oswald, Faceless One, The Prismatic Piper), played through
 * createGame / applyAction with synthetic commanders compiled by the game's default compiler (invented wordings, design 6.10). CR cites (903.3, 604.3, 113.6, 105.3) are from memory
 * unverified.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, commanderOptions, createGame, getChars, type CardDef, type GameConfig, type GameState } from '../../../src/index';
import { compiledDefs } from '../../fixtures';
import { commanderOnBattlefield, commanderRec, inCommand, legend, put } from '../../m11/rules/helpers';
import { clone } from '../../../src/util/clone';

const TEXT = 'If ~ is your commander, choose a color before the game begins. ~ is the chosen color.';
const CHOOSER = legend('Test Chooser', '{4}', ['3', '3'], null, TEXT, 'Legendary Creature — Shapeshifter');
const PLAIN = legend('Test Plain', '{4}', ['2', '2'], null, '', 'Legendary Creature — Elf');

function config(commanders: [CardDef[], CardDef[]], commander = true, deckExtra: string[] = []): GameConfig {
  const defs = [...compiledDefs(['Forest']), ...commanders[0], ...commanders[1], ...(deckExtra.length > 0 ? [CHOOSER] : [])];
  const deck = [...Array(40).fill('Forest'), ...deckExtra] as string[];
  return {
    seed: 'edhj1',
    players: [
      { name: 'Alice', deck, stops: { fullControl: true }, ...(commander ? { commanders: commanders[0].map((d) => d.id) } : {}) },
      { name: 'Bob', deck, stops: { fullControl: true }, ...(commander ? { commanders: commanders[1].map((d) => d.id) } : {}) },
    ],
    defs: [...new Map(defs.map((d) => [d.id, d])).values()],
    options: { startingPlayer: 'p1', skipMulligans: true, ...(commander ? { commander: commanderOptions('commander') } : {}) },
  };
}
function answerPending(s: GameState, a: Parameters<typeof applyAction>[1] extends infer X ? X : never): GameState {
  const r = applyAction(s, a as never);
  if (r.error) throw new Error(r.error.message);
  return r.state;
}
const colorsOf = (s: GameState, id: string) => getChars(s, id).colors;

describe('CR 903.3, 113.6: "If ~ is your commander, choose a color before the game begins." (sta.edhj1.commander.chooseColor.isChosen)', () => {
  it('the commander\'s owner is asked for a color before the game begins, and the commander is that color in the command zone', () => {
    let s = createGame(config([[CHOOSER], [PLAIN]]));
    expect(s.pending?.kind).toBe('chooseColor');
    expect(s.pending?.player).toBe('p1');
    expect(s.turn.number).toBe(0); // the game has not begun
    s = answerPending(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'chooseColor', color: 'R' } });
    expect(commanderRec(s, 'p1', 'Test Chooser').colorChoice).toBe('R');
    expect(colorsOf(s, inCommand(s, 'Test Chooser'))).toEqual(['R']);
    expect(colorsOf(s, inCommand(s, 'Test Plain'))).toEqual([]); // the other commander has no such ability: nothing asked, colorless
    expect(s.pending?.kind).not.toBe('chooseColor');
  });
  it('the color belongs to the card: it stays after the commander is on the battlefield (a new object, CR 400.7)', () => {
    let s = createGame(config([[CHOOSER], [PLAIN]]));
    s = answerPending(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'chooseColor', color: 'U' } });
    s = clone(s);
    while (s.turn.step !== 'main1') s = answerPending(s, { type: 'pass', player: s.pending!.player });
    // the card as a permanent: a battlefield object that is the commander card itself (as a resolved cast would leave it)
    put(s, 'p1', 'battlefield', { name: 'Test Chooser' });
    const t = commanderOnBattlefield(s, 'Test Chooser');
    const id = t.zones.battlefield.find((x) => t.defs[t.objects[x]!.defId]!.name === 'Test Chooser')!;
    expect(colorsOf(t, id)).toEqual(['U']);
  });
  it('negative: the same card that is not a commander (an ordinary deck card, or a game without commanders) is not asked and stays colorless', () => {
    let s = createGame(config([[PLAIN], [PLAIN]], true, ['Test Chooser']));
    expect(s.pending?.kind).not.toBe('chooseColor');
    const copies = Object.values(s.objects).filter((o) => s.defs[o.defId]!.name === 'Test Chooser');
    for (const o of copies) expect(getChars(s, o.id).colors).toEqual([]);
    s = createGame(config([[], []], false, ['Test Chooser']));
    expect(s.pending?.kind).not.toBe('chooseColor');
  });
  it('each player with such a commander chooses for their own, in turn order, and a color other than the answer does not leak', () => {
    let s = createGame(config([[CHOOSER], [CHOOSER]]));
    expect(s.pending?.player).toBe('p1');
    s = answerPending(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'chooseColor', color: 'G' } });
    expect(s.pending?.kind).toBe('chooseColor');
    expect(s.pending?.player).toBe('p2');
    s = answerPending(s, { type: 'answer', player: 'p2', decisionId: s.pending!.id, answer: { kind: 'chooseColor', color: 'W' } });
    expect(commanderRec(s, 'p1', 'Test Chooser').colorChoice).toBe('G');
    expect(commanderRec(s, 'p2', 'Test Chooser').colorChoice).toBe('W');
    const own = s.zones.command.map((id) => [s.objects[id]!.owner, colorsOf(s, id)] as const);
    expect(own).toContainEqual(['p1', ['G']]);
    expect(own).toContainEqual(['p2', ['W']]);
  });
});
