/**
 * A token that is a copy of an "enters as a copy" creature (Spark Double, Clone) asks its controller what it enters as before it is on the battlefield
 * (CR 614.1c, 614.12, 707.5): while that choice is pending the token is not yet in the game, so every object of the state is in exactly one zone list (CR 400.1).
 */
import { describe, expect, it } from 'vitest';
import { type GameState } from '../../src/index';
import { find, pass, scenario } from '../m3/scenario';
import { activate, cast, drive, target } from '../m5/cr-examples/helpers';
import { answer } from '../m3/scenario';

const zoneless = (s: GameState): string[] => {
  const seen = new Set<string>([...s.zones.battlefield, ...s.zones.stack, ...s.zones.exile, ...s.zones.command,
    ...s.players.flatMap((p) => (['library', 'hand', 'graveyard'] as const).flatMap((z) => s.zones[z][p.id] ?? []))]);
  return Object.keys(s.objects).filter((id) => !seen.has(id));
};

describe('a token copy waiting on its "enters as a copy" choice is in no zone of the state', () => {
  it('Mimic Vat with an exiled Spark Double', () => {
    let s = scenario(['Mimic Vat', 'Spark Double', 'Lightning Bolt', 'Grizzly Bears', 'Mountain', 'Island'], {
      p1: { hand: ['Lightning Bolt', 'Spark Double'], battlefield: ['Mimic Vat', 'Grizzly Bears', 'Mountain', ...Array(7).fill('Island')] } });
    s = cast(s, 'Spark Double');
    for (let i = 0; i < 20 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      if (s.pending!.kind === 'priority') { s = pass(s); continue; }
      const d = s.pending!;
      s = d.kind === 'chooseObjects' ? answer(s, { kind: 'chooseObjects', ids: [find(s, 'Grizzly Bears', 'battlefield')] }) : d.kind === 'yesNo' ? answer(s, { kind: 'yesNo', yes: false }) : drive(s);
    }
    const doubles = s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Spark Double');
    expect(doubles).toHaveLength(1);
    s = cast(s, 'Lightning Bolt', [target(doubles[0]!)]);
    for (let i = 0; i < 10 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (d.kind === 'priority') s = pass(s);
      else s = drive(s);
    }
    expect(s.zones.exile.map((id) => s.defs[s.objects[id]!.defId]!.name)).toContain('Spark Double');
    s = activate(s, find(s, 'Mimic Vat', 'battlefield'));
    for (let i = 0; i < 10 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; i++) s = pass(s);
    expect(s.pending?.kind).toBe('chooseObjects');
    expect(zoneless(s)).toEqual([]);
    // the decision names only objects of the state
    for (const id of JSON.stringify(s.pending).match(/"o\d+"/g) ?? []) expect(s.objects[JSON.parse(id) as string], id).toBeDefined();
    // the choice answered: the token is on the battlefield as a copy of the Bears
    s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Grizzly Bears', 'battlefield')] });
    s = drive(s);
    expect(zoneless(s)).toEqual([]);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token')).toHaveLength(1);
  });
});
