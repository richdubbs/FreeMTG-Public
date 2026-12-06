/**
 * Round edh-m-2: the `Cond` reading "it would destroy a land you control" (parser/holes/edhm2.ts; condition `spellWouldDestroy`), with its near misses. No template is added: the
 * reading is a hole reading used by the existing "Counter {o:Objs} if {c:Cond}" template. Examples are synthetic wordings (design 6.10). CR cites from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../src/index';

const guard = (text: string, type = 'Instant'): { level: string; json: string } => {
  const d = compileCard({ name: 'Example Card', layout: 'normal', mana_cost: '{U}', type_line: type, oracle_text: text, colors: ['U'] } as OracleCard);
  return { level: d.automation.level, json: JSON.stringify(d.faces) };
};
const COND = '"cond":"spellWouldDestroy"';

describe('edh-m-2: "it would destroy a(n) <description> you control" (CR 608.2, 701.8a)', () => {
  it('reads a land, an artifact, a creature or a nonbasic land you control, for the targeted spell', () => {
    for (const np of ['a land', 'an artifact', 'a creature', 'a nonbasic land', 'an artifact creature']) {
      const r = guard(`Counter target spell if it would destroy ${np} you control.`);
      expect(r.level, np).toBe('full');
      expect(r.json, np).toContain(COND);
      expect(r.json, np).toContain('"spell":{"ref":"target","id":"t0"}');
      expect(r.json, np).toContain('"controller":"you"');
    }
  });
  it('near miss: another controller, a group, a different verb or a different subject is no reading of this condition', () => {
    for (const t of [
      'Counter target spell if it would destroy a land an opponent controls.',
      'Counter target spell if it would destroy a land.',
      'Counter target spell if it would destroy lands you control.',
      'Counter target spell if it could destroy a land you control.',
      'Counter target spell if it would exile a land you control.',
      'Counter target spell if it would destroy another land you control.',
    ]) expect(guard(t).json, t).not.toContain(COND);
  });
  it('the ability of the Aura Equinox is full, and a card that is not worded this way stays as it was', () => {
    const r = guard('Enchant land\nEnchanted land has "{T}: Counter target spell if it would destroy a land you control."', 'Enchantment — Aura');
    expect(r.level).toBe('full');
    expect(r.json).toContain(COND);
    expect(guard('Counter target spell if it was kicked.').json).not.toContain(COND);
  });
});
