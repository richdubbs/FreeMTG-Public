/**
 * Enchantment combinations played live: an Aura on an enchantment creature that stops being a creature (Heliod, Sun-Crowned whose devotion falls)
 * goes to the graveyard (CR 303.4c, 704.5m), and the log names the reason.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { castAuto, find, findAll, pass, put, scenario } from '../m3/scenario';

const target = (id: string) => ({ kind: 'chooseTargets' as const, targets: [{ kind: 'object' as const, id }] });
const resolve = (s: GameState): GameState => { for (let i = 0; i < 8 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; i++) s = pass(s); return s; };
const texts = (s: GameState, from = 0): string[] => s.log.slice(from).map((l) => l.text);

describe('Auras on a god that stops being a creature', () => {
  it('both fall off with "is no longer a creature" and Spirit Loop returns to its owner\'s hand', () => {
    let s = scenario(['Heliod, Sun-Crowned', 'Knight of the White Orchid', 'Spirit Loop', 'Pacifism', 'Doom Blade', 'Swamp', 'Plains'], {
      p1: { hand: ['Doom Blade'], battlefield: ['Swamp', 'Plains', 'Heliod, Sun-Crowned', 'Knight of the White Orchid', 'Knight of the White Orchid'] },
    });
    const heliod = find(s, 'Heliod, Sun-Crowned', 'battlefield');
    s.objects[put(s, 'p1', 'battlefield', 'Spirit Loop')]!.attachedTo = heliod;
    s.objects[put(s, 'p2', 'battlefield', 'Pacifism')]!.attachedTo = heliod;
    // devotion to white: Heliod {W} + two Knights {W}{W} + Spirit Loop {W} = 6, so Heliod is a creature; one Knight less makes 4
    const k1 = findAll(s, 'Knight of the White Orchid', 'battlefield')[0]!;
    const n = s.log.length;
    s = resolve(castAuto(s, 'Doom Blade', { answers: [target(k1)] }));
    const log = texts(s, n);
    expect(log).toContain("Spirit Loop is put into its owner's graveyard (Heliod, Sun-Crowned is no longer a creature).");
    expect(log).toContain("Pacifism is put into its owner's graveyard (Heliod, Sun-Crowned is no longer a creature).");
    expect(log.join('\n')).not.toContain('illegal object');
    expect(s.objects[find(s, 'Spirit Loop', 'hand')]).toBeDefined();
    expect(s.objects[heliod]?.zone).toBe('battlefield');
  });

  it('an Aura whose host is still a creature but no longer allowed (another controller) keeps the general words', () => {
    let s = scenario(['Spirit Loop', 'Grizzly Bears', 'Plains'], { p1: { battlefield: ['Plains'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s.objects[put(s, 'p1', 'battlefield', 'Spirit Loop')]!.attachedTo = find(s, 'Grizzly Bears', 'battlefield');
    const n = s.log.length;
    s = pass(pass(s));
    expect(texts(s, n)).toContain("Spirit Loop is put into its owner's graveyard (Aura attached to an illegal object or player).");
  });
});
