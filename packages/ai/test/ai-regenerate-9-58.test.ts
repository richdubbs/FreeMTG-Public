/**
 * The computer's own regeneration (CR 701.19a):
 *  - a creature that can pay to regenerate itself (River Boa, Drudge Skeletons) blocks a bigger attacker and survives, and does not when it can't pay;
 *  - "Regenerate target creature" on a permanent (Asceticism) lets a smaller creature block and saves it in combat;
 *  - a regeneration against a damage sweep (Pyroclasm), by the creature itself or "regenerate each creature you control" (Golgari Charm);
 *  - no mana spent against -N/-N (Disfigure), which no shield stops (CR 704.5f); Golgari Charm held while nothing threatens.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type Action, type GameState } from '@openmtg/engine';
import { castAuto, pass, scenario, type Zones } from '../../engine/test/m3/scenario';
import { declareAttackers, toDeclareAttackers } from '../../engine/test/m4/helpers';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string) => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const defs = ['River Boa', 'Drudge Skeletons', 'Lotleth Troll', 'Asceticism', 'Golgari Charm', 'Craw Wurm', 'Hill Giant', 'Grizzly Bears', 'Disfigure', 'Pyroclasm'].map(indexCard);
const onField = (s: GameState, name: string): string | undefined => s.zones.battlefield.find((id) => s.objects[id]!.defId === name);
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const logHas = (s: GameState, re: RegExp): boolean => s.log.some((l) => re.test(l.text));
const setup = (p1: Zones, p2: Zones): GameState => scenario(['Forest', 'Swamp', 'Mountain'], { defs, p1, p2 });

/** p2 = the computer (every decision of p2, and every non-priority decision of p1); p1 passes priority. Runs while `go` holds. */
function drive(s: GameState, go: (s: GameState) => boolean): GameState {
  for (let n = 0; n < 400 && !s.result && go(s); n++) {
    const d = s.pending!; const v = viewFor(s, d.player);
    const a: Action = d.player === 'p2' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: d.player };
    const r = applyAction(s, a);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}

/** p1 attacks with `attacker`; the computer blocks and plays out the combat. */
function attack(s: GameState, attacker: string): GameState {
  s = declareAttackers(toDeclareAttackers(s), [[onField(s, attacker)!]]);
  return drive(s, (x) => x.turn.step !== 'main2');
}

/** p1 casts `spell` (at `target`, if any) and the stack is played out with the computer answering. */
function cast(s: GameState, spell: string, target?: string): GameState {
  s = castAuto(s, spell, target ? { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: onField(s, target)! }] } as never] } : {});
  s = pass(s);
  return drive(s, (x) => x.zones.stack.length > 0);
}

describe('blocking with a regenerator', () => {
  it('River Boa with a Forest open blocks Craw Wurm, regenerates and takes no damage', () => {
    const s = attack(setup({ battlefield: ['Craw Wurm'] }, { battlefield: ['River Boa', 'Forest'] }), 'Craw Wurm');
    expect(onField(s, 'River Boa')).toBeDefined();
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(logHas(s, /River Boa regenerates instead of being destroyed.*tapped and is removed from combat/)).toBe(true);
  });
  it('without mana for it, River Boa does not throw itself in front of Craw Wurm at 20 life', () => {
    const s = attack(setup({ battlefield: ['Craw Wurm'] }, { battlefield: ['River Boa', { name: 'Forest', tapped: true }] }), 'Craw Wurm');
    expect(onField(s, 'River Boa')).toBeDefined();
    expect(lifeOf(s, 'p2')).toBe(14);
  });
  it('Drudge Skeletons with a Swamp open blocks Hill Giant and lives', () => {
    const s = attack(setup({ battlefield: ['Hill Giant'] }, { battlefield: ['Drudge Skeletons', 'Swamp'] }), 'Hill Giant');
    expect(onField(s, 'Drudge Skeletons')).toBeDefined();
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('Asceticism: Grizzly Bears block Craw Wurm and Asceticism regenerates the Bears, not the Wurm', () => {
    const s = attack(setup({ battlefield: ['Craw Wurm'] }, { battlefield: ['Asceticism', 'Grizzly Bears', 'Forest', 'Forest'] }), 'Craw Wurm');
    expect(onField(s, 'Grizzly Bears')).toBeDefined();
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(logHas(s, /Bob activates Asceticism targeting Grizzly Bears/)).toBe(true);
  });
});

describe('regeneration against removal', () => {
  it('River Boa regenerates against Pyroclasm', () => {
    const s = cast(setup({ hand: ['Pyroclasm'], battlefield: ['Mountain', 'Mountain'] }, { battlefield: ['River Boa', 'Forest'] }), 'Pyroclasm');
    expect(onField(s, 'River Boa')).toBeDefined();
  });
  it('Golgari Charm (regenerate each creature you control) in response to Pyroclasm: Grizzly Bears live', () => {
    const s = cast(setup({ hand: ['Pyroclasm'], battlefield: ['Mountain', 'Mountain'] }, { hand: ['Golgari Charm'], battlefield: ['Grizzly Bears', 'Forest', 'Swamp'] }), 'Pyroclasm');
    expect(onField(s, 'Grizzly Bears')).toBeDefined();
    expect(logHas(s, /Bob casts Golgari Charm/)).toBe(true);
  });
  it('Golgari Charm is held while nothing threatens', () => {
    let s = setup({ battlefield: ['Mountain'] }, { hand: ['Golgari Charm'], battlefield: ['Grizzly Bears', 'Forest', 'Swamp'] });
    s = drive(s, (x) => x.turn.number === 1);
    expect(s.zones.hand.p2!.some((id) => s.objects[id]!.defId === 'Golgari Charm')).toBe(true);
  });
  it('Lotleth Troll does not spend its Swamp against Disfigure (-2/-2: no shield saves it)', () => {
    const s = cast(setup({ hand: ['Disfigure'], battlefield: ['Swamp'] }, { battlefield: ['Lotleth Troll', 'Swamp'] }), 'Disfigure', 'Lotleth Troll');
    expect(onField(s, 'Lotleth Troll')).toBeUndefined();
    const swamp = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Swamp' && s.objects[id]!.controller === 'p2')!;
    expect(s.objects[swamp]!.tapped).toBe(false);
  });
});
